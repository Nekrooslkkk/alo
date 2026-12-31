#!/usr/bin/env python3
# ALÓ! · scripts/parchar_puentes.py — los cambios de Aló! a los puentes de mautrix (se aplican al armarlos).
#   mautrix-go (la base de todos los puentes):
#     - recibe en las transacciones los datos de sala que la persona cambió en Aló! (m.tag = archivar/fijar,
#       com.beeper.mute = silenciar, m.marked_unread) y se los pasa al puente como "datos de la cuenta";
#     - alo/copia: una copia de los chats de una persona, sin sesiones, para llevársela a otro servidor suyo (0.9);
#     - una puerta /_matrix/provision/v3/alo/{que} para lo que Aló! le pide a una red y mautrix no trae (0.7.5);
#     - alo/despertar: reconectar todo ya, cuando el PC despierta o cambia de red (0.9.14.1);
#     - la base de datos con llave (0.9.14.1);
#   mautrix-whatsapp:
#     - archivar en Aló! archiva en el celu (el puente original solo fijaba);
#     - archivar un chat no se deshace solo cuando WhatsApp además le saca el pin (0.9.5);
#     - los estados de las últimas 24 horas también al conectar, no solo los que lleguen después (0.8);
#     - los videos con su foto de portada (0.9);
#     - alo/ajustes: privacidad, info, nombre, foto, temporales y bloqueados, cambiados en WhatsApp de verdad (0.9.13.1);
#     - las llamadas y videollamadas con la misma sesión (0.8.1): pkg/meowcaller (copia de github.com/purpshell/meowcaller,
#       MIT, compilada contra la librería de WhatsApp del puente) y pkg/aloll (scripts/puentes-alo/llamadas/).
#   mautrix-meta (Instagram, 0.7.5):
#     - alo/historias: las historias de la gente que sigues, para verlas en Estados (scripts/puentes-alo/).
# Uso: python3 scripts/parchar_puentes.py mautrix-go CARPETA      (o)      ... whatsapp CARPETA CARPETA_DE_MEOWCALLER      (o)      ... instagram CARPETA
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


def poner_meowcaller(de, a, modulo):
    """copia el motor de llamadas dentro del puente, con la librería de WhatsApp (whatsmeow) y la de cifrado que usa el puente"""
    de, a, n = pathlib.Path(de), pathlib.Path(a), 0
    for f in de.rglob("*"):
        r = f.relative_to(de)
        if not f.is_file() or f.name.endswith("_test.go") or r.parts[0] in ("examples", "scripts", "docs", "datasheets") or (r.parts[0] == "diag" and len(r.parts) > 2):
            continue
        if f.suffix not in (".go", ".bin") and r.name != "LICENSE":
            continue
        (a / r).parent.mkdir(parents=True, exist_ok=True)
        if f.suffix == ".go":
            (a / r).write_text(con_whatsmeow(f.read_text(encoding="utf-8"), modulo), encoding="utf-8")
            n += 1
        else:
            (a / r).write_bytes(f.read_bytes())
    if n < 60:
        sys.exit(f"parche: meowcaller vino incompleto ({n} archivos)")


def con_whatsmeow(t, modulo):
    return (t.replace("github.com/polymorfa/hypermeow", "go.mau.fi/whatsmeow").replace("github.com/polymorfa/libsignal-protocol-go", "go.mau.fi/libsignal")
             .replace("github.com/purpshell/meowcaller", f"{modulo}/pkg/meowcaller"))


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
    if "event.AccountDataRoomTags," not in pathlib.Path(f"{d}/bridgev2/matrix/connector.go").read_text(encoding="utf-8"):  # desde la 0.34 ya viene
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
    copiar("mautrix-go/alo_copia.go", f"{d}/bridgev2/matrix/alo_copia.go")
    copiar("mautrix-go/alo_copia_test.go", f"{d}/bridgev2/matrix/alo_copia_test.go")
    # 0.9.14.1: la base del puente (ahí vive la sesión), con llave
    copiar("mautrix-go/alo_llave.go", f"{d}/bridgev2/matrix/alo_llave.go")
    copiar("mautrix-go/alo_llave_test.go", f"{d}/bridgev2/matrix/alo_llave_test.go")
    cambiar(f"{d}/bridgev2/matrix/mxmain/main.go", """	var err error
	br.DB, err = dbutil.NewFromConfig(""", """	dbConfig.URI = matrix.AloBase(dbConfig.URI, dbConfig.Type, br.Log) // Aló!
	var err error
	br.DB, err = dbutil.NewFromConfig(""")
    cambiar(f"{d}/bridgev2/matrix/mxmain/main.go", """	err = br.PostMigrate(ctx)
""", """	matrix.AloBaseLista() // Aló!
	err = br.PostMigrate(ctx)
""")


