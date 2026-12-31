// ALÓ! · pkg/connector/alo_ajustes.go (lo copia scripts/parchar_puentes.py dentro de mautrix-whatsapp al armar los puentes)
// Los ajustes de tu WhatsApp, desde Aló! (0.9.13.1, pedido de Vicente: «todo lo que cambias desde Aló! para WhatsApp cambia en la app de verdad»).
//
//	GET  ajustes                                    lo que tienes puesto hoy, preguntado a WhatsApp (no una copia nuestra)
//	POST ajustes?que=privacidad&cual=last&valor=…   quién ve qué
//	POST ajustes?que=info|nombre|temporales&valor=… tu info, tu nombre, los mensajes temporales por defecto
//	POST ajustes?que=foto (cuerpo: jpeg, o valor=quitar)
//	POST ajustes?que=bloquear|desbloquear&valor=lid-…
//
// Es lo mismo que hace WhatsApp Web: se lo pide a WhatsApp con la sesión de tu dispositivo vinculado, y tu celu se entera solo.
// Lo que WhatsApp solo deja tocar en el teléfono (la copia de seguridad, el número, la verificación en dos pasos) no está aquí: no se puede.
package connector

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"go.mau.fi/whatsmeow/appstate"
	waBinary "go.mau.fi/whatsmeow/binary"
	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
	"maunium.net/go/mautrix"
	"maunium.net/go/mautrix/bridgev2/networkid"

	"go.mau.fi/mautrix-whatsapp/pkg/waid"
)

/* lo que se puede poner en cada uno. «Mis contactos, excepto…» se elige en el celu (necesita una lista): se muestra, pero no se pone desde aquí */
var aloPrivacidad = map[types.PrivacySettingType][]types.PrivacySetting{
	types.PrivacySettingTypeLastSeen:     {types.PrivacySettingAll, types.PrivacySettingContacts, types.PrivacySettingNone},
	types.PrivacySettingTypeOnline:       {types.PrivacySettingAll, types.PrivacySettingMatchLastSeen},
	types.PrivacySettingTypeProfile:      {types.PrivacySettingAll, types.PrivacySettingContacts, types.PrivacySettingNone},
	types.PrivacySettingTypeStatus:       {types.PrivacySettingAll, types.PrivacySettingContacts, types.PrivacySettingNone},
	types.PrivacySettingTypeReadReceipts: {types.PrivacySettingAll, types.PrivacySettingNone},
	types.PrivacySettingTypeGroupAdd:     {types.PrivacySettingAll, types.PrivacySettingContacts, types.PrivacySettingNone},
	types.PrivacySettingTypeCallAdd:      {types.PrivacySettingAll, types.PrivacySettingKnown},
}

func aloSePuede(cual, valor string) bool {
	for _, v := range aloPrivacidad[types.PrivacySettingType(cual)] {
		if string(v) == valor {
			return true
		}
	}
	return false
}

/* WhatsApp acepta estos cuatro y ninguno más */
func aloTemporal(valor string) (time.Duration, bool) {
	switch valor {
	case "0":
		return 0, true
	case "86400", "604800", "7776000":
		s, _ := strconv.Atoi(valor)
		return time.Duration(s) * time.Second, true
	}
	return 0, false
}

func (wa *WhatsAppClient) aloAjustes(ctx context.Context, r *http.Request) (any, error) {
	if wa.Client == nil || !wa.Client.IsLoggedIn() || wa.Client.Store.ID == nil {
		return nil, errors.New("WhatsApp no está conectado")
	}
	ctx, listo := context.WithTimeout(ctx, 40*time.Second)
	defer listo()
	if r.Method == http.MethodPost {
		if err := wa.aloCambiar(ctx, r); err != nil {
			return nil, err
		}
	}
	return wa.aloLeerAjustes(ctx)
}

