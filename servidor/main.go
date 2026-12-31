// Servidor de Aló! — el servidor propio de la red Aló!, para que un PC de la casa sea el servidor.
// Habla lo básico de Matrix (protocolo abierto): cuentas, chats, escribiendo…, recibos de lectura, presencia,
// perfiles, búsqueda de personas y fotos. Además sirve la app web: abriendo http://IP-DEL-PC:8008 desde cualquier
// equipo de la casa, Aló! entra directo a este servidor.
// No federa con otros servidores ni corre puentes (WhatsApp, etc.): para eso, Synapse en un servidor de verdad (PLAN.md).
//
// Uso:   AloServidor                       enciende el servidor (puerto 8008)
//
//	AloServidor -usuarios             lista las cuentas
//	AloServidor -cambiar-clave vicente:claveNueva
//	AloServidor -nueva-invitacion     cambia el código para crear cuentas
package main

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
)

var VERSION = "0.9.14.3"

type Config struct {
	Nombre     string          `json:"nombre_servidor"`
	Puerto     int             `json:"puerto"`
	Invitacion string          `json:"invitacion"`
	Admin      string          `json:"admin,omitempty"`  // clave para administrar el servidor encendido desde este mismo PC
	Dueno      string          `json:"dueno,omitempty"`  // la primera cuenta creada: puede configurar los puentes
	Duenos     map[string]bool `json:"duenos,omitempty"` // las cuentas que entraron desde este mismo PC: también mandan (en el celu incluido)
	Telegram   struct {
		APIID   int    `json:"api_id,omitempty"`
		APIHash string `json:"api_hash,omitempty"`
	} `json:"telegram"`
	Puentes         map[string]bool `json:"puentes,omitempty"`          // los puentes encendidos (whatsapp, instagram…)
	SinCuenta       map[string]bool `json:"sin_cuenta,omitempty"`       // puentes donde nadie tiene cuenta: no se encienden al partir (vigia.go)
	SinActualizar   bool            `json:"sin_actualizar,omitempty"`   // true: no buscar versiones nuevas
	DireccionAfuera string          `json:"direccion_afuera,omitempty"` // la dirección para entrar desde internet (Tailscale Funnel)
	ID              string          `json:"id,omitempty"`               // para que la app reconozca SU servidor cuando cambia de dirección
	SoloAqui        bool            `json:"solo_aqui,omitempty"`        // en el celu: solo contesta a este mismo equipo
	SoloLeer        bool            `json:"-"`                          // un comando suelto (-cuentas): mira y no toca nada
	LlamadasDe      string          `json:"llamadas_de,omitempty"`      // quién activó las llamadas (las usa desde el PC y desde el celu)
}

func carpetaDatos() string {
	if d, err := os.UserConfigDir(); err == nil {
		return filepath.Join(d, "Alo", "servidor")
	}
	return "datos-alo"
}

func leerConfig(carpeta string) Config {
	cfg := Config{Nombre: "alo", Puerto: 8008}
	ruta := filepath.Join(carpeta, "config.json")
	if b, err := os.ReadFile(ruta); err == nil {
		_ = json.Unmarshal(b, &cfg)
		if cfg.Admin == "" || cfg.ID == "" {
			if cfg.Admin == "" {
				cfg.Admin = aleatorio(32)
			}
			if cfg.ID == "" {
				cfg.ID = aleatorio(16)
			}
			guardarConfig(carpeta, cfg)
		}
		return cfg
	}
	cfg.Invitacion = codigoInvitacion()
	cfg.Admin, cfg.ID = aleatorio(32), aleatorio(16)
	guardarConfig(carpeta, cfg)
	return cfg
}

func guardarConfig(carpeta string, cfg Config) {
	_ = os.MkdirAll(carpeta, 0o755)
	b, _ := json.MarshalIndent(cfg, "", "  ")
	/* primero a un lado y después se cambia: si se corta la luz a la mitad, no se pierde la configuración */
	ruta := filepath.Join(carpeta, "config.json")
	if os.WriteFile(ruta+".nuevo", b, 0o600) != nil || os.Rename(ruta+".nuevo", ruta) != nil {
		_ = os.WriteFile(ruta, b, 0o600)
	}
}

var sinPausa bool

