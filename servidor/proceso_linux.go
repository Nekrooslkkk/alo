//go:build linux && !android

package main

import (
	"os"
	"os/exec"
	"strconv"
	"strings"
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

func procesosVivos() []procesoVivo {
	l := []procesoVivo{}
	ds, _ := os.ReadDir("/proc")
	for _, d := range ds {
		pid, err := strconv.Atoi(d.Name())
		if err != nil {
			continue
		}
		ruta, err := os.Readlink("/proc/" + d.Name() + "/exe")
		if err != nil {
			continue
		}
		cwd, _ := os.Readlink("/proc/" + d.Name() + "/cwd")
		l = append(l, procesoVivo{pid, strings.TrimSuffix(ruta, " (deleted)"), cwd})
	}
	return l
}

func matarProceso(pid int) { _ = syscall.Kill(pid, syscall.SIGKILL) }
