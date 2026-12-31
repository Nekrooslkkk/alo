// ALÓ! · bridgev2/matrix/alo_llave_test.go — la base con llave, contra las tablas de verdad de mautrix (scripts/puente-prueba.sh la corre)
package matrix

import (
	"bytes"
	"context"
	"database/sql"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/rs/zerolog"
	"go.mau.fi/util/dbutil"

	"maunium.net/go/mautrix/bridgev2/database"
)

const llavePrueba = "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f"

/* como lo hace mxmain: AloBase le dice con qué dirección abrir, y se abre */
func partir(t testing.TB, dir, llave string) (*dbutil.Database, string, error) {
	t.Helper()
	if llave != "" {
		t.Setenv(aloLlaveEnv, llave)
	}
	aloLlave = ""
	aloAntes.Store(nil)
	var escrito bytes.Buffer
	log := zerolog.New(&escrito)
	defer func() {
		if strings.Contains(escrito.String(), llavePrueba) {
			t.Error("la llave llegó al registro:", escrito.String())
		}
		t.Log(strings.TrimSpace(escrito.String()))
	}()
	uri := AloBase("file:"+filepath.Join(dir, "puente.db")+"?_txlock=immediate", "sqlite3-fk-wal", &log)
	if os.Getenv(aloLlaveEnv) != "" {
		t.Error("la llave quedó en el ambiente: la heredaría cualquier programa")
	}
	db, err := dbutil.NewWithDialect(uri, "sqlite3-fk-wal")
	if err != nil {
		return nil, uri, err
	}
	db.RawDB.SetMaxOpenConns(5)
	if err := database.New("b", database.MetaTypes{}, db).Upgrade(context.Background()); err != nil {
		db.Close()
		return nil, uri, err
	}
	return db, uri, nil
}

func contarEn(t testing.TB, db *dbutil.Database) int {
	t.Helper()
	n := 0
	if err := db.RawDB.QueryRow("SELECT COUNT(*) FROM message").Scan(&n); err != nil {
		t.Fatal(err)
	}
	var ok string
	if err := db.RawDB.QueryRow("PRAGMA integrity_check").Scan(&ok); err != nil || ok != "ok" {
		t.Fatal("la base no está sana:", ok, err)
	}
	return n
}

/* nada de lo privado se lee en ningún archivo de la carpeta */
func aCiegas(t testing.TB, dir string) {
	t.Helper()
	l, _ := filepath.Glob(filepath.Join(dir, "puente.db*"))
	for _, f := range l {
		b, _ := os.ReadFile(f)
		for _, x := range []string{"SECRETO", "@yo:alo", "amiga1", "OTRAPERSONA", "CREATE TABLE"} {
			if bytes.Contains(b, []byte(x)) {
				t.Errorf("%s: se lee %q", filepath.Base(f), x)
			}
		}
	}
}

func casaPlana(t testing.TB, mensajes int) string {
	dir := filepath.Join(t.TempDir(), "José Núñez 'x'")
	if err := os.MkdirAll(dir, 0o700); err != nil {
		t.Fatal(err)
	}
	aloBase(t, filepath.Join(dir, "puente.db"), mensajes).Close()
	if !aloEsPlana(filepath.Join(dir, "puente.db")) {
		t.Fatal("la de prueba tenía que partir sin cifrar")
	}
	return dir
}

func hayArchivo(dir, n string) bool { return aloHay(filepath.Join(dir, n)) }

