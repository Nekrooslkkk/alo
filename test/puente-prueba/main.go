// Puente de PRUEBA para Aló! — una red de mentira ("Prueba") hecha con el mismo armazón (bridgev2 de mautrix) que
// usan los puentes de WhatsApp, Instagram, Messenger y Telegram. Sirve para probar el Servidor de Aló! sin un
// celular de verdad: al conectarse, Ana te escribe, reacciona, edita y borra; Beto escribe en un grupo; y lo que
// tú mandas desde Aló! llega al puente y Ana te contesta "eco: …".
//
// No se reparte con Aló!: lo usa test/prueba_puentes.js.
package main

import (
	"bytes"
	"context"
	"encoding/binary"
	"fmt"
	"image"
	"image/color"
	_ "image/jpeg"
	"image/png"
	"io"
	"math"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"maunium.net/go/mautrix/bridgev2"
	"maunium.net/go/mautrix/bridgev2/database"
	"maunium.net/go/mautrix/bridgev2/matrix/mxmain"
	"maunium.net/go/mautrix/bridgev2/networkid"
	"maunium.net/go/mautrix/bridgev2/simplevent"
	"maunium.net/go/mautrix/bridgev2/status"
	"maunium.net/go/mautrix/event"

	up "go.mau.fi/util/configupgrade"

	"alo/puenteprueba/aloll"
)

type Red struct{ br *bridgev2.Bridge }

func (r *Red) Init(br *bridgev2.Bridge)              { r.br = br }
func (r *Red) Start(ctx context.Context) error       { return nil }
func (r *Red) GetDBMetaTypes() database.MetaTypes    { return database.MetaTypes{} }
func (r *Red) GetBridgeInfoVersion() (int, int)      { return 1, 1 }
func (r *Red) GetConfig() (string, any, up.Upgrader) { return "", nil, up.NoopUpgrader }
func (r *Red) GetCapabilities() *bridgev2.NetworkGeneralCapabilities {
	return &bridgev2.NetworkGeneralCapabilities{}
}
func (r *Red) GetName() bridgev2.BridgeName {
	return bridgev2.BridgeName{DisplayName: "Prueba", NetworkURL: "https://example.com", NetworkID: "prueba",
		BeeperBridgeType: "prueba", DefaultPort: 29399}
}

func (r *Red) LoadUserLogin(ctx context.Context, login *bridgev2.UserLogin) error {
	login.Client = &Cliente{login: login}
	return nil
}

func (r *Red) GetLoginFlows() []bridgev2.LoginFlow {
	return []bridgev2.LoginFlow{{Name: "Nombre", Description: "Escribe cualquier nombre", ID: "nombre"}}
}

func (r *Red) CreateLogin(ctx context.Context, user *bridgev2.User, flowID string) (bridgev2.LoginProcess, error) {
	return &Ingreso{user: user}, nil
}

/* ---------------- el inicio de sesión: un campo y listo ---------------- */

type Ingreso struct{ user *bridgev2.User }

func (i *Ingreso) Start(ctx context.Context) (*bridgev2.LoginStep, error) {
	return &bridgev2.LoginStep{Type: bridgev2.LoginStepTypeUserInput, StepID: "cl.alo.prueba.nombre",
		Instructions: "Escribe un nombre",
		UserInputParams: &bridgev2.LoginUserInputParams{Fields: []bridgev2.LoginInputDataField{
			{Type: bridgev2.LoginInputFieldTypeUsername, ID: "nombre", Name: "Nombre"}}}}, nil
}

func (i *Ingreso) SubmitUserInput(ctx context.Context, input map[string]string) (*bridgev2.LoginStep, error) {
	nombre := strings.TrimSpace(input["nombre"])
	if nombre == "" {
		return nil, fmt.Errorf("falta el nombre")
	}
	login, err := i.user.NewLogin(ctx, &database.UserLogin{ID: networkid.UserLoginID(nombre), RemoteName: nombre}, &bridgev2.NewLoginParams{
		DeleteOnConflict: true,
		LoadUserLogin: func(ctx context.Context, l *bridgev2.UserLogin) error {
			l.Client = &Cliente{login: l}
			return nil
		},
	})
	if err != nil {
		return nil, err
	}
	go login.Client.Connect(login.Log.WithContext(context.Background()))
	return &bridgev2.LoginStep{Type: bridgev2.LoginStepTypeComplete, StepID: "cl.alo.prueba.listo", Instructions: "Listo",
		CompleteParams: &bridgev2.LoginCompleteParams{UserLoginID: login.ID, UserLogin: login}}, nil
}

