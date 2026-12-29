package main

import (
	"strconv"
	"strings"
)

// 데이터는 한 번 만들면 고치지 않는 나무다. 바꿀 때는 지나는 가지만 새로 만든다.
type branch = map[string]any

func split(p string) []string {
	return strings.FieldsFunc(p, func(r rune) bool { return r == '/' })
}

func at(v any, path []string) any {
	for _, k := range path {
		m, ok := v.(branch)
		if !ok {
			return nil
		}
		v = m[k]
	}
	return v
}

// put은 path에 val을 넣은 새 나무를 돌려준다. 빈 가지는 없앤다.
func put(v any, path []string, val any) any {
	if len(path) == 0 {
		return val
	}
	old, _ := v.(branch)
	kid := put(old[path[0]], path[1:], val)
	next := make(branch, len(old)+1)
	for k, x := range old {
		next[k] = x
	}
	if kid == nil {
		delete(next, path[0])
	} else {
		next[path[0]] = kid
	}
	if len(next) == 0 {
		return nil
	}
	return next
}

// clean은 받은 값을 다듬는다: 서버 시각을 채우고, 배열을 가지로 바꾸고, 빈 것을 없앤다.
func clean(v any, now float64) any {
	out := branch{}
	switch x := v.(type) {
	case branch:
		if sv, ok := x[".sv"]; ok {
			if sv == "timestamp" {
				return now
			}
			return nil
		}
		if inner, ok := x[".value"]; ok {
			return clean(inner, now)
		}
		for k, c := range x {
			if c = clean(c, now); c != nil && k != ".priority" {
				out[k] = c
			}
		}
	case []any:
		for i, c := range x {
			if c = clean(c, now); c != nil {
				out[strconv.Itoa(i)] = c
			}
		}
	default:
		return v
	}
	if len(out) == 0 {
		return nil
	}
	return out
}

func startsWith(path, head []string) bool {
	if len(path) < len(head) {
		return false
	}
	for i, k := range head {
		if path[i] != k {
			return false
		}
	}
	return true
}

// shared는 여러 자리를 모두 품는 가장 가까운 자리다.
func shared(paths [][]string) []string {
	head := paths[0]
	for _, p := range paths[1:] {
		n := 0
		for n < len(head) && n < len(p) && head[n] == p[n] {
			n++
		}
		head = head[:n]
	}
	return head
}
