// Servidor de Aló! · afuera.go — la dirección para que tus amigos entren desde cualquier lado (no solo tu WiFi).
// Usa Tailscale Funnel (gratis): le da a tu PC una dirección fija con https, tipo https://mi-pc.tail1234.ts.net,
// sin abrir puertos del router. Los amigos NO necesitan instalar Tailscale: entran con esa dirección en Aló!.
// Se activa una vez en el PC (instalador ▸ "Abrir Aló! a tus amigos", o: tailscale funnel --bg 8008) y el servidor
// la detecta solo cada 2 minutos. También se puede fijar a mano: AloServidor -direccion-afuera https://…
package main

import (
	"context"
	"encoding/json"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"time"
)

/* dónde está el programa de Tailscale (en Windows no siempre queda en el PATH) */
func programaTailscale() string {
	if p, err := exec.LookPath("tailscale"); err == nil {
		return p
	}
	if runtime.GOOS == "windows" {
		for _, d := range []string{os.Getenv("ProgramFiles"), os.Getenv("ProgramFiles(x86)"), `C:\Program Files`} {
			if d == "" {
				continue
			}
			p := filepath.Join(d, "Tailscale", "tailscale.exe")
			if _, err := os.Stat(p); err == nil {
				return p
			}
		}
	}
	return ""
}

/* si Tailscale Funnel está publicando este servidor, su dirección https (si no, "") */
func detectarFunnel(puerto int) string {
	prog := programaTailscale()
	if prog == "" {
		return ""
	}
	ctx, cancelar := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancelar()
	cmd := exec.CommandContext(ctx, prog, "funnel", "status", "--json")
	prepararHijo(cmd)
	b, err := cmd.Output()
	if err != nil {
		return ""
	}
	var c struct {
		Web map[string]struct {
			Handlers map[string]struct {
				Proxy string `json:"Proxy"`
			} `json:"Handlers"`
		} `json:"Web"`
		AllowFunnel map[string]bool `json:"AllowFunnel"`
	}
	if json.Unmarshal(b, &c) != nil {
		return ""
	}
	return direccionFunnel(c.Web, c.AllowFunnel, puerto)
}

/* de la configuración de Tailscale: el host:puerto con Funnel encendido que apunta a nuestro puerto */
func direccionFunnel(web map[string]struct {
	Handlers map[string]struct {
		Proxy string `json:"Proxy"`
	} `json:"Handlers"`
}, permitido map[string]bool, puerto int) string {
	sufijo := ":" + strconv.Itoa(puerto)
	for hostPuerto, w := range web {
		if !permitido[hostPuerto] {
			continue
		}
		for _, h := range w.Handlers {
			p := strings.TrimRight(h.Proxy, "/")
			if strings.HasSuffix(p, sufijo) || p == strconv.Itoa(puerto) {
				host, port, _ := strings.Cut(hostPuerto, ":")
				if port == "" || port == "443" {
					return "https://" + host
				}
				return "https://" + host + ":" + port
			}
		}
	}
	return ""
}

/* revisa cada 2 minutos (prender o apagar Funnel se nota sin reiniciar el servidor) */
func (s *Servidor) vigilarAfuera() {
	anterior := ""
	for {
		s.mu.Lock()
		puerto := s.cfg.Puerto
		s.mu.Unlock()
		d := detectarFunnel(puerto)
		if d != anterior {
			if d != "" {
				log.Printf("tus amigos pueden entrar desde cualquier lado con: %s", d)
			} else if anterior != "" {
				log.Printf("Tailscale Funnel se apagó: desde afuera ya no se entra")
			}
			anterior = d
		}
		s.mu.Lock()
		s.afuera = d
		s.mu.Unlock()
		time.Sleep(2 * time.Minute)
	}
}

/* la dirección de afuera que se muestra: la fijada a mano, o la que detectó Tailscale */
func (s *Servidor) direccionAfuera() string {
	if s.cfg.DireccionAfuera != "" {
		return s.cfg.DireccionAfuera
	}
	return s.afuera
}
