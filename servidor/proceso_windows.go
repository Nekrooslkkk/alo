//go:build windows

package main

import (
	"os"
	"os/exec"
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows"
)

/* los puentes corren escondidos (sin ventana negra) y amarrados al servidor: si el servidor se cierra, se cierran */
var trabajo windows.Handle

func init() {
	h, err := windows.CreateJobObject(nil, nil)
	if err != nil {
		return
	}
	info := windows.JOBOBJECT_EXTENDED_LIMIT_INFORMATION{}
	info.BasicLimitInformation.LimitFlags = windows.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
	if _, err := windows.SetInformationJobObject(h, windows.JobObjectExtendedLimitInformation,
		uintptr(unsafe.Pointer(&info)), uint32(unsafe.Sizeof(info))); err != nil {
		windows.CloseHandle(h)
		return
	}
	trabajo = h
}

func prepararHijo(cmd *exec.Cmd) {
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000} // CREATE_NO_WINDOW
}

func atarAlServidor(cmd *exec.Cmd) {
	if trabajo == 0 || cmd.Process == nil {
		return
	}
	h, err := windows.OpenProcess(windows.PROCESS_SET_QUOTA|windows.PROCESS_TERMINATE, false, uint32(cmd.Process.Pid))
	if err != nil {
		return
	}
	defer windows.CloseHandle(h)
	_ = windows.AssignProcessToJobObject(trabajo, h)
}

func detenerHijo(cmd *exec.Cmd) {
	if cmd.Process != nil {
		_ = cmd.Process.Kill()
	}
}

var (
	kernel32          = windows.NewLazySystemDLL("kernel32.dll")
	pGetConsoleWindow = kernel32.NewProc("GetConsoleWindow")
	pGetConsoleProcs  = kernel32.NewProc("GetConsoleProcessList")
	pShowWindow       = windows.NewLazySystemDLL("user32.dll").NewProc("ShowWindow")
)

func ventanaConsola() uintptr {
	h, _, _ := pGetConsoleWindow.Call()
	return h
}

/*
esconderConsola: si la ventana negra es solo del servidor (lo abrió un acceso directo, el inicio de Windows o un
doble clic), se esconde: todo queda en servidor.log y se maneja desde Aló!. Si lo corriste desde una consola
tuya (cmd, los .cmd del menú Inicio), se queda visible. Devuelve true si la escondió.
*/
func esconderConsola() bool {
	h := ventanaConsola()
	if h == 0 {
		return false
	}
	var ids [4]uint32
	n, _, _ := pGetConsoleProcs.Call(uintptr(unsafe.Pointer(&ids[0])), uintptr(len(ids)))
	if n != 1 {
		return false
	}
	pShowWindow.Call(h, 0) // SW_HIDE
	return true
}

/*
el servidor nuevo (cuando se actualiza solo) no puede abrir una ventana negra: si este no tiene consola (lo
encendió Aló! escondido), el hijo tampoco; si tiene una (visible o escondida), la comparten.
*/
func sinVentanaNueva(cmd *exec.Cmd) {
	if ventanaConsola() == 0 {
		cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000} // CREATE_NO_WINDOW
	}
}

var (
	pAttachConsole = kernel32.NewProc("AttachConsole")
	pAllocConsole  = kernel32.NewProc("AllocConsole")
)

/*
desde 0.7.4 AloServidor.exe es una app SIN ventana (se arma con -H=windowsgui): así nunca aparece una consola ni
Windows Terminal. Los comandos sueltos (-ver-codigo, -usuarios, -cambiar-clave…, los que usan los .cmd del menú
Inicio) se pegan a la consola desde donde se corrieron, o abren una propia.
*/
func consolaParaComandos() {
	if r, _, _ := pAttachConsole.Call(uintptr(^uint32(0))); r == 0 { // ATTACH_PARENT_PROCESS
		_, _, _ = pAllocConsole.Call()
	}
	if f, err := os.OpenFile("CONOUT$", os.O_WRONLY, 0); err == nil {
		os.Stdout, os.Stderr = f, f
	}
	if f, err := os.OpenFile("CONIN$", os.O_RDONLY, 0); err == nil {
		os.Stdin = f
	}
}

/* los programas abiertos, con la ruta completa de cada uno (la de los que Windows deja ver) */
func procesosVivos() []procesoVivo {
	h, err := windows.CreateToolhelp32Snapshot(windows.TH32CS_SNAPPROCESS, 0)
	if err != nil {
		return nil
	}
	defer windows.CloseHandle(h)
	l := []procesoVivo{}
	e := windows.ProcessEntry32{Size: uint32(unsafe.Sizeof(windows.ProcessEntry32{}))}
	for err = windows.Process32First(h, &e); err == nil; err = windows.Process32Next(h, &e) {
		nombre := windows.UTF16ToString(e.ExeFile[:])
		p := procesoVivo{pid: int(e.ProcessID), ruta: nombre}
		if ph, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, e.ProcessID); err == nil {
			b := make([]uint16, 1024)
			n := uint32(len(b))
			if windows.QueryFullProcessImageName(ph, 0, &b[0], &n) == nil {
				p.ruta = windows.UTF16ToString(b[:n])
			}
			windows.CloseHandle(ph)
		}
		l = append(l, p)
	}
	return l
}

func matarProceso(pid int) {
	h, err := windows.OpenProcess(windows.PROCESS_TERMINATE, false, uint32(pid))
	if err != nil {
		return
	}
	defer windows.CloseHandle(h)
	_ = windows.TerminateProcess(h, 1)
}
