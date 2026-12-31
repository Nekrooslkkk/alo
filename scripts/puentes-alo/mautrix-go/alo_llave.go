// ALÓ! · bridgev2/matrix/alo_llave.go (lo copia scripts/parchar_puentes.py dentro de mautrix-go al armar los puentes)
// La base de cada puente, con llave (0.9.14.1). Ahí vive la sesión de WhatsApp, de Instagram o de Telegram: quien copiara ese archivo entraba a tu cuenta.
//
// El servidor de Aló! le pasa la llave al encenderlo (sale de la del cofre: servidor/cofre.go) y no queda escrita en ninguna parte. El cifrado lo hace
// SQLite, página por página, con ChaCha20-Poly1305 (scripts/puentes-alo/sqlite/con_llave.py). Sin llave, todo sigue como siempre.
//
// La primera vez hay que pasar lo que ya existe, y son sesiones de verdad: no se puede perder ninguna. Por eso:
//  1. se hace una copia con llave al lado (puente.db.nueva), de una vez y sin tocar la original;
//  2. se abre y se compara, tabla por tabla. Si algo no calza, se bota y se sigue con la de siempre;
//  3. recién ahí cambian de nombre: la original queda en puente.db.antes;
//  4. cuando el puente ya partió bien con la nueva, la de antes pasa a llamarse puente.db.borrar, y se borra (primero se escribe encima).
//
// Si se corta la luz en cualquier punto, al volver se sabe dónde iba. Mientras exista puente.db.antes, el puente nunca ha partido con la nueva: todavía se
// puede volver atrás. Después ya no: las claves de WhatsApp avanzan con cada mensaje, y con una base antigua no se podrían leer los nuevos.
package matrix

import (
	"context"
	"database/sql"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"os"
	"strings"
	"sync/atomic"
	"time"

	"github.com/rs/zerolog"
)

const aloLlaveEnv = "ALO_LLAVE_BD"

var (
	aloLlave  string // "&cipher=…&key=…" para sumarle a la dirección de la base, o "" si va sin llave
	aloAntes  atomic.Pointer[string]
	aloEspera = time.Minute
)

/* antes de abrir la base: si hay llave, la deja cifrada. Devuelve la dirección con la que hay que abrirla */
func AloBase(uri, tipo string, log *zerolog.Logger) string {
	ll := os.Getenv(aloLlaveEnv)
	_ = os.Unsetenv(aloLlaveEnv) // que no la herede nadie
	ruta, params, _ := strings.Cut(strings.TrimPrefix(uri, "file:"), "?")
	if b, err := hex.DecodeString(ll); err != nil || len(b) != 32 || tipo != "sqlite3-fk-wal" || !strings.HasPrefix(uri, "file:") {
		if tipo == "sqlite3-fk-wal" && aloHay(ruta) && !aloEsPlana(ruta) {
			log.Error().Msg("Aló!: esta base tiene llave, y el servidor no la pasó. Falta actualizar el Servidor de Aló!")
		}
		return uri
	}
	llave := "&cipher=chacha20&key=raw:hex:" + ll
	z := time.Now()
	paso, err := aloCerrarBase(context.Background(), ruta, llave)
	if err != nil { // SQLite escribe la dirección completa en algunos errores, con la llave adentro: eso no puede llegar al registro
		log.Error().Str("error", strings.ReplaceAll(err.Error(), ll, "…")).Msg("Aló!: la base sigue sin cifrar, se intenta de nuevo la próxima vez")
	}
	if aloEsPlana(ruta) {
		return uri
	}
	if paso {
		log.Info().Dur("en", time.Since(z)).Msg("Aló!: la base de este puente quedó con llave")
	}
	aloLlave = llave
	return "file:" + ruta + "?" + params + llave
}

/* para lo que se vaya a escribir o contestar */
func aloSinLlave(t string) string {
	if aloLlave == "" {
		return t
	}
	return strings.ReplaceAll(t, aloLlave, "…")
}

func aloHay(f string) bool { _, err := os.Stat(f); return err == nil }

