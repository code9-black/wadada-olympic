package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"unicode/utf16"
)

// 공개판의 database.rules.json을 그대로 읽어 같은 규칙으로 지킨다.
// 규칙에 모르는 말이 나오면 켤 때 바로 멈춘다(몰래 허락하지 않는다).
type rule struct {
	read, write, valid expr
	kids               map[string]*rule
	name               string // $로 시작하는 자리의 이름
	any                *rule
}
type snap struct {
	root any
	path []string
}
type scope struct {
	root, data, next snap
	now              float64
	vars             map[string]string
}
type expr func(*scope) any

var errRule = errors.New("rule")

func parseRules(raw []byte) (*rule, error) {
	var file struct {
		Rules map[string]any `json:"rules"`
	}
	if err := json.Unmarshal(raw, &file); err != nil {
		return nil, err
	}
	return buildRule(file.Rules)
}
func buildRule(m map[string]any) (*rule, error) {
	r := &rule{kids: map[string]*rule{}}
	for k, v := range m {
		if strings.HasPrefix(k, ".") {
			e, err := compile(v)
			if err != nil {
				return nil, fmt.Errorf("%s: %w", k, err)
			}
			switch k {
			case ".read":
				r.read = e
			case ".write":
				r.write = e
			case ".validate":
				r.valid = e
			case ".indexOn":
			default:
				return nil, fmt.Errorf("모르는 규칙 %s", k)
			}
			continue
		}
		sub, ok := v.(map[string]any)
		if !ok {
			return nil, fmt.Errorf("%s: 규칙이 아님", k)
		}
		c, err := buildRule(sub)
		if err != nil {
			return nil, fmt.Errorf("%s: %w", k, err)
		}
		if strings.HasPrefix(k, "$") {
			c.name, r.any = k, c
		} else {
			r.kids[k] = c
		}
	}
	return r, nil
}

func yes(e expr, s *scope) (ok bool) {
	defer func() {
		if x := recover(); x != nil {
			if x != errRule {
				panic(x)
			}
			ok = false
		}
	}()
	return e(s) == true
}
func (r *rule) step(k string, vars map[string]string) (*rule, map[string]string) {
	if c := r.kids[k]; c != nil {
		return c, vars
	}
	if r.any == nil {
		return nil, vars
	}
	more := map[string]string{r.any.name: k}
	for a, b := range vars {
		more[a] = b
	}
	return r.any, more
}
func newScope(old, next any, path []string, now float64, vars map[string]string) *scope {
	return &scope{snap{old, nil}, snap{old, path}, snap{next, path}, now, vars}
}

func (r *rule) mayRead(root any, path []string, now float64) bool {
	vars := map[string]string{}
	for i := 0; ; i++ {
		if r.read != nil && yes(r.read, newScope(root, root, path[:i], now, vars)) {
			return true
		}
		if i == len(path) {
			return false
		}
		if r, vars = r.step(path[i], vars); r == nil {
			return false
		}
	}
}

// mayWrite: 위에서부터 한 곳이라도 허락하면 쓸 수 있고, 새 값은 지나는 자리와 그 아래의 검사를 모두 지나야 한다.
func (r *rule) mayWrite(old, next any, path []string, now float64) bool {
	vars, granted := map[string]string{}, false
	for i := 0; ; i++ {
		s := newScope(old, next, path[:i], now, vars)
		if !granted && r.write != nil {
			granted = yes(r.write, s)
		}
		if i == len(path) {
			return granted && r.check(old, next, path, now, vars)
		}
		if r.valid != nil && at(next, path[:i]) != nil && !yes(r.valid, s) {
			return false
		}
		if r, vars = r.step(path[i], vars); r == nil {
			return granted
		}
	}
}
func (r *rule) check(old, next any, path []string, now float64, vars map[string]string) bool {
	v := at(next, path)
	if v == nil {
		return true
	}
	if r.valid != nil && !yes(r.valid, newScope(old, next, path, now, vars)) {
		return false
	}
	m, _ := v.(branch)
	for k := range m {
		c, more := r.step(k, vars)
		if c != nil && !c.check(old, next, append(path[:len(path):len(path)], k), now, more) {
			return false
		}
	}
	return true
}

