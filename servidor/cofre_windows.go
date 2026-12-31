package main

import (
	"errors"
	"os"
	"strconv"
	"unsafe"

	"golang.org/x/sys/windows"
)

/* DPAPI: Windows cierra el código con la cuenta de la persona. En otro PC, o con otra cuenta, no abre */

func sistemaActual() string { return "windows" }

var entropiaCofre = []byte("alo cofre 1")

func blob(b []byte) *windows.DataBlob {
	if len(b) == 0 {
		return &windows.DataBlob{}
	}
	return &windows.DataBlob{Size: uint32(len(b)), Data: &b[0]}
}

func deBlob(d *windows.DataBlob) []byte {
	b := append([]byte{}, unsafe.Slice(d.Data, d.Size)...)
	_, _ = windows.LocalFree(windows.Handle(unsafe.Pointer(d.Data)))
	return b
}

func cerrarConElSistema(b []byte) ([]byte, string, error) {
	var out windows.DataBlob
	if err := windows.CryptProtectData(blob(b), nil, blob(entropiaCofre), 0, nil, windows.CRYPTPROTECT_UI_FORBIDDEN, &out); err != nil {
		return nil, "", err
	}
	return deBlob(&out), "windows", nil
}

func abrirDelSistema(como string, b []byte) ([]byte, error) {
	switch como {
	case "equipo":
		return b, nil
	case "windows":
		var out windows.DataBlob
		if err := windows.CryptUnprotectData(blob(b), nil, blob(entropiaCofre), 0, nil, windows.CRYPTPROTECT_UI_FORBIDDEN, &out); err != nil {
			return nil, err
		}
		return deBlob(&out), nil
	}
	return nil, errors.New("la llave la guarda otro sistema (" + como + ")")
}

var ponerPrioridad = windows.NewLazySystemDLL("kernel32.dll").NewProc("SetThreadPriority")

/* el «modo de fondo» de Windows (THREAD_MODE_BACKGROUND_BEGIN): lee y escribe el disco solo cuando nadie más lo está usando */
func bajarPrioridad() { _, _, _ = ponerPrioridad.Call(uintptr(windows.CurrentThread()), 0x00010000) }

/* un nombre para «el mismo archivo»: dos nombres con enlace duro dan lo mismo */
func idArchivo(ruta string) string {
	f, err := os.Open(ruta)
	if err != nil {
		return ""
	}
	defer f.Close()
	var i windows.ByHandleFileInformation
	if windows.GetFileInformationByHandle(windows.Handle(f.Fd()), &i) != nil {
		return ""
	}
	return strconv.FormatUint(uint64(i.VolumeSerialNumber), 36) + "." + strconv.FormatUint(uint64(i.FileIndexHigh)<<32|uint64(i.FileIndexLow), 36)
}
