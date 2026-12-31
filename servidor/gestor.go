// Servidor de Aló! · gestor.go — el que maneja los puentes: los baja la primera vez, les arma la configuración,
// los enciende (como programas aparte, escondidos), los vuelve a encender si se caen y los actualiza solos.
// La app le habla por /_alo/puentes: qué puentes hay, encender uno, y el inicio de sesión (QR de WhatsApp,
// usuario y contraseña de Instagram/Messenger, número de Telegram) que el servidor le pasa al puente.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"math"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"

	"alo/comun"
)

type DefPuente struct {
	ID       string         `json:"id"`
	Red      string         `json:"red"` // el código de red de la app: wa, ig, fb, tg
	Nombre   string         `json:"nombre"`
	Programa string         `json:"-"`
	Puerto   int            `json:"-"`
	Prefijo  string         `json:"-"`
	Bot      string         `json:"-"`
	Comando  string         `json:"-"`
	Red_     map[string]any `json:"-"` // la parte "network" de su configuración
}

var defPuentes = []*DefPuente{
	{ID: "whatsapp", Red: "wa", Nombre: "WhatsApp", Programa: "mautrix-whatsapp", Puerto: 29318, Prefijo: "whatsapp_", Bot: "whatsappbot", Comando: "!wa",
		Red_: map[string]any{
			"os_name":      "Aló!",
			"browser_name": "unknown",
			/* como WhatsApp: quien no está en tus contactos sale con "~" adelante (así Aló! sabe qué chats son de desconocidos) */
			"displayname_template":          `{{if .FullName}}{{.FullName}}{{else}}~{{or .BusinessName .PushName .Phone .RedactedPhone "Contacto"}}{{end}}`,
			"call_start_notices":            true,
			"enable_status_broadcast":       true,  // los estados de tus contactos (Aló! los muestra en Estados, no como chat)
			"disable_status_broadcast_send": false, // y subir el tuyo desde Aló! (Estados ▸ Nuevo estado ▸ WhatsApp)
			"mute_status_broadcast":         true,
			"status_broadcast_tag":          "cl.alo.estados",
			"archive_tag":                   "m.lowpriority", // archivados en el celu = Archivados en Aló!
			"pinned_tag":                    "m.favourite",
			"url_previews":                  false,
			"history_sync":                  map[string]any{"max_initial_conversations": 200, "request_full_sync": false},
		}},
	{ID: "instagram", Red: "ig", Nombre: "Instagram", Programa: "mautrix-instagram", Puerto: 29319, Prefijo: "instagram_", Bot: "instagrambot", Comando: "!ig",
		Red_: map[string]any{"displayname_template": `{{or .DisplayName .Username "Alguien de Instagram"}}`}},
	{ID: "messenger", Red: "fb", Nombre: "Messenger", Programa: "mautrix-meta", Puerto: 29320, Prefijo: "messenger_", Bot: "messengerbot", Comando: "!fb",
		Red_: map[string]any{"displayname_template": `{{or .DisplayName .Username "Alguien de Messenger"}}`, "marketplace_space": false}},
	{ID: "telegram", Red: "tg", Nombre: "Telegram", Programa: "mautrix-telegram", Puerto: 29317, Prefijo: "telegram_", Bot: "telegrambot", Comando: "!tg",
		Red_: map[string]any{"sync": map[string]any{"create_limit": 30, "login_sync_limit": 30, "direct_chats": true}}},
}

func defPuente(id string) *DefPuente {
	for _, d := range defPuentes {
		if d.ID == id {
			return d
		}
	}
	return nil
}

type Tokens struct {
	AS      string `json:"as_token"`
	HS      string `json:"hs_token"`
	Secreto string `json:"secreto"` // para la API de inicio de sesión del puente
}

type PuenteVivo struct {
	def     *DefPuente
	tok     Tokens
	carpeta string
	estado  string // apagado, bajando, encendiendo, listo, falla, falta_config
	detalle string
	version string
	cmd     *exec.Cmd
	parar   chan struct{} // se cierra para apagarlo (nil: está apagado)
	fin     chan struct{} // se cierra cuando su cuidador terminó de verdad (y el programa ya no corre)
	puerto  int           // el puerto de esta vez: uno libre, distinto cada vez que parte
	caidas  int
	conex   conexion // cómo va la cuenta conectada (vigia.go)
	/* 0.9.12.4 · cuánto le falta para estar conectado (avance) */
	cola         bool          // espera su turno para encenderse
	hecho, total int64         // lo bajado del programa
	bajo         bool          // esta vez hubo que bajarlo
	desde        time.Time     // cuándo empezó a encenderse
	dura         time.Duration // lo que demoró la vez anterior
	vacio        int           // cuántas veces seguidas se vio sin ninguna cuenta (vigia.go)
	entrando     time.Time     // la última vez que alguien estaba conectando su cuenta
}

type Gestor struct {
	s       *Servidor
	mu      sync.Mutex
	carpeta string // <datos>/puentes
	bins    string // carpeta extra donde buscar los programas (ALO_PUENTES o -puentes)
	vivos   map[string]*PuenteVivo
	doble   *Appservice
	bajada  sync.Mutex // de a un programa a la vez: en el celu, dos descargas juntas se pisaban
}

/* el puente de prueba (test/puente-prueba): solo existe si se pide con ALO_PUENTE_PRUEBA=1 */
var defPrueba = &DefPuente{ID: "prueba", Red: "prueba", Nombre: "Red de prueba", Programa: "puente-prueba", Puerto: 29399,
	Prefijo: "prueba_", Bot: "pruebabot", Comando: "!prueba", Red_: map[string]any{}}

