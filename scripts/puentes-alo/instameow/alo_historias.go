// ALÓ! · pkg/instameow/alo_historias.go (lo copia scripts/parchar_puentes.py dentro de mautrix-meta al armar los puentes)
// Las historias de la gente que sigues, para verlas en Estados de Aló! (sin reels ni publicidad).
// Pide la "bandeja" de historias (feed/reels_tray, la fila de círculos de arriba en Instagram) y, para los que la bandeja
// trae sin fotos, las pide de a 20 (feed/reels_media). NO las marca como vistas: verlas en Aló! no le avisa a nadie.

package instameow

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"

	"github.com/google/uuid"

	"go.mau.fi/mautrix-meta/pkg/messagix/types"
)

type AloHistoria struct {
	ID        string `json:"id"`
	Tipo      string `json:"tipo"` // imagen | video
	URL       string `json:"url"`
	Miniatura string `json:"miniatura,omitempty"`
	T         int64  `json:"t"` // milisegundos
	Vence     int64  `json:"vence,omitempty"`
	Ancho     int    `json:"ancho,omitempty"`
	Alto      int    `json:"alto,omitempty"`
	Vistas    int    `json:"vistas,omitempty"` // cuánta gente la vio (solo en las tuyas)
}

type AloPersonaHistorias struct {
	PK      string        `json:"pk"`
	FBID    int64         `json:"fbid,omitempty"`
	MXID    string        `json:"mxid,omitempty"` // el contacto en Aló! (@instagram_FBID:tu-servidor)
	Usuario string        `json:"usuario"`
	Nombre  string        `json:"nombre"`
	Foto    string        `json:"foto,omitempty"`
	Visto   int64         `json:"visto,omitempty"`
	Ultima  int64         `json:"ultima,omitempty"`
	Items   []AloHistoria `json:"items"`
	Mia     bool          `json:"mia,omitempty"` // es la tuya
}

/* los IDs de Instagram llegan a veces como número y a veces como texto: siempre texto (sin perder dígitos) */
type aloID string

func (a *aloID) UnmarshalJSON(b []byte) error {
	*a = aloID(strings.Trim(string(b), `"`))
	if *a == "null" {
		*a = ""
	}
	return nil
}

type aloVersion struct {
	URL    string `json:"url"`
	Width  int    `json:"width"`
	Height int    `json:"height"`
}

type aloMedio struct {
	ID             aloID `json:"id"`
	PK             aloID `json:"pk"`
	MediaType      int   `json:"media_type"`
	TakenAt        int64 `json:"taken_at"`
	ExpiringAt     int64 `json:"expiring_at"`
	OriginalWidth  int   `json:"original_width"`
	OriginalHeight int   `json:"original_height"`
	ImageVersions2 struct {
		Candidates []aloVersion `json:"candidates"`
	} `json:"image_versions2"`
	VideoVersions    []aloVersion `json:"video_versions"`
	ViewerCount      int          `json:"viewer_count"`
	TotalViewerCount int          `json:"total_viewer_count"`
}

type aloReel struct {
	ID              aloID      `json:"id"`
	LatestReelMedia int64      `json:"latest_reel_media"`
	Seen            int64      `json:"seen"`
	ReelType        string     `json:"reel_type"`
	Items           []aloMedio `json:"items"`
	User            struct {
		PK            aloID  `json:"pk"`
		Username      string `json:"username"`
		FullName      string `json:"full_name"`
		ProfilePicURL string `json:"profile_pic_url"`
	} `json:"user"`
}

var aloCapacidades = `[{"name":"SUPPORTED_SDK_VERSIONS","value":"131.0,132.0,133.0,134.0,135.0,136.0,137.0,138.0,139.0,140.0,141.0,142.0,143.0,144.0,145.0,146.0,147.0,148.0,149.0,150.0,151.0,152.0"},{"name":"FACE_TRACKER_VERSION","value":"14"},{"name":"COMPRESSION","value":"ETC2_COMPRESSION"},{"name":"gyroscope","value":"gyroscope_enabled"}]`

func (c *Client) aloBandeja(ctx context.Context) ([]aloReel, error) {
	var cuerpo []byte
	var err error
	if c.HasNativeSession() {
		ses := c.GetInstagramNativeSession()
		f := url.Values{}
		f.Set("supported_capabilities_new", aloCapacidades)
		f.Set("reason", "pull_to_refresh")
		f.Set("timezone_offset", "-10800")
		f.Set("tray_session_id", uuid.NewString())
		f.Set("request_id", uuid.NewString())
		f.Set("latest_preloaded_reel_ids", "[]")
		f.Set("page_size", "50")
		if ses != nil {
			f.Set("_uuid", ses.Device.DeviceID)
		}
		_, cuerpo, err = c.makeNativeRequest(ctx, http.MethodPost, "feed/reels_tray/", "", []byte(f.Encode()), types.FORM)
	} else {
		h := c.http.BuildHeaders(true, false)
		h.Set("x-requested-with", "XMLHttpRequest")
		h.Set("referer", c.GetEndpoint("base_url")+"/")
		h.Set("sec-fetch-dest", "empty")
		h.Set("sec-fetch-mode", "cors")
		h.Set("sec-fetch-site", "same-origin")
		_, cuerpo, err = c.http.MakeRequest(ctx, c.GetEndpoint("base_url")+"/api/v1/feed/reels_tray/?is_following_feed=false", http.MethodGet, h, nil, types.NONE)
		if err != nil {
			c.checkResponseError(err)
		}
	}
	if err != nil {
		return nil, fmt.Errorf("no se pudo pedir la bandeja de historias: %w", err)
	}
	var r struct {
		Tray []aloReel `json:"tray"`
	}
	if err = json.Unmarshal(cuerpo, &r); err != nil {
		return nil, fmt.Errorf("la bandeja de historias vino rara: %w", err)
	}
	return r.Tray, nil
}

