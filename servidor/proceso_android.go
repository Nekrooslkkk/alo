//go:build android

// Servidor de Aló! · proceso_android.go — el servidor adentro del celu (0.9): lo enciende la APK (Motor.java).
//
// Android 10+ no deja correr un programa bajado directamente, pero sí cargarlo con el cargador del sistema
// (/system/bin/linker64 programa …), que es como Android corre los suyos. Así los puentes se bajan y actualizan igual que
// en el PC, sin una APK de 60 MB.
package main

import (
	"os"
	"os/exec"
	"strconv"
	"strings"
	"syscall"
	"time"
)

const cargador = "/system/bin/linker64"

func comandoDe(ruta string, args ...string) *exec.Cmd {
	if api, _ := strconv.Atoi(os.Getenv("ALO_API")); api > 0 && api < 29 {
		return exec.Command(ruta, args...)
	}
	return exec.Command(cargador, append([]string{ruta}, args...)...)
}

/* os.Executable diría «linker64»: el programa de verdad es el primer argumento */
func miRuta() (string, error) { return os.Args[0], nil }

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

/* cada app de Android ve solo sus propios procesos */
func procesosVivos() []procesoVivo {
	l := []procesoVivo{}
	ds, _ := os.ReadDir("/proc")
	for _, d := range ds {
		pid, err := strconv.Atoi(d.Name())
		if err != nil {
			continue
		}
		b, err := os.ReadFile("/proc/" + d.Name() + "/cmdline")
		if err != nil {
			continue
		}
		partes := strings.Split(string(b), "\x00")
		ruta := partes[0]
		if ruta == cargador && len(partes) > 1 {
			ruta = partes[1]
		}
		cwd, _ := os.Readlink("/proc/" + d.Name() + "/cwd")
		l = append(l, procesoVivo{pid, ruta, cwd})
	}
	return l
}

func matarProceso(pid int) { _ = syscall.Kill(pid, syscall.SIGKILL) }
