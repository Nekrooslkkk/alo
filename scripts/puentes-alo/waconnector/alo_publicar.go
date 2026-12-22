// ALÓ! · pkg/connector/alo_publicar.go (lo copia scripts/parchar_puentes.py dentro de mautrix-whatsapp al armar los puentes)
// Publicar un estado de WhatsApp sin depender de la sala de estados, que recién se crea cuando te llega el primero (0.9.1).

package connector

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"

	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/types"
	"google.golang.org/protobuf/proto"

	"maunium.net/go/mautrix"
)

func (wa *WhatsAppClient) aloPublicar(ctx context.Context, r *http.Request) (any, error) {
	if wa.Client == nil || !wa.Client.IsLoggedIn() {
		return nil, errors.New("WhatsApp no está conectado")
	}
	q := r.URL.Query()
	texto := q.Get("texto")
	foto, err := io.ReadAll(io.LimitReader(r.Body, 12<<20))
	if err != nil {
		return nil, err
	}
	var m *waE2E.Message
	if len(foto) > 100 {
		s, err := wa.Client.Upload(ctx, foto, whatsmeow.MediaImage)
		if err != nil {
			return nil, fmt.Errorf("no se pudo subir la foto: %w", err)
		}
		an, _ := strconv.Atoi(q.Get("ancho"))
		al, _ := strconv.Atoi(q.Get("alto"))
		m = &waE2E.Message{ImageMessage: &waE2E.ImageMessage{
			Caption: proto.String(texto), Mimetype: proto.String("image/jpeg"), Width: proto.Uint32(uint32(an)), Height: proto.Uint32(uint32(al)),
			URL: &s.URL, DirectPath: &s.DirectPath, MediaKey: s.MediaKey, FileEncSHA256: s.FileEncSHA256, FileSHA256: s.FileSHA256, FileLength: &s.FileLength,
		}}
	} else if texto != "" {
		m = &waE2E.Message{ExtendedTextMessage: &waE2E.ExtendedTextMessage{Text: proto.String(texto), BackgroundArgb: proto.Uint32(0xff1d6fb8), TextArgb: proto.Uint32(0xffffffff)}}
	} else {
		return nil, mautrix.MInvalidParam.WithMessage("Falta la foto o el texto")
	}
	res, err := wa.Client.SendMessage(ctx, types.StatusBroadcastJID, m)
	if err != nil {
		return nil, fmt.Errorf("WhatsApp no lo aceptó: %w", err)
	}
	return map[string]any{"id": string(res.ID)}, nil
}
