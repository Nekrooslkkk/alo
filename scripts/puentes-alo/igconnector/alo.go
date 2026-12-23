// ALÓ! · pkg/igconnector/alo.go (lo copia scripts/parchar_puentes.py dentro de mautrix-meta al armar los puentes)
// Lo que Aló! le pide a Instagram por GET/POST /_matrix/provision/v3/alo/{que}:
//   historias → las historias de la gente que sigues (con el usuario de Matrix de cada uno, para calzarla con su chat).
//               Las tuyas vienen marcadas con «mia» (0.9): van en «Mi estado», no como si fueras otra persona.
//   sesion    → las cookies de tu sesión, para que la ventana de llamadas no te pida entrar de nuevo (0.9). El Servidor de
//               Aló! NO la deja pasar a la app: solo se la entrega a Aló!.exe o a la APK con la clave de administración.
//   reel      → el video de un enlace de Instagram (0.9.5): alo_reel.go.
//   estado    → si la sesión es «de la app» o de las web antiguas (0.9.5): Aló! ofrece renovarla.
//   publicar  → tu «Mi estado» como historia de Instagram (0.9.1): instameow/alo_publicar.go.
// Guarda la respuesta 10 minutos: pedirle a Instagram cada rato es la forma más rápida de que te miren raro.

package igconnector

import (
	"bytes"
	"context"
	"image"
	_ "image/jpeg"
	"io"
	"net/http"
	"sync"
	"time"

	"maunium.net/go/mautrix"
	"maunium.net/go/mautrix/bridgev2/networkid"

	"go.mau.fi/mautrix-meta/pkg/instameow"
	"go.mau.fi/mautrix-meta/pkg/messagix/cookies"
	"go.mau.fi/mautrix-meta/pkg/metaid"
)

type aloGuardado struct {
	cuando    time.Time
	historias []instameow.AloPersonaHistorias
}

var (
	aloMu        sync.Mutex
	aloHistorias = map[networkid.UserLoginID]*aloGuardado{}
)

func (ic *IGClient) AloPedir(ctx context.Context, que string, r *http.Request) (any, error) {
	switch que {
	case "historias":
		return ic.aloHistorias(ctx, r.URL.Query().Get("fresco") == "1")
	case "publicar":
		foto, err := io.ReadAll(io.LimitReader(r.Body, 12<<20))
		if err != nil {
			return nil, err
		}
		med, tipo, err := image.DecodeConfig(bytes.NewReader(foto))
		if err != nil || tipo != "jpeg" {
			return nil, mautrix.MInvalidParam.WithMessage("Instagram solo recibe fotos JPEG")
		}
		id, err := ic.Client.AloPublicarHistoria(ctx, foto, med.Width, med.Height)
		if err != nil {
			return nil, err
		}
		aloMu.Lock()
		delete(aloHistorias, ic.UserLogin.ID) // que la próxima vez se vea la nueva
		aloMu.Unlock()
		return map[string]any{"id": id}, nil
	case "reel": // 0.9.5: un enlace de Instagram → su video, para verlo en Aló!
		return ic.aloReel(ctx, r.URL.Query().Get("url"))
	case "estado": // 0.9.5: ¿la sesión es de la app (deja todo) o de las web antiguas (sin estados, y a veces sin mandar)?
		return map[string]any{"nativa": ic.Client.HasNativeSession()}, nil
	case "sesion":
		c := ic.LoginMeta.Cookies
		if c == nil {
			return nil, mautrix.MNotFound.WithMessage("Instagram no está conectado")
		}
		s := map[string]string{}
		for _, n := range append(append([]cookies.MetaCookieName{}, cookies.IGRequiredCookies...), cookies.IGOptionalCookies...) {
			if v := c.Get(n); v != "" {
				s[string(n)] = v
			}
		}
		return map[string]any{"cookies": s}, nil
	}
	return nil, mautrix.MUnrecognized.WithMessage("Instagram no tiene " + que)
}

func (ic *IGClient) aloHistorias(ctx context.Context, fresco bool) (any, error) {
	aloMu.Lock()
	g := aloHistorias[ic.UserLogin.ID]
	aloMu.Unlock()
	espera := 10 * time.Minute
	if fresco {
		espera = 2 * time.Minute // "actualizar" a mano igual tiene un mínimo
	}
	if g != nil && time.Since(g.cuando) < espera {
		return map[string]any{"historias": g.historias, "de": g.cuando.UnixMilli()}, nil
	}
	personas, err := ic.Client.AloHistorias(ctx)
	if err != nil {
		if g != nil {
			return map[string]any{"historias": g.historias, "de": g.cuando.UnixMilli(), "aviso": err.Error()}, nil
		}
		return nil, err
	}
	/* el FBID de cada persona es el que usa su chat en Aló! (@instagram_FBID); si no lo sabemos, se pregunta (máx. 25) */
	preguntas, yo := 0, ""
	if ic.LoginMeta.Cookies != nil {
		yo = ic.LoginMeta.Cookies.Get(cookies.IGCookieDSUserID)
	}
	for i := range personas {
		if yo != "" && personas[i].PK == yo {
			personas[i].Mia = true
			continue
		}
		fbid, _ := ic.Main.DB.GetFBIDForIGUser(ctx, personas[i].PK)
		if fbid == 0 && ic.Client.HasNativeSession() && preguntas < 25 {
			preguntas++
			fbid, _ = ic.fetchNativeUserFBID(ctx, instameow.AloPKNumero(personas[i].PK))
		}
		personas[i].FBID = fbid
		if fbid != 0 {
			personas[i].MXID = string(ic.Main.Bridge.Matrix.GhostIntent(metaid.MakeUserID(fbid)).GetMXID())
		}
	}
	aloMu.Lock()
	aloHistorias[ic.UserLogin.ID] = &aloGuardado{cuando: time.Now(), historias: personas}
	aloMu.Unlock()
	return map[string]any{"historias": personas, "de": time.Now().UnixMilli()}, nil
}
