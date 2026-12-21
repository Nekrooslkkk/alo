package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"golang.org/x/crypto/bcrypt"
)

func TestCandado(t *testing.T) {
	dir := t.TempDir()
	s, err := nuevoServidor(Config{Nombre: "alo", Admin: "secreta", Dueno: "@otro:alo", Puerto: 8008}, dir)
	if err != nil {
		t.Fatal(err)
	}
	h0, _ := bcrypt.GenerateFromPassword([]byte("micontraseña"), 4)
	s.mu.Lock()
	s.guardar(&Registro{K: "usuario", U: &Usuario{ID: "@vicente:alo", Local: "vicente", Nombre: "Vicente", Clave: string(h0)}})
	cel := s.nuevaSesion("@vicente:alo", "celu").Token
	s.mu.Unlock()
	h := s.rutas(http.NotFoundHandler())
	pedir := func(ruta, ip, cuerpo string, cab map[string]string) (int, map[string]any) {
		m := "POST"
		if cuerpo == "" {
			m = "GET"
		}
		r := httptest.NewRequest(m, ruta, strings.NewReader(cuerpo))
		r.RemoteAddr, r.Host = ip+":5000", "localhost:8008"
		if ip != "127.0.0.1" {
			r.Host = "192.168.1.5:8008"
		}
		for k, v := range cab {
			r.Header.Set(k, v)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		var j map[string]any
		_ = json.Unmarshal(w.Body.Bytes(), &j)
		return w.Code, j
	}
	adm, yo := map[string]string{"X-Alo-Admin": "secreta"}, map[string]string{"Authorization": "Bearer " + cel}
	quiero := func(que string, cod, esperado int) {
		t.Helper()
		if cod != esperado {
			t.Errorf("%s: %d, esperaba %d", que, cod, esperado)
		}
	}
	/* en el celu, antes de entrar desde el PC, esta cuenta no manda en el servidor; después sí */
	if _, j := pedir("/_alo/yo", "192.168.1.9", "", yo); j["dueno"] == true {
		t.Error("todavía no entró desde el PC y ya manda")
	}
	c, _ := pedir("/_alo/admin/entrar", "127.0.0.1", `{"usuario":"vicente"}`, adm)
	quiero("sin candado se entra con un clic", c, 200)
	if _, j := pedir("/_alo/yo", "192.168.1.9", "", yo); j["dueno"] != true {
		t.Errorf("quien usa el PC del servidor también manda desde su celu: %v", j)
	}
	c, _ = pedir("/_alo/candado", "192.168.1.9", `{"tipo":"patron","clave":"123"}`, yo)
	quiero("patrón muy corto", c, 400)
	c, _ = pedir("/_alo/candado", "192.168.1.9", `{"tipo":"patron","clave":"14789"}`, yo)
	quiero("poner el patrón", c, 200)
	c, j := pedir("/_alo/admin/entrar", "127.0.0.1", `{"usuario":"vicente"}`, adm)
	quiero("con candado, el clic no basta", c, 403)
	if j["errcode"] != "ALO_CANDADO" || j["tipo"] != "patron" || j["access_token"] != nil {
		t.Errorf("tiene que decir qué candado es: %v", j)
	}
	c, _ = pedir("/_alo/admin/clave", "127.0.0.1", `{"usuario":"vicente","clave":"otraclave"}`, adm)
	quiero("cambiar la contraseña tampoco se salta el candado", c, 403)
	c, _ = pedir("/_alo/admin/entrar", "127.0.0.1", `{"usuario":"vicente","candado":"14789"}`, adm)
	quiero("con el patrón", c, 200)
	c, _ = pedir("/_alo/admin/entrar", "127.0.0.1", `{"usuario":"vicente","candado":"micontraseña"}`, adm)
	quiero("con la contraseña de la cuenta también", c, 200)
	/* sigue puesto después de reiniciar */
	s.archivo.Close()
	if s2, err := nuevoServidor(s.cfg, dir); err != nil || s2.candados["@vicente:alo"] == nil || strings.Contains(s2.candados["@vicente:alo"].Huella, "14789") {
		t.Error("el candado no se guardó, o se guardó a la vista")
	} else {
		s2.archivo.Close()
	}
	s3, _ := nuevoServidor(s.cfg, dir)
	h = s3.rutas(http.NotFoundHandler())
	/* 5 errores y a esperar, aunque después pongas el bueno */
	for i := 0; i < 5; i++ {
		c, _ = pedir("/_alo/candado/probar", "192.168.1.9", `{"clave":"99999"}`, yo)
		quiero("malo", c, 403)
	}
	c, j = pedir("/_alo/candado/probar", "192.168.1.9", `{"clave":"14789"}`, yo)
	quiero("después de 5 malos hay que esperar", c, 429)
	if j["segundos"].(float64) < 20 {
		t.Errorf("espera: %v", j)
	}
	/* el de rescate del menú Inicio: contraseña nueva y sin candado */
	c, _ = pedir("/_alo/admin/clave", "127.0.0.1", `{"usuario":"vicente","clave":"otraclave"}`, map[string]string{"X-Alo-Admin": "secreta", "X-Alo-Rescate": "1"})
	quiero("rescate", c, 200)
	if s3.candados["@vicente:alo"] != nil {
		t.Error("el rescate tenía que sacar el candado")
	}
	/* equipos: se ven y se cierran a distancia */
	_, j = pedir("/_alo/equipos", "192.168.1.9", "", yo)
	n := len(j["equipos"].([]any))
	if n < 3 || j["equipos"].([]any)[0].(map[string]any)["este"] != true {
		t.Errorf("equipos: %v", j)
	}
	if _, j = pedir("/_alo/equipos/cerrar", "192.168.1.9", `{"todos":true}`, yo); int(j["cerrados"].(float64)) != n-1 {
		t.Errorf("cerrar los demás: %v", j)
	}
}