func init() { conPuenteDePrueba() }

func conPuenteDePrueba() {
	if os.Getenv("ALO_PUENTE_PRUEBA") == "1" && defPuente("prueba") == nil {
		defPuentes = append(defPuentes, defPrueba)
	}
}

func nuevoGestor(s *Servidor, carpeta, bins string) *Gestor {
	g := &Gestor{s: s, carpeta: carpeta, bins: bins, vivos: map[string]*PuenteVivo{}}
	_ = os.MkdirAll(filepath.Join(carpeta, "bin"), 0o755)
	/* el doble títere: un registro sin dirección con el que los puentes actúan como las personas de verdad */
	var d Tokens
	ruta := filepath.Join(carpeta, "doble.json")
	if b, err := os.ReadFile(ruta); err != nil || json.Unmarshal(b, &d) != nil || d.AS == "" {
		d = Tokens{AS: "alo_doble_" + aleatorio(40)}
		b, _ := json.Marshal(d)
		_ = os.WriteFile(ruta, b, 0o600)
	}
	g.doble = &Appservice{ID: "doble", ASToken: d.AS, HSToken: aleatorio(40), Todos: true}
	s.mu.Lock()
	s.ponerAppservice(g.doble)
	s.mu.Unlock()
	return g
}

/*
al encender el servidor: vuelven los puentes que estaban encendidos.

	De a uno (0.9.12.4): en el PC de Vicente, recién prendido, los tres a la vez se peleaban el disco y demoraron entre 2 y 5 minutos. Parte el que más
	se usa, y el siguiente cuando ese contesta. Los que no tienen ninguna cuenta no se encienden: esperan a que alguien la quiera conectar.
*/
func (g *Gestor) arrancar() {
	g.s.mu.Lock()
	ids := []string{}
	for _, d := range defPuentes { // el orden de esa lista: WhatsApp primero
		if g.s.cfg.Puentes[d.ID] && !g.s.cfg.SinCuenta[d.ID] {
			ids = append(ids, d.ID)
		}
	}
	g.s.mu.Unlock()
	g.mu.Lock()
	for _, id := range ids {
		if p := g.vivo(id); p.parar == nil {
			p.estado, p.cola = "encendiendo", true
		}
	}
	g.mu.Unlock()
	for i, id := range ids {
		_ = g.encender(id)
		for k := 0; i < len(ids)-1 && k < 40; k++ { // hasta 10 segundos cada uno
			time.Sleep(250 * time.Millisecond)
			g.mu.Lock()
			e := g.vivos[id].estado
			g.mu.Unlock()
			if e == "listo" || e == "falla" || e == "falta_config" {
				break
			}
		}
	}
	if supervisado() { // en el celu
		g.s.mu.Lock()
		copiadas := []string{}
		for _, d := range defPuentes {
			if g.s.cfg.Puentes[d.ID] && g.s.cfg.SinCuenta[d.ID] {
				copiadas = append(copiadas, d.ID)
			}
		}
		g.s.mu.Unlock()
		for _, id := range copiadas {
			g.preparar(id)
		}
	}
}

/* una app que llegó copiada del PC: queda anotada (sin cuenta todavía) y su programa se baja antes, para que al tocar «Conectar» sea al tiro */
func (g *Gestor) preparar(id string) {
	g.s.mu.Lock()
	if g.s.cfg.Puentes == nil {
		g.s.cfg.Puentes = map[string]bool{}
	}
	if !g.s.cfg.Puentes[id] {
		if g.s.cfg.SinCuenta == nil {
			g.s.cfg.SinCuenta = map[string]bool{}
		}
		g.s.cfg.Puentes[id], g.s.cfg.SinCuenta[id] = true, true
		if g.s.carpetaCfg != "" {
			guardarConfig(g.s.carpetaCfg, g.s.cfg)
		}
	}
	g.s.mu.Unlock()
	g.mu.Lock()
	p := g.vivo(id)
	va := p == nil || p.parar != nil
	g.mu.Unlock()
	if va {
		return
	}
	if _, err := g.programa(p); err != nil {
		log.Printf("puente %s: no se pudo bajar por adelantado: %v", id, err)
	}
	g.mu.Lock()
	if p.parar == nil {
		p.estado, p.detalle = "apagado", ""
	}
	g.mu.Unlock()
}

/*
de 0 a 1: cuánto lleva una app en conectarse, para mostrarlo sin palabras. Con g.mu tomado.

	Lo que se baja se cuenta en bytes; encender, comparado con lo que demoró la vez anterior (nunca llega al final sin estarlo)
*/
func (p *PuenteVivo) avance(ahora time.Time) (fase string, a float64, lento bool) {
	base := .06
	if p.bajo {
		base = .5
	}
	switch p.estado {
	case "bajando":
		if p.total > 0 {
			return "bajando", .06 + .44*float64(p.hecho)/float64(p.total), false
		}
		return "bajando", .06, false
	case "encendiendo":
		if p.cola {
			return "cola", .03, false
		}
		d := p.dura
		if d < 2*time.Second {
			d = 6 * time.Second
		}
		t := ahora.Sub(p.desde)
		return "encendiendo", base + (.86-base)*(1-math.Exp(-1.3*t.Seconds()/d.Seconds())), t > 4*d+12*time.Second
	case "listo":
		switch p.conex.Estado {
		case "conectada", "sin-cuenta":
			return p.conex.Estado, 1, false
		case "vencida":
			return "vencida", 1, false
		}
		return "conectando", .92, p.conex.Desde > 0 && ahora.UnixMilli()-p.conex.Desde > 45000
	}
	return p.estado, 0, false
}