def whatsapp(d, meowcaller):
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


    modulo = "go.mau.fi/mautrix-whatsapp"
    poner_meowcaller(meowcaller, f"{d}/pkg/meowcaller", modulo)
    pathlib.Path(f"{d}/pkg/aloll").mkdir(parents=True, exist_ok=True)
    pathlib.Path(f"{d}/pkg/aloll/llamadas.go").write_text(con_whatsmeow((ALO / "llamadas/llamadas.go").read_text(encoding="utf-8"), modulo), encoding="utf-8")
    copiar("waconnector/alo_llamadas.go", f"{d}/pkg/connector/alo_llamadas.go")
    cambiar(f"{d}/pkg/connector/client.go", """		w.Client.UseRetryMessageStore = wa.Config.UseWhatsAppRetryStore
""", """		w.Client.UseRetryMessageStore = wa.Config.UseWhatsAppRetryStore
		w.aloEnganchar() // Aló!: llamadas (antes de conectar)
""")
    # 0.9: los videos llegan con su foto de portada (WhatsApp la manda adentro del mensaje, pero el puente la botaba)
    cambiar(f"{d}/pkg/msgconv/wa-media.go", """	if thumbnailData != nil && thumbnailInfo != nil {
		var err error""", """	if thumbnailData == nil && part.MessageEventContent != nil && part.MsgType == event.MsgVideo {
		thumbnailData, thumbnailInfo = aloPortada(message) // Aló!
	}
	if thumbnailData != nil && thumbnailInfo != nil {
		var err error""")
    copiar("msgconv/alo_portada.go", f"{d}/pkg/msgconv/alo_portada.go")
    # 0.9.5: al archivar, WhatsApp manda dos órdenes («archivado» y «sin pin»). La segunda se leía como «sin etiqueta» y lo desarchivaba en Aló!
    for fun, tag in (("Archive", "ArchiveTag"), ("Pin", "PinnedTag")):
        campo = {"Archive": "Archived", "Pin": "Pinned"}[fun]
        cambiar(f"{d}/pkg/connector/handlewhatsapp.go", f"""	if evt.Action.Get{campo}() {{
		tag = wa.Main.Config.{tag}
	}}
""", f"""	if evt.Action.Get{campo}() {{
		tag = wa.Main.Config.{tag}
	}} else {{
		tag = wa.aloEtiqueta(evt.JID) // Aló!: sacarle el pin a un chat archivado no lo desarchiva (ni al revés)
	}}
""")
    copiar("waconnector/alo_etiqueta.go", f"{d}/pkg/connector/alo_etiqueta.go")
    copiar("waconnector/alo_etiqueta_test.go", f"{d}/pkg/connector/alo_etiqueta_test.go")
    copiar("waconnector/alo_estados.go", f"{d}/pkg/connector/alo_estados.go")
    copiar("waconnector/alo_publicar.go", f"{d}/pkg/connector/alo_publicar.go")
    # 0.9.13.1: tus ajustes de WhatsApp (privacidad, info, foto, temporales, bloqueados) desde Aló!
    copiar("waconnector/alo_ajustes.go", f"{d}/pkg/connector/alo_ajustes.go")
    copiar("waconnector/alo_ajustes_test.go", f"{d}/pkg/connector/alo_ajustes_test.go")
    # 0.9.14.1: reconectarse ya, también si estaba esperando para reintentar
    copiar("waconnector/alo_despertar.go", f"{d}/pkg/connector/alo_despertar.go")
    cambiar(f"{d}/pkg/connector/connector.go", """		login.Client.(*WhatsAppClient).Client.ResetConnection()
""", """		login.Client.(*WhatsAppClient).aloDespertar() // Aló!
""")
    cambiar(f"{d}/pkg/connector/backfill.go", """			Msg("Ignoring history sync")
		return nil""", """			Msg("Ignoring history sync")
		wa.aloEstadosGuardados(ctx, evt.GetStatusV3Messages()) // Aló!
		return nil""")


