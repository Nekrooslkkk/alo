package instameow

import (
	"encoding/json"
	"errors"
	"net/url"
	"strings"
	"testing"

	"go.mau.fi/mautrix-meta/pkg/messagix/types"
)

/* lo que se le manda a Instagram, y cómo se entiende lo que contesta (sin tocar Instagram) */
func TestAloHistoriaNueva(t *testing.T) {
	ses := &types.InstagramNativeSession{UserID: "42"}
	b, err := signedBody(&aloHistoriaNueva{nativeUserIDs: newNativeUserIDs(ses), UploadID: "1700", ConfigureMode: "1", Edits: aloEdicion{Medida: []float64{1080, 1920}, Fuerza: 1}, Extra: ravenExtra{SourceWidth: 1080, SourceHeight: 1920}, Device: nativeDeviceInfo{AndroidVersion: "34"}})
	if err != nil {
		t.Fatal(err)
	}
	crudo, _ := url.QueryUnescape(strings.TrimPrefix(string(b), "signed_body=SIGNATURE."))
	var m map[string]any
	if json.Unmarshal([]byte(crudo), &m) != nil || m["_uid"] != "42" || m["configure_mode"] != "1" || m["upload_id"] != "1700" || m["extra"].(map[string]any)["source_height"].(float64) != 1920 {
		t.Fatalf("el pedido quedó mal: %s", crudo)
	}
	if id, err := aloIDHistoria([]byte(`{"media":{"pk":3512,"id":"3512_42"},"status":"ok"}`)); err != nil || id != "3512_42" {
		t.Fatalf("no entendió la respuesta buena: %q %v", id, err)
	}
	if _, err := aloIDHistoria([]byte(`{"status":"ok"}`)); err == nil {
		t.Fatal("sin número de historia NO se puede decir que se publicó")
	}
	if e := aloEnChileno(errors.New("unexpected status code 202"), []byte(`{"message":"Transcode not finished yet."}`)); !errors.Is(e, errAloEspera) {
		t.Fatal("tiene que esperar y probar de nuevo")
	}
	if e := aloEnChileno(errors.New("400"), []byte(`{"message":"checkpoint_required"}`)); !strings.Contains(e.Error(), "abre Instagram") {
		t.Fatalf("no explica qué hacer: %v", e)
	}
}
