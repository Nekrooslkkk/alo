package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

/* los cuadernos del observatorio: entran los de personas, con número al azar y tamaño razonable; y no queda escrito de quién son */
func TestObservatorio(t *testing.T) {
	dir := t.TempDir()
	s, err := nuevoServidor(Config{Nombre: "alo", Puerto: 8008}, dir)
	if err != nil {
		t.Fatal(err)
	}
	s.mu.Lock()
	s.guardar(&Registro{K: "usuario", U: &Usuario{ID: "@vicente:alo", Local: "vicente", Nombre: "Vicente"}})
	tok := s.nuevaSesion("@vicente:alo", "celu").Token
	s.mu.Unlock()
	h := s.rutas(http.NotFoundHandler())
	pedir := func(m, ruta, cuerpo, tok string) (int, string) {
		r := httptest.NewRequest(m, ruta, strings.NewReader(cuerpo))
		if tok != "" {
			r.Header.Set("Authorization", "Bearer "+tok)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code, w.Body.String()
	}
	uno, bueno := "/_alo/observatorio/"+strings.Repeat("ab", 12), `{"desde":5,"l":{"507":{"v":3}},"raras":[{"q":"detenida","n":"507","t":9,"v":6}],"quien":"@vicente:alo"}`
	if c, _ := pedir("PUT", uno, bueno, ""); c != 401 {
		t.Error("sin cuenta no se entra:", c)
	}
	if c, b := pedir("PUT", uno, bueno, tok); c != 200 {
		t.Fatal("no lo guardó:", c, b)
	}
	for q, x := range map[string][2]string{"no es JSON": {uno, "hola"}, "pesa demasiado": {uno, `{"desde":1,"l":{},"raras":["` + strings.Repeat("x", cuadernoTope) + `"]}`},
		"un número inventado": {"/_alo/observatorio/hola", bueno}, "se quiere salir de la carpeta": {"/_alo/observatorio/..%2f..%2fregistro", bueno}} {
		if c, _ := pedir("PUT", x[0], x[1], tok); c < 400 {
			t.Errorf("%s: contestó %d", q, c)
		}
	}
	c, b := pedir("GET", "/_alo/observatorio", "", tok)
	if c != 200 || !strings.Contains(b, `"507"`) || strings.Contains(b, "vicente") {
		t.Error("se entrega lo de las micros y nada de quién lo mandó:", c, b)
	}
	f, _ := os.ReadFile(filepath.Join(dir, "observatorio", strings.Repeat("ab", 12)+".json"))
	reg, _ := os.ReadFile(filepath.Join(dir, "registro.jsonl"))
	if len(f) == 0 || strings.Contains(string(f), "vicente") || strings.Contains(string(reg), "observatorio") {
		t.Error("en el disco tampoco puede quedar de quién es")
	}
	if c, _ := pedir("DELETE", uno, "", tok); c != 200 {
		t.Error("borrar:", c)
	}
	if _, b := pedir("GET", "/_alo/observatorio", "", tok); strings.Contains(b, "507") {
		t.Error("borrado y sigue ahí")
	}
}