func (i *Ingreso) Cancel() {}

/* ---------------- la "red": Ana y Beto ---------------- */

type Cliente struct {
	login *bridgev2.UserLogin
	once  sync.Once
	n     int
	mu    sync.Mutex
}

func (c *Cliente) yo() networkid.UserID { return networkid.UserID(c.login.ID) }

func (c *Cliente) sala(id string) networkid.PortalKey {
	return networkid.PortalKey{ID: networkid.PortalID(id), Receiver: c.login.ID}
}

func texto(t string) func(ctx context.Context, p *bridgev2.Portal, in bridgev2.MatrixAPI, d string) (*bridgev2.ConvertedMessage, error) {
	return func(ctx context.Context, p *bridgev2.Portal, in bridgev2.MatrixAPI, d string) (*bridgev2.ConvertedMessage, error) {
		return &bridgev2.ConvertedMessage{Parts: []*bridgev2.ConvertedMessagePart{{Type: event.EventMessage,
			Content: &event.MessageEventContent{MsgType: event.MsgText, Body: d}}}}, nil
	}
}

func (c *Cliente) mensaje(sala, de, id, t string, cuando time.Time) {
	c.login.Bridge.QueueRemoteEvent(c.login, &simplevent.Message[string]{
		EventMeta: simplevent.EventMeta{Type: bridgev2.RemoteEventMessage, PortalKey: c.sala(sala), CreatePortal: true,
			Sender: bridgev2.EventSender{Sender: networkid.UserID(de)}, Timestamp: cuando},
		ID: networkid.MessageID(id), Data: t, ConvertMessageFunc: texto(t),
	})
}

var partio = time.Now().UnixMilli()

/* 0.9.14.1: cuántas veces le pidieron reconectarse ya */
var conexiones atomic.Int32

func (r *Red) ResetNetworkConnections() { conexiones.Add(1) }
func (r *Red) ResetHTTPTransport()      { panic("una cuenta a medio conectar") } // le puede pasar a una de verdad: el puente no se puede caer

