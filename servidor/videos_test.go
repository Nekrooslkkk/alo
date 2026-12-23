package main

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestVideosYoutube(t *testing.T) {
	pedidos := []string{}
	modo := ""
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		pedidos = append(pedidos, r.URL.Path)
		if r.URL.Query().Get("key") != "CLAVE" || modo == "cuota" {
			w.WriteHeader(403)
			_, _ = w.Write([]byte(`{"error":{"errors":[{"reason":"quotaExceeded"}]}}`))
			return
		}
		if strings.HasSuffix(r.URL.Path, "/search") {
			_, _ = w.Write([]byte(`{"items":[{"id":{"videoId":"largo"}},{"id":{"videoId":"corto"}},{"id":{"videoId":"cerrado"}}]}`))
			return
		}
		ficha := func(id, dura, abierto string) string {
			return `{"id":"` + id + `","snippet":{"title":"T ` + id + `","channelTitle":"C"},"contentDetails":{"duration":"` + dura + `"},"status":{"embeddable":` + abierto + `},"statistics":{"viewCount":"12"}}`
		}
		_, _ = w.Write([]byte(`{"items":[` + ficha("largo", "PT1H2M3S", "true") + `,` + ficha("corto", "PT9M59S", "true") + `,` + ficha("cerrado", "PT30M", "false") + `]}`))
	}))
	defer ts.Close()
	v := nuevoBuscadorVideos()
	v.base = ts.URL + "/"
	l, err := v.buscar(context.Background(), "CLAVE", "historia", 600)
	if err != nil || len(l) != 1 || l[0].ID != "largo" || l[0].Seg != 3723 || l[0].Vistas != 12 {
		t.Fatalf("solo tenía que quedar el de más de 10 minutos que se puede ver: %+v %v", l, err)
	}
	if _, err = v.buscar(context.Background(), "CLAVE", "HISTORIA", 600); err != nil || len(pedidos) != 2 {
		t.Fatalf("lo ya buscado no gasta de nuevo: %v %v", pedidos, err)
	}
	modo = "cuota"
	if _, err = v.buscar(context.Background(), "CLAVE", "otra", 600); !errors.Is(err, errVideosCuota) {
		t.Fatalf("sin cuota tiene que decirlo: %v", err)
	}
	v.hechas = videosTope
	antes := len(pedidos)
	if _, err = v.buscar(context.Background(), "CLAVE", "otra más", 600); !errors.Is(err, errVideosCuota) || len(pedidos) != antes {
		t.Fatal("con la cuota gastada no se le pregunta a YouTube")
	}
	for a, b := range map[string]int{"PT15S": 15, "PT10M": 600, "P1DT1S": 86401, "raro": 0} {
		if segundosISO(a) != b {
			t.Errorf("%s: %d", a, segundosISO(a))
		}
	}
}