/* ¿es una base de SQLite sin cifrar? */
func aloEsPlana(ruta string) bool {
	f, err := os.Open(ruta)
	if err != nil {
		return false
	}
	defer f.Close()
	b := make([]byte, 16)
	_, err = io.ReadFull(f, b)
	return err == nil && string(b) == "SQLite format 3\x00"
}

func aloAbrir(ruta, params string) (*sql.DB, error) {
	c, err := sql.Open("sqlite3-fk-wal", "file:"+aloURI(ruta)+"?"+params)
	if err == nil {
		c.SetMaxOpenConns(1)
	}
	return c, err
}

/* cuántas filas tiene cada tabla. De paso, si la llave no es, esto falla */
func aloContar(ctx context.Context, c *sql.DB) (map[string]int, error) {
	f, err := c.QueryContext(ctx, "SELECT name FROM sqlite_master WHERE type = 'table'")
	if err != nil {
		return nil, err
	}
	l, r := []string{}, map[string]int{}
	for f.Next() {
		var x string
		if err := f.Scan(&x); err != nil {
			f.Close()
			return nil, err
		}
		l = append(l, x)
	}
	f.Close()
	if err := f.Err(); err != nil {
		return nil, err
	}
	for _, x := range l {
		n := 0
		if err := c.QueryRowContext(ctx, `SELECT COUNT(*) FROM "`+strings.ReplaceAll(x, `"`, `""`)+`"`).Scan(&n); err != nil {
			return nil, fmt.Errorf("%s: %w", x, err)
		}
		r[x] = n
	}
	return r, nil
}

func aloAbreCon(ctx context.Context, ruta, llave string) error {
	c, err := aloAbrir(ruta, "mode=rw"+llave)
	if err != nil {
		return err
	}
	defer c.Close()
	n := 0
	if err := c.QueryRowContext(ctx, "SELECT COUNT(*) FROM sqlite_master").Scan(&n); err != nil {
		return err
	}
	if n == 0 {
		return errors.New("está vacía")
	}
	return nil
}

/* en Windows, el antivirus toma por un momento lo recién escrito y no deja cambiarle el nombre */
func aloRenombrar(de, a string) (err error) {
	for i := 0; i < 40; i++ {
		if err = os.Rename(de, a); err == nil || os.IsNotExist(err) {
			return err
		}
		time.Sleep(50 * time.Millisecond)
	}
	return err
}

