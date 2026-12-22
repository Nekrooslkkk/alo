// ALÓ! · bridgev2/matrix/alo.go (lo copia scripts/parchar_puentes.py dentro de mautrix-go al armar los puentes)
// Una sola puerta para lo que Aló! le pide a una red y que mautrix no trae: historias de Instagram, llamadas de WhatsApp…
// La red lo atiende si su cliente tiene AloPedir; si no, contesta "no reconocido" y Aló! sigue sin eso.

package matrix

import (
	"context"
	"net/http"

	"go.mau.fi/util/exhttp"

	"maunium.net/go/mautrix"
)

type AloRedAPI interface {
	AloPedir(ctx context.Context, que string, r *http.Request) (any, error)
}

/* lo que necesita la conexión cruda (el audio y el video de las llamadas van por WebSocket). false = no era de aquí */
type AloRedHTTP interface {
	AloAtender(w http.ResponseWriter, r *http.Request, que string) bool
}

func (prov *ProvisioningAPI) AloPedir(w http.ResponseWriter, r *http.Request) {
	if r.PathValue("que") == "copia" { // no hace falta estar conectado: alo_copia.go
		prov.aloCopia(w, r)
		return
	}
	login := prov.GetLoginForRequest(w, r)
	if login == nil {
		return
	}
	if h, ok := login.Client.(AloRedHTTP); ok && h.AloAtender(w, r, r.PathValue("que")) {
		return
	}
	api, ok := login.Client.(AloRedAPI)
	if !ok {
		mautrix.MUnrecognized.WithMessage("Esta red no tiene eso").Write(w)
		return
	}
	resp, err := api.AloPedir(r.Context(), r.PathValue("que"), r)
	if err != nil {
		RespondWithError(w, err, "La red no contestó: "+err.Error())
		return
	}
	exhttp.WriteJSONResponse(w, http.StatusOK, resp)
}
