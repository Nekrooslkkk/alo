// Aló! · los estados de las últimas 24 horas al conectar WhatsApp (0.8).
//
// Al vincular un equipo, el celu manda los estados que todavía están vivos (INITIAL_STATUS_V3). El puente original los bota
// («Ignoring history sync») y solo muestra los que se publican después: por eso Estados se veía vacío. Aquí entran como si
// acabaran de llegar, con su hora de verdad.
package connector

import (
	"context"
	"sort"
	"time"

	"github.com/rs/zerolog"
	"go.mau.fi/whatsmeow/proto/waWeb"
	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
)

const aloDuraEstado = 24 * time.Hour

func (wa *WhatsAppClient) aloEstadosGuardados(ctx context.Context, lista []*waWeb.WebMessageInfo) {
	if !wa.Main.Config.EnableStatusBroadcast || len(lista) == 0 {
		return
	}
	log := zerolog.Ctx(ctx)
	vivos := make([]*events.Message, 0, len(lista))
	for _, m := range lista {
		evt, err := wa.Client.ParseWebMessage(types.StatusBroadcastJID, m)
		if err != nil {
			log.Debug().Err(err).Msg("Aló!: un estado guardado no se entendió")
			continue
		}
		if evt.Info.IsFromMe || evt.Message == nil || time.Since(evt.Info.Timestamp) > aloDuraEstado {
			continue
		}
		vivos = append(vivos, evt)
	}
	sort.SliceStable(vivos, func(i, j int) bool { return vivos[i].Info.Timestamp.Before(vivos[j].Info.Timestamp) })
	log.Info().Int("recibidos", len(lista)).Int("vivos", len(vivos)).Msg("Aló!: estados de las últimas 24 horas")
	for _, evt := range vivos {
		if ctx.Err() != nil {
			return
		}
		wa.handleWAMessage(ctx, evt)
	}
}
