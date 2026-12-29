package main

import (
	"encoding/json"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/gorilla/websocket"
)

// 게임이 쓰는 파이어베이스 실시간 데이터베이스의 통신 약속 가운데, 게임에 필요한 만큼을 이 PC가 대신한다.
// 그래서 게임 코드는 공개판과 똑같다.
type store struct {
	mu    sync.Mutex
	rules *rule
	root  any
	conns map[*client]bool
	file  string
	dirty bool
	last  float64
	sent  atomic.Int64 // 보낸 글자와 받은 쓰기의 수. 통신량을 잴 때 본다
	puts  atomic.Int64
}
type client struct {
	ws    *websocket.Conn
	out   chan []byte
	quit  chan struct{}
	once  sync.Once
	ears  map[string][]string
	later []pending
}
type pending struct {
	merge bool
	path  string
	val   any
}

const pingEvery, quiet = 4 * time.Second, 13 * time.Second

func (c *client) close() { c.once.Do(func() { close(c.quit); c.ws.Close() }) }
func (c *client) send(v any) {
	b, err := json.Marshal(v)
	if err != nil {
		return
	}
	select {
	case c.out <- b:
	default:
		c.close() // 한참 못 받는 기기. 다시 붙으면 처음부터 받는다
	}
}

var upgrade = websocket.Upgrader{ReadBufferSize: 4096, WriteBufferSize: 4096}

// pump는 보낼 것을 차례로 보내고, 가끔 두드려 살아 있는지 본다.
func (c *client) pump(sent *atomic.Int64) {
	tick := time.NewTicker(pingEvery)
	defer tick.Stop()
	defer c.close()
	for {
		select {
		case b := <-c.out:
			c.ws.SetWriteDeadline(time.Now().Add(quiet))
			if c.ws.WriteMessage(websocket.TextMessage, b) != nil {
				return
			}
			sent.Add(int64(len(b)))
		case <-tick.C:
			if c.ws.WriteControl(websocket.PingMessage, nil, time.Now().Add(quiet)) != nil {
				return
			}
		case <-c.quit:
			return
		}
	}
}
func newClient(w http.ResponseWriter, r *http.Request) *client {
	ws, err := upgrade.Upgrade(w, r, nil)
	if err != nil {
		return nil
	}
	ws.SetReadLimit(1 << 20)
	alive := func(string) error { return ws.SetReadDeadline(time.Now().Add(quiet)) }
	alive("")
	ws.SetPongHandler(alive)
	return &client{ws: ws, out: make(chan []byte, 4096), quit: make(chan struct{}), ears: map[string][]string{}}
}

func millis() float64 { return float64(time.Now().UnixMilli()) }

type box = map[string]any

func (s *store) serve(w http.ResponseWriter, r *http.Request) {
	c := newClient(w, r)
	if c == nil {
		return
	}
	go c.pump(&s.sent)
	c.send(box{"t": "c", "d": box{"t": "h", "d": box{"ts": millis(), "v": "5", "h": r.Host, "s": secret(16, letters)}}})
	s.mu.Lock()
	s.conns[c] = true
	s.mu.Unlock()
	defer s.gone(c)
	left, parts := 0, strings.Builder{}
	for {
		_, b, err := c.ws.ReadMessage()
		if err != nil {
			return
		}
		c.ws.SetReadDeadline(time.Now().Add(quiet))
		if left == 0 && len(b) <= 6 { // 긴 글은 "몇 조각"을 먼저 알리고 나눠 온다. 0은 살아 있다는 신호
			if n, err := strconv.Atoi(string(b)); err == nil {
				if n > 0 && n <= 64 {
					left = n
				}
				continue
			}
		}
		if left > 0 {
			parts.Write(b)
			if left--; left > 0 {
				continue
			}
			b = []byte(parts.String())
			parts.Reset()
		}
		var m struct {
			T string `json:"t"`
			D struct {
				R float64         `json:"r"`
				A string          `json:"a"`
				B json.RawMessage `json:"b"`
			} `json:"d"`
		}
		if json.Unmarshal(b, &m) != nil {
			return
		}
		if m.T != "d" {
			continue
		}
		var body struct {
			P string `json:"p"`
			D any    `json:"d"`
			Q any    `json:"q"`
		}
		if json.Unmarshal(m.D.B, &body) != nil && m.D.A != "s" {
			return
		}
		status, data := s.do(c, m.D.A, body.P, body.D, body.Q)
		c.send(box{"t": "d", "d": box{"r": m.D.R, "b": box{"s": status, "d": data}}})
	}
}