def instagram(d):
    copiar("instameow/alo_historias.go", f"{d}/pkg/instameow/alo_historias.go")
    copiar("igconnector/alo.go", f"{d}/pkg/igconnector/alo.go")
    # 0.9.5: con la sesión web, para mandar un sticker o una foto se le preguntaba a Instagram el número del chat aunque ya estuviera anotado, y si
    # no contestaba no salía nada («failed to fetch IGIDs»)
    cambiar(f"{d}/pkg/igconnector/handlematrix.go", """	res, err := ic.Client.FetchThreadID(ctx, fbid)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch IGIDs: %w", err)
	}""", """	guardado := &instameow.ThreadIGIDs{} // Aló!
	guardado.ShortID, _ = ic.Main.DB.GetIGChatForFBID(ctx, fbid, ic.UserLogin.ID)
	guardado.LongID, _ = ic.Main.DB.GetIGThreadForFBID(ctx, fbid, ic.UserLogin.ID)
	if guardado.ShortID != "" && guardado.LongID != "" {
		return guardado, nil
	}
	res, err := ic.Client.FetchThreadID(ctx, fbid)
	if err != nil && guardado.ShortID != "" {
		return guardado, nil // con el corto alcanza para mandar
	}
	if err != nil {
		return nil, fmt.Errorf("failed to fetch IGIDs: %w", err)
	}""")
    copiar("igconnector/alo_reel.go", f"{d}/pkg/igconnector/alo_reel.go")
    copiar("igconnector/alo_reel_test.go", f"{d}/pkg/igconnector/alo_reel_test.go")
    # 0.9.5: el reel que no alcanzó a llegar se puede pedir de nuevo tocándolo
    cambiar(f"{d}/pkg/msgconv/igconv/xma.go", """		basePart.Extra["fi.mau.instagram.xma_fetch_status"] = fetchStatus
		return basePart
""", """		basePart.Extra["fi.mau.instagram.xma_fetch_status"] = fetchStatus
		aloPendiente(basePart, xma.TitleText, targetURL, targetID, isStory, fetchErr) // Aló!
		return basePart
""")
    copiar("instameow/alo_publicar.go", f"{d}/pkg/instameow/alo_publicar.go")
    copiar("instameow/alo_publicar_test.go", f"{d}/pkg/instameow/alo_publicar_test.go")
    # respondieron tu historia, te mencionaron, te compartieron algo: que se sepa qué es y que venga la foto
    copiar("igconv/alo_historia.go", f"{d}/pkg/msgconv/igconv/alo_historia.go")
    copiar("igconv/alo_historia_test.go", f"{d}/pkg/msgconv/igconv/alo_historia_test.go")
    cambiar(f"{d}/pkg/msgconv/igconv/from-instagram.go", """	if msg.IGItemID != "" {
		for _, part := range cm.Parts {""", """	mc.aloHistoria(ctx, cm, msg) // Aló!
	if msg.IGItemID != "" {
		for _, part := range cm.Parts {""")


def telegram(d):
    copiar("tgconnector/alo_publicar.go", f"{d}/pkg/connector/alo_publicar.go")
    # 0.9.5: archivar también funciona en Telegram (antes solo se podía fijar)
    copiar("tgconnector/alo_archivo.go", f"{d}/pkg/connector/alo_archivo.go")
    cambiar(f"{d}/pkg/connector/handlematrix.go", """	_, err = tc.client.API().MessagesToggleDialogPin(ctx, &tg.MessagesToggleDialogPinRequest{""", """	// Aló!: archivar en Aló! también archiva en Telegram, y solo se toca el pin si cambió
	if err = tc.aloArchivar(ctx, msg, inputPeer); err != nil {
		return err
	}
	if _, cambio := aloCambio(msg, event.RoomTagFavourite); !cambio {
		return nil
	}

	_, err = tc.client.API().MessagesToggleDialogPin(ctx, &tg.MessagesToggleDialogPinRequest{""")
    cambiar(f"{d}/pkg/connector/handletelegram.go", """	case *tg.UpdatePinnedDialogs:
		return tc.onPinnedDialogs(ctx, e, update)
""", """	case *tg.UpdatePinnedDialogs:
		return tc.onPinnedDialogs(ctx, e, update)
	case *tg.UpdateFolderPeers: // Aló!
		return tc.aloCarpetas(update)
""")


if __name__ == "__main__":
    {"mautrix-go": mautrix_go, "whatsapp": whatsapp, "instagram": instagram, "telegram": telegram}[sys.argv[1]](*sys.argv[2:])
    print("parchado:", sys.argv[1])
