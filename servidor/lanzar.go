//go:build !android

package main

import (
	"os"
	"os/exec"
)

func comandoDe(ruta string, args ...string) *exec.Cmd { return exec.Command(ruta, args...) }

func miRuta() (string, error) { return os.Executable() }