func (s *store) do(c *client, act, path string, val, query any) (string, any) {
	s.mu.Lock()
	defer s.mu.Unlock()
	const no = "permission_denied"
	p, now := split(path), millis()
	switch act {
	case "q", "g":
		if q, _ := query.(branch); len(q) > 0 {
			return "invalid", "이 PC 프로그램은 조건을 단 읽기를 모릅니다"
		}
		if !s.rules.mayRead(s.root, p, now) {
			return no, "Permission denied"
		}
		if act == "g" {
			return "ok", at(s.root, p)
		}
		c.ears[strings.Join(p, "/")] = p
		c.push(p, at(s.root, p))
	case "n":
		delete(c.ears, strings.Join(p, "/"))
	case "p", "m":
		if !s.write(act == "m", p, val) {
			return no, "Permission denied"
		}
	case "o", "om":
		c.later = append(c.later, pending{act == "om", path, val})
	case "oc":
		keep := c.later[:0]
		for _, l := range c.later {
			if !startsWith(split(l.path), p) {
				keep = append(keep, l)
			}
		}
		c.later = keep
	}
	return "ok", box{}
}
func (c *client) push(p []string, v any) {
	c.send(box{"t": "d", "d": box{"a": "d", "b": box{"p": strings.Join(p, "/"), "d": v}}})
}

// tick: 쓰기마다 다른 시각을 준다. 규칙이 "방금 열쇠를 함께 보냈는지"를 시각이 같은지로 보기 때문에,
// 같은 1000분의 1초에 온 다른 기기의 쓰기가 선생님의 허락을 빌려 쓰면 안 된다.
func (s *store) tick() float64 {
	s.last = max(millis(), s.last+1)
	return s.last
}

func (s *store) write(merge bool, base []string, val any) bool {
	now := s.tick()
	s.puts.Add(1)
	var paths [][]string
	next := s.root
	if merge {
		m, _ := val.(branch)
		if len(m) == 0 {
			return true
		}
		for k, v := range m {
			p := append(base[:len(base):len(base)], split(k)...)
			paths = append(paths, p)
			next = put(next, p, clean(v, now))
		}
	} else {
		paths, next = [][]string{base}, put(next, base, clean(val, now))
	}
	for _, p := range paths {
		if !s.rules.mayWrite(s.root, next, p, now) {
			return false
		}
	}
	s.root = next
	for _, p := range paths {
		if len(p) == 0 || !passing[p[0]] {
			s.dirty = true
		}
	}
	for c := range s.conns { // 듣는 자리마다 바뀐 곳을 한 번에 보낸다
		for _, ear := range c.ears {
			var hit [][]string
			for _, p := range paths {
				if startsWith(p, ear) {
					hit = append(hit, p)
				} else if startsWith(ear, p) {
					hit = append(hit, ear)
				}
			}
			if len(hit) > 0 {
				p := shared(hit)
				c.push(p, at(next, p))
			}
		}
	}
	return true
}

// gone: 끊긴 기기가 부탁해 둔 뒷정리를 한다.
func (s *store) gone(c *client) {
	c.close()
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.conns, c)
	for _, l := range c.later {
		s.write(l.merge, split(l.path), l.val)
	}
}

/* ----- 이 PC에 남기기 ----- */

// 경기 방은 지나가는 것이라 남기지 않는다.
var passing = map[string]bool{"halls": true, "rooms": true, "conntest": true}

func (s *store) load() error {
	var v any
	for _, f := range []string{s.file, s.file + ".bak"} {
		b, err := os.ReadFile(f)
		if err == nil && json.Unmarshal(b, &v) == nil {
			break
		}
		if err == nil { // 깨진 파일은 지우지 않고 옆에 둔다
			os.Rename(f, f+".broken")
		}
		v = nil
	}
	s.root = clean(v, millis())
	classes, _ := at(s.root, []string{"classes"}).(branch)
	for k := range classes { // 지난번에 들어와 있던 표시는 지운다
		s.root = put(s.root, []string{"classes", k, "on"}, nil)
	}
	schools, _ := at(s.root, []string{"boss"}).(branch)
	if len(schools) == 0 { // 처음 켠 PC: 이 PC의 선생님이 대표다
		key, school := secret(20, letters), secret(12, letters[:23])
		s.root = put(s.root, []string{"boss", key}, branch{"s": school, "at": millis()})
		s.root = put(s.root, []string{"schools", school}, key)
		s.dirty = true
	}
	return s.save()
}
func (s *store) save() error {
	s.mu.Lock()
	root, dirty := s.root, s.dirty
	s.dirty = false
	s.mu.Unlock()
	if !dirty {
		return nil
	}
	for k := range passing {
		root = put(root, []string{k}, nil)
	}
	b, err := json.Marshal(root)
	if err == nil {
		err = writeFile(s.file, b)
	}
	if err != nil {
		s.mu.Lock()
		s.dirty = true
		s.mu.Unlock()
	}
	return err
}
func writeFile(name string, b []byte) error {
	f, err := os.Create(name + ".new")
	if err != nil {
		return err
	}
	_, err = f.Write(b)
	if e := f.Sync(); err == nil {
		err = e
	}
	if e := f.Close(); err == nil {
		err = e
	}
	if err != nil {
		return err
	}
	os.Remove(name + ".bak")
	os.Rename(name, name+".bak")
	return os.Rename(name+".new", name)
}
