// ALÓ! · bridgev2/matrix/alo.go (lo copia scripts/parchar_puentes.py dentro de mautrix-go al armar los puentes)
// Una sola puerta para lo que Aló! le pide a una red y que mautrix no trae: historias de Instagram, stickers propios…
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

func (prov *ProvisioningAPI) AloPedir(w http.ResponseWriter, r *http.Request) {
	login := prov.GetLoginForRequest(w, r)
	if login == nil {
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
