package main

import (
	"strings"
	"testing"
)

func TestLimpiarHTML(t *testing.T) {
	malo := `<html><head><title>x</title><meta http-equiv="refresh" content="0;url=https://malo.cl"><style>.a{color:red}</style><script>alert(1)</script></head>
<body bgcolor="#ffeecc" onload="robar()"><p class="a" onclick='x()'>Hola <b>Vicente</b></p>
<a href="javascript:alert(1)">uno</a><a href=" JaVaScRiPt:alert(1)">dos</a><a href="https://uc.cl/?a=1&amp;b=2" target="_top">tres</a>
<img src="cid:logo@uc"><img src="https://espia.cl/p.gif?id=9" width=1><img src="data:image/svg+xml,<svg onload=alert(1)>">
<iframe src="https://malo.cl"><p>adentro</p></iframe><form action="https://malo.cl"><input name=clave><button>Entrar</button>texto del form</form>
<svg><script>alert(2)</script></svg><object data=x><embed src=y></object><div style="background:url(https://espia.cl/b.png)">fin</div></body></html>`
	h, remotas := limpiarHTML(malo, map[string]string{"logo@uc": "data:image/png;base64,AAAA"})
	for _, no := range []string{"<script", "alert(", "onload", "onclick", "javascript", "JaVa", "<iframe", "<form", "<input", "<button", "<meta", "<svg", "<object", "<embed", "target=", "malo.cl", "adentro", ` src="https://`} {
		if strings.Contains(h, no) {
			t.Errorf("quedó %q en: %s", no, h)
		}
	}
	for _, si := range []string{`<div bgcolor="#ffeecc">`, `<style>.a{color:red}</style>`, `<b>Vicente</b>`, `href="https://uc.cl/?a=1&amp;b=2"`, `src="data:image/png;base64,AAAA"`, "texto del form", `data-alo-src="https://espia.cl/p.gif?id=9"`, ">fin</div>"} {
		if !strings.Contains(h, si) {
			t.Errorf("falta %q en: %s", si, h)
		}
	}
	if remotas != 1 {
		t.Errorf("imágenes de internet: %d, esperaba 1", remotas)
	}
	/* una etiqueta sin cerrar no se traga el resto hasta romper la página: solo desaparece lo de adentro */
	if h, _ := limpiarHTML("antes<script>x", nil); h != "antes" {
		t.Errorf("sin cerrar: %q", h)
	}
}

func TestHTMLDe(t *testing.T) {
	msj := "MIME-Version: 1.0\r\nContent-Type: multipart/related; boundary=R\r\n\r\n--R\r\nContent-Type: text/html; charset=utf-8\r\n\r\n<p>Ñandú <img src=\"cid:a1\"></p>\r\n" +
		"--R\r\nContent-Type: image/png\r\nContent-ID: <a1>\r\nContent-Transfer-Encoding: base64\r\n\r\niVBORw0KGgo=\r\n--R--\r\n"
	h, in, err := htmlDe(strings.NewReader(msj))
	if err != nil || !strings.Contains(h, "Ñandú") || in["a1"] != "data:image/png;base64,iVBORw0KGgo=" {
		t.Fatalf("html %q internas %v err %v", h, in, err)
	}
}
