package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestEntrarDesdeElPC(t *testing.T) {
	s, err := nuevoServidor(Config{Nombre: "alo", Admin: "secreta", ID: "idprueba", Dueno: "@vicente:alo", Puerto: 8008}, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	for _, n := range []string{"vicente", "cami"} {
		s.guardar(&Registro{K: "usuario", U: &Usuario{ID: "@" + n + ":alo", Local: n, Nombre: strings.ToUpper(n[:1]) + n[1:], Creado: 1}})
	}
	h := s.rutas(http.NotFoundHandler())
	pedir := func(metodo, ruta, ip, cuerpo string, cab map[string]string) (int, map[string]any) {
		r := httptest.NewRequest(metodo, ruta, strings.NewReader(cuerpo))
		r.RemoteAddr, r.Host = ip+":5000", "localhost:8008"
		for k, v := range cab {
			r.Header.Set(k, v)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		var j map[string]any
		_ = json.Unmarshal(w.Body.Bytes(), &j)
		return w.Code, j
	}
	admin := map[string]string{"X-Alo-Admin": "secreta"}
	/* sin la clave de administración, o desde otro equipo, no */
	if c, _ := pedir("POST", "/_alo/admin/entrar", "127.0.0.1", `{"usuario":"vicente"}`, nil); c != 403 {
		t.Errorf("sin clave de administración: %d", c)
	}
	if c, _ := pedir("POST", "/_alo/admin/entrar", "192.168.1.9", `{"usuario":"vicente"}`, admin); c != 403 {
		t.Errorf("desde otro equipo: %d", c)
	}
	if _, j := pedir("POST", "/_alo/admin/cuentas", "127.0.0.1", "{}", admin); len(j["cuentas"].([]any)) != 2 || j["cuentas"].([]any)[0].(map[string]any)["usuario"] != "@vicente:alo" {
		t.Errorf("cuentas: %v", j)
	}
	c, j := pedir("POST", "/_alo/admin/entrar", "127.0.0.1", `{"usuario":"vicente"}`, admin)
	if c != 200 || j["user_id"] != "@vicente:alo" {
		t.Fatalf("entrar: %d %v", c, j)
	}
	pc := map[string]string{"Authorization": "Bearer " + j["access_token"].(string)}
	/* una página web cualquiera no puede: el encabezado no está permitido por CORS */
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest("OPTIONS", "/_alo/admin/entrar", nil))
	if strings.Contains(strings.ToLower(w.Header().Get("Access-Control-Allow-Headers")), "x-alo-admin") {
		t.Error("CORS deja pasar X-Alo-Admin: cualquier página podría entrar")
	}

	/* el celu pide entrar por el WiFi, el PC dice que sí, y entra una sola vez */
	if c, _ := pedir("POST", "/_alo/entrar/pedir", "200.1.2.3", `{"equipo":"x"}`, nil); c != 403 {
		t.Errorf("desde internet: %d", c)
	}
	if c, _ := pedir("POST", "/_alo/entrar/pedir", "127.0.0.1", `{"equipo":"x"}`, map[string]string{"X-Forwarded-For": "200.1.2.3"}); c != 403 {
		t.Errorf("por Funnel: %d", c)
	}
	_, ped := pedir("POST", "/_alo/entrar/pedir", "192.168.1.9", `{"equipo":"Honor"}`, nil)
	id := `{"id":"` + ped["id"].(string) + `"}`
	if _, j := pedir("POST", "/_alo/entrar/esperar", "192.168.1.9", id, nil); j["estado"] != "esperando" {
		t.Errorf("antes de responder: %v", j)
	}
	_, l := pedir("GET", "/_alo/entrar/pedidos", "127.0.0.1", "", pc)
	uno := l["pedidos"].([]any)[0].(map[string]any)
	if uno["numero"] != ped["numero"] || uno["equipo"] != "Honor" || uno["id"] == ped["id"] {
		t.Errorf("pedido en el PC: %v", uno)
	}
	/* alguien que no es el dueño (Cami en su celu) no puede dejar entrar a nadie */
	s.mu.Lock()
	cami := map[string]string{"Authorization": "Bearer " + s.nuevaSesion("@cami:alo", "celu").Token}
	s.mu.Unlock()
	si := `{"id":"` + uno["id"].(string) + `","si":true}`
	if c, _ := pedir("POST", "/_alo/entrar/responder", "192.168.1.20", si, cami); c != 403 {
		t.Errorf("Cami respondió: %d", c)
	}
	if c, _ := pedir("POST", "/_alo/entrar/responder", "127.0.0.1", si, pc); c != 200 {
		t.Errorf("el dueño responde: %d", c)
	}
	if _, j := pedir("POST", "/_alo/entrar/esperar", "192.168.1.9", id, nil); j["estado"] != "si" || j["user_id"] != "@vicente:alo" || j["access_token"] == nil {
		t.Errorf("el celu entra: %v", j)
	}
	if _, j := pedir("POST", "/_alo/entrar/esperar", "192.168.1.9", id, nil); j["estado"] != "vencido" {
		t.Errorf("sirvió dos veces: %v", j)
	}
	/* de quién es: en la casa sí, hacia internet no */
	if _, j := pedir("GET", "/_alo/estado", "192.168.1.9", "", nil); j["de"] != "Vicente" || j["id"] != "idprueba" {
		t.Errorf("estado en la casa: %v", j)
	}
	if _, j := pedir("GET", "/_alo/estado", "127.0.0.1", "", map[string]string{"X-Forwarded-For": "200.1.2.3"}); j["de"] != nil {
		t.Errorf("estado desde internet dice de quién es: %v", j)
	}
}