func (g *Gestor) vivo(id string) *PuenteVivo {
	p := g.vivos[id]
	if p == nil {
		d := defPuente(id)
		if d == nil {
			return nil
		}
		p = &PuenteVivo{def: d, carpeta: filepath.Join(g.carpeta, id), estado: "apagado"}
		_ = os.MkdirAll(p.carpeta, 0o755)
		if b, err := os.ReadFile(filepath.Join(p.carpeta, "dura")); err == nil {
			ms, _ := strconv.Atoi(strings.TrimSpace(string(b)))
			p.dura = time.Duration(ms) * time.Millisecond
		}
		ruta := filepath.Join(p.carpeta, "tokens.json")
		if b, err := os.ReadFile(ruta); err != nil || json.Unmarshal(b, &p.tok) != nil || p.tok.AS == "" {
			p.tok = Tokens{AS: "alo_as_" + aleatorio(40), HS: "alo_hs_" + aleatorio(40), Secreto: "alo_prov_" + aleatorio(40)}
			b, _ := json.Marshal(p.tok)
			_ = os.WriteFile(ruta, b, 0o600)
		}
		g.vivos[id] = p
	}
	return p
}

/* encender un puente (y dejarlo anotado para la próxima vez) */
func (g *Gestor) encender(id string) error {
	d := defPuente(id)
	if d == nil {
		return errors.New("no existe ese puente")
	}
	g.mu.Lock()
	p := g.vivo(id)
	if p.parar != nil {
		g.mu.Unlock()
		return nil // ya está andando
	}
	parar, antes, fin := make(chan struct{}), p.fin, make(chan struct{})
	p.parar, p.fin, p.cola = parar, fin, false
	p.puerto = puertoLibre(d.Puerto)
	g.mu.Unlock()
	g.s.mu.Lock()
	if g.s.cfg.Puentes == nil {
		g.s.cfg.Puentes = map[string]bool{}
	}
	if !g.s.cfg.Puentes[id] {
		g.s.cfg.Puentes[id] = true
		if g.s.carpetaCfg != "" {
			guardarConfig(g.s.carpetaCfg, g.s.cfg)
		}
	}
	g.s.mu.Unlock()
	g.registrar(p)
	go func() {
		defer close(fin)
		if antes != nil {
			<-antes // el de antes tiene que haberse ido del todo
		}
		g.cuidar(p, parar)
	}()
	return nil
}

/* le dice al servidor en qué puerto quedó el puente (lo que esté pendiente de entregarle no se pierde) */
func (g *Gestor) registrar(p *PuenteVivo) {
	g.mu.Lock()
	puerto := p.puerto
	g.mu.Unlock()
	d := p.def
	g.s.mu.Lock()
	g.s.ponerAppservice(&Appservice{ID: d.ID, URL: "http://127.0.0.1:" + strconv.Itoa(puerto), ASToken: p.tok.AS, HSToken: p.tok.HS,
		Bot: d.Bot, Prefijo: d.Prefijo})
	g.s.mu.Unlock()
}

func (g *Gestor) poner(p *PuenteVivo, estado, detalle string) {
	g.mu.Lock()
	cambio := p.estado != estado
	if cambio && (estado == "encendiendo" || estado == "bajando") {
		p.desde = time.Now()
		if estado == "encendiendo" { // recién parte: todavía no se sabe cómo está la cuenta
			p.conex.Estado, p.conex.Desde = "", time.Now().UnixMilli()
		}
	}
	if cambio && estado == "listo" && !p.desde.IsZero() { // lo que demoró esta vez es la medida de la próxima
		p.dura, p.bajo = min(time.Since(p.desde), time.Minute), false
		_ = os.WriteFile(filepath.Join(p.carpeta, "dura"), []byte(strconv.FormatInt(p.dura.Milliseconds(), 10)), 0o600)
		p.conex.Desde = time.Now().UnixMilli()
	}
	p.estado, p.detalle = estado, detalle
	g.mu.Unlock()
	if cambio {
		if detalle != "" {
			log.Printf("puente %s: %s (%s)", p.def.ID, estado, detalle)
		} else {
			log.Printf("puente %s: %s", p.def.ID, estado)
		}
	}
}

/* el cuidador: baja el programa si falta, lo enciende y lo vuelve a encender si se cae */
/* ojo: usa SU canal «parar», no p.parar. Hasta la 0.7.7 miraba p.parar, que al apagar quedaba en nil: no se enteraba
   y volvía a encender el puente a los 5 segundos. Quedaban dos con la misma cuenta (gestor_test.go). */
