//go:build linux

package main

import (
	"os/exec"
	"syscall"
	"time"
)

/* en Linux: si el servidor muere, el puente recibe SIGTERM */
func prepararHijo(cmd *exec.Cmd) {
	cmd.SysProcAttr = &syscall.SysProcAttr{Pdeathsig: syscall.SIGTERM}
}

func atarAlServidor(cmd *exec.Cmd) {}

func detenerHijo(cmd *exec.Cmd) {
	if cmd.Process == nil {
		return
	}
	_ = cmd.Process.Signal(syscall.SIGTERM)
	go func(p *exec.Cmd) {
		time.Sleep(8 * time.Second)
		_ = p.Process.Kill()
	}(cmd)
}

func esconderConsola() bool { return false }

func sinVentanaNueva(cmd *exec.Cmd) {}

func consolaParaComandos() {}
