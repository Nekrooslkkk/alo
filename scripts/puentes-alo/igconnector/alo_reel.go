// ALÓ! · pkg/igconnector/alo_reel.go (lo copia scripts/parchar_puentes.py dentro del puente de Instagram, 0.9.5)
// Un enlace de Instagram que te mandaron por WhatsApp (o por donde sea) → el video de verdad, para verlo en el reproductor de Aló!.
// Lo pide tu sesión de Instagram, así que se ve lo mismo que verías tú (también lo de cuentas privadas que sigues). Queda guardado: la segunda vez es al tiro.

package igconnector

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"math/big"
	"net/url"
	"regexp"
	"strings"

	"github.com/gabriel-vasile/mimetype"
	"maunium.net/go/mautrix"
	"maunium.net/go/mautrix/bridgev2/database"

	"go.mau.fi/mautrix-meta/pkg/instameow"
	"go.mau.fi/mautrix-meta/pkg/messagix/responses"
	"go.mau.fi/mautrix-meta/pkg/msgconv/mediadl"
)

const aloMaxReel = 80 << 20

var aloCodigoRe = regexp.MustCompile(`/(?:reels?|p|tv)/([A-Za-z0-9_-]{5,60})`)

type aloReelListo struct {
	MXC    string `json:"mxc"`
	Mini   string `json:"mini,omitempty"`
	Mime   string `json:"mime"`
	Ancho  int    `json:"w"`
	Alto   int    `json:"h"`
	Peso   int    `json:"tam"`
	Autor  string `json:"autor,omitempty"`
	Titulo string `json:"titulo,omitempty"`
}

/* aloCodigo saca el código de un enlace de Instagram y lo convierte en su número (es el mismo número, escrito en base 64) */
func aloCodigo(enlace string) (codigo, numero string) {
	u, err := url.Parse(enlace)
	if err != nil {
		return "", ""
	}
	host := strings.ToLower(u.Hostname())
	if u.Scheme != "https" || (host != "instagram.com" && !strings.HasSuffix(host, ".instagram.com")) {
		return "", ""
	}
	m := aloCodigoRe.FindStringSubmatch(u.Path)
	if m == nil {
		return "", ""
	}
	corto := m[1]
	if len(corto) > 11 { // los de cuentas privadas traen una llave pegada atrás
		corto = corto[:11]
	}
	n := new(big.Int)
	for _, c := range corto {
		n.Mul(n, big.NewInt(64)).Add(n, big.NewInt(int64(strings.IndexRune("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", c))))
	}
	return m[1], n.String()
}

/* aloMejorVideo: el más grande que no pase de 1080 de ancho (más que eso solo pesa) */
func aloMejorVideo(it *responses.Items) (dir string, an, al int) {
	for _, v := range it.VideoVersions {
		if dir == "" || (v.Width <= 1080 && v.Width*v.Height > an*al) || (an > 1080 && v.Width < an) {
			dir, an, al = v.URL, v.Width, v.Height
		}
	}
	return
}

func (ic *IGClient) aloSubir(ctx context.Context, dir, tipo string) (string, string, int, error) {
	_, r, err := mediadl.DownloadMedia(ctx, tipo, dir, aloMaxReel)
	if err != nil {
		return "", "", 0, err
	}
	defer r.Close()
	b, err := io.ReadAll(io.LimitReader(r, aloMaxReel+1))
	if err != nil {
		return "", "", 0, err
	} else if len(b) > aloMaxReel {
		return "", "", 0, mediadl.ErrTooLargeFile
	}
	mime := mimetype.Detect(b).String()
	mxc, _, err := ic.Main.Bridge.Bot.UploadMedia(ctx, "", b, "instagram", mime)
	return string(mxc), mime, len(b), err
}

func (ic *IGClient) aloReel(ctx context.Context, enlace string) (any, error) {
	codigo, numero := aloCodigo(enlace)
	if codigo == "" {
		return nil, mautrix.MInvalidParam.WithMessage("Ese enlace no es de un reel o publicación de Instagram")
	}
	llave := database.Key("alo.reel." + codigo)
	var l aloReelListo
	if g := ic.Main.Bridge.DB.KV.Get(ctx, llave); g != "" && json.Unmarshal([]byte(g), &l) == nil && l.MXC != "" {
		return l, nil
	}
	resp, err := ic.Client.FetchMedia(ctx, numero, codigo)
	if errors.Is(err, instameow.ErrMediaNotFound) || (err == nil && len(resp.Items) == 0) {
		return nil, mautrix.MNotFound.WithMessage("La publicación ya no está, o es de una cuenta privada que no sigues")
	} else if err != nil {
		return nil, wrapInstagramRespError(err)
	}
	it := resp.Items[0]
	for _, h := range it.CarouselMedia { // una galería: el primer video que tenga
		if len(it.VideoVersions) > 0 {
			break
		} else if len(h.VideoVersions) > 0 {
			it = h
		}
	}
	var foto string
	var fan, fal int
	for _, c := range it.ImageVersions2.Candidates {
		if foto == "" || (c.Width <= 1080 && c.Width > fan) {
			foto, fan, fal = c.URL, c.Width, c.Height
		}
	}
	l.Autor, l.Titulo = resp.Items[0].User.Username, resp.Items[0].Caption.Text
	if r := []rune(l.Titulo); len(r) > 300 {
		l.Titulo = string(r[:300]) + "…"
	}
	if dir, an, al := aloMejorVideo(it); dir != "" {
		l.Ancho, l.Alto = an, al
		if l.MXC, l.Mime, l.Peso, err = ic.aloSubir(ctx, dir, "video/*"); err != nil {
			return nil, err
		}
		if foto != "" {
			l.Mini, _, _, _ = ic.aloSubir(ctx, foto, "image/*") // sin la foto igual se ve
		}
	} else if foto != "" {
		l.Ancho, l.Alto = fan, fal
		if l.MXC, l.Mime, l.Peso, err = ic.aloSubir(ctx, foto, "image/*"); err != nil {
			return nil, err
		}
	} else {
		return nil, mautrix.MNotFound.WithMessage("Instagram no mandó el video")
	}
	if b, err := json.Marshal(l); err == nil {
		ic.Main.Bridge.DB.KV.Set(ctx, llave, string(b))
	}
	return l, nil
}
