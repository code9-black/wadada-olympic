//go:build !windows

package main

import (
	"os"
	"os/exec"
	"syscall"
)

var stopSignals = []os.Signal{os.Interrupt, syscall.SIGTERM}

func openThing(what string) { exec.Command("xdg-open", what).Start() }
func openFirewall()         {}
func stayAwake()            {}