/* en Windows, si algo falla con doble clic, la ventana no se cierra antes de que alcances a leer */
func esperarEnter() {
	if runtime.GOOS == "windows" && !sinPausa {
		fmt.Println("\nPresiona Enter para cerrar esta ventana.")
		bufio.NewReader(os.Stdin).ReadString('\n')
	}
}

func main() {
	datos := flag.String("datos", carpetaDatos(), "carpeta donde se guarda todo")
	puerto := flag.Int("puerto", 0, "puerto (por defecto 8008)")
	abierto := flag.Bool("sin-invitacion", false, "cualquiera puede crear cuenta, sin código (solo para pruebas)")
	nuevaInv := flag.Bool("nueva-invitacion", false, "genera un código de invitación nuevo")
	cambiar := flag.String("cambiar-clave", "", "usuario:claveNueva — le pone una contraseña nueva a una cuenta")
	verCodigo := flag.Bool("ver-codigo", false, "muestra el código de invitación y sale")
	lista := flag.Bool("usuarios", false, "muestra las cuentas y sale")
	dirPuentes := flag.String("puentes", os.Getenv("ALO_PUENTES"), "carpeta con los programas de los puentes (si no, se bajan solos)")
	sinActualizar := flag.Bool("sin-actualizar", false, "no buscar versiones nuevas")
	esperarPuerto := flag.Bool("esperar-puerto", false, "si el puerto está ocupado, esperar hasta 60 s a que se libere")
	soloAqui := flag.Bool("solo-aqui", false, "contesta solo a este mismo equipo (el servidor del celu)")
	afuera := flag.String("direccion-afuera", "", "la dirección para entrar desde internet (https://…); \"no\" la borra")
	flag.BoolVar(&sinPausa, "sin-pausa", false, "no esperar Enter al terminar (para los atajos del menú Inicio)")
	flag.Parse()
	/* los comandos sueltos escriben en una consola (el servidor mismo no tiene ventana en Windows) */
	if *verCodigo || *lista || *cambiar != "" || *nuevaInv || *afuera != "" {
		consolaParaComandos()
	}

	if err := os.MkdirAll(*datos, 0o755); err != nil {
		fmt.Println("No se pudo crear la carpeta de datos:", err)
		esperarEnter()
		os.Exit(1)
	}
	erroresRuta = filepath.Join(*datos, "errores.jsonl")
	/* el archivo primero: si no hay consola (Aló! lo enciende sin ventana), igual se anota */
	if f, err := os.OpenFile(filepath.Join(*datos, "servidor.log"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600); err == nil {
		log.SetOutput(io.MultiWriter(f, vigiaLog{}, salidaSegura{}))
	}
	cfg := leerConfig(*datos)
	if *verCodigo {
		if cfg.Invitacion == "" {
			fmt.Println("Este servidor deja crear cuentas sin código.")
		} else {
			fmt.Println("Código para crear cuentas:", cfg.Invitacion)
		}
		esperarEnter()
		return
	}
	if *nuevaInv {
		/* si el servidor está encendido, se le avisa a él (así el código nuevo vale al tiro) */
		var r struct {
			Codigo string `json:"codigo"`
		}
		if adminLocal(cfg, "/_alo/admin/invitacion", map[string]string{}, &r) == nil {
			fmt.Println("Código de invitación nuevo:", r.Codigo)
		} else {
			cfg.Invitacion = codigoInvitacion()
			guardarConfig(*datos, cfg)
			fmt.Println("Código de invitación nuevo:", cfg.Invitacion)
		}
		esperarEnter()
		return
	}
	if *afuera != "" {
		if *afuera == "no" {
			cfg.DireccionAfuera = ""
		} else {
			cfg.DireccionAfuera = strings.TrimRight(*afuera, "/")
		}
		guardarConfig(*datos, cfg)
		fmt.Println("Dirección de afuera:", map[bool]string{true: "(ninguna)", false: cfg.DireccionAfuera}[cfg.DireccionAfuera == ""])
		if flag.NArg() == 0 && len(os.Args) == 2 {
			esperarEnter()
			return
		}
	}
	if *abierto {
		cfg.Invitacion = ""
	}
	if *puerto > 0 {
		cfg.Puerto = *puerto
	}
	cfg.SoloAqui = cfg.SoloAqui || *soloAqui
	servir := !*lista && *cambiar == ""
	var ln net.Listener
	var p *puerta
	if servir {
		/* nada de ventanas negras: si la consola es solo del servidor, se esconde (todo queda en servidor.log) */
		if esconderConsola() {
			sinPausa = true
			log.Printf("la ventana del servidor quedó escondida (se maneja desde Aló!; esto queda en servidor.log)")
		}
		/* si se bajó un servidor más nuevo, parte ese (antes de leer nada) */
		if !*sinActualizar && lanzarMasNuevo(*datos, cfg.Puerto) {
			return
		}
		/* el puerto primero: contesta «encendiendo» mientras lee los chats, y nunca hay dos servidores a la vez */
		var err error
		if ln, err = escuchar(cfg.Puerto, *esperarPuerto, cfg.SoloAqui); err != nil {
			fmt.Printf("No se pudo usar el puerto %d: ¿ya hay un servidor de Aló! abierto?\n(%v)\n", cfg.Puerto, err)
			log.Printf("el puerto %d está ocupado: %v", cfg.Puerto, err)
			esperarEnter()
			os.Exit(salidaPuertoOcupado)
		}
		p = &puerta{}
		aplicarCopia(*datos, &cfg) // ¿llegó una copia desde el PC? (con el puerto ya tomado: nadie más está usando la carpeta)
	}
	srv := &http.Server{ReadHeaderTimeout: 15 * time.Second}
	termino := make(chan error, 1)
	if servir {
		srv.Handler = p
		go func() { termino <- srv.Serve(ln) }()
	}
	if partes := strings.SplitN(*cambiar, ":", 2); len(partes) == 2 {
		/* con el servidor encendido, el cambio lo hace él (si no, no lo vería hasta reiniciarse) */
		var r map[string]any
		err := adminLocal(cfg, "/_alo/admin/clave", map[string]string{"usuario": partes[0], "clave": partes[1]}, &r)
		if err == nil {
			fmt.Println("Listo: la cuenta", r["usuario"], "tiene contraseña nueva.")
			esperarEnter()
			return
		}
		if !errors.Is(err, errApagado) {
			fmt.Println("No se pudo:", err)
			esperarEnter()
			os.Exit(1)
		}
	}
	inicio := time.Now()
	cfg.SoloLeer = *lista
	s, err := nuevoServidorCon(cfg, *datos, p)
	for servir && errors.Is(err, errCofreCerrado) { // Windows perdió la llave (o la carpeta viene de otro PC): se espera el código de rescate
		log.Println(err)
		p.esperarCodigo(*datos)
		s, err = nuevoServidorCon(cfg, *datos, p)
	}
	if err != nil {
		log.Println("no se pudo abrir el registro:", err)
		fmt.Println("No se pudo abrir el registro del servidor:", err)
		esperarEnter()
		os.Exit(1)
	}
	if *lista {
		ids := []string{}
		for id := range s.usuarios {
			ids = append(ids, id)
		}
		sort.Strings(ids)
		fmt.Printf("%d cuenta(s):\n", len(ids))
		for _, id := range ids {
			fmt.Printf("  %-28s %s\n", id, s.usuarios[id].Nombre)
		}
		return
	}
	if *cambiar != "" {
		partes := strings.SplitN(*cambiar, ":", 2)
		u := s.usuarioPorNombre(partes[0])
		if u == nil || len(partes) < 2 || len(partes[1]) < 6 {
			fmt.Println("Uso: -cambiar-clave usuario:claveNueva (la clave con 6 caracteres o más, y la cuenta tiene que existir)")
			os.Exit(1)
		}
		hash, _ := bcrypt.GenerateFromPassword([]byte(partes[1]), bcrypt.DefaultCost)
		s.mu.Lock()
		s.guardar(&Registro{K: "clave", Usr: u.ID, Clave: string(hash)})
		s.mu.Unlock()
		fmt.Println("Listo: la cuenta", u.ID, "tiene contraseña nueva.")
		esperarEnter()
		return
	}

	go s.barrer()
	s.carpetaCfg = *datos
	s.cfg.SinActualizar = s.cfg.SinActualizar || *sinActualizar
	if s.cfg.Dueno == "" {
		s.cfg.Dueno = s.primeraPersona()
	}
	s.prepararWeb()
	s.gestor = nuevoGestor(s, filepath.Join(*datos, "puentes"), *dirPuentes)
	s.correo = nuevoCorreo(s, *datos)
	s.llamadas = nuevasLlamadas(s, filepath.Join(*datos, "puentes"))
	s.tunel = nuevoTunel(s, *datos)
	s.push = nuevoPush(s, *datos)
	s.disco = nuevoDisco(s)
	s.enlace = nuevoEnlace(s, *datos)
	cartel(s.cfg, *datos)
	rutas := s.rutas(s.manejadorWeb())
	s.tunel.api = rutas
	s.tunel.andar()
	go s.push.andar()
	go func() { time.Sleep(45 * time.Second); s.disco.juntar(true) }() // con calma: primero que todo parta
	go s.cuidarCofre()                                                 // cifra lo de antes, y mantiene ordenado el registro
	p.abrir(rutas)
	log.Printf("servidor %s listo en %s", VERSION, time.Since(inicio).Round(time.Millisecond))
	var reiniciar func(ruta string)
	reiniciarEste = func() {
		if yo, err := miRuta(); err == nil {
			reiniciar(yo)
		}
	}
	reiniciar = func(ruta string) {
		/* el nuevo parte esperando el puerto; recién entonces este se apaga y le cede todo */
		if supervisado() { // en el celu, la APK lo vuelve a encender (y elige el más nuevo)
			s.gestor.apagarTodo()
			s.llamadas.apagar()
			os.Exit(salidaReiniciar)
		}
		cmd := comandoDe(ruta, append(os.Args[1:], "-esperar-puerto")...)
		cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
		sinVentanaNueva(cmd)
		cmd.Env = append(os.Environ(), "ALO_SERVIDOR_LANZADO=1")
		if err := cmd.Start(); err != nil {
			log.Printf("no se pudo partir el servidor nuevo (%v): se sigue con este", err)
			return
		}
		s.gestor.apagarTodo()
		s.llamadas.apagar()
		_ = srv.Close()
		if !pasarLaPosta(cmd, s.cfg.Puerto) {
			/* el nuevo no sirvió: se aparta y vuelve a partir este (nunca te quedas sin servidor) */
			_ = os.Rename(ruta, ruta+".malo")
			_ = os.Remove(ruta + ".version")
			if yo, err := miRuta(); err == nil && !strings.EqualFold(yo, ruta) {
				otra := comandoDe(yo, append(os.Args[1:], "-esperar-puerto")...)
				sinVentanaNueva(otra)
				otra.Env = append(os.Environ(), "ALO_SERVIDOR_LANZADO=1")
				_ = otra.Start()
			}
			os.Exit(1)
		}
		os.Exit(0)
	}
	go func() {
		if *datos == carpetaDatos() {
			cerrarServidoresViejos() // el puerto ya es de este: si quedó otro de una actualización, sobra
		}
		s.gestor.arrancar()
		s.gestor.vigilar()
	}()
	go s.vigilarErroresPuentes()
	go s.correo.andar()
	go s.llamadas.arrancar(context.Background())
	go s.actualizarSolo(reiniciar)
	go s.vigilarAfuera()
	if s.enlace != nil {
		go s.enlace.andar()
	}
	if err := <-termino; err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Println("el servidor se detuvo:", err)
		s.gestor.apagarTodo()
		s.llamadas.apagar()
		esperarEnter()
		return
	}
	select {} // se está reiniciando con la versión nueva
}

