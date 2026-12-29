// 와다다 올림픽 선생님 PC판: 이 PC가 게임 화면과 실시간 통신을 맡는다. 인터넷과 파이어베이스 없이 같은 망의 패드가 들어온다.
package main

import (
	"bytes"
	"compress/gzip"
	"crypto/rand"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"mime"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

// site는 build.mjs가 채운다: 게임(공개판과 같은 코드), 시작 화면, 데이터베이스 규칙
//
//go:embed all:site
var site embed.FS
var version = "시험"

const letters = "abcdefghjkmnpqrstuvwxyz23456789"

func secret(n int, from string) string {
	b := make([]byte, n)
	for i := 0; i < n; {
		var one [1]byte
		rand.Read(one[:])
		if int(one[0]) < 256/len(from)*len(from) {
			b[i] = from[int(one[0])%len(from)]
			i++
		}
	}
	return string(b)
}

/* ----- 이 PC의 주소 ----- */

type address struct {
	IP   string `json:"ip"`
	Name string `json:"name"`
	virt bool
}

// 가상 어댑터는 패드가 닿을 수 없으므로 뒤로 보낸다.
var fake = []string{"vethernet", "virtualbox", "vmware", "wsl", "hyper-v", "docker", "vpn", "tailscale", "zerotier", "tap", "tun", "loopback"}

func addresses() []address {
	list := []address{}
	main := ""
	if c, err := net.Dial("udp4", "192.0.2.1:9"); err == nil { // 보내지는 않고, 밖으로 나갈 때 쓰는 주소만 묻는다
		main = c.LocalAddr().(*net.UDPAddr).IP.String()
		c.Close()
	}
	cards, _ := net.Interfaces()
	for _, card := range cards {
		if card.Flags&net.FlagUp == 0 || card.Flags&net.FlagLoopback != 0 {
			continue
		}
		all, _ := card.Addrs()
		for _, a := range all {
			n, ok := a.(*net.IPNet)
			if !ok || n.IP.To4() == nil || n.IP.IsLinkLocalUnicast() || n.IP.IsLoopback() {
				continue
			}
			v := false
			for _, f := range fake {
				v = v || strings.Contains(strings.ToLower(card.Name), f)
			}
			list = append(list, address{n.IP.String(), card.Name, v})
		}
	}
	rank := func(a address) int {
		if a.virt {
			return 2
		}
		if a.IP == main {
			return 0
		}
		return 1
	}
	sort.SliceStable(list, func(i, j int) bool { return rank(list[i]) < rank(list[j]) })
	return list
}

/* ----- 연결 시험: 패드가 이 PC에 닿는지, 얼마나 빠른지 ----- */

type pad struct {
	N    int     `json:"n"`
	From string  `json:"from"`
	MS   float64 `json:"ms"` // 아직 재는 중이면 -1
	Here bool    `json:"here"`
}
type tester struct {
	mu   sync.Mutex
	pads []*pad
}

func (t *tester) serve(w http.ResponseWriter, r *http.Request) {
	c := newClient(w, r)
	if c == nil {
		return
	}
	defer c.close()
	from, _, _ := net.SplitHostPort(r.RemoteAddr)
	t.mu.Lock()
	var p *pad
	for _, q := range t.pads { // 새로 고친 패드는 같은 번호를 쓴다
		if q.From == from && !q.Here {
			p = q
		}
	}
	if p == nil {
		if len(t.pads) >= 200 {
			t.pads = t.pads[1:]
		}
		p = &pad{N: 1, From: from}
		if k := len(t.pads); k > 0 {
			p.N = t.pads[k-1].N + 1
		}
		t.pads = append(t.pads, p)
	}
	p.MS, p.Here = -1, true
	n := p.N
	t.mu.Unlock()
	defer func() { t.mu.Lock(); p.Here = false; t.mu.Unlock() }()
	c.ws.WriteJSON(map[string]int{"you": n})
	for {
		_, b, err := c.ws.ReadMessage()
		if err != nil {
			return
		}
		c.ws.SetReadDeadline(time.Now().Add(quiet))
		if ms, ok := strings.CutPrefix(string(b), "ms="); ok {
			if v, err := strconv.ParseFloat(ms, 64); err == nil && v >= 0 && v < 60000 {
				t.mu.Lock()
				p.MS = v
				t.mu.Unlock()
			}
			continue
		}
		if len(b) > 40 || c.ws.WriteMessage(websocket.TextMessage, b) != nil {
			return
		}
	}
}

/* ----- 화면 ----- */

type page struct {
	raw, zip []byte
	kind     string
}

func pages() (map[string]page, error) {
	out := map[string]page{}
	err := fs.WalkDir(site, "site", func(name string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		b, err := site.ReadFile(name)
		if err != nil {
			return err
		}
		p := page{raw: b, kind: mime.TypeByExtension(path.Ext(name))}
		switch path.Ext(name) { // 윈도우 등록 정보가 바뀐 PC에서도 같은 종류로 보낸다
		case ".html":
			p.kind = "text/html; charset=utf-8"
		case ".js":
			p.kind = "text/javascript; charset=utf-8"
		case ".mp3":
			p.kind = "audio/mpeg"
		}
		if path.Ext(name) == ".html" || path.Ext(name) == ".js" {
			var z bytes.Buffer
			g := gzip.NewWriter(&z)
			g.Write(b)
			g.Close()
			p.zip = z.Bytes()
		}
		out[strings.TrimPrefix(name, "site/")] = p
		return nil
	})
	return out, err
}

type app struct {
	store store
	test  tester
	port  int
	pages map[string]page
}

func (a *app) file(w http.ResponseWriter, r *http.Request) {
	name := strings.TrimPrefix(path.Clean(r.URL.Path), "/")
	if name == "" {
		name = "game/index.html"
	} else if name == "pc" || name == "pc/pad" {
		name = "screen/index.html"
	} else {
		name = "game/" + name
	}
	p, ok := a.pages[name]
	if !ok || (r.Method != "GET" && r.Method != "HEAD") {
		http.NotFound(w, r)
		return
	}
	h := w.Header()
	h.Set("Content-Type", p.kind)
	h.Set("X-Content-Type-Options", "nosniff")
	if strings.HasSuffix(name, ".html") {
		h.Set("Cache-Control", "no-store")
	} else {
		h.Set("Cache-Control", "max-age=86400")
	}
	if p.zip != nil && strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") {
		h.Set("Content-Encoding", "gzip")
		h.Set("Content-Length", strconv.Itoa(len(p.zip)))
		if r.Method == "GET" {
			w.Write(p.zip)
		}
		return
	}
	http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(p.raw)) // 음악은 나눠 달라는 기기(아이패드)가 있다
}

