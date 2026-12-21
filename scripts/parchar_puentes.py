#!/usr/bin/env python3
# ALÓ! · scripts/parchar_puentes.py — los cambios de Aló! a los puentes de mautrix (se aplican al armarlos).
#   mautrix-go (la base de todos los puentes):
#     - recibe en las transacciones los datos de sala que la persona cambió en Aló! (m.tag = archivar/fijar,
#       com.beeper.mute = silenciar, m.marked_unread) y se los pasa al puente como "datos de la cuenta";
#     - una puerta /_matrix/provision/v3/alo/{que} para lo que Aló! le pide a una red y mautrix no trae (0.7.5);
#   mautrix-whatsapp:
#     - archivar en Aló! archiva en el celu (el puente original solo fijaba);
#     - los estados de las últimas 24 horas también al conectar, no solo los que lleguen después (0.8).
#   mautrix-meta (Instagram, 0.7.5):
#     - alo/historias: las historias de la gente que sigues, para verlas en Estados (scripts/puentes-alo/).
# Uso: python3 scripts/parchar_puentes.py mautrix-go CARPETA      (o)      ... whatsapp CARPETA      (o)      ... instagram CARPETA
# Falla fuerte si algo no calza: así nunca se arma un puente a medio parchar.
import sys, pathlib, shutil

ALO = pathlib.Path(__file__).resolve().parent / "puentes-alo"


def copiar(de, a):
    """archivos nuevos de Aló! (scripts/puentes-alo/…) dentro del puente"""
    shutil.copyfile(ALO / de, pathlib.Path(a))


def cambiar(archivo, viejo, nuevo):
    p = pathlib.Path(archivo)
    t = p.read_text(encoding="utf-8")
    if nuevo in t:
        return  # ya estaba parchado
    if t.count(viejo) != 1:
        sys.exit(f"parche: no calza en {archivo}: {viejo[:70]!r}")
    p.write_text(t.replace(viejo, nuevo), encoding="utf-8")


def mautrix_go(d):
    cambiar(f"{d}/appservice/http.go", """		} else {
			evt.Mautrix.EventSource = event.SourceTimeline
			evt.Type.Class = event.MessageEventType
		}""", """		} else if evt.Type.Type == "m.tag" || evt.Type.Type == "com.beeper.mute" || evt.Type.Type == "m.marked_unread" {
			// Aló!: el Servidor de Aló! manda aquí lo que la persona cambió en un chat (archivar, fijar, silenciar)
			evt.Mautrix.EventSource = event.SourceAccountData
			evt.Type.Class = event.AccountDataEventType
		} else {
			evt.Mautrix.EventSource = event.SourceTimeline
			evt.Type.Class = event.MessageEventType
		}""")
    cambiar(f"{d}/bridgev2/matrix/connector.go", """		event.BeeperAcceptMessageRequest,
	} {""", """		event.BeeperAcceptMessageRequest,
		event.AccountDataRoomTags, event.AccountDataBeeperMute, event.AccountDataMarkedUnread, // Aló!
	} {""")
    cambiar(f"{d}/bridgev2/matrix/provisioning.go", """	prov.Router.HandleFunc("GET /v3/image_pack/list", prov.ListImagePacks)
""", """	prov.Router.HandleFunc("GET /v3/image_pack/list", prov.ListImagePacks)
	prov.Router.HandleFunc("GET /v3/alo/{que}", prov.AloPedir)  // Aló!
	prov.Router.HandleFunc("POST /v3/alo/{que}", prov.AloPedir) // Aló!
""")
    copiar("mautrix-go/alo.go", f"{d}/bridgev2/matrix/alo.go")


def whatsapp(d):
    cambiar(f"{d}/pkg/connector/handlematrix.go", """	defer wa.mcTrack(msg, time.Now(), &retErr)
	_, isFavorite := msg.Content.Tags[event.RoomTagFavourite]
	return wa.Client.SendAppState(ctx, appstate.BuildPin(chatJID, isFavorite))""", """	defer wa.mcTrack(msg, time.Now(), &retErr)
	_, isFavorite := msg.Content.Tags[event.RoomTagFavourite]
	// Aló!: archivar en Aló! también archiva en el celu (solo lo que cambió)
	if archiveTag := wa.Main.Config.ArchiveTag; archiveTag != "" {
		_, isArchived := msg.Content.Tags[archiveTag]
		wasArchived := false
		if msg.PrevContent != nil {
			_, wasArchived = msg.PrevContent.Tags[archiveTag]
		}
		if msg.PrevContent == nil || isArchived != wasArchived {
			lastTS, lastKey, err := wa.getLastMessageInfo(ctx, chatJID, msg.Portal.PortalKey)
			if err != nil {
				return err
			}
			if err = wa.Client.SendAppState(ctx, appstate.BuildArchive(chatJID, isArchived, lastTS, lastKey)); err != nil {
				return err
			}
		}
	}
	if msg.PrevContent != nil {
		if _, wasFavorite := msg.PrevContent.Tags[event.RoomTagFavourite]; wasFavorite == isFavorite {
			return nil
		}
	}
	return wa.Client.SendAppState(ctx, appstate.BuildPin(chatJID, isFavorite))""")


    copiar("waconnector/alo_estados.go", f"{d}/pkg/connector/alo_estados.go")
    cambiar(f"{d}/pkg/connector/backfill.go", """			Msg("Ignoring history sync")
		return nil""", """			Msg("Ignoring history sync")
		wa.aloEstadosGuardados(ctx, evt.GetStatusV3Messages()) // Aló!
		return nil""")


def instagram(d):
    copiar("instameow/alo_historias.go", f"{d}/pkg/instameow/alo_historias.go")
    copiar("igconnector/alo.go", f"{d}/pkg/igconnector/alo.go")


if __name__ == "__main__":
    {"mautrix-go": mautrix_go, "whatsapp": whatsapp, "instagram": instagram}[sys.argv[1]](sys.argv[2])
    print("parchado:", sys.argv[1])