func (g *Gestor) cuidar(p *PuenteVivo, parar chan struct{}) {
	espera := 5 * time.Second
	for {
		select {
		case <-parar:
			g.poner(p, "apagado", "")
			return
		default:
		}
		if p.def.ID == "telegram" && !g.telegramListo() {
			g.poner(p, "falta_config", "Telegram necesita la clave de app (api_id y api_hash) de my.telegram.org")
			select {
			case <-parar:
				g.poner(p, "apagado", "")
				return
			case <-time.After(5 * time.Second):
			}
			continue
		}
		prog, err := g.programa(p)
		if err != nil {
			g.poner(p, "falla", "No se pudo bajar el puente: "+err.Error())
			if !g.dormir(p, parar, &espera) {
				return
			}
			continue
		}
		g.cerrarHuerfanos(p)
		/* un puerto libre cada vez: así ningún otro programa del PC puede dejarte sin WhatsApp */
		g.mu.Lock()
		libre := !puertoOcupado(p.puerto)
		if !libre {
			p.puerto = puertoLibre(p.def.Puerto)
		}
		g.mu.Unlock()
		if !libre {
			g.registrar(p)
		}
		if err := g.escribirConfig(p); err != nil {
			g.poner(p, "falla", "No se pudo escribir la configuración: "+err.Error())
			if !g.dormir(p, parar, &espera) {
				return
			}
			continue
		}
		g.poner(p, "encendiendo", "")
		inicio := time.Now()
		err = g.correr(p, prog, parar)
		select {
		case <-parar:
			g.poner(p, "apagado", "")
			return
		default:
		}
		ultimas := colaDeArchivo(filepath.Join(p.carpeta, "salida.log"), 600)
		if time.Since(inicio) > 2*time.Minute {
			espera = 5 * time.Second
		}
		g.mu.Lock()
		p.caidas++
		g.mu.Unlock()
		motivo := "se cerró"
		if err != nil {
			motivo = err.Error()
		}
		g.poner(p, "falla", "El puente "+motivo+". Se vuelve a encender solo. "+ultimas)
		if !g.dormir(p, parar, &espera) {
			return
		}
	}
}

func (g *Gestor) dormir(p *PuenteVivo, parar chan struct{}, espera *time.Duration) bool {
	select {
	case <-parar:
		g.poner(p, "apagado", "")
		return false
	case <-time.After(*espera):
	}
	if *espera < time.Minute { // antes llegaba a 5 minutos sin mensajes entre intento e intento
		*espera *= 2
	}
	return true
}

func (g *Gestor) telegramListo() bool {
	g.s.mu.Lock()
	defer g.s.mu.Unlock()
	return g.s.cfg.Telegram.APIID != 0 && g.s.cfg.Telegram.APIHash != ""
}

func exe(nombre string) string {
	if runtime.GOOS == "windows" {
		return nombre + ".exe"
	}
	return nombre
}

/* dónde está el programa del puente; si no está, se baja (lo dice la ficha de descargas) */
func (g *Gestor) programa(p *PuenteVivo) (string, error) {
	nombre := exe(p.def.Programa)
	candidatos := []string{}
	if g.bins != "" {
		candidatos = append(candidatos, filepath.Join(g.bins, nombre))
	}
	candidatos = append(candidatos, filepath.Join(g.carpeta, "bin", nombre))
	if e, err := miRuta(); err == nil {
		candidatos = append(candidatos, filepath.Join(filepath.Dir(e), "puentes", nombre))
	}
	for _, c := range candidatos {
		if st, err := os.Stat(c); err == nil && !st.IsDir() {
			if b, err := os.ReadFile(c + ".version"); err == nil {
				g.mu.Lock()
				p.version = strings.TrimSpace(string(b))
				g.mu.Unlock()
			}
			return c, nil
		}
	}
	g.poner(p, "bajando", "Bajando el puente de "+p.def.Nombre+" (una sola vez)…")
	ctx, cancelar := context.WithTimeout(context.Background(), 20*time.Minute)
	defer cancelar()
	f, err := comun.LeerFicha(ctx)
	if err != nil {
		return "", err
	}
	pieza := f.Puentes[p.def.Programa]
	a := pieza.Mia()
	if a == nil {
		return "", fmt.Errorf("todavía no hay %s para %s", p.def.Programa, comun.Plataforma())
	}
	va := func(hecho, total int64) {
		g.mu.Lock()
		p.hecho, p.total, p.bajo = hecho, total, true
		g.mu.Unlock()
	}
	if err := g.instalarPrograma(ctx, p.def.Programa, pieza.Version, a, va); err != nil {
		return "", err
	}
	g.mu.Lock()
	p.version = pieza.Version
	g.mu.Unlock()
	return filepath.Join(g.carpeta, "bin", nombre), nil
}

func (g *Gestor) instalarPrograma(ctx context.Context, programa, version string, a *comun.Archivo, va func(hecho, total int64)) error {
	g.bajada.Lock()
	defer g.bajada.Unlock()
	bin := filepath.Join(g.carpeta, "bin")
	if b, err := os.ReadFile(filepath.Join(bin, exe(programa)+".version")); err == nil && strings.TrimSpace(string(b)) == version {
		if _, err := os.Stat(filepath.Join(bin, exe(programa))); err == nil {
			return nil // lo acaba de bajar otro que también lo necesitaba
		}
	}
	zipRuta := filepath.Join(bin, programa+".zip")
	if err := comun.BajarCon(ctx, a, zipRuta, va); err != nil {
		return err
	}
	defer os.Remove(zipRuta)
	tmp := filepath.Join(bin, programa+".abriendo")
	os.RemoveAll(tmp)
	defer os.RemoveAll(tmp)
	if err := comun.Descomprimir(zipRuta, tmp, 400<<20); err != nil {
		return err
	}
	nombre := exe(programa)
	if _, err := os.Stat(filepath.Join(tmp, nombre)); err != nil {
		return fmt.Errorf("el paquete no trae %s", nombre)
	}
	dest := filepath.Join(bin, nombre)
	/* en Windows un .exe encendido no se puede pisar, pero sí cambiar de nombre */
	os.Remove(dest + ".viejo")
	_ = os.Rename(dest, dest+".viejo")
	if err := os.Rename(filepath.Join(tmp, nombre), dest); err != nil {
		_ = os.Rename(dest+".viejo", dest)
		return err
	}
	_ = os.Chmod(dest, 0o755)
	_ = os.WriteFile(dest+".version", []byte(version), 0o644)
	log.Printf("puente %s %s instalado", programa, version)
	return nil
}

