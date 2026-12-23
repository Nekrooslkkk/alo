package main

import (
	"context"
	"encoding/base64"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"sync/atomic"
	"testing"
	"time"
)

func TestMicros(t *testing.T) {
	var paginas, preguntas atomic.Int32
	mala := atomic.Bool{}
	llave := func(n int32) string {
		c := base64.RawURLEncoding.EncodeToString(fmt.Appendf(nil, `{"exp":%d}`, time.Now().Add(5*time.Minute).Unix()))
		return fmt.Sprintf("cab.%s.firma%d", c, n)
	}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/predictorPlus/prediccion" {
			fmt.Fprintf(w, "<script>$jwt = '%s';</script>", base64.StdEncoding.EncodeToString([]byte(llave(paginas.Add(1)))))
			return
		}
		preguntas.Add(1)
		if mala.Swap(false) {
			w.WriteHeader(401)
			return
		}
		if r.URL.Query().Get("codsimt") == "PZ" {
			fmt.Fprint(w, `{"nomett":null}`)
			return
		}
		fmt.Fprint(w, `{"nomett":"PARADA 1","horaprediccion":"14:02","servicios":{"item":[
			{"codigorespuesta":"40","servicio":"506","destino":"Peñalolén","color":"#0093B3","respuestaServicio":"Parada inhabilitada, favor dirigirse al Paradero PA434"},
			{"codigorespuesta":"00","servicio":"507","destino":"Av. Grecia","distanciabus1":"402","horaprediccionbus1":"En menos de 2 min","ppubus1":"PFXB-68","distanciabus2":"2325","horaprediccionbus2":"Entre 13 Y 17 min","ppubus2":"GCBD-50"},
			{"codigorespuesta":"01","servicio":"516","destino":"Maipú","distanciabus1":"8558","horaprediccionbus1":"Mas de 32 min","ppubus1":"AAAA-11","distanciabus2":"","ppubus2":""},
			{"codigorespuesta":"10","servicio":"101","destino":"Cerrillos","respuestaServicio":"No hay buses que se dirijan al paradero"}]}}`)
	}))
	defer srv.Close()
	antes := urlRed
	urlRed = srv.URL
	defer func() { urlRed = antes }()
	m, ctx := nuevasMicros(), context.Background()
	p := m.paradero(ctx, "PA433")
	s := p.Servicios
	if p.Falla != "" || len(s) != 4 || s[0].Aviso == "" || len(s[1].Micros) != 2 || s[1].Micros[0] != (Micro{402, 0, 2, "PFXB-68"}) || s[1].Micros[1] != (Micro{2325, 13, 17, "GCBD-50"}) || s[2].Micros[0] != (Micro{8558, 32, 0, "AAAA-11"}) || s[3].Aviso != "" {
		t.Fatalf("%+v", p)
	}
	m.paradero(ctx, "PA433")
	if preguntas.Load() != 1 || paginas.Load() != 1 {
		t.Fatal("dos seguidas son una sola pregunta")
	}
	mala.Store(true) // la llave venció antes de tiempo: se pide otra y sigue
	if p = m.paradero(ctx, "PB1"); p.Falla != "" || paginas.Load() != 2 {
		t.Fatalf("llave vencida: %+v", p)
	}
	if p, err := leerRed([]byte(`{"nomett":"X","servicios":{"item":{"codigorespuesta":"01","servicio":"B14","distanciabus1":"90","horaprediccionbus1":"Llegando.","ppubus1":"FLXT-53"}}}`)); err != nil || len(p.Servicios) != 1 || p.Servicios[0].Micros[0].Max != 1 {
		t.Fatalf("un servicio solo: %+v %v", p, err)
	}
	for c, ok := range map[string]bool{"PA433": true, "PJ1": true, "PA": false, "PZ1": false, "PA1&t=x": false, "../a": false} {
		if reParadero.MatchString(c) != ok {
			t.Errorf("paradero %q", c)
		}
	}
}

/* con internet: ALO_REAL=1 go test -run MicrosReal . */
func TestMicrosReal(t *testing.T) {
	if os.Getenv("ALO_REAL") == "" {
		t.Skip("necesita internet")
	}
	m := nuevasMicros()
	for _, c := range []string{"PA433", "PC616"} {
		z := time.Now()
		p := m.paradero(context.Background(), c)
		t.Logf("%s en %v: %s %s, %d servicios %+v %s", c, time.Since(z).Round(time.Millisecond), p.Nombre, p.Hora, len(p.Servicios), p.Servicios[:min(2, len(p.Servicios))], p.Falla)
	}
}