func (c *Cliente) Connect(ctx context.Context) {
	c.once.Do(func() {
		go func() {
			time.Sleep(500 * time.Millisecond)
			hace := time.Now().Add(-10 * time.Minute)
			c.mensaje("ana", "ana", "m1", "Hola! Soy Ana, te escribo desde la red de prueba", hace)
			c.mensaje("ana", "ana", "m2", "Este mensaje lo voy a editar", hace.Add(time.Minute))
			c.mensaje("ana", "ana", "m3", "Y este lo voy a borrar", hace.Add(2*time.Minute))
			c.mensaje("grupo", "beto", "g1", "Hola grupo! Soy Beto", hace.Add(3*time.Minute))
			time.Sleep(time.Second)
			c.login.Bridge.QueueRemoteEvent(c.login, &simplevent.Reaction{
				EventMeta: simplevent.EventMeta{Type: bridgev2.RemoteEventReaction, PortalKey: c.sala("ana"),
					Sender: bridgev2.EventSender{Sender: "ana"}, Timestamp: time.Now()},
				TargetMessage: "m1", Emoji: "❤️", EmojiID: "corazon",
			})
			c.login.Bridge.QueueRemoteEvent(c.login, &simplevent.Message[string]{
				EventMeta: simplevent.EventMeta{Type: bridgev2.RemoteEventEdit, PortalKey: c.sala("ana"),
					Sender: bridgev2.EventSender{Sender: "ana"}, Timestamp: time.Now()},
				TargetMessage: "m2", Data: "Este mensaje ya está editado ✏️",
				ConvertEditFunc: func(ctx context.Context, p *bridgev2.Portal, in bridgev2.MatrixAPI, existing []*database.Message, d string) (*bridgev2.ConvertedEdit, error) {
					return &bridgev2.ConvertedEdit{ModifiedParts: []*bridgev2.ConvertedEditPart{{Part: existing[0], Type: event.EventMessage,
						Content: &event.MessageEventContent{MsgType: event.MsgText, Body: d}}}}, nil
				},
			})
			c.login.Bridge.QueueRemoteEvent(c.login, &simplevent.MessageRemove{
				EventMeta: simplevent.EventMeta{Type: bridgev2.RemoteEventMessageRemove, PortalKey: c.sala("ana"),
					Sender: bridgev2.EventSender{Sender: "ana"}, Timestamp: time.Now()},
				TargetMessage: "m3",
			})
			/* una foto de Ana (un cuadrito de colores hecho acá mismo) */
			c.login.Bridge.QueueRemoteEvent(c.login, &simplevent.Message[string]{
				EventMeta: simplevent.EventMeta{Type: bridgev2.RemoteEventMessage, PortalKey: c.sala("ana"),
					Sender: bridgev2.EventSender{Sender: "ana"}, Timestamp: time.Now()},
				ID: "m5", Data: "foto",
				ConvertMessageFunc: func(ctx context.Context, p *bridgev2.Portal, in bridgev2.MatrixAPI, d string) (*bridgev2.ConvertedMessage, error) {
					img := image.NewRGBA(image.Rect(0, 0, 64, 48))
					for y := 0; y < 48; y++ {
						for x := 0; x < 64; x++ {
							img.Set(x, y, color.RGBA{uint8(x * 4), uint8(y * 5), 160, 255})
						}
					}
					var buf bytes.Buffer
					_ = png.Encode(&buf, img)
					url, _, err := in.UploadMedia(ctx, p.MXID, buf.Bytes(), "foto-de-ana.png", "image/png")
					if err != nil {
						return nil, err
					}
					return &bridgev2.ConvertedMessage{Parts: []*bridgev2.ConvertedMessagePart{{Type: event.EventMessage,
						Content: &event.MessageEventContent{MsgType: event.MsgImage, Body: "Mira esta foto", FileName: "foto-de-ana.png", URL: url,
							Info: &event.FileInfo{MimeType: "image/png", Width: 64, Height: 48, Size: buf.Len()}}}}}, nil
				},
			})
			/* 0.7: un chat archivado en "el celu", uno silenciado, una solicitud, una comunidad con su grupo y un estado */
			c.mensaje("carla", "carla", "c1", "Este chat lo tienes archivado en el celu", hace.Add(4*time.Minute))
			c.mensaje("dani", "dani", "d1", "Este chat lo tienes silenciado", hace.Add(5*time.Minute))
			c.mensaje("eva", "eva", "e1", "Hola, no me tienes agregada: soy una solicitud", time.Now().Add(-time.Minute))
			c.mensaje("vecinos", "beto", "v1", "Hola vecinos, esto es un grupo de una comunidad", hace.Add(6*time.Minute))
			c.medio("status@broadcast", "ana", "s1", "Mi estado de hoy", time.Now().Add(-5*time.Minute), "estado")
			c.medio("grupo", "beto", "st1", "", time.Now().Add(-4*time.Minute), "sticker")
			c.medio("ana", "ana", "vz1", "", time.Now().Add(-3*time.Minute), "voz")
			/* lo que "escribiste desde el celu" aparece como tuyo (doble títere) */
			c.login.Bridge.QueueRemoteEvent(c.login, &simplevent.Message[string]{
				EventMeta: simplevent.EventMeta{Type: bridgev2.RemoteEventMessage, PortalKey: c.sala("ana"),
					Sender: bridgev2.EventSender{IsFromMe: true, Sender: c.yo()}, Timestamp: time.Now()},
				ID: "m4", Data: "Esto lo escribí desde el celu", ConvertMessageFunc: texto("Esto lo escribí desde el celu"),
			})
		}()
	})
	c.login.BridgeState.Send(statusConectado())
}

