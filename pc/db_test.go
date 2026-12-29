package main

import (
	"os"
	"testing"
)

func fresh(t *testing.T) (*store, *client) {
	raw, err := os.ReadFile("../database.rules.json")
	if err != nil {
		t.Fatal(err)
	}
	r, err := parseRules(raw)
	if err != nil {
		t.Fatal(err)
	}
	s := &store{rules: r, conns: map[*client]bool{}, file: t.TempDir() + "/a.json"}
	if err := s.load(); err != nil {
		t.Fatal(err)
	}
	return s, &client{out: make(chan []byte, 999), ears: map[string][]string{}}
}
func TestClass(t *testing.T) {
	s, c := fresh(t)
	try := func(want, act, path string, v any) {
		t.Helper()
		if got, _ := s.do(c, act, path, v, nil); got != want {
			t.Errorf("%s %s %v: %s, 기대 %s", act, path, v, got, want)
		}
	}
	const no = "permission_denied"
	stamp := branch{".sv": "timestamp"}
	boss := ""
	for k := range at(s.root, []string{"boss"}).(branch) {
		boss = k
	}
	school := at(s.root, []string{"boss", boss, "s"})
	key := "aaaaaaaaaaaaaaaaaaaa"
	kid := branch{"n": "별이", "l": "0101", "ok": false, "c": stamp}
	make := func(pass string) branch {
		return branch{"permit/12345678": pass, "keys/12345678": key, "admin/12345678/" + key + "/at": stamp, "classes/12345678/made": stamp, "classes/12345678/gate": branch{"m": "ask", "at": stamp}, "classes/12345678/school": school}
	}
	try(no, "m", "/", make("bbbbbbbbbbbbbbbbbbbb")) // 초대 없이는 반을 못 만든다
	try(no, "p", "/classes/12345678/kids/1", kid)
	try(no, "p", "/halls/12345678/1234/npc", 1.0)
	try("ok", "m", "/", make(boss))
	try("ok", "p", "/classes/12345678/kids/1", kid)
	try(no, "p", "/classes/12345678/kids/2", branch{"n": "일곱글자이름은", "l": "0101", "ok": false, "c": stamp})
	try(no, "p", "/classes/12345678/kids/2", branch{"n": "별이", "l": "0101", "ok": true, "c": stamp})
	try(no, "p", "/classes/12345678/best/run/1", branch{"v": 15.2, "at": stamp}) // 아직 허락 전
	try(no, "p", "/classes/12345678/kids/1/ok", true)
	try("ok", "m", "/", branch{"admin/12345678/" + key + "/at": stamp, "classes/12345678/kids/1/ok": true})
	try("ok", "p", "/classes/12345678/best/run/1", branch{"v": 15.2, "at": stamp})
	try(no, "p", "/classes/12345678/best/run/1", branch{"v": 16.2, "at": stamp}) // 더 느린 기록
	try(no, "p", "/classes/12345678/best/chess/1", branch{"v": 16.2, "at": stamp})
	for _, p := range []string{"/", "/keys", "/keys/12345678", "/boss", "/admin/12345678", "/classes"} {
		try(no, "q", p, nil)
		try(no, "g", p, nil)
	}
	try("ok", "q", "/classes/12345678", nil)
	try("ok", "p", "/halls/12345678/1234/npc", 1.0)
	// 껐다 켜도 반과 기록이 남고, 방은 남지 않는다
	if err := s.save(); err != nil {
		t.Fatal(err)
	}
	b := &store{rules: s.rules, conns: map[*client]bool{}, file: s.file}
	if err := b.load(); err != nil {
		t.Fatal(err)
	}
	if at(b.root, split("classes/12345678/best/run/1/v")) != 15.2 || at(b.root, split("halls")) != nil {
		t.Error("기록이 남지 않음")
	}
	// 기록 파일이 깨지면 바로 앞 기록으로 켜진다
	s.dirty = true
	s.save()
	os.WriteFile(s.file, []byte("{깨짐"), 0o600)
	b = &store{rules: s.rules, conns: map[*client]bool{}, file: s.file}
	if err := b.load(); err != nil || at(b.root, split("classes/12345678/made")) == nil {
		t.Error("앞 기록을 못 살림", err)
	}
}
func TestLeaving(t *testing.T) {
	s, c := fresh(t)
	s.root = put(s.root, split("classes/12345678/made"), 1.0)
	me := branch{"n": "별이", "l": "010", "at": 1.0, "w": false, "d": 0.0}
	s.do(c, "o", "/halls/12345678/1234/players/abcdefgh", nil, nil)
	if got, _ := s.do(c, "p", "/halls/12345678/1234/players/abcdefgh", me, nil); got != "ok" {
		t.Fatal(got)
	}
	for _, l := range c.later {
		s.write(l.merge, split(l.path), l.val)
	}
	if at(s.root, split("halls/12345678/1234")) != nil {
		t.Error("나간 아이가 방에 남음")
	}
}
