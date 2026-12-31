// ALÓ! · bridgev2/matrix/alo_copia.go (lo copia scripts/parchar_puentes.py dentro de mautrix-go al armar los puentes)
// «Traer todo a este celu» (0.9): el puente entrega una copia de lo que sabe de los chats de UNA persona (qué chat es cuál, qué
// mensaje es cuál) para que otro servidor suyo siga con los mismos chats.
//
// La sesión no sale de aquí: solo se copian las filas de las tablas de esta lista. Cualquier otra tabla (sesiones, llaves, equipos, claves, y las
// que mautrix agregue mañana) se crea vacía.
//
// 0.9.14.1: antes se copiaba la base ENTERA y después se borraba lo que no iba, con borrado seguro y reescribiéndola: con WhatsApp de 66 MB eran unos
// 400 MB de disco, y en un PC ocupado no alcanzaba en 3 minutos. Ahora se escribe una sola vez, y solo lo que va: lo privado nunca llega a tocar el archivo.

package matrix

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"go.mau.fi/util/exhttp"

	"maunium.net/go/mautrix"
	"maunium.net/go/mautrix/id"
)

var aloTablas = map[string]bool{
	"user": true, "portal": true, "ghost": true, "message": true, "reaction": true, "disappearing_message": true, "kv_store": true, "public_media": true,
	"database_owner": true, "mx_room_state": true, "mx_user_profile": true, "mx_members_fetched": true,
	"whatsapp_poll_option_id": true, "telegram_file": true, "telegram_topic": true,
	"meta_thread": true, "meta_instagram_user_id": true, "meta_instagram_reaction": true, "meta_poll": true,
}

func aloSeQueda(tabla string) bool {
	return aloTablas[tabla] || strings.HasSuffix(tabla, "version") || strings.HasPrefix(tabla, "sqlite_")
}

func (prov *ProvisioningAPI) aloCopia(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		mautrix.MUnrecognized.WithMessage("Es con POST").Write(w)
		return
	}
	if err := aloCopiar(r.Context(), prov.br.Bridge.DB.RawDB, "copia.db", prov.GetUser(r).MXID); err != nil {
		_ = os.Remove("copia.db")
		err = errors.New(aloSinLlave(err.Error()))
		RespondWithError(w, err, "No se pudo copiar: "+err.Error())
		return
	}
	exhttp.WriteJSONResponse(w, http.StatusOK, map[string]string{"archivo": "copia.db"})
}

/* el nombre de la tabla (o del índice) en su CREATE, para crearlo en la copia: CREATE TABLE "x" (…) → CREATE TABLE nueva."x" (…) */
var reAloCrear = regexp.MustCompile("(?i)^(CREATE\\s+(?:UNIQUE\\s+)?(?:TABLE|INDEX|TRIGGER|VIEW)\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?)(\"[^\"]+\"|`[^`]+`|\\[[^\\]]+\\]|\\w+)")

/* qué filas van de cada tabla. Las que no salen aquí, enteras. yo = :yo */
var aloFilas = map[string]string{
	/* lo de otras personas de este servidor no va: sus chats de a dos, y los grupos donde no está quien pide */
	"portal": `NOT (receiver IN (SELECT id FROM main.user_login WHERE user_mxid <> :yo)) AND NOT (receiver = '' AND NOT EXISTS (SELECT 1 FROM main.user_portal up
		WHERE up.portal_id = portal.id AND up.portal_receiver = portal.receiver AND up.user_mxid = :yo))`,
	"message":              `EXISTS (SELECT 1 FROM nueva.portal p WHERE p.bridge_id = message.bridge_id AND p.id = message.room_id AND p.receiver = message.room_receiver)`,
	"reaction":             `EXISTS (SELECT 1 FROM nueva.message m WHERE m.bridge_id = reaction.bridge_id AND m.room_receiver = reaction.room_receiver AND m.id = reaction.message_id AND m.part_id = reaction.message_part_id)`,
	"disappearing_message": `mx_room IN (SELECT mxid FROM nueva.portal WHERE mxid IS NOT NULL)`,
	"user":                 `mxid = :yo`,
	/* los contactos que solo conocía otra persona, tampoco */
	"ghost": `id IN (SELECT sender_id FROM nueva.message) OR id IN (SELECT sender_id FROM nueva.reaction) OR id IN (SELECT other_user_id FROM nueva.portal WHERE other_user_id IS NOT NULL)`,
	/* ni lo que se anotó de salas ajenas (estas tablas no están en todos los puentes) */
	"mx_room_state": `room_id IN (SELECT mxid FROM nueva.portal WHERE mxid IS NOT NULL)`, "mx_user_profile": `room_id IN (SELECT mxid FROM nueva.portal WHERE mxid IS NOT NULL)`,
	"mx_members_fetched":     `room_id IN (SELECT mxid FROM nueva.portal WHERE mxid IS NOT NULL)`,
	"meta_instagram_user_id": `CAST(fbid AS TEXT) IN (SELECT id FROM nueva.ghost)`, "meta_thread": `message_id IN (SELECT id FROM nueva.message)`,
}

/* en qué orden: unas preguntan por otras */
var aloOrden = []string{"database_owner", "user", "portal", "message", "reaction", "ghost"}