/* la configuración del puente (va como JSON, que también es YAML válido) */
func (g *Gestor) escribirConfig(p *PuenteVivo) error {
	g.s.mu.Lock()
	cfg := g.s.cfg
	g.s.mu.Unlock()
	g.mu.Lock()
	puerto := p.puerto
	g.mu.Unlock()
	d := p.def
	red := map[string]any{}
	for k, v := range d.Red_ {
		red[k] = v
	}
	if d.ID == "telegram" {
		red["api_id"], red["api_hash"] = cfg.Telegram.APIID, cfg.Telegram.APIHash
		red["device_info"] = map[string]any{"device_model": "Aló!", "app_version": "auto", "lang_code": "es", "system_lang_code": "es"}
	}
	permisos := map[string]any{"*": "block", cfg.Nombre: "user"}
	if cfg.Dueno != "" {
		permisos[cfg.Dueno] = "admin"
	}
	c := map[string]any{
		"network": red,
		"bridge": map[string]any{
			"command_prefix": d.Comando, "personal_filtering_spaces": false, "private_chat_portal_meta": true,
			"bridge_status_notices": "none", "permissions": permisos, "cleanup_on_logout": map[string]any{"enabled": false},
			/* archivar, fijar o silenciar en el celu se refleja en Aló! siempre (no solo cuando se crea el chat) */
			"tag_only_on_create": false, "mute_only_on_create": false,
		},
		"database":   map[string]any{"type": "sqlite3-fk-wal", "uri": "file:puente.db?_txlock=immediate"},
		"homeserver": map[string]any{"address": "http://127.0.0.1:" + strconv.Itoa(cfg.Puerto), "domain": cfg.Nombre, "software": "standard"},
		"appservice": map[string]any{
			"address": "http://127.0.0.1:" + strconv.Itoa(puerto), "hostname": "127.0.0.1", "port": puerto, "id": d.ID,
			"bot":              map[string]any{"username": d.Bot, "displayname": d.Nombre + " (Aló!)", "avatar": ""},
			"ephemeral_events": true, "as_token": p.tok.AS, "hs_token": p.tok.HS, "username_template": d.Prefijo + "{{.}}",
		},
		// 0.9.5: si algo no se pudo mandar, el error va en TU mensaje («com.beeper.message_send_status»), no como otro mensaje en inglés
		"matrix": map[string]any{"message_status_events": true, "delivery_receipts": false, "message_error_notices": false,
			"sync_direct_chat_list": true, "federate_rooms": false},
		"provisioning":  map[string]any{"shared_secret": p.tok.Secreto, "allow_matrix_auth": false},
		"double_puppet": map[string]any{"servers": map[string]any{}, "secrets": map[string]any{cfg.Nombre: "as_token:" + g.doble.ASToken}},
		/* WhatsApp manda el historial desde el celu: se traen más mensajes por chat (cargar bien, aunque tarde) */
		"backfill":   map[string]any{"enabled": true, "max_initial_messages": map[bool]int{true: 100, false: 50}[d.ID == "whatsapp"], "max_catchup_messages": 500},
		"encryption": map[string]any{"allow": false, "default": false, "require": false},
		"logging": map[string]any{"min_level": "info", "writers": []any{
			map[string]any{"type": "file", "format": "json", "filename": "puente.log", "max_size": 10, "max_backups": 2, "compress": false},
		}},
	}
	b, _ := json.MarshalIndent(c, "", "  ")
	return os.WriteFile(filepath.Join(p.carpeta, "config.yaml"), b, 0o600)
}

/* corre el puente hasta que se cierre (o lo apaguen) */
func (g *Gestor) correr(p *PuenteVivo, prog string, parar chan struct{}) error {
	salida, err := os.Create(filepath.Join(p.carpeta, "salida.log"))
	if err != nil {
		return err
	}
	defer salida.Close()
	cmd := comandoDe(prog, "-c", "config.yaml", "-n")
	cmd.Dir = p.carpeta
	cmd.Stdout, cmd.Stderr = salida, salida
	if g.s.cofre != nil { // su base (la sesión de esa app) va con llave: se le pasa aquí, y no queda escrita en ninguna parte (0.9.14.1)
		cmd.Env = append(os.Environ(), "ALO_LLAVE_BD="+g.s.cofre.llaveDeBase(p.def.ID))
	}
	prepararHijo(cmd)
	if err := cmd.Start(); err != nil {
		return err
	}
	atarAlServidor(cmd)
	g.mu.Lock()
	p.cmd = cmd
	puerto := p.puerto
	g.mu.Unlock()
	pid := filepath.Join(p.carpeta, "puente.pid")
	_ = os.WriteFile(pid, []byte(strconv.Itoa(cmd.Process.Pid)), 0o600)
	defer os.Remove(pid)
	listo := make(chan struct{})
	go func() {
		/* listo cuando contesta su API de inicio de sesión. Hasta la 0.9.14 se le preguntaba solo 2 minutos: en un PC muy ocupado, el que demoraba más
		   quedaba «encendiendo» para siempre, aunque ya hubiera partido */
		for i := 0; ; i++ {
			select {
			case <-listo:
				return
			case <-time.After(time.Second + time.Duration(min(i/120, 4))*time.Second):
			}
			if listoPuente(puerto) {
				g.mu.Lock()
				p.caidas = 0
				g.mu.Unlock()
				g.poner(p, "listo", "")
				return
			}
		}
	}()
	espera := make(chan error, 1)
	go func() { espera <- cmd.Wait() }()
	select {
	case err = <-espera:
	case <-parar:
		detenerHijo(cmd)
		err = <-espera
	}
	close(listo)
	g.mu.Lock()
	p.cmd = nil
	g.mu.Unlock()
	return err
}