/* una foto, un sticker o una nota de voz, hechos acá mismo (sin archivos de afuera) */
func (c *Cliente) medio(sala, de, id, t string, cuando time.Time, tipo string) {
	c.login.Bridge.QueueRemoteEvent(c.login, &simplevent.Message[string]{
		EventMeta: simplevent.EventMeta{Type: bridgev2.RemoteEventMessage, PortalKey: c.sala(sala), CreatePortal: true,
			Sender: bridgev2.EventSender{Sender: networkid.UserID(de)}, Timestamp: cuando},
		ID: networkid.MessageID(id), Data: t,
		ConvertMessageFunc: func(ctx context.Context, p *bridgev2.Portal, in bridgev2.MatrixAPI, d string) (*bridgev2.ConvertedMessage, error) {
			if tipo == "voz" {
				datos := ondaWav(1.6)
				url, _, err := in.UploadMedia(ctx, p.MXID, datos, "nota-de-voz.wav", "audio/wav")
				if err != nil {
					return nil, err
				}
				onda := []int{}
				for i := 0; i < 40; i++ {
					onda = append(onda, 200+int(800*math.Abs(math.Sin(float64(i)/4))))
				}
				return &bridgev2.ConvertedMessage{Parts: []*bridgev2.ConvertedMessagePart{{Type: event.EventMessage,
					Content: &event.MessageEventContent{MsgType: event.MsgAudio, Body: "Nota de voz", FileName: "nota-de-voz.wav", URL: url,
						Info:         &event.FileInfo{MimeType: "audio/wav", Size: len(datos), Duration: 1600},
						MSC1767Audio: &event.MSC1767Audio{Duration: 1600, Waveform: onda}, MSC3245Voice: &event.MSC3245Voice{}}}}}, nil
			}
			lado := 64
			if tipo == "sticker" {
				lado = 128
			}
			img := image.NewRGBA(image.Rect(0, 0, lado, lado))
			for y := 0; y < lado; y++ {
				for x := 0; x < lado; x++ {
					dx, dy := x-lado/2, y-lado/2
					if tipo == "sticker" && dx*dx+dy*dy > lado*lado/4 {
						continue // transparente afuera del círculo
					}
					img.Set(x, y, color.RGBA{uint8(255 - x), uint8(y * 2), 90, 255})
				}
			}
			var buf bytes.Buffer
			_ = png.Encode(&buf, img)
			url, _, err := in.UploadMedia(ctx, p.MXID, buf.Bytes(), tipo+".png", "image/png")
			if err != nil {
				return nil, err
			}
			if tipo == "sticker" {
				return &bridgev2.ConvertedMessage{Parts: []*bridgev2.ConvertedMessagePart{{Type: event.EventSticker,
					Content: &event.MessageEventContent{Body: "Sticker de Beto", URL: url, Info: &event.FileInfo{MimeType: "image/png", Width: lado, Height: lado, Size: buf.Len()}}}}}, nil
			}
			return &bridgev2.ConvertedMessage{Parts: []*bridgev2.ConvertedMessagePart{{Type: event.EventMessage,
				Content: &event.MessageEventContent{MsgType: event.MsgImage, Body: d, FileName: "estado.png", URL: url,
					Info: &event.FileInfo{MimeType: "image/png", Width: lado, Height: lado, Size: buf.Len()}}}}}, nil
		},
	})
}

/* un "la" de 1,6 segundos en WAV (lo más simple que suena en cualquier navegador) */
func ondaWav(seg float64) []byte {
	const tasa = 8000
	n := int(seg * tasa)
	b := &bytes.Buffer{}
	w := func(v any) { _ = binary.Write(b, binary.LittleEndian, v) }
	b.WriteString("RIFF")
	w(uint32(36 + n*2))
	b.WriteString("WAVEfmt ")
	w(uint32(16))
	w(uint16(1))
	w(uint16(1))
	w(uint32(tasa))
	w(uint32(tasa * 2))
	w(uint16(2))
	w(uint16(16))
	b.WriteString("data")
	w(uint32(n * 2))
	for i := 0; i < n; i++ {
		w(int16(9000 * math.Sin(2*math.Pi*440*float64(i)/tasa)))
	}
	return b.Bytes()
}

/* 0.7.3: archivar, fijar y silenciar en Aló! le llegan a la red (con el parche de Aló! a mautrix-go): Ana avisa */
func (c *Cliente) HandleRoomTag(ctx context.Context, msg *bridgev2.MatrixRoomTag) error {
	_, arch := msg.Content.Tags[event.RoomTagLowPriority]
	_, fij := msg.Content.Tags[event.RoomTagFavourite]
	sala := string(msg.Portal.ID)
	go c.mensaje(sala, "ana", fmt.Sprintf("tag%d", time.Now().UnixNano()), fmt.Sprintf("la red vio: archivado=%v fijado=%v", arch, fij), time.Now())
	return nil
}

func (c *Cliente) HandleMute(ctx context.Context, msg *bridgev2.MatrixMute) error {
	sala := string(msg.Portal.ID)
	go c.mensaje(sala, "ana", fmt.Sprintf("mute%d", time.Now().UnixNano()), fmt.Sprintf("la red vio: silenciado=%v", msg.Content.GetMutedUntilTime().After(time.Now())), time.Now())
	return nil
}