func (wa *WhatsAppClient) aloCambiar(ctx context.Context, r *http.Request) error {
	q := r.URL.Query()
	valor := strings.TrimSpace(q.Get("valor"))
	switch q.Get("que") {
	case "privacidad":
		if !aloSePuede(q.Get("cual"), valor) {
			return mautrix.MInvalidParam.WithMessage("WhatsApp no tiene esa opción")
		}
		_, err := wa.Client.SetPrivacySetting(ctx, types.PrivacySettingType(q.Get("cual")), types.PrivacySetting(valor))
		return err
	case "info":
		if utf8.RuneCountInString(valor) > 139 {
			return mautrix.MInvalidParam.WithMessage("WhatsApp acepta hasta 139 letras")
		}
		return wa.Client.SetStatusMessage(ctx, types.SetStatusInput{Text: &valor})
	case "nombre":
		if n := utf8.RuneCountInString(valor); n < 1 || n > 25 {
			return mautrix.MInvalidParam.WithMessage("Tu nombre en WhatsApp va de 1 a 25 letras")
		}
		if err := wa.Client.SendAppState(ctx, appstate.BuildSettingPushName(valor)); err != nil {
			return err
		}
		wa.Client.Store.PushName = valor
		if err := wa.Client.Store.Save(ctx); err != nil {
			return err
		}
		return wa.Client.SendPresence(ctx, types.PresenceUnavailable) // así se enteran los demás, sin mostrarte en línea
	case "temporales":
		t, ok := aloTemporal(valor)
		if !ok {
			return mautrix.MInvalidParam.WithMessage("WhatsApp solo tiene 24 horas, 7 días, 90 días o apagado")
		}
		return wa.Client.SetDefaultDisappearingTimer(ctx, t)
	case "foto":
		var foto []byte
		if valor != "quitar" {
			var err error
			if foto, err = io.ReadAll(io.LimitReader(r.Body, 3<<20)); err != nil {
				return err
			}
			if len(foto) < 200 || foto[0] != 0xff || foto[1] != 0xd8 {
				return mautrix.MInvalidParam.WithMessage("La foto tiene que ser JPEG")
			}
		}
		_, err := wa.Client.SetGroupPhoto(ctx, types.EmptyJID, foto) // sin grupo = la tuya
		return err
	case "bloquear", "desbloquear":
		jid := waid.ParseUserID(networkid.UserID(valor))
		if jid.User == "" || (jid.Server != types.HiddenUserServer && jid.Server != types.DefaultUserServer) {
			return mautrix.MInvalidParam.WithMessage("No se sabe quién es")
		}
		que := events.BlocklistChangeActionBlock
		if q.Get("que") == "desbloquear" {
			que = events.BlocklistChangeActionUnblock
		}
		_, err := wa.Client.UpdateBlocklist(ctx, jid, que, "")
		return err
	}
	return mautrix.MInvalidParam.WithMessage("No se sabe qué cambiar")
}

func (wa *WhatsAppClient) aloLeerAjustes(ctx context.Context) (any, error) {
	yo := wa.Client.Store.ID.ToNonAD()
	p, err := wa.Client.TryFetchPrivacySettings(ctx, true)
	if err != nil {
		return nil, fmt.Errorf("no se pudo leer tu privacidad: %w", err)
	}
	out := map[string]any{
		"nombre": wa.Client.Store.PushName, "telefono": yo.User, "bloqueados": []any{},
		"privacidad": map[string]string{
			"last": string(p.LastSeen), "online": string(p.Online), "profile": string(p.Profile), "status": string(p.Status),
			"readreceipts": string(p.ReadReceipts), "groupadd": string(p.GroupAdd), "calladd": string(p.CallAdd),
		},
	}
	/* lo demás es de cada uno por su lado: si algo no contesta, no se inventa y se muestra el resto */
	if u, err := wa.Client.GetUserInfo(ctx, []types.JID{yo}); err == nil {
		out["info"], out["foto"] = u[yo].Status, u[yo].PictureID
	}
	if l, err := wa.Client.DangerousInternals().Usync(ctx, []types.JID{yo}, "query", "interactive", []waBinary.Node{{Tag: "disappearing_mode"}}); err == nil && l != nil {
		for _, h := range l.GetChildren() {
			if d, ok := h.GetOptionalChildByTag("disappearing_mode"); ok {
				ag := d.AttrGetter()
				out["temporales"] = ag.OptionalInt("duration")
			}
		}
	}
	if b, err := wa.Client.GetBlocklist(ctx, ""); err == nil && b != nil {
		l := make([]any, 0, len(b.Items))
		for _, i := range b.Items {
			if !i.Active {
				continue
			}
			jid := i.LID
			if jid.IsEmpty() {
				jid = i.PN
			}
			q := wa.aloQuien(jid)
			if q["telefono"] == nil && !i.PN.IsEmpty() {
				q["telefono"] = i.PN.User
			}
			l = append(l, q)
		}
		out["bloqueados"] = l
	}
	return out, nil
}
