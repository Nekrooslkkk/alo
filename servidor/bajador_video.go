// Servidor de Aló! · bajador_video.go — los videos de YouTube en el reproductor de Aló!, sin anuncios (0.9.12, pedido de Vicente).
//
// El yt-dlp que el dueño activó en su PC (bajador.go) dice qué calidades hay y dónde está cada una; el reproductor (js/flujo.js) pide los pedazos, y este servidor
// los va a buscar. Las direcciones quedan amarradas a la IP que las pidió: por eso el video pasa por aquí, y así se ve igual en el celu y en el iPhone.
// Si YouTube dice que no (o que cree que eres un robot), NO se insiste: la app abre su reproductor oficial. Lo que viene con candado (DRM) no se toca.
//
//	GET /_alo/bajador/video/{id}         → {titulo, canal, seg, foto, videos: [{f, alto, fps, codecs, ritmo, bytes}], audio: {f, codecs, ritmo, bytes}}
//	GET /_alo/bajador/video/{id}/{f}     → el archivo de esa calidad, por pedazos (Range)
//	GET /_alo/bajador/guardar/{id}/{f}   → el video entero, con su sonido, en un solo mp4
package main

import (
	"bytes"
	"cmp"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"
)

type CalidadVideo struct {
	F      string `json:"f"`
	Alto   int    `json:"alto,omitempty"`
	Fps    int    `json:"fps,omitempty"`
	Codecs string `json:"codecs"`
	Ritmo  int    `json:"ritmo"`
	Bytes  int64  `json:"bytes,omitempty"`
	url    string
	cab    map[string]string
}

type VideoYt struct {
	Titulo string         `json:"titulo"`
	Canal  string         `json:"canal"`
	Seg    int            `json:"seg"`
	Foto   string         `json:"foto"`
	Videos []CalidadVideo `json:"videos"`
	Audio  *CalidadVideo  `json:"audio"`
	hasta  time.Time
}

type cajonVideos struct {
	mu  sync.Mutex
	l   map[string]*VideoYt
	van map[string]*sync.Mutex
}

var (
	errRobot       = errors.New("YouTube está dudando si eres una persona y pide esperar")
	reFormato      = regexp.MustCompile(`^[0-9]{1,4}(-[0-9a-z]{1,6})?$`)
	deDondeElVideo = regexp.MustCompile(`^https://[a-z0-9.-]+\.googlevideo\.com/`)
	redVideo       = &http.Client{Timeout: 60 * time.Second}
)

func (b *Bajador) video(ctx context.Context, id string) (*VideoYt, error) {
	b.mu.Lock()
	if b.videos == nil {
		b.videos = &cajonVideos{l: map[string]*VideoYt{}, van: map[string]*sync.Mutex{}}
	}
	c := b.videos
	b.mu.Unlock()
	c.mu.Lock()
	if len(c.l) > 80 {
		c.l, c.van = map[string]*VideoYt{}, map[string]*sync.Mutex{}
	}
	m := c.van[id]
	if m == nil {
		m = &sync.Mutex{}
		c.van[id] = m
	}
	c.mu.Unlock()
	m.Lock() // el video y el sonido piden a la vez: se pregunta una sola vez
	defer m.Unlock()
	c.mu.Lock()
	v := c.l[id]
	c.mu.Unlock()
	if v != nil && time.Now().Before(v.hasta) {
		return v, nil
	}
	select {
	case b.turnos <- struct{}{}:
		defer func() { <-b.turnos }()
	case <-ctx.Done():
		return nil, ctx.Err()
	}
	ctx, listo := context.WithTimeout(ctx, 45*time.Second)
	defer listo()
	p := b.mandar(ctx, []string{"-J", "--skip-download", "--extractor-retries", "0", "--retries", "0"}, "https://www.youtube.com/watch?v="+id)
	var sale, mal bytes.Buffer
	p.Stdout, p.Stderr = &sale, &mal
	if err := p.Run(); err != nil {
		if strings.Contains(strings.ToLower(mal.String()), "not a bot") {
			return nil, errRobot
		}
		return nil, fallaBajador(mal.String())
	}
	v, err := leerVideoYt(sale.Bytes())
	if err != nil {
		return nil, err
	}
	c.mu.Lock()
	c.l[id] = v
	c.mu.Unlock()
	return v, nil
}