/* ----- 규칙의 짧은 식 ----- */

var tokens = regexp.MustCompile(`^\s*(?:('(?:[^'\\]|\\.)*')|(\d+(?:\.\d+)?)|(\$?[A-Za-z_]\w*)|(===|!==|==|!=|<=|>=|&&|\|\||[-+*!<>().,\[\]?:/]))`)

type parser struct {
	src string
	tok string
	err error
}

func compile(v any) (expr, error) {
	if b, ok := v.(bool); ok {
		return func(*scope) any { return b }, nil
	}
	s, ok := v.(string)
	if !ok {
		return func(*scope) any { return nil }, nil
	}
	p := &parser{src: s}
	p.next()
	e := p.choice()
	if p.err == nil && p.tok != "" {
		p.fail()
	}
	return e, p.err
}
func (p *parser) fail() {
	if p.err == nil {
		p.err = fmt.Errorf("규칙을 읽지 못함: %q 앞, %q", p.tok, p.src)
	}
	p.tok, p.src = "", ""
}
func (p *parser) next() {
	if strings.TrimSpace(p.src) == "" {
		p.tok = ""
		return
	}
	m := tokens.FindString(p.src)
	if m == "" {
		p.fail()
		return
	}
	p.src = p.src[len(m):]
	p.tok = strings.TrimSpace(m)
}
func (p *parser) want(t string) {
	if p.tok != t {
		p.fail()
		return
	}
	p.next()
}

var levels = [][]string{{"||"}, {"&&"}, {"===", "!==", "==", "!="}, {"<", ">", "<=", ">="}, {"+", "-"}}

