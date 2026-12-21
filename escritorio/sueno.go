// Aló!.exe · sueno.go — que el PC no se suspenda mientras Aló! está abierto (0.8).
//
// Si el PC del servidor se duerme, se cortan WhatsApp, Instagram y los celus. Mientras Aló! corre (también en la bandeja) se
// le pide a Windows que no se suspenda SOLO, y nada más si está enchufado: a pila manda la batería. La pantalla sí se apaga,
// y si tú lo suspendes o cierras la tapa, se suspende igual. Se apaga en Opciones ▸ Ventana de Aló!.
package main

import (
	"runtime"
	"time"
	"unsafe"
)

var (
	pSetThreadExecutionState = kernel32.NewProc("SetThreadExecutionState")
	pGetSystemPowerStatus    = kernel32.NewProc("GetSystemPowerStatus")
)

const (
	esContinuo = 0x80000000
	esSistema  = 0x00000001
)

func enchufado() bool {
	var e struct {
		AC, Bateria, Porcentaje, Sistema byte
		Vida, VidaTotal                  uint32
	}
	r, _, _ := pGetSystemPowerStatus.Call(uintptr(unsafe.Pointer(&e)))
	return r != 0 && e.AC == 1
}

func cuidarSueno() {
	runtime.LockOSThread() // el pedido a Windows vive mientras viva este hilo
	antes := false
	for {
		if quiero := !config().Duerme && enchufado(); quiero != antes {
			antes = quiero
			f := uintptr(esContinuo)
			if quiero {
				f |= esSistema
			}
			_, _, _ = pSetThreadExecutionState.Call(f)
		}
		time.Sleep(20 * time.Second)
	}
}