func (g *Gestor) apagar(id string) {
	g.mu.Lock()
	p := g.vivos[id]
	if p == nil || p.parar == nil {
		g.mu.Unlock()
		return
	}
	close(p.parar)
	p.parar = nil
	g.mu.Unlock()
}

/* apaga y espera a que el programa ya no corra (para cambiarlo por otro o cerrar el servidor) */
func (g *Gestor) apagarYEsperar(id string, tope time.Duration) {
	g.apagar(id)
	g.mu.Lock()
	var fin chan struct{}
	if p := g.vivos[id]; p != nil {
		fin = p.fin
	}
	g.mu.Unlock()
	if fin != nil {
		select {
		case <-fin:
		case <-time.After(tope):
		}
	}
}

/* apagar y volver a encender (se quedó pegado, o cambió el programa o su configuración) */
func (g *Gestor) reiniciar(id, porque string) {
	log.Printf("puente %s: se reinicia (%s)", id, porque)
	g.apagarYEsperar(id, 15*time.Second)
	_ = g.encender(id)
}

/* al cerrar el servidor */
func (g *Gestor) apagarTodo() {
	g.mu.Lock()
	ids := []string{}
	for id := range g.vivos {
		ids = append(ids, id)
	}
	g.mu.Unlock()
	var todos sync.WaitGroup
	for _, id := range ids {
		todos.Add(1)
		go func() { defer todos.Done(); g.apagarYEsperar(id, 6*time.Second) }()
	}
	todos.Wait()
}

/* un pedido a la API de inicio de sesión ("provisioning") del puente, a nombre de usuario */
func (g *Gestor) pedir(p *PuenteVivo, metodo, ruta, usuario string, cuerpo io.Reader) ([]byte, int, error) {
	return g.pedirEn(p, 10*time.Second, metodo, ruta, usuario, cuerpo)
}

func (g *Gestor) pedirEn(p *PuenteVivo, tope time.Duration, metodo, ruta, usuario string, cuerpo io.Reader) ([]byte, int, error) {
	q := url.Values{}
	if usuario != "" {
		q.Set("user_id", usuario)
	}
	g.mu.Lock()
	puerto := p.puerto
	g.mu.Unlock()
	u := "http://127.0.0.1:" + strconv.Itoa(puerto) + "/_matrix/provision/" + ruta
	if len(q) > 0 {
		u += "?" + q.Encode()
	}
	req, err := http.NewRequest(metodo, u, cuerpo)
	if err != nil {
		return nil, 0, err
	}
	req.Header.Set("Authorization", "Bearer "+p.tok.Secreto)
	if cuerpo != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := (&http.Client{Timeout: tope}).Do(req)
	if err != nil {
		return nil, 0, err
	}
	defer resp.Body.Close()
	b, err := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	return b, resp.StatusCode, err
}

/* ---------------- lo que ve la app: /_alo/puentes ---------------- */

type estadoPuente struct {
	*DefPuente
	Estado        string    `json:"estado"`
	Detalle       string    `json:"detalle,omitempty"`
	Version       string    `json:"version,omitempty"`
	Bot           string    `json:"bot"`
	Prefijo       string    `json:"prefijo"`
	Configurable  bool      `json:"configurable,omitempty"` // el dueño puede ponerle la clave (Telegram)
	Cuentas       []any     `json:"cuentas"`
	Flujos        []any     `json:"flujos,omitempty"`
	ErrorCuentas  string    `json:"error_cuentas,omitempty"`
	EntregaFallas string    `json:"entrega,omitempty"`
	Conexion      *conexion `json:"conexion,omitempty"` // cómo va tu cuenta (vigia.go)
	/* 0.9.12.4 · para mostrarlo sin palabras: en qué va, cuánto lleva (0 a 1) y si está demorando más de la cuenta */
	Fase   string  `json:"fase,omitempty"`
	Avance float64 `json:"avance"`
	Lento  bool    `json:"lento,omitempty"`
}

