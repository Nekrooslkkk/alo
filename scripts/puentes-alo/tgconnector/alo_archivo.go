// ALÓ! · pkg/connector/alo_archivo.go (lo copia scripts/parchar_puentes.py dentro de mautrix-telegram, 0.9.5)
// Archivar: en Telegram es mover el chat a la carpeta 1. El puente solo sabía fijar; así, archivar en Aló! archiva en Telegram y al revés.

package connector

import (
	"context"
	"fmt"

	"maunium.net/go/mautrix/bridgev2"
	"maunium.net/go/mautrix/bridgev2/simplevent"
	"maunium.net/go/mautrix/event"

	"go.mau.fi/mautrix-telegram/pkg/gotd/tg"
)

const aloCarpetaArchivo = 1

/* aloCambio dice si una etiqueta quedó puesta y si eso cambió. Sin saber cómo estaba antes, se da por cambiada */
func aloCambio(msg *bridgev2.MatrixRoomTag, tag event.RoomTag) (esta, cambio bool) {
	_, esta = msg.Content.Tags[tag]
	if msg.PrevContent == nil {
		return esta, true
	}
	_, antes := msg.PrevContent.Tags[tag]
	return esta, antes != esta
}

func (tc *TelegramClient) aloArchivar(ctx context.Context, msg *bridgev2.MatrixRoomTag, peer tg.InputPeerClass) error {
	on, cambio := aloCambio(msg, event.RoomTagLowPriority)
	if !cambio || msg.PrevContent == nil && !on {
		return nil
	}
	carpeta := 0
	if on {
		carpeta = aloCarpetaArchivo
	}
	if _, err := tc.client.API().FoldersEditPeerFolders(ctx, []tg.InputFolderPeer{{Peer: peer, FolderID: carpeta}}); err != nil {
		return fmt.Errorf("no se pudo archivar en Telegram: %w", err)
	}
	return nil
}

/* lo archivaron (o lo sacaron del archivo) en el Telegram del celu */
func (tc *TelegramClient) aloCarpetas(msg *tg.UpdateFolderPeers) error {
	for _, fp := range msg.FolderPeers {
		var tag event.RoomTag
		if fp.FolderID == aloCarpetaArchivo {
			tag = event.RoomTagLowPriority
		}
		if err := resultToError(tc.main.Bridge.QueueRemoteEvent(tc.userLogin, &simplevent.ChatInfoChange{
			ChatInfoChange: &bridgev2.ChatInfoChange{ChatInfo: &bridgev2.ChatInfo{UserLocal: &bridgev2.UserLocalPortalInfo{Tag: &tag}}},
			EventMeta:      simplevent.EventMeta{Type: bridgev2.RemoteEventChatInfoChange, PortalKey: tc.makePortalKeyFromPeer(fp.Peer, 0)},
		})); err != nil {
			return err
		}
	}
	return nil
}
