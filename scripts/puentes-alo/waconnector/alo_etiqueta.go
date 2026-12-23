// ALÓ! · pkg/connector/alo_etiqueta.go (lo copia scripts/parchar_puentes.py dentro del puente de WhatsApp, 0.9.5)
// Un chat tiene UNA etiqueta en Aló!: archivado, fijado o nada. WhatsApp las manda por separado, y al archivar manda siempre las dos
// («archivado: sí» y «fijado: no»): el puente leía la última como «sin etiqueta» y el chat volvía solo a la lista. Cuando una se apaga,
// aquí se mira cómo quedó el chat entero (WhatsApp lo guarda antes de avisar).

package connector

import (
	"context"
	"time"

	"go.mau.fi/whatsmeow/types"
	"maunium.net/go/mautrix/bridgev2"
	"maunium.net/go/mautrix/event"

	"go.mau.fi/mautrix-whatsapp/pkg/waid"
)

func (wa *WhatsAppClient) aloEtiqueta(jid types.JID) event.RoomTag {
	s, err := wa.GetStore().ChatSettings.GetChatSettings(context.Background(), jid)
	if err != nil {
		wa.UserLogin.Log.Warn().Err(err).Msg("Aló!: no se pudo ver si el chat está archivado")
		return ""
	}
	return aloCual(s, wa.Main.Config.PinnedTag, wa.Main.Config.ArchiveTag)
}

func aloCual(s types.LocalChatSettings, fijado, archivado event.RoomTag) event.RoomTag {
	switch {
	case s.Pinned:
		return fijado
	case s.Archived:
		return archivado
	}
	return ""
}

// aloOrden deja archivados y fijados en Aló! los chats que lo están en el WhatsApp del celu. Solo agrega: no saca de Archivados lo que ya estaba
func (wa *WhatsAppClient) aloOrden(ctx context.Context) (any, error) {
	portales, err := wa.Main.Bridge.GetAllPortalsWithMXID(ctx)
	if err != nil {
		return nil, err
	}
	archivados, fijados := 0, 0
	for _, p := range portales {
		if p.Receiver != "" && p.Receiver != wa.UserLogin.ID {
			continue
		}
		jid, err := waid.ParsePortalID(p.ID)
		if err != nil || jid == types.StatusBroadcastJID {
			continue
		}
		info := &bridgev2.ChatInfo{}
		wa.applyChatSettings(ctx, jid, info)
		if info.UserLocal == nil || info.UserLocal.Tag == nil {
			continue
		}
		if *info.UserLocal.Tag == wa.Main.Config.ArchiveTag {
			archivados++
		} else {
			fijados++
		}
		wa.handleWAUserLocalPortalInfo(jid, time.Now(), &bridgev2.UserLocalPortalInfo{Tag: info.UserLocal.Tag})
	}
	return map[string]any{"archivados": archivados, "fijados": fijados}, nil
}
