// Servidor de Aló! · juntar.go — un mp4 con el video y otro con el sonido → uno solo, sin convertir nada y sin programas aparte (0.9.12).
//
// Los dos vienen en cajitas de unos segundos (mp4 fragmentado). Se hace un solo índice con las dos pistas, y las cajitas se intercalan por tiempo.
package main

import (
	"cmp"
	"encoding/binary"
	"errors"
	"io"
	"os"
	"slices"
)

type cajaMP4 struct {
	tipo     string
	ini, fin int64
}

func cajasDe(r io.ReaderAt, a, z int64) ([]cajaMP4, error) {
	l, h := []cajaMP4{}, make([]byte, 16)
	for a+8 <= z {
		if _, err := r.ReadAt(h[:8], a); err != nil {
			return nil, err
		}
		n := int64(binary.BigEndian.Uint32(h))
		if n == 1 {
			if _, err := r.ReadAt(h, a); err != nil {
				return nil, err
			}
			n = int64(binary.BigEndian.Uint64(h[8:]))
		} else if n == 0 {
			n = z - a
		}
		if n < 8 || a+n > z {
			return nil, errors.New("mp4 cortado")
		}
		l = append(l, cajaMP4{string(h[4:8]), a, a + n})
		a += n
	}
	return l, nil
}

/* la primera caja de adentro, siguiendo un camino: moov ▸ trak ▸ mdia… */
func primeraCaja(b []byte, camino ...string) []byte {
	for _, t := range camino {
		var x []byte
		for i := 8; i+8 <= len(b); {
			n := int(binary.BigEndian.Uint32(b[i:]))
			if n < 8 || i+n > len(b) {
				break
			}
			if string(b[i+4:i+8]) == t {
				x = b[i : i+n : i+n]
				break
			}
			i += n
		}
		if x == nil {
			return nil
		}
		b = x
	}
	return b
}

type trozoMP4 struct {
	de     io.ReaderAt
	pista  uint32
	moof   cajaMP4
	fin    int64 // donde termina su mdat
	cuando float64
}

type pistaMP4 struct {
	f      *os.File
	moov   []byte
	escala float64
	cajas  []cajaMP4
}

func abrirPista(n string) (*pistaMP4, error) {
	f, err := os.Open(n)
	if err != nil {
		return nil, err
	}
	p := &pistaMP4{f: f}
	i, err := f.Stat()
	if err == nil {
		p.cajas, err = cajasDe(f, 0, i.Size())
	}
	for _, c := range p.cajas {
		if err == nil && c.tipo == "moov" && c.fin-c.ini < 64<<20 {
			p.moov = make([]byte, c.fin-c.ini)
			_, err = f.ReadAt(p.moov, c.ini)
		}
	}
	if h := primeraCaja(p.moov, "trak", "mdia", "mdhd"); err == nil && len(h) >= 32 {
		if p.escala = float64(binary.BigEndian.Uint32(h[20:])); h[8] == 1 {
			p.escala = float64(binary.BigEndian.Uint32(h[28:]))
		}
	}
	if err == nil && p.escala == 0 {
		err = errors.New("mp4 sin pista")
	}
	if err != nil {
		f.Close()
		return nil, err
	}
	return p, nil
}

func juntarMP4(video, audio, destino string) error {
	v, err := abrirPista(video)
	if err != nil {
		return err
	}
	defer v.f.Close()
	a, err := abrirPista(audio)
	if err != nil {
		return err
	}
	defer a.f.Close()
	/* el índice nuevo: el del video, con la pista del sonido agregada como la número 2 */
	trakV, trakA := primeraCaja(v.moov, "trak"), primeraCaja(a.moov, "trak")
	exV, exA, mv := primeraCaja(v.moov, "mvex", "trex"), primeraCaja(a.moov, "mvex", "trex"), primeraCaja(v.moov, "mvhd")
	tv, ta := primeraCaja(trakV, "tkhd"), primeraCaja(trakA, "tkhd")
	if len(exA) < 16 || len(exV) < 16 || len(mv) < 16 || len(tv) < 36 || len(ta) < 36 {
		return errors.New("mp4 raro")
	}
	for n, h := range [][]byte{tv, ta} {
		p := 20
		if h[8] == 1 {
			p = 28
		}
		binary.BigEndian.PutUint32(h[p:], uint32(n+1))
	}
	binary.BigEndian.PutUint32(exV[12:], 1)
	binary.BigEndian.PutUint32(exA[12:], 2)
	binary.BigEndian.PutUint32(mv[len(mv)-4:], 3)
	caja := func(t string, p ...[]byte) []byte {
		b := append([]byte{0, 0, 0, 0}, t...)
		for _, x := range p {
			b = append(b, x...)
		}
		binary.BigEndian.PutUint32(b, uint32(len(b)))
		return b
	}
	out, err := os.Create(destino)
	if err != nil {
		return err
	}
	defer out.Close()
	cab := append(caja("ftyp", []byte("isom\x00\x00\x02\x00isomiso6mp41dash")), caja("moov", mv, trakV, trakA, caja("mvex", exV, exA))...)
	if _, err = out.Write(cab); err != nil {
		return err
	}
	l := []trozoMP4{}
	for n, p := range []*pistaMP4{v, a} {
		for i, c := range p.cajas {
			if c.tipo != "moof" || i+1 >= len(p.cajas) || p.cajas[i+1].tipo != "mdat" {
				continue
			}
			m := make([]byte, c.fin-c.ini)
			if _, err := p.f.ReadAt(m, c.ini); err != nil {
				return err
			}
			t := 0.0
			if d := primeraCaja(m, "traf", "tfdt"); len(d) >= 20 && d[8] == 1 {
				t = float64(binary.BigEndian.Uint64(d[12:]))
			} else if len(d) >= 16 {
				t = float64(binary.BigEndian.Uint32(d[12:]))
			}
			l = append(l, trozoMP4{p.f, uint32(n + 1), c, p.cajas[i+1].fin, t / p.escala})
		}
	}
	if len(l) == 0 {
		return errors.New("mp4 vacío")
	}
	slices.SortStableFunc(l, func(x, y trozoMP4) int { return cmp.Compare(x.cuando, y.cuando) })
	pos := int64(len(cab))
	for i, x := range l {
		m := make([]byte, x.moof.fin-x.moof.ini)
		if _, err := x.de.ReadAt(m, x.moof.ini); err != nil {
			return err
		}
		h, t := primeraCaja(m, "mfhd"), primeraCaja(m, "traf", "tfhd")
		if len(h) < 16 || len(t) < 16 {
			return errors.New("mp4 raro")
		}
		binary.BigEndian.PutUint32(h[12:], uint32(i+1))
		binary.BigEndian.PutUint32(t[12:], x.pista)
		if t[11]&1 != 0 && len(t) >= 24 { // traía la posición en el archivo de antes: se pone la de ahora
			binary.BigEndian.PutUint64(t[16:], uint64(int64(binary.BigEndian.Uint64(t[16:]))-x.moof.ini+pos))
		}
		if _, err := out.Write(m); err != nil {
			return err
		}
		n, err := io.Copy(out, io.NewSectionReader(x.de, x.moof.fin, x.fin-x.moof.fin))
		if err != nil {
			return err
		}
		pos += int64(len(m)) + n
	}
	return nil
}