func (p *parser) choice() expr {
	c := p.binary(0)
	if p.err != nil || p.tok != "?" {
		return c
	}
	p.next()
	a := p.choice()
	p.want(":")
	b := p.choice()
	return func(s *scope) any {
		if truth(c(s)) {
			return a(s)
		}
		return b(s)
	}
}
func (p *parser) binary(l int) expr {
	if l == len(levels) {
		return p.unary()
	}
	a := p.binary(l + 1)
	for p.err == nil {
		op := ""
		for _, o := range levels[l] {
			if o == p.tok {
				op = o
			}
		}
		if op == "" {
			break
		}
		p.next()
		a = join(op, a, p.binary(l+1))
	}
	return a
}
func truth(v any) bool {
	b, ok := v.(bool)
	if !ok {
		panic(errRule)
	}
	return b
}
func join(op string, a, b expr) expr {
	switch op {
	case "||":
		return func(s *scope) any { return truth(a(s)) || truth(b(s)) }
	case "&&":
		return func(s *scope) any { return truth(a(s)) && truth(b(s)) }
	case "===", "==":
		return func(s *scope) any { return a(s) == b(s) }
	case "!==", "!=":
		return func(s *scope) any { return a(s) != b(s) }
	}
	return func(s *scope) any {
		x, y := a(s), b(s)
		if m, ok := x.(float64); ok {
			if n, ok := y.(float64); ok {
				switch op {
				case "+":
					return m + n
				case "-":
					return m - n
				case "<":
					return m < n
				case ">":
					return m > n
				case "<=":
					return m <= n
				}
				return m >= n
			}
		}
		m, ok1 := x.(string)
		n, ok2 := y.(string)
		if op == "+" && (ok1 || ok2) {
			return word(x) + word(y)
		}
		if ok1 && ok2 {
			switch op {
			case "<":
				return m < n
			case ">":
				return m > n
			case "<=":
				return m <= n
			case ">=":
				return m >= n
			}
		}
		panic(errRule)
	}
}
func word(v any) string {
	switch x := v.(type) {
	case string:
		return x
	case float64:
		return strconv.FormatFloat(x, 'f', -1, 64)
	case bool:
		return strconv.FormatBool(x)
	case nil:
		return "null"
	}
	panic(errRule)
}
func (p *parser) unary() expr {
	if p.tok == "!" {
		p.next()
		e := p.unary()
		return func(s *scope) any { return !truth(e(s)) }
	}
	return p.postfix(p.primary())
}
func (p *parser) primary() expr {
	t := p.tok
	switch {
	case t == "(":
		p.next()
		e := p.choice()
		p.want(")")
		return e
	case strings.HasPrefix(t, "'"):
		p.next()
		s := strings.ReplaceAll(t[1:len(t)-1], `\'`, `'`)
		return func(*scope) any { return s }
	case t != "" && t[0] >= '0' && t[0] <= '9':
		p.next()
		n, _ := strconv.ParseFloat(t, 64)
		return func(*scope) any { return n }
	case strings.HasPrefix(t, "$"):
		p.next()
		return func(s *scope) any {
			v, ok := s.vars[t]
			if !ok {
				panic(errRule)
			}
			return v
		}
	}
	var e expr
	switch t {
	case "root":
		e = func(s *scope) any { return s.root }
	case "data":
		e = func(s *scope) any { return s.data }
	case "newData":
		e = func(s *scope) any { return s.next }
	case "now":
		e = func(s *scope) any { return s.now }
	case "true", "false":
		e = func(*scope) any { return t == "true" }
	case "null":
		e = func(*scope) any { return nil }
	default:
		p.fail()
		return nil
	}
	p.next()
	return e
}
func (p *parser) postfix(e expr) expr {
	for p.err == nil && p.tok == "." {
		p.next()
		name, on := p.tok, e
		p.next()
		if name == "length" {
			e = func(s *scope) any {
				t, ok := on(s).(string)
				if !ok {
					panic(errRule)
				}
				return float64(len(utf16.Encode([]rune(t))))
			}
			continue
		}
		if name == "matches" { // /식/ 은 낱말로 자르지 않고 통째로 읽는다
			if p.tok != "(" {
				p.fail()
				return nil
			}
			m := regexp.MustCompile(`^\s*/((?:[^/\\]|\\.)+)/\)`).FindStringSubmatch(p.src)
			if m == nil {
				p.fail()
				return nil
			}
			re, err := regexp.Compile(m[1])
			if err != nil {
				p.fail()
				return nil
			}
			p.src = p.src[len(m[0]):]
			p.next()
			e = func(s *scope) any {
				t, ok := on(s).(string)
				if !ok {
					panic(errRule)
				}
				return re.MatchString(t)
			}
			continue
		}
		p.want("(")
		var args []expr
		list := p.tok == "["
		if list {
			p.next()
		}
		for p.err == nil && p.tok != ")" && p.tok != "]" {
			args = append(args, p.choice())
			if p.tok != "," {
				break
			}
			p.next()
		}
		if list {
			p.want("]")
		}
		p.want(")")
		if p.err != nil {
			return nil
		}
		e = p.method(name, on, args)
	}
	return e
}
func (p *parser) method(name string, on expr, args []expr) expr {
	need := map[string]int{"child": 1, "val": 0, "exists": 0, "parent": 0, "isString": 0, "isNumber": 0, "isBoolean": 0}
	if n, ok := need[name]; (!ok || n != len(args)) && name != "hasChildren" {
		p.fail()
		return nil
	}
	return func(s *scope) any {
		d, ok := on(s).(snap)
		if !ok {
			panic(errRule)
		}
		v := at(d.root, d.path)
		switch name {
		case "child":
			k, ok := args[0](s).(string)
			if !ok {
				panic(errRule)
			}
			return snap{d.root, append(d.path[:len(d.path):len(d.path)], split(k)...)}
		case "parent":
			if len(d.path) == 0 {
				panic(errRule)
			}
			return snap{d.root, d.path[:len(d.path)-1]}
		case "val":
			if m, ok := v.(branch); ok {
				return &m
			}
			return v
		case "exists":
			return v != nil
		case "isString":
			_, ok := v.(string)
			return ok
		case "isNumber":
			_, ok := v.(float64)
			return ok
		case "isBoolean":
			_, ok := v.(bool)
			return ok
		}
		m, ok := v.(branch) // hasChildren
		for _, a := range args {
			k, _ := a(s).(string)
			if m[k] == nil {
				return false
			}
		}
		return ok
	}
}
