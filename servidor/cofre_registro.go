// Servidor de Aló! · cofre_registro.go — los mensajes, cifrados y comprimidos (0.9.14).
//
// registro.alo es de solo agregar, igual que antes. Parte con «ALOREG1\n» y 16 bytes al azar (el nombre de este archivo), y después van cuadros:
//
//	marca (2) · tipo (1) · largo (4) · número (8) · nonce (12) · lo cifrado, con su sello de 16
//
// tipo 1: renglones de JSON tal cual (cada cambio nuevo, apenas llega) · tipo 2: renglones comprimidos (bloques de hasta 1 MB, cuando se ordena).
// El sello cubre también el nombre del archivo y el número: un cuadro no se puede cambiar de lugar ni traer de otro archivo.
// Si se cortó la luz a mitad de un cuadro, se pierde solo ese. Si se daña un pedazo del medio, se busca el cuadro siguiente que sí abra.
package main

import (
	"bufio"
	"bytes"
	"compress/flate"
	"crypto/cipher"
	"crypto/rand"
	"encoding/binary"
	"errors"
	"io"
	"log"
	"os"
	"runtime"
	"sync"
	"time"
)

const (
	magiaReg   = "ALOREG1\n"
	cabReg     = 8 + 16
	cabCuadro  = 2 + 1 + 4 + 8 + 12
	suelto     = 1
	comprimido = 2
	topeCuadro = 64 << 20
	bloqueReg  = 1 << 20 // de a cuánto se comprime
)

var marcaCuadro = []byte{0xA1, 0x0E}

func aadCuadro(id, cab []byte) []byte { return append(append(make([]byte, 0, 32), id...), cab[:15]...) }

func ponerCuadro(g cipher.AEAD, id []byte, num uint64, tipo byte, claro []byte) []byte {
	b := make([]byte, cabCuadro, cabCuadro+len(claro)+16)
	copy(b, marcaCuadro)
	b[2] = tipo
	binary.LittleEndian.PutUint32(b[3:], uint32(len(claro)+16))
	binary.LittleEndian.PutUint64(b[7:], num)
	_, _ = rand.Read(b[15:27])
	return g.Seal(b, b[15:27], claro, aadCuadro(id, b))
}

/* la cabecera de un cuadro, si tiene pinta de serlo */
func leerCab(b []byte) (tipo byte, largo int, num uint64, ok bool) {
	if len(b) < cabCuadro || b[0] != marcaCuadro[0] || b[1] != marcaCuadro[1] || (b[2] != suelto && b[2] != comprimido) {
		return
	}
	largo = int(binary.LittleEndian.Uint32(b[3:]))
	return b[2], largo, binary.LittleEndian.Uint64(b[7:]), largo >= 16 && largo <= topeCuadro
}

/* b: cabecera + lo cifrado. Devuelve los renglones */
func abrirCuadro(g cipher.AEAD, id, b []byte) ([]byte, error) {
	claro, err := g.Open(nil, b[15:27], b[cabCuadro:], aadCuadro(id, b))
	if err != nil || b[2] == suelto {
		return claro, err
	}
	r := flate.NewReader(bytes.NewReader(claro))
	return io.ReadAll(io.LimitReader(r, topeCuadro*8))
}

/* ================= escribir ================= */

/* el archivo, visto por quien escribe (en las pruebas, un disco que se llena) */
type archivoReg interface {
	io.WriterAt
	Truncate(int64) error
	Sync() error
	Close() error
}

type escritorReg struct {
	f   archivoReg
	g   cipher.AEAD
	id  []byte
	num uint64
	fin int64 // hasta dónde está bien
}

func (e *escritorReg) poner(tipo byte, claro []byte) error {
	b := ponerCuadro(e.g, e.id, e.num, tipo, claro)
	if _, err := e.f.WriteAt(b, e.fin); err != nil {
		_ = e.f.Truncate(e.fin) // quedó a medias (disco lleno): como si no hubiera pasado
		return err
	}
	e.fin += int64(len(b))
	e.num++
	return nil
}