func TestAloLlavePasaLoDeAntes(t *testing.T) {
	aloEspera = 0
	dir := casaPlana(t, 2000)
	db, _, err := partir(t, dir, llavePrueba)
	if err != nil {
		t.Fatal(err)
	}
	if n := contarEn(t, db); n != 2002 {
		t.Fatal("se perdieron mensajes:", n)
	}
	var token, llave string
	_ = db.RawDB.QueryRow(`SELECT access_token FROM "user" WHERE mxid = '@yo:alo'`).Scan(&token)
	_ = db.RawDB.QueryRow(`SELECT CAST(noise_key AS TEXT) FROM whatsmeow_device`).Scan(&llave)
	if token != "SECRETOTOKEN" || llave != "SECRETO" {
		t.Error("la sesión no pasó entera:", token, llave)
	}
	if !hayArchivo(dir, "puente.db.antes") {
		t.Error("la de antes no se guarda hasta que el puente parta")
	}
	AloBaseLista()
	for i := 0; i < 200 && (hayArchivo(dir, "puente.db.borrar") || hayArchivo(dir, "puente.db.antes")); i++ {
		time.Sleep(20 * time.Millisecond)
	}
	if _, err := db.Exec(context.Background(), `UPDATE "user" SET access_token = 'SECRETO nuevo que se escribe en el -wal'`); err != nil {
		t.Fatal(err)
	}
	l, _ := filepath.Glob(filepath.Join(dir, "*"))
	for _, f := range l {
		if x := filepath.Base(f); x != "puente.db" && x != "puente.db-wal" && x != "puente.db-shm" {
			t.Error("quedó tirado", x)
		}
	}
	aCiegas(t, dir)
	db.Close()
	/* segunda vez: ya está, y abre al tiro */
	z := time.Now()
	db, _, err = partir(t, dir, llavePrueba)
	if err != nil || contarEn(t, db) != 2002 {
		t.Fatal("la segunda vez no abrió:", err)
	}
	if d := time.Since(z); d > 3*time.Second {
		t.Error("la segunda vez demoró", d)
	}
	db.Close()
	aCiegas(t, dir)
	/* sin llave, o con otra, no abre. Y no se toca nada */
	antes, _ := os.ReadFile(filepath.Join(dir, "puente.db"))
	for _, ll := range []string{"", strings.Repeat("ab", 32)} {
		if db, _, err := partir(t, dir, ll); err == nil {
			db.Close()
			t.Error("abrió con la llave", ll)
		}
	}
	if ahora, _ := os.ReadFile(filepath.Join(dir, "puente.db")); !bytes.Equal(antes, ahora) {
		t.Error("con otra llave cambió la base")
	}
	db, _, err = partir(t, dir, llavePrueba)
	if err != nil || contarEn(t, db) != 2002 {
		t.Fatal("después de probar con otra, la buena no abrió:", err)
	}
	db.Close()
}

func TestAloLlaveNaceCifrada(t *testing.T) {
	dir := t.TempDir()
	db, _, err := partir(t, dir, llavePrueba)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(context.Background(), `INSERT INTO "user" (bridge_id, mxid, access_token) VALUES ('b', '@yo:alo', 'SECRETO')`); err != nil {
		t.Fatal(err)
	}
	aCiegas(t, dir)
	db.Close()
	aCiegas(t, dir)
	/* y sin llave en ninguna parte, como siempre */
	dir = t.TempDir()
	db, uri, err := partir(t, dir, "")
	if err != nil || strings.Contains(uri, "key") {
		t.Fatal(uri, err)
	}
	db.Close()
	if !aloEsPlana(filepath.Join(dir, "puente.db")) {
		t.Error("sin llave tenía que quedar como siempre")
	}
}

