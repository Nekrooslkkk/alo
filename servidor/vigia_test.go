package main

import (
	"testing"
	"time"
)

func TestLeerConexion(t *testing.T) {
	casos := map[string]string{
		`{"logins":[]}`: "sin-cuenta",
		`{"logins":[{"state":{"state_event":"CONNECTED"}}]}`:                                                    "conectada",
		`{"logins":[{"state":{"state_event":"BACKFILLING"}}]}`:                                                  "conectada",
		`{"logins":[{"state":{"state_event":"TRANSIENT_DISCONNECT"}}]}`:                                         "reconectando",
		`{"logins":[{"state_event":"CONNECTED"},{"state":{"state_event":"BAD_CREDENTIALS","message":"chao"}}]}`: "vencida",
	}
	for c, quiero := range casos {
		if e, _ := leerConexion([]byte(c)); e != quiero {
			t.Errorf("%s: %q, esperaba %q", c, e, quiero)
		}
	}
}

func TestCuandoReiniciar(t *testing.T) {
	c, t0 := conexion{}, time.Now()
	paso := func(min float64, contesta bool, e string) string {
		r, _ := c.anotar(t0.Add(time.Duration(min*float64(time.Minute))), contesta, e, "")
		return r
	}
	/* conectado, un corte cortito: no se toca nada */
	for _, x := range []struct {
		min    float64
		e      string
		quiero bool
	}{{0, "conectada", false}, {1, "reconectando", false}, {2, "reconectando", false}, {2.5, "conectada", false},
		/* se queda pegado: a los 2 minutos se reinicia, y no de nuevo antes de 5 */
		{10, "reconectando", false}, {12.1, "reconectando", true}, {14.5, "reconectando", false}, {17.2, "reconectando", true},
		/* te cerraron la sesión: reiniciar no sirve, hay que avisar */
		{30, "vencida", false}, {60, "vencida", false}} {
		if r := paso(x.min, true, x.e); (r != "") != x.quiero {
			t.Errorf("minuto %v (%s): reiniciar=%q, esperaba %v", x.min, x.e, r, x.quiero)
		}
	}
	/* el programa está mudo: a la tercera */
	c = conexion{}
	if paso(0, false, "") != "" || paso(.5, false, "") != "" || paso(1, false, "") == "" {
		t.Error("mudo: tiene que reiniciarse a la tercera")
	}
	if paso(1.5, false, "") != "" || paso(2, false, "") != "" || paso(2.5, false, "") != "" {
		t.Error("mudo: se reinició dos veces en menos de 5 minutos")
	}
}
