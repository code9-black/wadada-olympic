package main

import (
	"os"
	"os/exec"
	"runtime"
	"syscall"
)

// 창의 X를 누르면 SIGTERM이 온다. 그때 마지막 기록을 남긴다.
var stopSignals = []os.Signal{os.Interrupt, syscall.SIGTERM}

func openThing(what string) { exec.Command("rundll32", "url.dll,FileProtocolHandler", what).Start() }

// 윈도우의 "앱 허용" 화면만 열어 준다. 방화벽을 프로그램이 몰래 바꾸지 않는다.
func openFirewall() {
	exec.Command("control.exe", "/name", "Microsoft.WindowsFirewall", "/page", "pageConfigureApps").Start()
}

// 게임이 켜진 동안 PC가 잠들지 않게 한다. 화면은 꺼져도 된다.
func stayAwake() {
	go func() {
		runtime.LockOSThread()
		const continuous, system = 0x80000000, 0x1
		syscall.NewLazyDLL("kernel32.dll").NewProc("SetThreadExecutionState").Call(continuous | system)
		select {}
	}()
}