func (g *Gestor) estado(id, usuario string, dueno, conCuentas bool) *estadoPuente {
	d := defPuente(id)
	g.mu.Lock()
	p := g.vivos[id]
	e := &estadoPuente{DefPuente: d, Estado: "apagado", Cuentas: []any{}}
	if p != nil {
		e.Estado, e.Detalle, e.Version = p.estado, p.detalle, p.version
		if p.conex.Estado != "" {
			c := p.conex
			e.Conexion = &c
		}
	}
	g.mu.Unlock()
	g.s.mu.Lock()
	e.Bot, e.Prefijo = g.s.idDe(d.Bot), d.Prefijo
	e.Configurable = d.ID == "telegram" && dueno
	if a := g.s.appservices[id]; a != nil {
		e.EntregaFallas = a.falla
	}
	g.s.mu.Unlock()
	if conCuentas && p != nil && e.Estado == "listo" {
		b, cod, err := g.pedir(p, "GET", "v3/whoami", usuario, nil)
		var w struct {
			Logins []any `json:"logins"`
			Flows  []any `json:"login_flows"`
		}
		if err == nil && cod == 200 && json.Unmarshal(b, &w) == nil {
			if w.Logins != nil {
				e.Cuentas = w.Logins
			}
			if x, _ := leerConexion(b); x != "sin-cuenta" { // lo que dice ahora, sin esperar al vigía
				g.mu.Lock()
				if p.estado == "listo" && p.conex.Estado != x {
					p.conex.Estado, p.conex.Desde = x, ahoraMs()
				}
				g.mu.Unlock()
			}
			e.Flujos = w.Flows
		} else if err != nil {
			e.ErrorCuentas = err.Error()
		} else {
			e.ErrorCuentas = strings.TrimSpace(string(b))
		}
	}
	if p != nil {
		g.mu.Lock()
		e.Fase, e.Avance, e.Lento = p.avance(time.Now())
		g.mu.Unlock()
	}
	return e
}

func (g *Gestor) rutas(m *http.ServeMux) {
	m.HandleFunc("GET /_alo/puentes", g.s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		dueno := g.s.esDueno(ses, r)
		out := []any{}
		for _, d := range defPuentes {
			out = append(out, g.estado(d.ID, ses.Usuario, dueno, r.URL.Query().Get("cuentas") != "no"))
		}
		g.s.mu.Lock()
		afuera := g.s.direccionAfuera()
		g.s.mu.Unlock()
		responder(w, 200, map[string]any{"puentes": out, "dueno": dueno, "direccion_afuera": afuera})
	}))
	m.HandleFunc("GET /_alo/puentes/{id}", g.s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		if defPuente(r.PathValue("id")) == nil {
			fallo(w, 404, "M_NOT_FOUND", "No existe ese puente")
			return
		}
		responder(w, 200, g.estado(r.PathValue("id"), ses.Usuario, g.s.esDueno(ses, r), true))
	}))
	m.HandleFunc("POST /_alo/puentes/{id}/encender", g.s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		if g.s.esFantasma(ses.Usuario) {
			fallo(w, 403, "M_FORBIDDEN", "Los puentes no encienden puentes")
			return
		}
		g.marcarSinCuenta(r.PathValue("id"), false) // alguien la quiere conectar
		if err := g.encender(r.PathValue("id")); err != nil {
			fallo(w, 404, "M_NOT_FOUND", err.Error())
			return
		}
		responder(w, 200, g.estado(r.PathValue("id"), ses.Usuario, g.s.esDueno(ses, r), false))
	}))
	/* 0.9.14.1 · reconectar todo ya, para quien no quiera esperar */
	m.HandleFunc("POST /_alo/puentes/despertar", g.s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		if !g.s.esDueno(ses, r) {
			fallo(w, 403, "M_FORBIDDEN", "Eso lo hace quien maneja el servidor")
			return
		}
		responder(w, 200, map[string]any{"despertaron": g.despertar("lo pidieron")})
	}))
	/* 0.9.12.4 · «Intentar ahora», cuando una app no pudo encenderse */
	m.HandleFunc("POST /_alo/puentes/{id}/reiniciar", g.s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		id := r.PathValue("id")
		if defPuente(id) == nil || g.s.esFantasma(ses.Usuario) || !g.s.esDueno(ses, r) {
			fallo(w, 403, "M_FORBIDDEN", "Solo el dueño del servidor puede hacer eso")
			return
		}
		go g.reiniciar(id, "lo pidió la persona")
		responder(w, 200, map[string]any{})
	}))
	/* Telegram: el dueño del servidor pega su api_id y api_hash (de my.telegram.org) */
	m.HandleFunc("POST /_alo/puentes/telegram/clave", g.s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		var c struct {
			ID   json.Number `json:"api_id"`
			Hash string      `json:"api_hash"`
		}
		if leerJSON(r, &c) != nil {
			fallo(w, 400, "M_NOT_JSON", "El cuerpo no es JSON")
			return
		}
		id, err := strconv.Atoi(strings.TrimSpace(c.ID.String()))
		hash := strings.ToLower(strings.TrimSpace(c.Hash))
		if err != nil || id <= 0 || len(hash) != 32 || strings.Trim(hash, "0123456789abcdef") != "" {
			fallo(w, 400, "M_INVALID_PARAM", "El api_id son solo números y el api_hash tiene 32 letras y números (0-9, a-f).")
			return
		}
		if !g.s.esDueno(ses, r) {
			fallo(w, 403, "M_FORBIDDEN", "Solo el dueño del servidor puede configurar Telegram")
			return
		}
		g.s.mu.Lock()
		g.s.cfg.Telegram.APIID, g.s.cfg.Telegram.APIHash = id, hash
		if g.s.carpetaCfg != "" {
			guardarConfig(g.s.carpetaCfg, g.s.cfg)
		}
		g.s.mu.Unlock()
		go g.reiniciar("telegram", "clave nueva")
		if g.s.llamadas != nil {
			g.s.llamadas.apagar() // las llamadas se encienden de nuevo con la clave de Telegram
		}
		responder(w, 200, g.estado("telegram", ses.Usuario, true, false))
	}))
	/* 0.9 · la ventana de llamadas de Instagram entra con la sesión que ya tiene el puente. Solo para Aló!.exe y la APK, en este
	   mismo equipo y con la clave de administración: ni la app web ni otro equipo la pueden pedir */
	m.HandleFunc("POST /_alo/admin/instagram", g.s.admin(func(w http.ResponseWriter, r *http.Request) {
		var c struct{ Usuario string }
		_ = leerJSON(r, &c)
		g.mu.Lock()
		p := g.vivos["instagram"]
		listo := p != nil && p.estado == "listo"
		g.mu.Unlock()
		if !listo {
			fallo(w, 503, "ALO_PUENTE_APAGADO", "Instagram no está encendido")
			return
		}
		b, cod, err := g.pedir(p, "GET", "v3/alo/sesion", c.Usuario, nil)
		if err != nil || cod != 200 {
			fallo(w, 404, "M_NOT_FOUND", "Instagram no está conectado")
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write(b)
	}))
	/* el inicio de sesión: la app le habla al puente a través del servidor, siempre a nombre de quien pide */
	m.HandleFunc("/_alo/puentes/{id}/v3/{resto...}", g.s.auth(g.pasar))
}

