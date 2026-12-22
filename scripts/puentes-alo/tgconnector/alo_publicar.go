// ALÓ! · pkg/connector/alo_publicar.go (lo copia scripts/parchar_puentes.py dentro de mautrix-telegram al armar los puentes)
// Publicar tu «Mi estado» como historia de Telegram, para tus contactos y por 24 horas (0.9.1).

package connector

import (
	"context"
	"crypto/rand"
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"

	"maunium.net/go/mautrix"

	"go.mau.fi/mautrix-telegram/pkg/gotd/telegram/uploader"
	"go.mau.fi/mautrix-telegram/pkg/gotd/tg"
	"go.mau.fi/mautrix-telegram/pkg/gotd/tgerr"
)

func (tc *TelegramClient) AloPedir(ctx context.Context, que string, r *http.Request) (any, error) {
	if que != "publicar" {
		return nil, mautrix.MUnrecognized.WithMessage("Telegram no tiene " + que)
	}
	foto, err := io.ReadAll(io.LimitReader(r.Body, 12<<20))
	if err != nil || len(foto) < 100 {
		return nil, mautrix.MInvalidParam.WithMessage("Falta la foto")
	}
	if tc.client == nil || !tc.IsLoggedIn() {
		return nil, errors.New("Telegram no está conectado")
	}
	api := tc.client.API()
	subida, err := uploader.NewUploader(api).FromBytes(ctx, "estado.jpg", foto)
	if err != nil {
		return nil, fmt.Errorf("no se pudo subir la foto: %w", err)
	}
	var azar [8]byte
	_, _ = rand.Read(azar[:])
	ups, err := api.StoriesSendStory(ctx, &tg.StoriesSendStoryRequest{
		Peer: &tg.InputPeerSelf{}, Media: &tg.InputMediaUploadedPhoto{File: subida},
		PrivacyRules: []tg.InputPrivacyRuleClass{&tg.InputPrivacyValueAllowContacts{}},
		RandomID:     int64(binary.LittleEndian.Uint64(azar[:])), Period: 86400,
	})
	switch {
	case tgerr.Is(err, "PREMIUM_ACCOUNT_REQUIRED"):
		return nil, errors.New("Telegram solo te deja publicar historias con Premium")
	case tgerr.Is(err, "STORIES_TOO_MUCH", "STORY_SEND_FLOOD_WEEKLY", "STORY_SEND_FLOOD_MONTHLY"):
		return nil, errors.New("Telegram no deja publicar más historias por ahora (sin Premium son pocas)")
	case err != nil:
		return nil, fmt.Errorf("Telegram no la aceptó: %w", err)
	}
	if l, ok := ups.(interface{ GetUpdates() []tg.UpdateClass }); ok {
		for _, u := range l.GetUpdates() {
			switch x := u.(type) {
			case *tg.UpdateStoryID:
				return map[string]any{"id": strconv.Itoa(x.ID)}, nil
			case *tg.UpdateStory:
				return map[string]any{"id": strconv.Itoa(x.Story.GetID())}, nil
			}
		}
	}
	return nil, errors.New("Telegram no confirmó la historia")
}
