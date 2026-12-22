package main

import "golang.org/x/sys/windows"

/* cuánto queda libre y cuánto mide el disco donde está esa carpeta */
func espacio(ruta string) (libre, total uint64) {
	p, err := windows.UTF16PtrFromString(ruta)
	if err != nil {
		return 0, 0
	}
	var todoLibre uint64
	if windows.GetDiskFreeSpaceEx(p, &libre, &total, &todoLibre) != nil {
		return 0, 0
	}
	return libre, total
}