/* aceptar una solicitud: la red avisa que ya no es solicitud */
func (c *Cliente) HandleMatrixAcceptMessageRequest(ctx context.Context, msg *bridgev2.MatrixAcceptMessageRequest) error {
	no := false
	c.login.Bridge.QueueRemoteEvent(c.login, &simplevent.ChatInfoChange{
		EventMeta:      simplevent.EventMeta{Type: bridgev2.RemoteEventChatInfoChange, PortalKey: msg.Portal.PortalKey, Timestamp: time.Now()},
		ChatInfoChange: &bridgev2.ChatInfoChange{ChatInfo: &bridgev2.ChatInfo{MessageRequest: &no}},
	})
	return nil
}

func (c *Cliente) Disconnect()                                             {}
func (c *Cliente) IsLoggedIn() bool                                        { return true }
func (c *Cliente) LogoutRemote(ctx context.Context)                        {}
func (c *Cliente) IsThisUser(ctx context.Context, u networkid.UserID) bool { return u == c.yo() }
func (c *Cliente) GetCapabilities(ctx context.Context, p *bridgev2.Portal) *event.RoomFeatures {
	fotos := &event.FileFeatures{MimeTypes: map[string]event.CapabilitySupportLevel{"image/*": event.CapLevelFullySupported}, Caption: event.CapLevelFullySupported}
	return &event.RoomFeatures{ID: "cl.alo.prueba", Reply: event.CapLevelFullySupported, Edit: event.CapLevelFullySupported,
		Delete: event.CapLevelFullySupported, Reaction: event.CapLevelFullySupported,
		File: event.FileFeatureMap{event.MsgImage: fotos, event.CapMsgSticker: fotos,
			event.MsgAudio:    &event.FileFeatures{MimeTypes: map[string]event.CapabilitySupportLevel{"audio/*": event.CapLevelFullySupported}},
			event.CapMsgVoice: &event.FileFeatures{MimeTypes: map[string]event.CapabilitySupportLevel{"audio/ogg": event.CapLevelFullySupported}},
			event.MsgVideo:    &event.FileFeatures{MimeTypes: map[string]event.CapabilitySupportLevel{"video/*": event.CapLevelFullySupported}}}}
}

func nombre(n string) *string { return &n }

func (c *Cliente) GetChatInfo(ctx context.Context, p *bridgev2.Portal) (*bridgev2.ChatInfo, error) {
	yo := bridgev2.ChatMember{EventSender: bridgev2.EventSender{IsFromMe: true, Sender: c.yo()}}
	gente := func(ids ...networkid.UserID) *bridgev2.ChatMemberList {
		m := map[networkid.UserID]bridgev2.ChatMember{c.yo(): yo}
		for _, id := range ids {
			m[id] = bridgev2.ChatMember{EventSender: bridgev2.EventSender{Sender: id}}
		}
		return &bridgev2.ChatMemberList{IsFull: true, MemberMap: m}
	}
	switch p.ID {
	case "comunidad":
		tipo := database.RoomTypeSpace
		return &bridgev2.ChatInfo{Name: nombre("Comunidad del Barrio"), Type: &tipo, Members: gente()}, nil
	case "vecinos":
		tipo, padre := database.RoomTypeDefault, networkid.PortalID("comunidad")
		return &bridgev2.ChatInfo{Name: nombre("Vecinos"), Topic: nombre("El grupo de los vecinos de la comunidad"), Type: &tipo, ParentID: &padre, Members: gente("ana", "beto")}, nil
	case "status@broadcast":
		tipo := database.RoomTypeDefault
		return &bridgev2.ChatInfo{Name: nombre("WhatsApp Status Broadcast"), Type: &tipo, Members: gente("ana")}, nil
	}
	if p.ID == "grupo" {
		tipo := database.RoomTypeDefault
		return &bridgev2.ChatInfo{Name: nombre("Grupo de prueba"), Type: &tipo, Members: &bridgev2.ChatMemberList{IsFull: true,
			MemberMap: map[networkid.UserID]bridgev2.ChatMember{c.yo(): yo,
				"ana":  {EventSender: bridgev2.EventSender{Sender: "ana"}},
				"beto": {EventSender: bridgev2.EventSender{Sender: "beto"}}}}}, nil
	}
	tipo := database.RoomTypeDM
	info := &bridgev2.ChatInfo{Type: &tipo, Members: &bridgev2.ChatMemberList{IsFull: true, OtherUserID: networkid.UserID(p.ID),
		MemberMap: map[networkid.UserID]bridgev2.ChatMember{c.yo(): yo,
			networkid.UserID(p.ID): {EventSender: bridgev2.EventSender{Sender: networkid.UserID(p.ID)}}}}}
	switch p.ID {
	case "carla": // archivado en "el celu"
		tag := event.RoomTagLowPriority
		info.UserLocal = &bridgev2.UserLocalPortalInfo{Tag: &tag}
	case "dani": // silenciado para siempre
		info.UserLocal = &bridgev2.UserLocalPortalInfo{MutedUntil: &event.MutedForever}
	case "eva": // una solicitud (como en Instagram)
		si := true
		info.MessageRequest = &si
	}
	return info, nil
}

