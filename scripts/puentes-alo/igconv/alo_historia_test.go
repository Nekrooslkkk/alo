package igconv

import (
	"context"
	"net/url"
	"testing"

	"maunium.net/go/mautrix/bridgev2"
	"maunium.net/go/mautrix/event"

	"go.mau.fi/mautrix-meta/pkg/instameow/slidetypes"
)

func TestAloHistoria(t *testing.T) {
	const dir = "https://www.instagram.com/stories/nekro/4057998738651012515?reel_id=67486621558&reel_owner_id=67486621558"
	msg := &slidetypes.Message{IGItemType: "xma_reel_share"}
	msg.Content.Content = &slidetypes.MessageContentXMA{XMATextBody: "XIAAA", XMA: &slidetypes.XMAContent{TargetURL: dir, EyebrowText: "Respondió a tu historia"}}
	cm := &bridgev2.ConvertedMessage{Parts: []*bridgev2.ConvertedMessagePart{{Type: event.EventMessage, Content: &event.MessageEventContent{MsgType: event.MsgText, Body: "XIAAA",
		BeeperLinkPreviews: []*event.BeeperLinkPreview{{LinkPreview: event.LinkPreview{ImageURL: "mxc://alo/foto"}}}}}}}
	(&MessageConverter{}).aloHistoria(context.Background(), cm, msg)
	d, _ := cm.Parts[0].Extra["cl.alo.ig"].(map[string]any)
	if d["tipo"] != "xma_reel_share" || d["url"] != dir || d["arriba"] != "Respondió a tu historia" {
		t.Fatalf("la etiqueta quedó mal: %v", cm.Parts[0].Extra)
	}
	/* un texto normal no se toca */
	msg.Content.Content = &slidetypes.MessageContentText{TextBody: "hola"}
	cm = &bridgev2.ConvertedMessage{Parts: []*bridgev2.ConvertedMessagePart{{Content: &event.MessageEventContent{Body: "hola"}}}}
	if (&MessageConverter{}).aloHistoria(context.Background(), cm, msg); cm.Parts[0].Extra != nil {
		t.Fatal("le puso etiqueta a un texto normal")
	}
	for x, si := range map[string]bool{dir: true, "https://www.instagram.com/p/ABC/?reel_id=1": false, "https://www.instagram.com/stories/nekro/": false} {
		if u, _ := url.Parse(x); aloEsHistoria(u) != si {
			t.Errorf("aloEsHistoria(%s)", x)
		}
	}
}
