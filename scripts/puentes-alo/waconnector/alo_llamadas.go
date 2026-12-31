// ALÓ! · pkg/connector/alo_llamadas.go (lo copia scripts/parchar_puentes.py dentro de mautrix-whatsapp al armarlo)
// Engancha las llamadas (pkg/aloll) a la sesión de WhatsApp de cada persona, y contesta lo que Aló! le pide a WhatsApp:
//
//	llamadas-…            las llamadas y videollamadas (pkg/aloll/llamadas.go)
//	persona?id=lid-123…   el teléfono y el nombre de alguien (WhatsApp ya no usa el número como identificador)
package connector

import (
	"context"
	"net/http"
	"sync"
	"time"

	"go.mau.fi/whatsmeow/types"
	"maunium.net/go/mautrix"
	"maunium.net/go/mautrix/bridgev2/networkid"

	"go.mau.fi/mautrix-whatsapp/pkg/aloll"
	"go.mau.fi/mautrix-whatsapp/pkg/waid"
)

var (
	aloLlMu sync.Mutex
	aloLl   = map[networkid.UserLoginID]*aloll.Llamadas{}
)

/* se llama justo después de crear el cliente y antes de que se conecte */
func (wa *WhatsAppClient) aloEnganchar() {
	log := wa.UserLogin.Log.With().Str("component", "alo llamadas").Logger()
	l := aloll.Nueva(wa.Client, wa.aloQuien, func(t string) { log.Info().Msg(t) })
	aloLlMu.Lock()
	aloLl[wa.UserLogin.ID] = l
	aloLlMu.Unlock()
}

func (wa *WhatsAppClient) aloQuien(jid types.JID) map[string]any {
	jid = jid.ToNonAD()
	out := map[string]any{"con": string(waid.MakeUserID(jid))}
	ctx, listo := context.WithTimeout(context.Background(), 3*time.Second)
	defer listo()
	pn := jid
	if jid.Server == types.HiddenUserServer {
		pn, _ = wa.GetStore().LIDs.GetPNForLID(ctx, jid)
	}
	if pn.Server == types.DefaultUserServer && pn.User != "" {
		out["telefono"] = pn.User
	}
	if g, err := wa.Main.Bridge.GetGhostByID(ctx, waid.MakeUserID(jid)); err == nil && g != nil && g.Name != "" {
		out["nombre"] = g.Name
	}
	return out
}

/* las que necesitan la conexión cruda (WebSocket). false = no es de aquí */
func (wa *WhatsAppClient) AloAtender(w http.ResponseWriter, r *http.Request, que string) bool {
	aloLlMu.Lock()
	l := aloLl[wa.UserLogin.ID]
	aloLlMu.Unlock()
	return l != nil && l.Atender(w, r, que)
}

func (wa *WhatsAppClient) AloPedir(ctx context.Context, que string, r *http.Request) (any, error) {
	if que == "persona" {
		jid := waid.ParseUserID(networkid.UserID(r.URL.Query().Get("id")))
		if jid.User == "" || (jid.Server != types.HiddenUserServer && jid.Server != types.DefaultUserServer) {
			return nil, mautrix.MInvalidParam.WithMessage("No se sabe quién es")
		}
		return wa.aloQuien(jid), nil
	}
	if que == "publicar" {
		return wa.aloPublicar(ctx, r)
	}
	if que == "ajustes" {
		return wa.aloAjustes(ctx, r)
	}
	if que == "orden" {
		return wa.aloOrden(ctx)
	}
	return nil, mautrix.MUnrecognized.WithMessage("WhatsApp no tiene " + que)
}
