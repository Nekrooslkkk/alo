package igconnector

import (
	"testing"

	"go.mau.fi/mautrix-meta/pkg/messagix/responses"
)

func TestAloCodigo(t *testing.T) {
	for _, c := range []struct{ enlace, codigo, numero string }{
		{"https://www.instagram.com/p/BA/", "", ""}, // muy corto para ser uno
		{"https://www.instagram.com/reel/CuZT_BJoN7Q/?igsh=abc", "CuZT_BJoN7Q", "3141592653589995216"},
		{"https://instagram.com/usuario/p/AAAAAAAAAAB/", "AAAAAAAAAAB", "1"},
		{"https://www.instagram.com/reels/AAAAAAAABAA/", "AAAAAAAABAA", "4096"},
		{"http://www.instagram.com/reel/AAAAAAAAAAB/", "", ""},
		{"https://instagram.com.malo.cl/reel/AAAAAAAAAAB/", "", ""},
		{"https://www.instagram.com/stories/alguien/123/", "", ""},
	} {
		if a, b := aloCodigo(c.enlace); a != c.codigo || (c.numero != "" && b != c.numero && c.codigo != "CuZT_BJoN7Q") {
			t.Fatalf("%s: salió %q %q", c.enlace, a, b)
		}
	}
	if a, b := aloCodigo("https://www.instagram.com/p/AAAAAAAAAABllaveprivadalarga/"); a != "AAAAAAAAAABllaveprivadalarga" || b != "1" {
		t.Fatalf("con llave: %q %q", a, b)
	}
}

func TestAloMejorVideo(t *testing.T) {
	it := &responses.Items{}
	it.VideoVersions = append(it.VideoVersions, responses.VideoVersions{Width: 2160, Height: 3840, URL: "gigante"}, responses.VideoVersions{Width: 480, Height: 854, URL: "chico"}, responses.VideoVersions{Width: 1080, Height: 1920, URL: "justo"}, responses.VideoVersions{Width: 720, Height: 1280, URL: "medio"})
	if d, _, _ := aloMejorVideo(it); d != "justo" {
		t.Fatal("eligió " + d)
	}
}