/* escucha en el puerto; con esperar, reintenta hasta 60 s (cuando el servidor viejo todavía lo está soltando) */
func escuchar(puerto int, esperar, soloAqui bool) (net.Listener, error) {
	fin := time.Now().Add(60 * time.Second)
	for {
		donde := ":"
		if soloAqui {
			donde = "127.0.0.1:"
		}
		ln, err := net.Listen("tcp", donde+strconv.Itoa(puerto))
		if err == nil || !esperar || time.Now().After(fin) {
			return ln, err
		}
		time.Sleep(500 * time.Millisecond)
	}
}

/* la cuenta de persona más antigua (para los servidores que ya tenían gente antes de que existiera "dueño") */
func (s *Servidor) primeraPersona() string {
	s.mu.Lock()
	defer s.mu.Unlock()
	mejor, cuando := "", int64(0)
	for id, u := range s.usuarios {
		if s.esFantasma(id) || u.Clave == "" {
			continue
		}
		if mejor == "" || u.Creado < cuando {
			mejor, cuando = id, u.Creado
		}
	}
	if mejor != "" {
		guardarConfig(s.carpetaCfg, func() Config { c := s.cfg; c.Dueno = mejor; return c }())
	}
	return mejor
}

/* el cartel de bienvenida, con las direcciones para el celu */
func cartel(cfg Config, datos string) {
	p := strconv.Itoa(cfg.Puerto)
	fmt.Println("==============================================================")
	fmt.Println("   SERVIDOR DE ALÓ!   versión " + VERSION)
	fmt.Println("==============================================================")
	fmt.Println(" Encendido. Mientras esta ventana esté abierta, este PC es el")
	fmt.Println(" servidor de Aló!. Para apagarlo, cierra la ventana.")
	fmt.Println()
	fmt.Println(" En este PC:                  http://localhost:" + p)
	for _, d := range direcciones() {
		fmt.Printf(" %-28s http://%s:%s\n", d[1]+":", d[0], p)
	}
	fmt.Println()
	if cfg.DireccionAfuera != "" {
		fmt.Printf(" %-28s %s\n", "Desde cualquier lado:", cfg.DireccionAfuera)
	}
	if cfg.Invitacion != "" {
		fmt.Println(" Código para crear cuentas:   " + cfg.Invitacion)
	} else {
		fmt.Println(" Crear cuentas: abierto, sin código (modo de prueba)")
	}
	fmt.Println(" WhatsApp, Instagram, Messenger y Telegram: en Aló! ▸ Cuentas")
	fmt.Println(" conectadas ▸ Conectar (cada persona conecta las suyas).")
	fmt.Println(" Datos guardados en:          " + datos)
	fmt.Println("==============================================================")
	if runtime.GOOS == "windows" {
		fmt.Println(" Si Windows pregunta por el Firewall, dale \"Permitir acceso\"")
		fmt.Println(" (redes privadas) para que el celu pueda conectarse.")
		fmt.Println("==============================================================")
	}
}