var rutasPermitidas = []string{"login/", "logout/", "logins", "whoami", "capabilities", "contacts", "resolve_identifier/", "create_dm/", "search_users", "image_pack/", "resolve_media/", "alo/"}

func (g *Gestor) pasar(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	resto := r.PathValue("resto")
	ok := false
	for _, p := range rutasPermitidas {
		if resto == p || strings.HasPrefix(resto, p) {
			ok = true
			break
		}
	}
	if !ok || strings.Contains(resto, "..") || g.s.esFantasma(ses.Usuario) || resto == "alo/sesion" || resto == "alo/copia" || resto == "alo/despertar" { // esas no salen del servidor
		fallo(w, 404, "M_UNRECOGNIZED", "Eso no se le puede pedir al puente")
		return
	}
	g.mu.Lock()
	p := g.vivos[r.PathValue("id")]
	listo, puerto := p != nil && p.estado == "listo", 0
	if p != nil {
		puerto = p.puerto
		if strings.HasPrefix(resto, "login/") {
			p.entrando, p.vacio = time.Now(), 0
		}
	}
	g.mu.Unlock()
	if !listo {
		fallo(w, 503, "ALO_PUENTE_APAGADO", "El puente todavía no está encendido")
		return
	}
	q := r.URL.Query()
	q.Set("user_id", ses.Usuario)
	u := "http://127.0.0.1:" + strconv.Itoa(puerto) + "/_matrix/provision/v3/" + resto + "?" + q.Encode()
	var cuerpo io.Reader
	if r.Body != nil {
		tope := int64(64 << 10)
		if resto == "alo/publicar" { // la foto de tu estado
			tope = 12 << 20
		} else if resto == "alo/ajustes" { // tu foto de perfil. Hasta la 0.9.14 se cortaba en 64 KB y llegaba rota
			tope = 4 << 20
		}
		b, _ := io.ReadAll(io.LimitReader(r.Body, tope))
		cuerpo = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(r.Context(), r.Method, u, cuerpo)
	if err != nil {
		fallo(w, 400, "M_UNKNOWN", err.Error())
		return
	}
	req.Header.Set("Authorization", "Bearer "+p.tok.Secreto)
	req.Header.Set("Content-Type", "application/json")
	/* sin límite de tiempo: esperar que escaneen el QR puede tardar minutos (si la app se va, se corta solo) */
	resp, err := (&http.Client{}).Do(req)
	if err != nil {
		if errors.Is(r.Context().Err(), context.Canceled) {
			return
		}
		fallo(w, 502, "ALO_PUENTE_NO_CONTESTA", "El puente no contestó: "+err.Error())
		return
	}
	defer resp.Body.Close()
	w.Header().Set("Content-Type", resp.Header.Get("Content-Type"))
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(resp.StatusCode)
	io.Copy(w, io.LimitReader(resp.Body, 8<<20))
}

/* las últimas líneas de un archivo (para mostrar por qué se cayó un puente) */
func colaDeArchivo(ruta string, n int) string {
	b, err := os.ReadFile(ruta)
	if err != nil || len(b) == 0 {
		return ""
	}
	if len(b) > n {
		b = b[len(b)-n:]
	}
	t := strings.TrimSpace(string(b))
	if i := strings.IndexByte(t, '\n'); i >= 0 && len(b) == n {
		t = t[i+1:]
	}
	return "Lo último que dijo: " + t
}

/* el puente avisa que está listo en /_matrix/mau/ready */
func listoPuente(puerto int) bool {
	resp, err := (&http.Client{Timeout: 2 * time.Second}).Get("http://127.0.0.1:" + strconv.Itoa(puerto) + "/_matrix/mau/ready")
	if err != nil {
		return false
	}
	resp.Body.Close()
	return resp.StatusCode == 200
}

/* ¿hay algo escuchando en ese puerto? (para avisar si otro programa ocupa el del puente) */
func puertoOcupado(p int) bool {
	c, err := net.DialTimeout("tcp", "127.0.0.1:"+strconv.Itoa(p), 300*time.Millisecond)
	if err != nil {
		return false
	}
	c.Close()
	return true
}
