// ALÓ! · pkg/msgconv/igconv/alo_historia.go (lo copia scripts/parchar_puentes.py dentro del puente de Instagram, 0.9.1)
// Cuando responden tu historia, te mencionan en la suya o te comparten algo, Instagram dice qué es cada cosa y manda su miniatura. El puente
// perdía el «qué es»: aquí viaja en «cl.alo.ig» y Aló! lo muestra igual que Instagram (js/compartido.js). Si no vino la foto, se va a buscar.

package igconv

import (
	"context"
	"errors"
	"net/url"
	"path"
	"strings"

	"github.com/rs/zerolog"
	"maunium.net/go/mautrix/bridgev2"

	"go.mau.fi/mautrix-meta/pkg/instameow"
	"go.mau.fi/mautrix-meta/pkg/instameow/slidetypes"
	"go.mau.fi/mautrix-meta/pkg/messagix/table"
	"go.mau.fi/mautrix-meta/pkg/metaid"
	"go.mau.fi/mautrix-meta/pkg/msgconv/mediadl"
)

func (mc *MessageConverter) aloHistoria(ctx context.Context, cm *bridgev2.ConvertedMessage, msg *slidetypes.Message) {
	c, ok := msg.Content.Content.(*slidetypes.MessageContentXMA)
	if !ok || c.XMA == nil || len(cm.Parts) == 0 || cm.Parts[0].Content == nil {
		return
	}
	p := cm.Parts[0]
	d := map[string]any{"tipo": msg.IGItemType, "url": c.XMA.TargetURL}
	poner := func(k string, v ...string) {
		for _, x := range v {
			if x != "" {
				d[k] = x
				return
			}
		}
	}
	poner("titulo", c.XMA.TitleText, c.XMA.XMATitle)
	poner("arriba", c.XMA.EyebrowText, c.XMA.HeaderTitleText)
	u, _ := url.Parse(c.XMA.TargetURL)
	tieneFoto := p.Content.URL != "" || p.Content.File != nil
	for _, lp := range p.Content.BeeperLinkPreviews {
		tieneFoto = tieneFoto || (lp != nil && lp.ImageURL != "")
	}
	if u != nil && !tieneFoto && aloEsHistoria(u) && mediadl.ShouldFetchXMA(ctx) {
		if foto, an, al := mc.aloFotoHistoria(ctx, u); foto != "" {
			d["foto"], d["w"], d["h"] = foto, an, al
		}
	}
	if p.Extra == nil {
		p.Extra = map[string]any{}
	}
	p.Extra["cl.alo.ig"] = d
}

/* aloPendiente: Instagram no soltó el video ahora. Se deja marcado para pedirlo de nuevo cuando la persona lo toque (antes quedaba perdido) */
func aloPendiente(parte *bridgev2.ConvertedMessagePart, titulo string, destino *url.URL, id int64, historia bool, por error) {
	meta, ok := parte.DBMetadata.(*metaid.MessageMetadata)
	if !ok || errors.Is(por, ErrPostUnavailable) || errors.Is(por, ErrStoryUnavailable) {
		return
	}
	parte.Extra["com.beeper.unresolved_media"] = &UnresolvedMediaContent{Kind: "permanent", Base: filterUnresolvedMediaContent(parte.Content), FullTitle: titulo}
	meta.XMAFetchMeta = &metaid.XMAFetchMeta{TargetURL: destino.String(), TargetID: id, IsStory: historia}
}

func aloEsHistoria(u *url.URL) bool {
	return strings.HasPrefix(u.Path, "/stories/") && isNumeric(path.Base(u.Path)) && u.Query().Get("reel_id") != ""
}

func (mc *MessageConverter) aloFotoHistoria(ctx context.Context, u *url.URL) (string, int, int) {
	cli, _ := ctx.Value(mediadl.ContextKeyIGClient).(*instameow.Client)
	if cli == nil {
		return "", 0, 0
	}
	id, de := path.Base(u.Path), u.Query().Get("reel_id")
	resp, err := cli.FetchReel(ctx, []string{de}, id)
	if err != nil {
		zerolog.Ctx(ctx).Debug().Err(err).Msg("Aló!: no se pudo traer la foto de la historia respondida")
		return "", 0, 0
	}
	for _, it := range resp.Reels[de].Items {
		if it.Pk.String() != id {
			continue
		}
		var dir string
		var an, al int
		for _, x := range it.ImageVersions2.Candidates { // la más chica que se vea bien: es una miniatura
			if dir == "" || (x.Width < an && x.Width >= 320) || an < 320 && x.Width > an {
				dir, an, al = x.URL, x.Width, x.Height
			}
		}
		parte, err := mediadl.ReuploadFileToMatrix(ctx, mediadl.ReuploadParams{AttachmentType: table.AttachmentTypeImage, URL: dir, Width: an, Height: al, MaxFileSize: mc.MaxFileSize})
		if err != nil || parte.Content == nil || parte.Content.URL == "" {
			return "", 0, 0
		}
		return string(parte.Content.URL), an, al
	}
	return "", 0, 0
}
