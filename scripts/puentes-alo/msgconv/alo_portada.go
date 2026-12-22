// ALÓ! · pkg/msgconv/alo_portada.go (lo copia scripts/parchar_puentes.py dentro de mautrix-whatsapp al armar los puentes)
// La portada de un video: WhatsApp manda una foto chica adentro del mensaje. Sin esto, los videos se veían como un cuadro negro.

package msgconv

import (
	"bytes"
	"image"
	_ "image/jpeg"

	"maunium.net/go/mautrix/event"
)

func aloPortada(message any) ([]byte, *event.FileInfo) {
	m, ok := message.(interface{ GetJPEGThumbnail() []byte })
	if !ok {
		return nil, nil
	}
	b := m.GetJPEGThumbnail()
	c, _, err := image.DecodeConfig(bytes.NewReader(b))
	if err != nil {
		return nil, nil
	}
	return b, &event.FileInfo{MimeType: "image/jpeg", Width: c.Width, Height: c.Height, Size: len(b)}
}