func (c *Cliente) GetUserInfo(ctx context.Context, g *bridgev2.Ghost) (*bridgev2.UserInfo, error) {
	n := map[networkid.UserID]string{"ana": "Ana Prueba", "beto": "Beto Prueba", "carla": "Carla Archivada", "dani": "Dani Silenciado", "eva": "Eva Desconocida"}[g.ID]
	if n == "" {
		n = string(g.ID)
	}
	return &bridgev2.UserInfo{Name: &n}, nil
}

/* tus reacciones desde Aló! llegan al puente (y Ana avisa que las vio) */
func (c *Cliente) PreHandleMatrixReaction(ctx context.Context, msg *bridgev2.MatrixReaction) (bridgev2.MatrixReactionPreResponse, error) {
	return bridgev2.MatrixReactionPreResponse{SenderID: c.yo(), EmojiID: networkid.EmojiID(msg.Content.RelatesTo.Key), Emoji: msg.Content.RelatesTo.Key}, nil
}

func (c *Cliente) HandleMatrixReaction(ctx context.Context, msg *bridgev2.MatrixReaction) (*database.Reaction, error) {
	sala := string(msg.Portal.ID)
	go func() {
		time.Sleep(300 * time.Millisecond)
		de := sala
		if sala == "grupo" {
			de = "ana"
		}
		c.mensaje(sala, de, fmt.Sprintf("r%d", time.Now().UnixNano()), "vi tu reacción "+msg.Content.RelatesTo.Key, time.Now())
	}()
	return &database.Reaction{}, nil
}

func (c *Cliente) HandleMatrixReactionRemove(ctx context.Context, msg *bridgev2.MatrixReactionRemove) error {
	return nil
}

/* lo que mandas desde Aló!: llega acá y Ana contesta "eco: …" */
func (c *Cliente) HandleMatrixMessage(ctx context.Context, msg *bridgev2.MatrixMessage) (*bridgev2.MatrixMessageResponse, error) {
	c.mu.Lock()
	c.n++
	id := fmt.Sprintf("mx%x-%d", partio, c.n) // como en una red de verdad: el número no se repite, aunque el puente se reinicie
	c.mu.Unlock()
	body := msg.Content.Body
	sala := string(msg.Portal.ID)
	go func() {
		time.Sleep(300 * time.Millisecond)
		de := sala
		if sala == "grupo" {
			de = "ana"
		}
		/* borrar «desde el celu» un mensaje que mandaste desde Aló! (Instagram/WhatsApp: anular el envío) */
		if strings.TrimSpace(body) == "borralo desde el celu" {
			c.login.Bridge.QueueRemoteEvent(c.login, &simplevent.MessageRemove{
				EventMeta: simplevent.EventMeta{Type: bridgev2.RemoteEventMessageRemove, PortalKey: c.sala(sala),
					Sender: bridgev2.EventSender{IsFromMe: true, Sender: c.yo()}, Timestamp: time.Now()},
				TargetMessage: networkid.MessageID(id),
			})
			return
		}
		if strings.TrimSpace(body) == "zumbame" {
			c.mensaje(sala, de, id+"-zumbido", "🔔 ¡Zumbido!", time.Now())
			return
		}
		c.mensaje(sala, de, id+"-eco", "eco: "+body, time.Now())
	}()
	return &bridgev2.MatrixMessageResponse{DB: &database.Message{ID: networkid.MessageID(id), SenderID: c.yo(), Timestamp: time.Now()}}, nil
}

/* 0.8.1 · las llamadas: el mismo código del puente de WhatsApp, en modo prueba (contesta solo y devuelve tu voz y tu video) */
var llamadas = aloll.Nueva(nil, nil, nil)

