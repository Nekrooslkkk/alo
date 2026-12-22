//go:build !windows

package main

import "syscall"

/* cuánto queda libre y cuánto mide el disco donde está esa carpeta */
func espacio(ruta string) (libre, total uint64) {
	var e syscall.Statfs_t
	if syscall.Statfs(ruta, &e) != nil {
		return 0, 0
	}
	return e.Bavail * uint64(e.Bsize), e.Blocks * uint64(e.Bsize)
}