// own: 이 PC에서 켠 시작 화면만 쓸 수 있다. 선생님 열쇠가 들어 있기 때문이다.
func (a *app) own(do func(w http.ResponseWriter, r *http.Request)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		from, _, _ := net.SplitHostPort(r.RemoteAddr)
		ip, host := net.ParseIP(from), a.home()
		from2 := r.Header.Get("Origin")
		relayed := r.Header.Get("X-Forwarded-For") != "" || r.Header.Get("Cf-Connecting-Ip") != "" || r.Header.Get("Forwarded") != "" // 터널로 온 바깥 손님도 이 PC에서 온 것처럼 보인다
		if relayed || ip == nil || !ip.IsLoopback() || "http://"+r.Host != host || (from2 != "" && from2 != host) || (r.Method == "POST" && from2 == "") {
			http.Error(w, "이 PC에서만 열 수 있어요", http.StatusForbidden)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		do(w, r)
	}
}
func (a *app) home() string {
	if a.port == 80 {
		return "http://127.0.0.1"
	}
	return "http://127.0.0.1:" + strconv.Itoa(a.port)
}

type class struct {
	Name string `json:"name"`
	Code string `json:"code"`
	Kids int    `json:"kids"`
	Link string `json:"link"`
	made float64
}

func (a *app) state(w http.ResponseWriter, r *http.Request) {
	s := &a.store
	s.mu.Lock()
	root, playing := s.root, len(s.conns)
	s.mu.Unlock()
	classes := []class{}
	all, _ := at(root, []string{"classes"}).(branch)
	for code, v := range all {
		key, _ := at(root, []string{"keys", code}).(string)
		made, ok := at(v, []string{"made"}).(float64)
		if key == "" || !ok {
			continue
		}
		name, _ := at(v, []string{"name"}).(string)
		kids, _ := at(v, []string{"kids"}).(branch)
		classes = append(classes, class{name, code, len(kids), "#teacher=" + code + "-" + key, made})
	}
	sort.Slice(classes, func(i, j int) bool { return classes[i].made < classes[j].made })
	fresh := ""
	boss, _ := at(root, []string{"boss"}).(branch)
	for k, v := range boss {
		school, _ := at(v, []string{"s"}).(string)
		fresh = "#boss=" + k + "-" + school
	}
	a.test.mu.Lock()
	pads := make([]pad, 0, len(a.test.pads))
	for _, p := range a.test.pads {
		pads = append(pads, *p)
	}
	a.test.mu.Unlock()
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(box{"addrs": addresses(), "port": a.port, "pads": pads, "classes": classes, "fresh": fresh, "playing": playing, "version": version, "sent": s.sent.Load(), "puts": s.puts.Load()})
}