/* uno o más renglones completos. Todo o nada */
func (e *escritorReg) Write(p []byte) (int, error) {
	if err := e.poner(suelto, p); err != nil {
		return 0, err
	}
	return len(p), nil
}

func (c *Cofre) nuevoRegistro(ruta string) (*escritorReg, error) {
	f, err := os.OpenFile(ruta, os.O_CREATE|os.O_TRUNC|os.O_RDWR, 0o600)
	if err != nil {
		return nil, err
	}
	cab := make([]byte, cabReg)
	copy(cab, magiaReg)
	_, _ = rand.Read(cab[8:])
	if _, err := f.WriteAt(cab, 0); err != nil {
		f.Close()
		return nil, err
	}
	return &escritorReg{f: f, g: gcm(c.kReg), id: cab[8:], fin: cabReg}, nil
}

/* ================= leer ================= */

type tandaReg struct {
	hecho   []any
	sueltos int64
	malos   int
	fin     int64  // hasta dónde llegan los cuadros buenos de esta tanda
	num     uint64 // el número que sigue
	buenos  int
	bytes   int64
}

/*
recorre los cuadros. trabaja recibe los renglones de cada uno, en varios hilos a la vez; da recibe lo que devolvió, en orden. avisa: los bytes

	leídos. Devuelve dónde termina lo bueno, qué número sigue, y cuánto hay sin comprimir
*/
func (c *Cofre) recorrerRegistro(ruta string, avisa func(int64), trabaja func([]byte) any, da func(any) error) (e escritorReg, sueltos int64, err error) {
	f, err := os.Open(ruta)
	if err != nil {
		return e, 0, err
	}
	defer f.Close()
	i, err := f.Stat()
	if err != nil {
		return e, 0, err
	}
	total := i.Size()
	cab := make([]byte, cabReg)
	if _, err := io.ReadFull(f, cab); err != nil || string(cab[:8]) != magiaReg {
		return e, 0, errors.New("registro.alo no es un registro de Aló!")
	}
	e.g, e.id, e.fin = gcm(c.kReg), cab[8:], cabReg
	hilos := max(1, runtime.NumCPU())
	cola, cupos := make(chan chan tandaReg, hilos*2), make(chan struct{}, hilos)
	parar := make(chan struct{})
	var una sync.Once
	cortar := func() { una.Do(func() { close(parar) }) }
	defer cortar()
	var falla error
	go func() {
		defer close(cola)
		r, en := bufio.NewReaderSize(f, 1<<20), int64(cabReg)
		tanda, pesa, fines := [][]byte{}, 0, []int64{}
		soltar := func() bool {
			if len(tanda) == 0 {
				return true
			}
			res, mia, fs := make(chan tandaReg, 1), tanda, fines
			tanda, pesa, fines = [][]byte{}, 0, []int64{}
			select {
			case cola <- res:
			case <-parar:
				return false
			}
			cupos <- struct{}{}
			go func() {
				defer func() { <-cupos }()
				t := tandaReg{}
				for k, b := range mia {
					t.bytes += int64(len(b))
					claro, err := abrirCuadro(e.g, e.id, b)
					if err != nil {
						t.malos++
						continue
					}
					_, _, num, _ := leerCab(b)
					if b[2] == suelto {
						t.sueltos += int64(len(claro))
					}
					t.hecho, t.fin, t.num, t.buenos = append(t.hecho, trabaja(claro)), fs[k], num+1, t.buenos+1
				}
				res <- t
			}()
			return true
		}
		for en < total {
			cb, err := r.Peek(cabCuadro)
			_, largo, _, ok := leerCab(cb)
			if err != nil || !ok || en+cabCuadro+int64(largo) > total {
				/* aquí no hay un cuadro: o quedó a medias al final, o se dañó un pedazo. Se busca el próximo que abra de verdad */
				sig, e2 := buscarCuadro(f, e.g, e.id, en+1, total)
				if e2 != nil {
					falla = e2
					break
				}
				if sig < 0 {
					break
				}
				log.Printf("registro: %d bytes dañados se saltaron", sig-en)
				if _, e2 := f.Seek(sig, io.SeekStart); e2 != nil {
					falla = e2
					break
				}
				r.Reset(f)
				en = sig
				continue
			}
			b := make([]byte, cabCuadro+largo)
			if _, err := io.ReadFull(r, b); err != nil {
				falla = err
				break
			}
			en += int64(len(b))
			tanda, pesa, fines = append(tanda, b), pesa+len(b), append(fines, en)
			if pesa >= 256<<10 && !soltar() {
				return
			}
		}
		soltar()
	}()
	malos := 0
	for res := range cola {
		t := <-res
		malos += t.malos
		if t.buenos > 0 {
			e.fin, e.num = t.fin, max(e.num, t.num)
		}
		if avisa != nil {
			avisa(t.bytes)
		}
		sueltos += t.sueltos
		for _, x := range t.hecho {
			if err := da(x); err != nil {
				return e, sueltos, err
			}
		}
	}
	if malos > 0 {
		log.Printf("ojo: %d pedazos dañados del registro se ignoraron", malos)
	}
	return e, sueltos, falla
}

