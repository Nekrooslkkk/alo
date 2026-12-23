package connector

import (
	"testing"

	"go.mau.fi/whatsmeow/types"
)

/* archivar = «archivado: sí» y después «fijado: no». El chat tiene que quedar archivado */
func TestAloEtiqueta(t *testing.T) {
	for _, c := range []struct {
		s      types.LocalChatSettings
		espera string
	}{{types.LocalChatSettings{Archived: true}, "m.lowpriority"}, {types.LocalChatSettings{Pinned: true}, "m.favourite"}, {types.LocalChatSettings{}, ""}, {types.LocalChatSettings{Pinned: true, Archived: true}, "m.favourite"}} {
		if r := aloCual(c.s, "m.favourite", "m.lowpriority"); string(r) != c.espera {
			t.Fatalf("%+v: quedó %q y tenía que ser %q", c.s, r, c.espera)
		}
	}
}