func aloCopiar(ctx context.Context, db *sql.DB, a string, yo id.UserID) error {
	for _, f := range []string{a, a + "-wal", a + "-shm", a + "-journal"} {
		_ = os.Remove(f)
	}
	/* se abre aparte y solo para leer: el puente sigue atendiendo como si nada */
	var n, nombre, de string
	if err := db.QueryRowContext(ctx, "SELECT seq, name, file FROM pragma_database_list WHERE name = 'main'").Scan(&n, &nombre, &de); err != nil {
		return err
	}
	c, err := aloAbrir(de, "mode=ro"+aloLlave)
	if err != nil {
		return err
	}
	defer c.Close()
	haz := func(q string, args ...any) error {
		if _, err := c.ExecContext(ctx, q, args...); err != nil {
			return fmt.Errorf("%w (%.60s)", err, q)
		}
		return nil
	}
	aqui, err := filepath.Abs(a)
	if err != nil {
		return err
	}
	/* la copia es de usar y tirar: si se corta, se hace de nuevo. No hace falta cuidarla de un corte de luz. Y va sin llave (KEY ''): la recibe otro
	servidor tuyo, que le pone la suya */
	for _, q := range []string{"PRAGMA foreign_keys = OFF", "ATTACH DATABASE 'file:" + strings.ReplaceAll(aloURI(aqui), "'", "''") + "?mode=rwc' AS nueva KEY ''", "PRAGMA nueva.journal_mode = OFF", "PRAGMA nueva.synchronous = OFF", "PRAGMA nueva.cache_size = -32000", "PRAGMA temp_store = MEMORY", "BEGIN"} {
		if err := haz(q); err != nil {
			return err
		}
	}
	/* todas las tablas existen (el puente de allá las espera), con filas solo las que van */
	filas, err := c.QueryContext(ctx, "SELECT type, name, sql FROM main.sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'")
	if err != nil {
		return err
	}
	tablas, despues := map[string]bool{}, []string{}
	crear := []string{}
	for filas.Next() {
		var tipo, x, q string
		if err := filas.Scan(&tipo, &x, &q); err != nil {
			filas.Close()
			return err
		}
		q2 := reAloCrear.ReplaceAllString(q, "${1}nueva.${2}")
		if q2 == q {
			filas.Close()
			return errors.New("no se entiende cómo se creó " + x)
		}
		if tipo == "table" {
			tablas[x] = true
			crear = append(crear, q2)
		} else {
			despues = append(despues, q2) // los índices, al final: es mucho más rápido
		}
	}
	filas.Close()
	if err := filas.Err(); err != nil {
		return err
	}
	for _, q := range crear {
		if err := haz(q); err != nil {
			return err
		}
	}
	lista, ya := []string{}, map[string]bool{}
	for _, x := range aloOrden {
		if tablas[x] {
			lista, ya[x] = append(lista, x), true
		}
	}
	for x := range tablas {
		if !ya[x] && aloSeQueda(x) {
			lista = append(lista, x)
		}
	}
	for _, x := range lista {
		q, args := `INSERT INTO nueva."`+x+`" SELECT * FROM main."`+x+`"`, []any{}
		if f := aloFilas[x]; f != "" {
			q += " WHERE " + f
			if strings.Contains(f, ":yo") {
				args = append(args, sql.Named("yo", string(yo)))
			}
		}
		if err := haz(q, args...); err != nil {
			return err
		}
	}
	for _, q := range []string{
		`UPDATE nueva.portal SET parent_id = NULL, parent_receiver = '' WHERE parent_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM nueva.portal p WHERE p.id = portal.parent_id AND p.receiver = portal.parent_receiver)`,
		`UPDATE nueva.portal SET relay_bridge_id = NULL, relay_login_id = NULL`,
		`UPDATE nueva."user" SET access_token = NULL`,
	} {
		if err := haz(q); err != nil {
			return err
		}
	}
	for _, q := range despues {
		if err := haz(q); err != nil {
			return err
		}
	}
	/* lo que dependía de algo que no va, tampoco va (y no puede quedar nada colgando) */
	for vuelta := 0; ; vuelta++ {
		malas, err := c.QueryContext(ctx, "PRAGMA nueva.foreign_key_check")
		if err != nil {
			return err
		}
		type fila struct {
			t string
			n int64
		}
		l := []fila{}
		for malas.Next() {
			var f fila
			var de string
			var num int
			var rowid sql.NullInt64
			if err := malas.Scan(&f.t, &rowid, &de, &num); err != nil {
				malas.Close()
				return err
			}
			if !rowid.Valid {
				malas.Close()
				return errors.New("quedó algo colgando en " + f.t)
			}
			f.n = rowid.Int64
			l = append(l, f)
		}
		malas.Close()
		if len(l) == 0 {
			break
		}
		if vuelta == 5 {
			return errors.New("la copia no quedó coherente")
		}
		for _, f := range l {
			if err := haz(`DELETE FROM nueva."`+f.t+`" WHERE rowid = ?`, f.n); err != nil {
				return err
			}
		}
	}
	for _, q := range []string{"COMMIT", "DETACH DATABASE nueva"} {
		if err := haz(q); err != nil {
			return err
		}
	}
	return nil
}

/* una ruta dentro de un URI de SQLite: C:\\algo → /C:/algo, y los espacios y signos escapados */
func aloURI(ruta string) string {
	r := filepath.ToSlash(ruta)
	if len(r) > 1 && r[1] == ':' {
		r = "/" + r
	}
	return (&url.URL{Path: r}).EscapedPath()
}