func direcciones() [][2]string {
	out := [][2]string{}
	ifs, _ := net.Interfaces()
	for _, i := range ifs {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 {
			continue
		}
		addrs, _ := i.Addrs()
		for _, a := range addrs {
			ipn, ok := a.(*net.IPNet)
			if !ok || ipn.IP.To4() == nil {
				continue
			}
			ip := ipn.IP.To4()
			donde := "En otro equipo de la red"
			switch {
			case ip[0] == 100 && ip[1] >= 64 && ip[1] < 128:
				donde = "Por Tailscale (desde afuera)"
			case ip[0] == 192 && ip[1] == 168, ip[0] == 10, ip[0] == 172 && ip[1] >= 16 && ip[1] < 32:
				donde = "En tu celu (mismo WiFi)"
			}
			out = append(out, [2]string{ip.String(), donde})
		}
	}
	return out
}

/* el servidor lo enciende y lo cuida otro programa (la APK en el celu): si se cierra, vuelve a partir solo */
func supervisado() bool { return os.Getenv("ALO_SUPERVISADO") == "1" }

const salidaReiniciar = 7

var reiniciarEste = func() {} // volver a partir con lo mismo (después de traer una copia)

var errApagado = errors.New("el servidor está apagado")

/* le habla al servidor encendido en este mismo PC, con la clave de administración de su carpeta */
func adminLocal(cfg Config, ruta string, cuerpo any, salida any) error {
	b, _ := json.Marshal(cuerpo)
	req, _ := http.NewRequest("POST", "http://127.0.0.1:"+strconv.Itoa(cfg.Puerto)+ruta, bytes.NewReader(b))
	req.Header.Set("X-Alo-Admin", cfg.Admin)
	req.Header.Set("X-Alo-Rescate", "1") // los comandos del menú Inicio
	req.Header.Set("Content-Type", "application/json")
	resp, err := (&http.Client{Timeout: 5 * time.Second}).Do(req)
	if err != nil {
		return errApagado
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		var e struct {
			Error string `json:"error"`
		}
		_ = json.NewDecoder(resp.Body).Decode(&e)
		return errors.New(e.Error)
	}
	return json.NewDecoder(resp.Body).Decode(salida)
}