/* desde «en», el primer lugar donde hay un cuadro que abre. -1: ninguno */
func buscarCuadro(f *os.File, g cipher.AEAD, id []byte, en, total int64) (int64, error) {
	const paso = 4 << 20
	b := make([]byte, paso+cabCuadro)
	for ; en < total; en += paso {
		n, err := f.ReadAt(b, en)
		if err != nil && err != io.EOF {
			return -1, err
		}
		for i := 0; i < min(n, paso); i++ {
			k := bytes.Index(b[i:n], marcaCuadro)
			if k < 0 {
				break
			}
			if i += k; i >= paso {
				break
			}
			if _, largo, _, ok := leerCab(b[i:n]); ok && en+int64(i)+cabCuadro+int64(largo) <= total {
				q := make([]byte, cabCuadro+largo)
				if _, err := f.ReadAt(q, en+int64(i)); err == nil {
					if _, err := abrirCuadro(g, id, q); err == nil {
						return en + int64(i), nil
					}
				}
			}
		}
	}
	return -1, nil
}

/* ¿esta llave abre estos mensajes? (basta con el primer cuadro) */
func (c *Cofre) probarRegistro(ruta string) error {
	f, err := os.Open(ruta)
	if err != nil {
		return err
	}
	defer f.Close()
	b := make([]byte, cabReg+cabCuadro)
	if _, err := io.ReadFull(f, b); err != nil || string(b[:8]) != magiaReg {
		return errors.New("no hay nada que abrir")
	}
	_, largo, _, ok := leerCab(b[cabReg:])
	if !ok {
		return errors.New("el primer cuadro está dañado")
	}
	q := make([]byte, cabCuadro+largo)
	if _, err := f.ReadAt(q, cabReg); err != nil {
		return err
	}
	_, err = abrirCuadro(gcm(c.kReg), b[8:cabReg], q)
	return err
}

/* abre registro.alo para seguir escribiendo donde terminó lo bueno. Lo que sobre después (un cuadro a medias) se guarda aparte y se corta */
func (e *escritorReg) seguir(ruta string) error {
	f, err := os.OpenFile(ruta, os.O_RDWR, 0o600)
	if err != nil {
		return err
	}
	i, err := f.Stat()
	if err != nil {
		f.Close()
		return err
	}
	if sobra := i.Size() - e.fin; sobra > 0 {
		log.Printf("registro: %d bytes a medias al final (¿se cortó la luz?) quedaron aparte", sobra)
		if sobra < 32<<20 {
			b := make([]byte, sobra)
			if _, err := f.ReadAt(b, e.fin); err == nil {
				_ = os.WriteFile(ruta+".cola-"+time.Now().Format("20060102-150405"), b, 0o600)
			}
		}
		if err := f.Truncate(e.fin); err != nil {
			f.Close()
			return err
		}
	}
	e.f = f
	return nil
}