/* se corta la luz en cada paso: siempre se parte, siempre con todo */
func TestAloLlaveCortes(t *testing.T) {
	aloEspera = time.Hour
	ctx, ll := context.Background(), "&cipher=chacha20&key=raw:hex:"+llavePrueba
	pasada := func(dir string) { // deja la carpeta recién cambiada: puente.db cifrada y puente.db.antes
		if paso, err := aloCerrarBase(ctx, filepath.Join(dir, "puente.db"), ll); !paso || err != nil {
			t.Fatal(paso, err)
		}
	}
	mover := func(dir, a, b string) {
		if err := os.Rename(filepath.Join(dir, a), filepath.Join(dir, b)); err != nil {
			t.Fatal(err)
		}
	}
	basura := func(dir, n string) {
		if err := os.WriteFile(filepath.Join(dir, n), []byte(strings.Repeat("esto no es una base ", 500)), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	for nombre, corte := range map[string]func(dir string){
		"a medio hacer la copia": func(dir string) { basura(dir, "puente.db.nueva"); basura(dir, "puente.db.nueva-journal") },
		"entre los dos cambios de nombre": func(dir string) {
			pasada(dir)
			mover(dir, "puente.db", "puente.db.nueva")
		},
		"entre los dos cambios, y la nueva quedó mala":   func(dir string) { mover(dir, "puente.db", "puente.db.antes"); basura(dir, "puente.db.nueva") },
		"después de los dos cambios":                     pasada,
		"después de los dos cambios, y la nueva no abre": func(dir string) { pasada(dir); basura(dir, "puente.db") },
		"borrando la de antes": func(dir string) {
			pasada(dir)
			basura(dir, "puente.db.borrar")
			_ = os.Remove(filepath.Join(dir, "puente.db.antes"))
		},
		"la de antes ya sin su principio": func(dir string) { pasada(dir); basura(dir, "puente.db.antes") },
	} {
		t.Run(nombre, func(t *testing.T) {
			dir := casaPlana(t, 300)
			corte(dir)
			for vez := 1; vez <= 2; vez++ {
				db, _, err := partir(t, dir, llavePrueba)
				if err != nil {
					t.Fatal("no partió:", err)
				}
				if n := contarEn(t, db); n != 302 {
					t.Fatal("se perdieron mensajes:", n)
				}
				db.Close()
				if aloEsPlana(filepath.Join(dir, "puente.db")) {
					t.Error("quedó sin cifrar")
				}
			}
		})
	}
}

/* el disco se llena, o la carpeta no deja escribir: se sigue con la de siempre */
func TestAloLlaveNoSePudo(t *testing.T) {
	dir := casaPlana(t, 200)
	if err := os.Mkdir(filepath.Join(dir, "puente.db.nueva"), 0o700); err != nil { // en su lugar hay otra cosa
		t.Fatal(err)
	}
	_ = os.WriteFile(filepath.Join(dir, "puente.db.nueva", "x"), []byte("x"), 0o600)
	db, uri, err := partir(t, dir, llavePrueba)
	if err != nil || strings.Contains(uri, "key") || contarEn(t, db) != 202 {
		t.Fatal("tenía que partir con la de siempre:", uri, err)
	}
	db.Close()
}

/* muchos a la vez, como cuando llega el historial de WhatsApp: con llave no se puede perder ni un mensaje */
func TestAloLlaveMuchosALaVez(t *testing.T) {
	dir := casaPlana(t, 200)
	db, _, err := partir(t, dir, llavePrueba)
	if err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()
	var g sync.WaitGroup
	for i := 0; i < 8; i++ {
		g.Add(1)
		go func() {
			defer g.Done()
			for k := 0; k < 150; k++ {
				_, err := db.Exec(ctx, `INSERT INTO message (bridge_id, id, part_id, mxid, room_id, room_receiver, sender_id, sender_mxid, timestamp, edit_count, metadata) VALUES ('b', $1, '', $1, 'amiga1', 'cta-yo', 'amiga1', '', 1, 0, '{}')`, fmt.Sprintf("SECRETO %d-%d", i, k))
				if err != nil {
					t.Error(err)
					return
				}
				n := 0
				if err := db.QueryRow(ctx, `SELECT COUNT(*) FROM message WHERE id = $1`, fmt.Sprintf("SECRETO %d-%d", i, k)).Scan(&n); err != nil || n != 1 {
					t.Error("no se encontró lo recién escrito:", n, err)
				}
			}
		}()
	}
	g.Wait()
	if n := contarEn(t, db); n != 202+8*150 {
		t.Error("faltan mensajes:", n)
	}
	aloAntes.Store(nil)
	_ = os.Remove(filepath.Join(dir, "puente.db.antes"))
	aCiegas(t, dir)
	db.Close()
}

/* «Traer todo a este celu» desde una base con llave: la copia sale sin llave, y sin nada privado */
func TestAloCopiarConLlave(t *testing.T) {
	dir := casaPlana(t, 1000)
	db, _, err := partir(t, dir, llavePrueba)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	defer func() { aloLlave = "" }()
	a := filepath.Join(dir, "copia.db")
	if err := aloCopiar(context.Background(), db.RawDB, a, "@yo:alo"); err != nil {
		t.Fatal(err)
	}
	if !aloEsPlana(a) {
		t.Fatal("la copia salió con la llave de esta casa: en la otra no abriría")
	}
	b, _ := os.ReadFile(a)
	for _, x := range []string{"SECRETO", "AJEN", "OTRAPERSONA"} {
		if bytes.Contains(b, []byte(x)) {
			t.Errorf("en la copia quedó %q", x)
		}
	}
	c, err := sql.Open("sqlite3-fk-wal", "file:"+aloURI(a))
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	n := 0
	if err := c.QueryRow("SELECT COUNT(*) FROM message").Scan(&n); err != nil || n != 1000 {
		t.Error("mensajes en la copia:", n, err)
	}
}

/* cuánto demora pasar una cuenta grande (ALO_GRANDE=250000 mensajes) */
func TestAloLlaveGrande(t *testing.T) {
	n := 0
	if _, _ = fmt.Sscan(os.Getenv("ALO_GRANDE"), &n); n == 0 {
		t.Skip("solo con ALO_GRANDE")
	}
	dir := casaPlana(t, n)
	z := time.Now()
	db, _, err := partir(t, dir, llavePrueba)
	if err != nil {
		t.Fatal(err)
	}
	d := time.Since(z)
	i, _ := os.Stat(filepath.Join(dir, "puente.db"))
	z = time.Now()
	db.Close()
	db, _, err = partir(t, dir, llavePrueba)
	if err != nil {
		t.Fatal(err)
	}
	t.Logf("%d mensajes, %d MB: pasarla demoró %v; abrirla después, %v", n, i.Size()>>20, d.Round(time.Millisecond), time.Since(z).Round(time.Millisecond))
	db.Close()
}
