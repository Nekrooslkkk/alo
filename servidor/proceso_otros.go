//go:build !linux && !windows

package main

import (
	"os/exec"
	"syscall"
)

func prepararHijo(cmd *exec.Cmd) {}

func atarAlServidor(cmd *exec.Cmd) {}

func detenerHijo(cmd *exec.Cmd) {
	if cmd.Process != nil {
		_ = cmd.Process.Signal(syscall.SIGTERM)
	}
}

func esconderConsola() bool { return false }

func sinVentanaNueva(cmd *exec.Cmd) {}

func consolaParaComandos() {}

func procesosVivos() []procesoVivo { return nil }

func matarProceso(pid int) { _ = syscall.Kill(pid, syscall.SIGKILL) }