/* deja la base cifrada. Dice si la pasó ahora. Si falla, la de siempre queda en su lugar */
func aloCerrarBase(ctx context.Context, ruta, llave string) (paso bool, err error) {
	nueva, antes := ruta+".nueva", ruta+".antes"
	limpiar := func(f string) {
		for _, x := range []string{"", "-wal", "-shm", "-journal"} {
			_ = os.Remove(f + x)
		}
	}
	if aloHay(ruta + ".borrar") { // quedó pendiente de la otra vez
		go aloBorrar(ruta+".borrar", 10*time.Millisecond)
	}
	/* ¿se cortó a medio camino? */
	if aloHay(antes) && aloEsPlana(antes) {
		if !aloHay(ruta) && aloHay(nueva) && aloAbreCon(ctx, nueva, llave) == nil {
			if err := aloRenombrar(nueva, ruta); err != nil {
				return false, err
			}
		}
		if !aloHay(ruta) || (!aloEsPlana(ruta) && aloAbreCon(ctx, ruta, llave) != nil) { // la nueva no sirve: vuelve la de antes
			if aloHay(ruta) {
				limpiar(ruta + ".mala")
				_ = aloRenombrar(ruta, ruta+".mala")
			}
			for _, x := range []string{"-wal", "-shm"} {
				_ = os.Remove(ruta + x)
			}
			if err := aloRenombrar(antes, ruta); err != nil {
				return false, err
			}
		} else if !aloEsPlana(ruta) {
			aloAntes.Store(&antes) // falta borrar la de antes
		}
	}
	limpiar(nueva)
	if !aloEsPlana(ruta) {
		return false, nil // no existe todavía (nace con llave), o ya está
	}
	v, err := aloAbrir(ruta, "_txlock=immediate")
	if err != nil {
		return false, err
	}
	defer v.Close()
	if _, err := v.ExecContext(ctx, "PRAGMA wal_checkpoint(TRUNCATE)"); err != nil {
		return false, err
	}
	habia, err := aloContar(ctx, v)
	if err != nil {
		return false, err
	}
	defer func() {
		if err != nil {
			limpiar(nueva)
		}
	}()
	if _, err := v.ExecContext(ctx, "VACUUM INTO 'file:"+strings.ReplaceAll(aloURI(nueva), "'", "''")+"?mode=rwc"+llave+"'"); err != nil {
		return false, err
	}
	/* al disco de verdad, y a compararla */
	if f, err := os.OpenFile(nueva, os.O_RDWR, 0o600); err != nil {
		return false, err
	} else {
		err = f.Sync()
		f.Close()
		if err != nil {
			return false, err
		}
	}
	if aloEsPlana(nueva) {
		return false, errors.New("la copia salió sin cifrar")
	}
	n, err := aloAbrir(nueva, "mode=rw"+llave)
	if err != nil {
		return false, err
	}
	hay, err := aloContar(ctx, n)
	bien, uv, uv2 := "", 0, 0
	if err == nil { // lee cada página: con una sola que no calce con su sello, falla
		err = n.QueryRowContext(ctx, "PRAGMA quick_check").Scan(&bien)
	}
	if err == nil {
		err = errors.Join(v.QueryRowContext(ctx, "PRAGMA user_version").Scan(&uv), n.QueryRowContext(ctx, "PRAGMA user_version").Scan(&uv2))
	}
	n.Close() // en modo WAL, el último que cierra ordena y borra -wal y -shm
	if err != nil {
		return false, err
	}
	if bien != "ok" || uv != uv2 || len(hay) != len(habia) {
		return false, fmt.Errorf("la copia no calza (%s, %d de %d tablas)", bien, len(hay), len(habia))
	}
	for x, c := range habia {
		if hay[x] != c {
			return false, fmt.Errorf("la copia no calza: %s tiene %d de %d", x, hay[x], c)
		}
	}
	v.Close()
	for _, x := range []string{ruta + "-wal", nueva + "-wal"} {
		if i, err := os.Stat(x); err == nil && i.Size() > 0 {
			return false, errors.New("alguien más tiene abierta la base")
		}
	}
	if err := aloRenombrar(ruta, antes); err != nil {
		return false, err
	}
	if err := aloRenombrar(nueva, ruta); err != nil {
		_ = aloRenombrar(antes, ruta)
		return false, err
	}
	_ = os.Remove(ruta + "-shm")
	aloAntes.Store(&antes)
	return true, nil
}

/* el puente ya partió bien con la base cifrada: la de antes sobra. Primero se escribe encima (en un disco duro, borrar no borra) y con calma */
func AloBaseLista() {
	a := aloAntes.Swap(nil)
	if a == nil {
		return
	}
	borrar := strings.TrimSuffix(*a, ".antes") + ".borrar"
	if aloRenombrar(*a, borrar) != nil {
		return // la próxima vez
	}
	go func() {
		time.Sleep(aloEspera)
		aloBorrar(borrar, 10*time.Millisecond)
	}()
}

func aloBorrar(ruta string, pausa time.Duration) {
	if f, err := os.OpenFile(ruta, os.O_WRONLY, 0o600); err == nil {
		if i, err := f.Stat(); err == nil {
			for n, b := int64(0), make([]byte, 1<<20); n < i.Size(); n += int64(len(b)) {
				if _, err := f.WriteAt(b[:min(int64(len(b)), i.Size()-n)], n); err != nil {
					break
				}
				time.Sleep(pausa)
			}
			_ = f.Sync()
		}
		f.Close()
	}
	for _, x := range []string{"", "-wal", "-shm"} {
		_ = os.Remove(ruta + x)
	}
}