func (c *Cliente) AloAtender(w http.ResponseWriter, r *http.Request, que string) bool {
	return llamadas.Atender(w, r, que)
}

/* escribirle a alguien de un grupo: la red abre el chat (como create_dm en WhatsApp e Instagram) */
func (c *Cliente) ResolveIdentifier(ctx context.Context, id string, crear bool) (*bridgev2.ResolveIdentifierResponse, error) {
	g, err := c.login.Bridge.GetGhostByID(ctx, networkid.UserID(id))
	if err != nil {
		return nil, err
	}
	if id == "beto" && crear {
		go func() {
			time.Sleep(600 * time.Millisecond)
			c.mensaje("beto", "beto", fmt.Sprintf("b%d", time.Now().UnixNano()), "Hola! Me hablaste desde el grupo", time.Now())
		}()
	}
	return &bridgev2.ResolveIdentifierResponse{Ghost: g, UserID: g.ID, Chat: &bridgev2.CreateChatResponse{PortalKey: c.sala(id)}}, nil
}

/* 0.7.5 · la puerta de Aló! (parche de mautrix-go): historias como las de Instagram, con fotos servidas en el 8731 */
func (c *Cliente) AloPedir(ctx context.Context, que string, r *http.Request) (any, error) {
	if que == "persona" {
		return map[string]any{"con": r.URL.Query().Get("id"), "telefono": "56912345678", "nombre": "Ana Prueba"}, nil
	}
	if que == "publicar" { // 0.9.1: como Instagram: solo JPEG de 1080×1920, y contesta con el número de la historia
		foto, _ := io.ReadAll(r.Body)
		m, tipo, err := image.DecodeConfig(bytes.NewReader(foto))
		if err != nil || tipo != "jpeg" || m.Width != 1080 || m.Height != 1920 {
			return nil, fmt.Errorf("la foto no sirve (%s, %d×%d)", tipo, m.Width, m.Height)
		}
		return map[string]any{"id": fmt.Sprintf("mia%d", len(foto))}, nil
	}
	if que == "ajustes" { // 0.9.14.1: cuánto llegó de la foto, y cuántas veces se ha conectado
		b, _ := io.ReadAll(r.Body)
		return map[string]any{"bytes": len(b), "conexiones": conexiones.Load()}, nil
	}
	if que != "historias" {
		return nil, fmt.Errorf("la red de prueba no tiene %s", que)
	}
	ana := string(c.login.Bridge.Matrix.GhostIntent("ana").GetMXID())
	ahora := time.Now()
	foto := func(n string) string { return "http://127.0.0.1:8731/img/iconos/alo-" + n + ".png" }
	return map[string]any{"de": ahora.UnixMilli(), "historias": []map[string]any{
		{"pk": "1001", "mxid": ana, "usuario": "ana.prueba", "nombre": "Ana", "foto": foto("64"), "ultima": ahora.Add(-5 * time.Minute).UnixMilli(),
			"items": []map[string]any{
				{"id": "h1", "tipo": "imagen", "url": foto("256"), "t": ahora.Add(-50 * time.Minute).UnixMilli(), "vence": ahora.Add(23 * time.Hour).UnixMilli(), "ancho": 256, "alto": 256},
				{"id": "h2", "tipo": "imagen", "url": foto("192"), "t": ahora.Add(-5 * time.Minute).UnixMilli(), "vence": ahora.Add(23 * time.Hour).UnixMilli(), "ancho": 192, "alto": 192},
			}},
		{"pk": "1002", "usuario": "carla.sin.chat", "nombre": "Carla", "foto": foto("48"), "ultima": ahora.Add(-20 * time.Minute).UnixMilli(),
			"items": []map[string]any{
				{"id": "h3", "tipo": "imagen", "url": foto("128"), "t": ahora.Add(-20 * time.Minute).UnixMilli(), "vence": ahora.Add(23 * time.Hour).UnixMilli()},
			}},
	}}, nil
}

var m = mxmain.BridgeMain{
	Name: "puente-prueba", URL: "https://github.com/Nekrooslkkk/alo", Description: "Puente de prueba de Aló!",
	Version: "0.1.0", Connector: &Red{},
}

func main() {
	m.InitVersion("prueba", "", "")
	m.Run()
}

func statusConectado() status.BridgeState {
	return status.BridgeState{StateEvent: status.StateConnected}
}