func (c *Client) aloReels(ctx context.Context, ids []string) (map[string]aloReel, error) {
	var cuerpo []byte
	var err error
	if c.HasNativeSession() {
		ses := c.GetInstagramNativeSession()
		if ses == nil {
			return nil, ErrNativeSessionMissing
		}
		cuerpo, err = c.makeNativeSignedRequest(ctx, "feed/reels_media/", &reelsMediaPayload{
			nativeUserIDs: newNativeUserIDs(ses), Reason: "on_tap", ReelIDs: ids, Source: "reel_feed_timeline",
		})
	} else {
		h := c.http.BuildHeaders(true, false)
		h.Set("x-requested-with", "XMLHttpRequest")
		h.Set("referer", c.GetEndpoint("base_url")+"/")
		q := url.Values{}
		for _, id := range ids {
			q.Add("reel_ids", id)
		}
		_, cuerpo, err = c.http.MakeRequest(ctx, c.GetEndpoint("base_url")+"/api/v1/feed/reels_media/?"+q.Encode(), http.MethodGet, h, nil, types.NONE)
	}
	if err != nil {
		return nil, err
	}
	var r struct {
		Reels      map[string]aloReel `json:"reels"`
		ReelsMedia []aloReel          `json:"reels_media"`
	}
	if err = json.Unmarshal(cuerpo, &r); err != nil {
		return nil, err
	}
	if r.Reels == nil {
		r.Reels = map[string]aloReel{}
	}
	for _, x := range r.ReelsMedia {
		r.Reels[string(x.ID)] = x
	}
	return r.Reels, nil
}

func aloMejor(v []aloVersion) aloVersion {
	var m aloVersion
	for _, x := range v {
		/* la más grande que no pase de 1080 de ancho (las historias pesan mucho) */
		if x.URL != "" && (m.URL == "" || (x.Width > m.Width && x.Width <= 1080) || m.Width > 1080 && x.Width < m.Width) {
			m = x
		}
	}
	return m
}

func aloPersona(r aloReel) AloPersonaHistorias {
	p := AloPersonaHistorias{PK: string(r.User.PK), Usuario: r.User.Username, Nombre: r.User.FullName, Foto: r.User.ProfilePicURL,
		Visto: r.Seen * 1000, Ultima: r.LatestReelMedia * 1000, Items: []AloHistoria{}}
	if p.PK == "" {
		p.PK = string(r.ID)
	}
	for _, m := range r.Items {
		img := aloMejor(m.ImageVersions2.Candidates)
		h := AloHistoria{ID: string(m.ID), Tipo: "imagen", URL: img.URL, T: m.TakenAt * 1000, Vence: m.ExpiringAt * 1000,
			Ancho: m.OriginalWidth, Alto: m.OriginalHeight, Vistas: max(m.ViewerCount, m.TotalViewerCount)}
		if h.ID == "" {
			h.ID = string(m.PK)
		}
		if m.MediaType == 2 && len(m.VideoVersions) > 0 {
			h.Tipo, h.URL, h.Miniatura = "video", aloMejor(m.VideoVersions).URL, img.URL
		}
		if h.URL != "" {
			p.Items = append(p.Items, h)
		}
	}
	return p
}

/* AloHistorias: todas las historias vivas de la gente que sigues (máximo 60 personas por vuelta, para no llamar la atención) */
func (c *Client) AloHistorias(ctx context.Context) ([]AloPersonaHistorias, error) {
	if c == nil {
		return nil, ErrClientIsNil
	}
	bandeja, err := c.aloBandeja(ctx)
	if err != nil {
		return nil, err
	}
	var faltan []string
	personas := make([]AloPersonaHistorias, 0, len(bandeja))
	pos := map[string]int{}
	for _, r := range bandeja {
		if r.ReelType != "" && r.ReelType != "user_reel" {
			continue // en vivo, anuncios, etc.
		}
		if len(personas) >= 60 {
			break
		}
		p := aloPersona(r)
		pos[string(r.ID)] = len(personas)
		personas = append(personas, p)
		if len(p.Items) == 0 && r.ID != "" {
			faltan = append(faltan, string(r.ID))
		}
	}
	for i := 0; i < len(faltan); i += 20 {
		lote := faltan[i:min(i+20, len(faltan))]
		reels, err := c.aloReels(ctx, lote)
		if err != nil {
			c.log.Warn().Err(err).Int("cuantos", len(lote)).Msg("Aló!: no se pudieron traer algunas historias")
			break
		}
		for id, r := range reels {
			if k, ok := pos[id]; ok {
				p := aloPersona(r)
				if p.Usuario == "" {
					p.Usuario, p.Nombre, p.Foto = personas[k].Usuario, personas[k].Nombre, personas[k].Foto
				}
				p.PK = personas[k].PK
				personas[k] = p
			}
		}
	}
	vivas := personas[:0]
	for _, p := range personas {
		if len(p.Items) > 0 {
			vivas = append(vivas, p)
		}
	}
	return vivas, nil
}

/* para que el conector no tenga que importar strconv solo por esto */
func AloPKNumero(pk string) int64 { n, _ := strconv.ParseInt(pk, 10, 64); return n }
