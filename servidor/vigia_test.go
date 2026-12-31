package main

import (
	"strings"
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

/* cuándo hay que reconectar todo: al despertar, al volver la red o al cambiar. Y nunca sin señal, ni a cada pestañeo del WiFi */
func TestOirRed(t *testing.T) {
	o, t0 := &oidoRed{}, time.Now()
	const casa, u = "192.168.1.5", "10.20.0.7"
	for i, x := range []struct {
		seg    float64
		ip     string
		quiero string
	}{
		{0, casa, ""}, {3, casa, ""}, {6, casa, ""}, // recién partió, todo igual
		{9, "", ""}, {12, "", ""}, {60, "", ""}, {63, casa, "volvió la red"}, // se cortó el WiFi y volvió (el salto de 48 s cuenta como dormir, pero sin red espera)
		{66, "", ""}, {69, casa, ""}, {72, casa, ""}, {84, casa, "volvió la red"}, // pestañeó: se hace una sola vez, 20 s después
		{87, u, ""}, {90, u, ""}, {126, u, "cambió la red"}, // de la casa a la U (la tercera seguida espera 40 s)
		{30000, "", ""}, {30003, "", ""}, {30009, casa, "el equipo estuvo dormido"}, // toda la noche, y el WiFi demora en volver
		{30012, casa, ""}, {30015, casa, ""},
	} {
		ahora := t0.Add(time.Duration(x.seg * float64(time.Second)))
		m := o.mirar(ahora, x.ip, 45*time.Second)
		if (m != "") != (x.quiero != "") {
			t.Errorf("%d (segundo %v): dijo %q, esperaba %q", i, x.seg, m, x.quiero)
		}
		if m != "" {
			o.listo(ahora, true)
		}
	}
	/* un WiFi malo que va y viene cada 6 segundos durante 10 minutos: se reconecta unas pocas veces, no cien */
	o, veces := &oidoRed{}, 0
	for s := 0; s < 600; s += 3 {
		ip := casa
		if s%6 == 0 {
			ip = ""
		}
		if ahora := t0.Add(time.Duration(s) * time.Second); o.mirar(ahora, ip, 45*time.Second) != "" {
			veces++
			o.listo(ahora, true)
		}
	}
	if veces < 3 || veces > 6 {
		t.Error("con la señal yendo y viniendo se reconectó", veces, "veces en 10 minutos")
	}
	/* hay WiFi, pero todavía no hay internet: se insiste hasta que resulte */
	o = &oidoRed{}
	o.mirar(t0, "", time.Minute)
	ahora := t0.Add(3 * time.Second)
	if o.mirar(ahora, casa, time.Minute) == "" {
		t.Error("volvió la red y no se enteró")
	}
	o.listo(ahora.Add(time.Minute), false)
	if o.mirar(ahora.Add(63*time.Second), casa, time.Minute) != "" {
		t.Error("tenía que esperar un poco antes de insistir")
	}
	if o.mirar(ahora.Add(83*time.Second), casa, time.Minute) == "" {
		t.Error("no siguió insistiendo")
	}
	if ip := miSalida(); strings.HasPrefix(ip, "127.") {
		t.Error("la salida no puede ser este mismo equipo:", ip)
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