func (a *app) routes() http.Handler {
	m := http.NewServeMux()
	m.HandleFunc("/.ws", a.store.serve)
	m.HandleFunc("/pc/pad.ws", a.test.serve)
	m.HandleFunc("GET /pc/state", a.own(a.state))
	m.HandleFunc("POST /pc/firewall", a.own(func(w http.ResponseWriter, r *http.Request) { openFirewall() }))
	m.HandleFunc("POST /pc/folder", a.own(func(w http.ResponseWriter, r *http.Request) { openThing(filepath.Dir(a.store.file)) }))
	m.HandleFunc("GET /pc/hello", func(w http.ResponseWriter, r *http.Request) { fmt.Fprint(w, "wadada") })
	m.HandleFunc("/", a.file)
	return m
}

/* ----- 켜고 끄기 ----- */

// already: 이미 켜져 있으면 새로 켜지 않고 그 화면을 연다.
func already(port int) bool {
	c := http.Client{Timeout: 700 * time.Millisecond, Transport: &http.Transport{Proxy: nil}}
	r, err := c.Get(fmt.Sprintf("http://127.0.0.1:%d/pc/hello", port))
	if err != nil {
		return false
	}
	defer r.Body.Close()
	b := make([]byte, 6)
	n, _ := r.Body.Read(b)
	return string(b[:n]) == "wadada"
}

func run() error {
	dir := os.Getenv("WADADA_DATA")
	if dir == "" {
		base, err := os.UserConfigDir()
		if local := os.Getenv("LOCALAPPDATA"); local != "" {
			base, err = local, nil
		}
		if err != nil {
			return err
		}
		dir = filepath.Join(base, "WadadaOlympic")
	}
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return fmt.Errorf("기록을 둘 폴더를 만들지 못했습니다: %w", err)
	}
	ports := []int{80, 8080, 8000, 8888, 18080}
	if n, err := strconv.Atoi(os.Getenv("WADADA_PORT")); err == nil {
		ports = []int{n}
	}
	a := &app{}
	var err error
	var ln net.Listener
	quietly := os.Getenv("WADADA_QUIET") != ""
	for _, a.port = range ports {
		if already(a.port) {
			if !quietly {
				openThing(a.home() + "/pc")
			}
			return nil
		}
	}
	for _, a.port = range ports {
		if ln, err = net.Listen("tcp4", ":"+strconv.Itoa(a.port)); err == nil {
			break
		}
	}
	if err != nil {
		return fmt.Errorf("이 PC에서 게임 서버를 켜지 못했습니다: %w", err)
	}
	if a.pages, err = pages(); err != nil {
		return err
	}
	raw, err := site.ReadFile("site/database.rules.json")
	if err != nil {
		return err
	}
	a.store.conns, a.store.file = map[*client]bool{}, filepath.Join(dir, "우리반-기록.json")
	if a.store.rules, err = parseRules(raw); err != nil {
		return err
	}
	if err = a.store.load(); err != nil {
		return fmt.Errorf("기록을 저장하지 못합니다: %w", err)
	}
	go func() {
		for range time.Tick(time.Second) {
			if err := a.store.save(); err != nil {
				fmt.Println("  기록을 저장하지 못했습니다:", err)
				time.Sleep(20 * time.Second)
			}
		}
	}()
	stayAwake()
	fmt.Print("\n  와다다 올림픽이 켜졌습니다.\n\n  이 창을 닫으면 게임도 꺼집니다. 수업이 끝날 때까지 작게 내려만 두세요.\n\n  화면이 저절로 열리지 않으면 크롬 주소 칸에 이것을 적으세요:\n  " + a.home() + "/pc\n\n")
	if !quietly {
		openThing(a.home() + "/pc")
	}
	srv := &http.Server{Handler: a.routes(), ReadHeaderTimeout: 10 * time.Second}
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, stopSignals...)
	go func() { <-stop; a.store.save(); srv.Close() }()
	err = srv.Serve(ln)
	a.store.save()
	if errors.Is(err, http.ErrServerClosed) {
		return nil
	}
	return err
}
func main() {
	if err := run(); err != nil {
		fmt.Println("\n  켜지 못했습니다.\n ", err)
		fmt.Println("\n  이 창을 사진으로 찍어 보내 주세요. 엔터를 누르면 닫힙니다.")
		fmt.Scanln()
		os.Exit(1)
	}
}
