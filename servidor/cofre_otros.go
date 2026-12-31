//go:build !windows

package main

import (
	"errors"
	"os"
	"strconv"
	"syscall"
)

/*
en el celu el código queda en un archivo que solo puede leer Aló!: Android separa a cada app y cifra el teléfono entero.

	Se pensó en atarlo al chip de seguridad (AndroidKeyStore) y se descartó: si el chip pierde la llave tras una actualización del sistema, la persona
	queda afuera de sus propios chats, y lo que se gana es poco.
*/
func sistemaActual() string { return "equipo" }

func cerrarConElSistema(b []byte) ([]byte, string, error) { return b, "equipo", nil }

func abrirDelSistema(como string, b []byte) ([]byte, error) {
	if como != "equipo" {
		return nil, errors.New("la llave la guarda otro sistema (" + como + ")")
	}
	return b, nil
}

/* en Linux y Android vale para este hilo, no para todo el servidor */
func bajarPrioridad() { _ = syscall.Setpriority(syscall.PRIO_PROCESS, 0, 15) }

/* un nombre para «el mismo archivo»: dos nombres con enlace duro dan lo mismo */
func idArchivo(ruta string) string {
	i, err := os.Stat(ruta)
	if err != nil {
		return ""
	}
	if s, ok := i.Sys().(*syscall.Stat_t); ok {
		return strconv.FormatUint(uint64(s.Dev), 36) + "." + strconv.FormatUint(uint64(s.Ino), 36)
	}
	return ""
}
