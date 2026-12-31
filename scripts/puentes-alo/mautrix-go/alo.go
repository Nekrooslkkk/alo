// ALÓ! · bridgev2/matrix/alo.go (lo copia scripts/parchar_puentes.py dentro de mautrix-go al armar los puentes)
// Una sola puerta para lo que Aló! le pide a una red y que mautrix no trae: historias de Instagram, llamadas de WhatsApp…
// La red lo atiende si su cliente tiene AloPedir; si no, contesta "no reconocido" y Aló! sigue sin eso.

package matrix

import (
	"context"
	"net/http"

	"go.mau.fi/util/exhttp"

	"maunium.net/go/mautrix"
	"maunium.net/go/mautrix/bridgev2"
)

type AloRedAPI interface {
	AloPedir(ctx context.Context, que string, r *http.Request) (any, error)
}

/* lo que necesita la conexión cruda (el audio y el video de las llamadas van por WebSocket). false = no era de aquí */
type AloRedHTTP interface {
	AloAtender(w http.ResponseWriter, r *http.Request, que string) bool
}

/*
estas dos funciones de mautrix suponen que cada cuenta ya está conectada. Al despertar puede haber una a medias, y eso no puede botar el puente entero:

	si fallan, queda anotado y se sigue como siempre (reconectando solo, más lento)
*/
func (prov *ProvisioningAPI) aloSinCaerse(f func()) {
	defer func() {
		if x := recover(); x != nil {
			prov.br.Bridge.Log.Error().Any("motivo", x).Msg("Aló!: no se pudo reconectar al tiro")
		}
	}()
	f()
}

func (prov *ProvisioningAPI) AloPedir(w http.ResponseWriter, r *http.Request) {
	/* mautrix corta en 64 KB lo que llega por aquí. Una foto para tu estado o tu perfil pesa más: hasta la 0.9.14, publicar fallaba con casi cualquier foto
	   de verdad (y las pruebas, con fotos chicas, no lo veían). El Servidor de Aló! ya limitó el tamaño antes de mandarla */
	if r.GetBody != nil {
		if b, err := r.GetBody(); err == nil && b != nil {
			r.Body = http.MaxBytesReader(w, b, 16<<20)
		}
	}
	if r.PathValue("que") == "copia" { // no hace falta estar conectado: alo_copia.go
		prov.aloCopia(w, r)
		return
	}
	/* 0.9.14.1: el PC despertó o cambió de red. Las conexiones de antes están muertas aunque todavía no lo sepan (se demoran hasta 3 minutos en notarlo) */
	if r.PathValue("que") == "despertar" {
		go func() {
			if n, ok := prov.br.Bridge.Network.(bridgev2.NetworkResettingNetwork); ok {
				prov.aloSinCaerse(n.ResetHTTPTransport) // y las que quedaron guardadas para la próxima petición, que también están muertas
			}
			prov.aloSinCaerse(prov.br.Bridge.ResetNetworkConnections)
		}()
		exhttp.WriteJSONResponse(w, http.StatusOK, map[string]any{"va": true})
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