func leerVideoYt(x []byte) (*VideoYt, error) {
	var d struct {
		entradaYtdlp
		Formats []struct {
			ID       string            `json:"format_id"`
			URL      string            `json:"url"`
			Protocol string            `json:"protocol"`
			Ext      string            `json:"ext"`
			V        string            `json:"vcodec"`
			A        string            `json:"acodec"`
			Alto     int               `json:"height"`
			Fps      float64           `json:"fps"`
			Tbr      float64           `json:"tbr"`
			Peso     float64           `json:"filesize"`
			Drm      any               `json:"has_drm"`
			Lengua   int               `json:"language_preference"`
			Cab      map[string]string `json:"http_headers"`
		} `json:"formats"`
	}
	if json.Unmarshal(x, &d) != nil || d.ID == "" {
		return nil, errors.New("yt-dlp contestó algo raro")
	}
	if d.Live == "is_live" || d.Live == "is_upcoming" {
		return nil, errors.New("es una transmisión en vivo: se ve en el reproductor de YouTube")
	}
	v := &VideoYt{Titulo: d.Title, Canal: primero(d.Channel, d.Uploader), Seg: int(d.Duration), Foto: d.Thumbnail, Videos: []CalidadVideo{}, hasta: time.Now().Add(3 * time.Hour)}
	lengua := -99
	for _, f := range d.Formats {
		if si, _ := f.Drm.(bool); si || f.Protocol != "https" || !deDondeElVideo.MatchString(f.URL) || !reFormato.MatchString(f.ID) {
			continue
		}
		q := CalidadVideo{F: f.ID, Alto: f.Alto, Fps: int(f.Fps), Ritmo: int(f.Tbr * 1000), Bytes: int64(f.Peso), url: f.URL, cab: f.Cab}
		if u, err := url.Parse(f.URL); err == nil {
			if s, e := strconv.ParseInt(u.Query().Get("expire"), 10, 64); e == nil {
				if t := time.Unix(s, 0).Add(-10 * time.Minute); t.Before(v.hasta) {
					v.hasta = t
				}
			}
		}
		solo := func(c string) bool { return c == "none" || c == "" }
		switch { // H.264 y AAC en mp4: lo que entiende cualquier equipo
		case f.Ext == "mp4" && strings.HasPrefix(f.V, "avc1") && solo(f.A):
			q.Codecs = f.V
			v.Videos = append(v.Videos, q)
		case f.Ext == "m4a" && strings.HasPrefix(f.A, "mp4a") && solo(f.V) && (v.Audio == nil || f.Lengua > lengua || f.Lengua == lengua && q.Ritmo > v.Audio.Ritmo):
			q.Codecs, lengua = f.A, f.Lengua
			v.Audio = &q
		}
	}
	slices.SortFunc(v.Videos, func(x, y CalidadVideo) int { return cmp.Or(y.Alto-x.Alto, y.Fps-x.Fps, y.Ritmo-x.Ritmo) })
	v.Videos = slices.CompactFunc(v.Videos, func(x, y CalidadVideo) bool { return x.Alto == y.Alto })
	if len(v.Videos) == 0 || v.Audio == nil {
		return nil, errors.New("YouTube no dio cómo verlo fuera de su reproductor")
	}
	return v, nil
}

func (v *VideoYt) calidad(f string) *CalidadVideo {
	if v.Audio != nil && v.Audio.F == f {
		return v.Audio
	}
	for i := range v.Videos {
		if v.Videos[i].F == f {
			return &v.Videos[i]
		}
	}
	return nil
}

/* un pedazo del archivo, tal cual */
func (q *CalidadVideo) pedir(ctx context.Context, rango string) (*http.Response, error) {
	req, err := http.NewRequestWithContext(ctx, "GET", q.url, nil)
	if err != nil {
		return nil, err
	}
	for k, x := range q.cab {
		req.Header.Set(k, x)
	}
	if rango != "" {
		req.Header.Set("Range", rango)
	}
	resp, err := redVideo.Do(req)
	if err != nil {
		return nil, errors.New("YouTube no contesta")
	}
	if resp.StatusCode != 200 && resp.StatusCode != 206 {
		resp.Body.Close()
		return nil, fmt.Errorf("YouTube contestó %d", resp.StatusCode)
	}
	return resp, nil
}

var reRango = regexp.MustCompile(`^bytes=\d{1,12}-\d{1,12}$`)

