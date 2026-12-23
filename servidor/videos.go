// Servidor de Aló! · videos.go — buscar videos en YouTube SIN cuenta, por su puerta oficial (0.9.6, pedido de Vicente).
//
// Hace falta una clave gratis de Google (la pone el dueño una vez, como la de Telegram): sirve para todos los de este servidor y nadie entra con
// su cuenta. YouTube da 100 búsquedas al día por clave (https://developers.google.com/youtube/v3/determine_quota_cost); por eso lo buscado se
// recuerda 12 horas. No se guarda quién buscó qué, ni se le dice a YouTube: solo ve a este servidor. Los videos sin anuncios (PeerTube, Internet
// Archive) no pasan por aquí: los pide la app directo (js/videos.js).
//
//	GET  /_alo/videos/estado            → {clave: bool, dueno: bool, quedan: N}
//	POST /_alo/videos/clave {clave}     (dueño; vacía = sacarla)
//	GET  /_alo/videos/buscar?q=&min=600 → {videos: [{id, titulo, canal, canalId, seg, vistas, fecha, foto, temas}]}
//	GET  /_alo/videos/populares?cat=    → lo más visto en Chile
package main

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

const (
	videosTope  = 95 // de las 100 al día: un respiro
	videosDura  = 12 * time.Hour
	videosCajon = 400
)

type Video struct {
	ID      string   `json:"id"`
	Titulo  string   `json:"titulo"`
	Canal   string   `json:"canal"`
	CanalID string   `json:"canalId"`
	Seg     int      `json:"seg"`
	Vistas  int64    `json:"vistas"`
	Fecha   string   `json:"fecha"`
	Foto    string   `json:"foto"`
	Temas   []string `json:"temas,omitempty"`
}

type videosGuardados struct {
	cuando time.Time
	l      []Video
}

type buscadorVideos struct {
	mu      sync.Mutex
	base    string // la dirección de la API (en las pruebas, otra)
	cajon   map[string]videosGuardados
	dia     string
	hechas  int
	cliente *http.Client
}

func nuevoBuscadorVideos() *buscadorVideos {
	return &buscadorVideos{base: "https://www.googleapis.com/youtube/v3/", cajon: map[string]videosGuardados{}, cliente: &http.Client{Timeout: 15 * time.Second}}
}

/* la cuota se renueva a medianoche del Pacífico */
func diaPacifico(t time.Time) string {
	if z, err := time.LoadLocation("America/Los_Angeles"); err == nil {
		return t.In(z).Format("2006-01-02")
	}
	return t.UTC().Add(-8 * time.Hour).Format("2006-01-02")
}

func (v *buscadorVideos) quedan() int {
	if d := diaPacifico(time.Now()); d != v.dia {
		v.dia, v.hechas = d, 0
	}
	return max(0, videosTope-v.hechas)
}

var reDuraISO = regexp.MustCompile(`^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$`)

/* «PT1H2M3S» → 3723 */
func segundosISO(t string) int {
	m := reDuraISO.FindStringSubmatch(t)
	if m == nil {
		return 0
	}
	n := 0
	for i, k := range []int{86400, 3600, 60, 1} {
		x, _ := strconv.Atoi(m[i+1])
		n += x * k
	}
	return n
}

var errVideosCuota = errors.New("hoy ya se usaron las 100 búsquedas gratis que da YouTube. Vuelven en la madrugada; mientras, prueba «Sin anuncios»")

