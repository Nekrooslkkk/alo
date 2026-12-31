// ALÓ! · pkg/connector/alo_ajustes_test.go: nunca se le manda a WhatsApp un valor que no exista
package connector

import (
	"testing"
	"time"
)

func TestAloSePuede(t *testing.T) {
	for _, c := range []struct {
		cual, valor string
		va          bool
	}{
		{"last", "contacts", true}, {"last", "none", true}, {"last", "match_last_seen", false}, {"online", "match_last_seen", true}, {"online", "none", false},
		{"readreceipts", "none", true}, {"readreceipts", "contacts", false}, {"calladd", "known", true}, {"calladd", "contacts", false},
		{"groupadd", "contact_blacklist", false}, {"inventado", "all", false}, {"", "", false},
	} {
		if aloSePuede(c.cual, c.valor) != c.va {
			t.Errorf("%s=%s: se esperaba %v", c.cual, c.valor, c.va)
		}
	}
}

func TestAloTemporal(t *testing.T) {
	if d, ok := aloTemporal("604800"); !ok || d != 7*24*time.Hour {
		t.Error("7 días", d, ok)
	}
	if d, ok := aloTemporal("0"); !ok || d != 0 {
		t.Error("apagado", d, ok)
	}
	for _, x := range []string{"", "1", "3600", "-86400", "86400x"} {
		if _, ok := aloTemporal(x); ok {
			t.Error("no existe:", x)
		}
	}
}
