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
	"fmt"
	"image"
	"image/color"
	"image/png"
	"strings"
	"sync"
	"time"

	"maunium.net/go/mautrix/bridgev2"
	"maunium.net/go/mautrix/bridgev2/database"
	"maunium.net/go/mautrix/bridgev2/matrix/mxmain"
	"maunium.net/go/mautrix/bridgev2/networkid"
	"maunium.net/go/mautrix/bridgev2/simplevent"
	"maunium.net/go/mautrix/bridgev2/status"
	"maunium.net/go/mautrix/event"

	up "go.mau.fi/util/configupgrade"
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

func (c *Cliente) Disconnect()                                             {}
func (c *Cliente) IsLoggedIn() bool                                        { return true }
func (c *Cliente) LogoutRemote(ctx context.Context)                        {}
func (c *Cliente) IsThisUser(ctx context.Context, u networkid.UserID) bool { return u == c.yo() }
func (c *Cliente) GetCapabilities(ctx context.Context, p *bridgev2.Portal) *event.RoomFeatures {
	fotos := &event.FileFeatures{MimeTypes: map[string]event.CapabilitySupportLevel{"image/*": event.CapLevelFullySupported}, Caption: event.CapLevelFullySupported}
	return &event.RoomFeatures{ID: "cl.alo.prueba", Reply: event.CapLevelFullySupported, Edit: event.CapLevelFullySupported,
		Delete: event.CapLevelFullySupported, Reaction: event.CapLevelFullySupported,
		File: event.FileFeatureMap{event.MsgImage: fotos}}
}

func nombre(n string) *string { return &n }

func (c *Cliente) GetChatInfo(ctx context.Context, p *bridgev2.Portal) (*bridgev2.ChatInfo, error) {
	yo := bridgev2.ChatMember{EventSender: bridgev2.EventSender{IsFromMe: true, Sender: c.yo()}}
	if p.ID == "grupo" {
		tipo := database.RoomTypeDefault
		return &bridgev2.ChatInfo{Name: nombre("Grupo de prueba"), Type: &tipo, Members: &bridgev2.ChatMemberList{IsFull: true,
			MemberMap: map[networkid.UserID]bridgev2.ChatMember{c.yo(): yo,
				"ana":  {EventSender: bridgev2.EventSender{Sender: "ana"}},
				"beto": {EventSender: bridgev2.EventSender{Sender: "beto"}}}}}, nil
	}
	tipo := database.RoomTypeDM
	return &bridgev2.ChatInfo{Type: &tipo, Members: &bridgev2.ChatMemberList{IsFull: true, OtherUserID: networkid.UserID(p.ID),
		MemberMap: map[networkid.UserID]bridgev2.ChatMember{c.yo(): yo,
			networkid.UserID(p.ID): {EventSender: bridgev2.EventSender{Sender: networkid.UserID(p.ID)}}}}}, nil
}

func (c *Cliente) GetUserInfo(ctx context.Context, g *bridgev2.Ghost) (*bridgev2.UserInfo, error) {
	n := map[networkid.UserID]string{"ana": "Ana Prueba", "beto": "Beto Prueba"}[g.ID]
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
	id := fmt.Sprintf("mx%d", c.n)
	c.mu.Unlock()
	body := msg.Content.Body
	sala := string(msg.Portal.ID)
	go func() {
		time.Sleep(300 * time.Millisecond)
		de := sala
		if sala == "grupo" {
			de = "ana"
		}
		c.mensaje(sala, de, id+"-eco", "eco: "+body, time.Now())
	}()
	return &bridgev2.MatrixMessageResponse{DB: &database.Message{ID: networkid.MessageID(id), SenderID: c.yo(), Timestamp: time.Now()}}, nil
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