func (v *buscadorVideos) pedir(ctx context.Context, clave, que string, q url.Values, a any) error {
	q.Set("key", clave)
	req, err := http.NewRequestWithContext(ctx, "GET", v.base+que+"?"+q.Encode(), nil)
	if err != nil {
		return err
	}
	resp, err := v.cliente.Do(req)
	if err != nil {
		return errors.New("YouTube no contestó: revisa internet") // sin el error crudo: trae la clave en la dirección
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	if resp.StatusCode != 200 {
		t := string(b)
		switch {
		case strings.Contains(t, "quotaExceeded") || strings.Contains(t, "rateLimitExceeded") || resp.StatusCode == 429:
			return errVideosCuota
		case strings.Contains(t, "API key not valid") || strings.Contains(t, "API_KEY_INVALID"):
			return errors.New("esa clave no sirve: cópiala de nuevo desde Google Cloud")
		case strings.Contains(t, "accessNotConfigured") || strings.Contains(t, "SERVICE_DISABLED"):
			return errors.New("falta activar «YouTube Data API v3» en ese proyecto de Google Cloud (paso 2)")
		case strings.Contains(t, "API_KEY_HTTP_REFERRER_BLOCKED") || strings.Contains(t, "API_KEY_IP_ADDRESS_BLOCKED") || strings.Contains(t, "are blocked"):
			return errors.New("la clave tiene restricciones que no dejan usarla desde tu servidor: déjala restringida solo a «YouTube Data API v3»")
		}
		return errors.New("YouTube contestó " + strconv.Itoa(resp.StatusCode))
	}
	return json.Unmarshal(b, a)
}

/* los datos completos (cuánto dura, si se puede ver afuera de YouTube): 1 punto de cuota, así que no duele */
type fichaYT struct {
	ID      json.RawMessage `json:"id"`
	Snippet struct {
		Title        string   `json:"title"`
		ChannelTitle string   `json:"channelTitle"`
		ChannelID    string   `json:"channelId"`
		PublishedAt  string   `json:"publishedAt"`
		Tags         []string `json:"tags"`
		Live         string   `json:"liveBroadcastContent"`
	} `json:"snippet"`
	ContentDetails struct {
		Duration      string `json:"duration"`
		ContentRating struct {
			YT string `json:"ytRating"`
		} `json:"contentRating"`
	} `json:"contentDetails"`
	Status struct {
		Embeddable bool `json:"embeddable"`
	} `json:"status"`
	Statistics struct {
		Views string `json:"viewCount"`
	} `json:"statistics"`
}

func aVideos(l []fichaYT, minimo int) []Video {
	r := []Video{}
	for _, x := range l {
		var id string
		if json.Unmarshal(x.ID, &id) != nil || id == "" {
			continue
		}
		s := segundosISO(x.ContentDetails.Duration)
		if s < minimo || !x.Status.Embeddable || x.Snippet.Live == "live" || x.Snippet.Live == "upcoming" || x.ContentDetails.ContentRating.YT == "ytAgeRestricted" {
			continue
		}
		n, _ := strconv.ParseInt(x.Statistics.Views, 10, 64)
		t := x.Snippet.Tags
		if len(t) > 8 {
			t = t[:8]
		}
		r = append(r, Video{ID: id, Titulo: x.Snippet.Title, Canal: x.Snippet.ChannelTitle, CanalID: x.Snippet.ChannelID, Seg: s, Vistas: n, Fecha: x.Snippet.PublishedAt, Foto: "https://i.ytimg.com/vi/" + url.PathEscape(id) + "/mqdefault.jpg", Temas: t})
	}
	return r
}

func (v *buscadorVideos) guardado(k string) ([]Video, bool) {
	v.mu.Lock()
	defer v.mu.Unlock()
	g, ok := v.cajon[k]
	return g.l, ok && time.Since(g.cuando) < videosDura
}

func (v *buscadorVideos) guardar(k string, l []Video) {
	v.mu.Lock()
	defer v.mu.Unlock()
	if len(v.cajon) >= videosCajon {
		for x, g := range v.cajon {
			if time.Since(g.cuando) > videosDura || len(v.cajon) >= videosCajon {
				delete(v.cajon, x)
			}
		}
	}
	v.cajon[k] = videosGuardados{time.Now(), l}
}

func (v *buscadorVideos) buscar(ctx context.Context, clave, q string, minimo int) ([]Video, error) {
	k := strconv.Itoa(minimo) + "|" + strings.ToLower(q)
	if l, ok := v.guardado(k); ok {
		return l, nil
	}
	v.mu.Lock()
	if v.quedan() == 0 {
		v.mu.Unlock()
		return nil, errVideosCuota
	}
	v.hechas++
	v.mu.Unlock()
	var b struct {
		Items []struct {
			ID struct {
				VideoID string `json:"videoId"`
			} `json:"id"`
		} `json:"items"`
	}
	p := url.Values{"part": {"id"}, "type": {"video"}, "q": {q}, "maxResults": {"50"}, "videoEmbeddable": {"true"}, "regionCode": {"CL"}, "relevanceLanguage": {"es"}, "safeSearch": {"moderate"}}
	if minimo >= 1200 {
		p.Set("videoDuration", "long")
	}
	if err := v.pedir(ctx, clave, "search", p, &b); err != nil {
		return nil, err
	}
	ids := []string{}
	for _, x := range b.Items {
		if x.ID.VideoID != "" {
			ids = append(ids, x.ID.VideoID)
		}
	}
	if len(ids) == 0 {
		return []Video{}, nil
	}
	var f struct {
		Items []fichaYT `json:"items"`
	}
	if err := v.pedir(ctx, clave, "videos", url.Values{"part": {"snippet,contentDetails,status,statistics"}, "id": {strings.Join(ids, ",")}, "maxResults": {"50"}}, &f); err != nil {
		return nil, err
	}
	l := aVideos(f.Items, minimo)
	v.guardar(k, l)
	return l, nil
}

func (v *buscadorVideos) populares(ctx context.Context, clave, cat string, minimo int) ([]Video, error) {
	k := "*" + cat + "|" + strconv.Itoa(minimo)
	if l, ok := v.guardado(k); ok {
		return l, nil
	}
	p := url.Values{"part": {"snippet,contentDetails,status,statistics"}, "chart": {"mostPopular"}, "regionCode": {"CL"}, "maxResults": {"50"}}
	if cat != "" {
		p.Set("videoCategoryId", cat)
	}
	var f struct {
		Items []fichaYT `json:"items"`
	}
	if err := v.pedir(ctx, clave, "videos", p, &f); err != nil {
		return nil, err
	}
	l := aVideos(f.Items, minimo)
	v.guardar(k, l)
	return l, nil
}

var reClaveGoogle = regexp.MustCompile(`^[A-Za-z0-9_-]{30,60}$`)

func (s *Servidor) rutasVideos(m *http.ServeMux) {
	if s.videos == nil {
		s.videos = nuevoBuscadorVideos()
	}
	v := s.videos
	clave := func() string { s.mu.Lock(); defer s.mu.Unlock(); return s.cfg.ClaveYoutube }
	minimo := func(r *http.Request) int {
		n, _ := strconv.Atoi(r.URL.Query().Get("min"))
		return min(max(n, 0), 7200)
	}
	contestar := func(w http.ResponseWriter, l []Video, err error) {
		if err != nil {
			c := "ALO_VIDEOS"
			if errors.Is(err, errVideosCuota) {
				c = "ALO_CUOTA"
			}
			fallo(w, 502, c, err.Error())
			return
		}
		responder(w, 200, map[string]any{"videos": l})
	}
	m.HandleFunc("GET /_alo/videos/estado", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		k := clave() != ""
		v.mu.Lock()
		q := v.quedan()
		v.mu.Unlock()
		responder(w, 200, map[string]any{"clave": k, "dueno": s.esDueno(ses, r), "quedan": q})
	}))
	m.HandleFunc("POST /_alo/videos/clave", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		var c struct {
			Clave string `json:"clave"`
		}
		_ = leerJSON(r, &c)
		c.Clave = strings.TrimSpace(c.Clave)
		if !s.esDueno(ses, r) {
			fallo(w, 403, "M_FORBIDDEN", "Solo el dueño del servidor puede poner la clave")
			return
		}
		if c.Clave != "" {
			if !reClaveGoogle.MatchString(c.Clave) {
				fallo(w, 400, "M_INVALID_PARAM", "Eso no parece una clave de Google: son unas 39 letras y números, y parte con «AIza»")
				return
			}
			/* se prueba antes de guardarla, con lo más barato (1 punto) */
			if _, err := (&buscadorVideos{base: v.base, cajon: map[string]videosGuardados{}, cliente: v.cliente}).populares(r.Context(), c.Clave, "", 0); err != nil && !errors.Is(err, errVideosCuota) {
				fallo(w, 400, "M_INVALID_PARAM", strings.ToUpper(err.Error()[:1])+err.Error()[1:])
				return
			}
		}
		s.mu.Lock()
		s.cfg.ClaveYoutube = c.Clave
		if s.carpetaCfg != "" {
			guardarConfig(s.carpetaCfg, s.cfg)
		}
		s.mu.Unlock()
		responder(w, 200, map[string]any{"clave": c.Clave != ""})
	}))
	pedir := func(f func(r *http.Request, k string) ([]Video, error)) http.HandlerFunc {
		return s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
			k := clave()
			if k == "" {
				fallo(w, 409, "ALO_SIN_CLAVE", "Falta la clave gratis de YouTube")
				return
			}
			l, err := f(r, k)
			contestar(w, l, err)
		})
	}
	m.HandleFunc("GET /_alo/videos/buscar", pedir(func(r *http.Request, k string) ([]Video, error) {
		q := limitar(strings.Join(strings.Fields(r.URL.Query().Get("q")), " "), 120)
		if q == "" {
			return []Video{}, nil
		}
		return v.buscar(r.Context(), k, q, minimo(r))
	}))
	m.HandleFunc("GET /_alo/videos/populares", pedir(func(r *http.Request, k string) ([]Video, error) {
		cat := r.URL.Query().Get("cat")
		if len(cat) > 3 || strings.Trim(cat, "0123456789") != "" {
			cat = ""
		}
		return v.populares(r.Context(), k, cat, minimo(r))
	}))
}