func (s *Servidor) rutasVideo(m *http.ServeMux, con func(func(http.ResponseWriter, *http.Request, *Sesion)) http.HandlerFunc) {
	b := s.bajador
	mal := func(w http.ResponseWriter, err error) {
		cod := "ALO_BAJADOR"
		if errors.Is(err, errRobot) {
			cod = "ALO_ROBOT"
		}
		x := err.Error()
		fallo(w, 502, cod, strings.ToUpper(x[:1])+x[1:]+".")
	}
	cual := func(w http.ResponseWriter, r *http.Request) (*VideoYt, *CalidadVideo) {
		id, f := r.PathValue("id"), r.PathValue("f")
		if !reIDYoutube.MatchString(id) || !reFormato.MatchString(f) {
			fallo(w, 400, "M_INVALID_PARAM", "Ese video no")
			return nil, nil
		}
		v, err := b.video(r.Context(), id)
		if err != nil {
			mal(w, err)
			return nil, nil
		}
		q := v.calidad(f)
		if q == nil {
			fallo(w, 404, "M_NOT_FOUND", "Esa calidad ya no está")
		}
		return v, q
	}
	m.HandleFunc("GET /_alo/bajador/video/{id}", con(func(w http.ResponseWriter, r *http.Request, _ *Sesion) {
		if !reIDYoutube.MatchString(r.PathValue("id")) {
			fallo(w, 400, "M_INVALID_PARAM", "Ese video no")
			return
		}
		v, err := b.video(r.Context(), r.PathValue("id"))
		if err != nil {
			mal(w, err)
			return
		}
		responder(w, 200, v)
	}))
	m.HandleFunc("GET /_alo/bajador/video/{id}/{f}", con(func(w http.ResponseWriter, r *http.Request, _ *Sesion) {
		_, q := cual(w, r)
		if q == nil {
			return
		}
		rango := r.Header.Get("Range")
		if !reRango.MatchString(rango) { // siempre de a pedazos: nadie se lleva dos horas de video por un clic
			fallo(w, 416, "M_INVALID_PARAM", "Se pide por pedazos")
			return
		}
		resp, err := q.pedir(r.Context(), rango)
		if err != nil {
			mal(w, err)
			return
		}
		defer resp.Body.Close()
		for _, k := range []string{"Content-Length", "Content-Range"} {
			if x := resp.Header.Get(k); x != "" {
				w.Header().Set(k, x)
			}
		}
		w.Header().Set("Content-Type", "video/mp4")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "private, max-age=3600")
		w.WriteHeader(resp.StatusCode)
		_, _ = io.Copy(w, resp.Body)
	}))
	m.HandleFunc("GET /_alo/bajador/guardar/{id}/{f}", con(func(w http.ResponseWriter, r *http.Request, _ *Sesion) {
		v, q := cual(w, r)
		if q == nil || q == v.Audio {
			if q != nil {
				fallo(w, 400, "M_INVALID_PARAM", "Elige una calidad de video")
			}
			return
		}
		dir, err := os.MkdirTemp(b.dir, "guardar-")
		if err != nil {
			mal(w, errors.New("no hay dónde guardarlo un momento"))
			return
		}
		defer os.RemoveAll(dir)
		var wg sync.WaitGroup
		fallas := make([]error, 2)
		for i, x := range []*CalidadVideo{q, v.Audio} {
			wg.Go(func() { fallas[i] = x.entero(r.Context(), filepath.Join(dir, strconv.Itoa(i))) })
		}
		wg.Wait()
		if err = errors.Join(fallas...); err == nil {
			err = juntarMP4(filepath.Join(dir, "0"), filepath.Join(dir, "1"), filepath.Join(dir, "todo"))
		}
		if err != nil {
			mal(w, errors.New("no se pudo bajar entero: "+limitar(strings.ReplaceAll(err.Error(), "\n", "; "), 120)))
			return
		}
		w.Header().Set("Content-Type", "video/mp4")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		http.ServeFile(w, r, filepath.Join(dir, "todo"))
	}))
}

/* el archivo entero, de a 8 MB */
func (q *CalidadVideo) entero(ctx context.Context, destino string) error {
	f, err := os.Create(destino)
	if err != nil {
		return err
	}
	defer f.Close()
	const P = 8 << 20
	for a := int64(0); a < 6<<30; a += P {
		resp, err := q.pedir(ctx, fmt.Sprintf("bytes=%d-%d", a, a+P-1))
		if err != nil {
			return err
		}
		n, err := io.Copy(f, io.LimitReader(resp.Body, P))
		resp.Body.Close()
		if err != nil {
			return errors.New("se cortó la conexión")
		}
		if _, t, si := strings.Cut(resp.Header.Get("Content-Range"), "/"); si {
			if total, e := strconv.ParseInt(t, 10, 64); e == nil && a+n >= total {
				return nil
			}
		}
		if n < P {
			return nil
		}
	}
	return errors.New("es demasiado grande")
}
