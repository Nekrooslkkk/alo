// ALÓ! · bridgev2/matrix/alo_copia.go (lo copia scripts/parchar_puentes.py dentro de mautrix-go al armar los puentes)
// «Traer todo a este celu» (0.9): el puente entrega una copia de lo que sabe de los chats de UNA persona (qué chat es cuál, qué
// mensaje es cuál) para que otro servidor suyo siga con los mismos chats.
//
// La sesión no sale de aquí: solo quedan las tablas de esta lista. Cualquier otra (sesiones, llaves, equipos, claves, y las
// que mautrix agregue mañana) se vacía, y al final el archivo se escribe de nuevo para que lo borrado no quede en el disco.

package matrix

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"os"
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
		RespondWithError(w, err, "No se pudo copiar: "+err.Error())
		return
	}
	exhttp.WriteJSONResponse(w, http.StatusOK, map[string]string{"archivo": "copia.db"})
}

func aloCopiar(ctx context.Context, db *sql.DB, a string, yo id.UserID) error {
	for _, f := range []string{a, a + "-wal", a + "-shm"} {
		_ = os.Remove(f)
	}
	if _, err := db.ExecContext(ctx, "VACUUM INTO ?", a); err != nil {
		return err
	}
	c, err := sql.Open("sqlite3-fk-wal", "file:"+a+"?_txlock=immediate")
	if err != nil {
		return err
	}
	defer c.Close()
	c.SetMaxOpenConns(1)
	pasos := []struct {
		q    string
		args []any
	}{
		{"PRAGMA foreign_keys = OFF", nil}, // se borra a mano y al final se revisa que nada quede colgando
		{"PRAGMA secure_delete = ON", nil},
		/* lo de otras personas de este servidor: sus chats de a dos, y los grupos donde no está quien pide */
		{`DELETE FROM portal WHERE receiver IN (SELECT id FROM user_login WHERE user_mxid <> ?)`, []any{string(yo)}},
		{`DELETE FROM portal WHERE receiver = '' AND NOT EXISTS (SELECT 1 FROM user_portal up WHERE up.portal_id = portal.id AND up.portal_receiver = portal.receiver AND up.user_mxid = ?)`, []any{string(yo)}},
		{`DELETE FROM message WHERE NOT EXISTS (SELECT 1 FROM portal p WHERE p.bridge_id = message.bridge_id AND p.id = message.room_id AND p.receiver = message.room_receiver)`, nil},
		{`DELETE FROM reaction WHERE NOT EXISTS (SELECT 1 FROM message m WHERE m.bridge_id = reaction.bridge_id AND m.room_receiver = reaction.room_receiver AND m.id = reaction.message_id AND m.part_id = reaction.message_part_id)`, nil},
		{`DELETE FROM disappearing_message WHERE NOT EXISTS (SELECT 1 FROM portal p WHERE p.mxid = disappearing_message.mx_room)`, nil},
		{`UPDATE portal SET parent_id = NULL, parent_receiver = '' WHERE parent_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM portal p WHERE p.id = portal.parent_id AND p.receiver = portal.parent_receiver)`, nil},
		{`UPDATE portal SET relay_bridge_id = NULL, relay_login_id = NULL`, nil},
		{`DELETE FROM "user" WHERE mxid <> ?`, []any{string(yo)}},
		{`UPDATE "user" SET access_token = NULL`, nil},
	}
	for _, p := range pasos {
		if _, err := c.ExecContext(ctx, p.q, p.args...); err != nil {
			return err
		}
	}
	/* los contactos que solo conocía otra persona */
	if _, err := c.ExecContext(ctx, `DELETE FROM ghost WHERE NOT EXISTS (SELECT 1 FROM message m WHERE m.sender_id = ghost.id) AND NOT EXISTS (SELECT 1 FROM reaction r WHERE r.sender_id = ghost.id) AND NOT EXISTS (SELECT 1 FROM portal p WHERE p.other_user_id = ghost.id)`); err != nil {
		return err
	}
	/* y lo que se anotó de salas ajenas (estas tablas no están en todos los puentes) */
	for tabla, donde := range map[string]string{
		"mx_room_state": "room_id NOT IN (SELECT mxid FROM portal WHERE mxid IS NOT NULL)", "mx_user_profile": "room_id NOT IN (SELECT mxid FROM portal WHERE mxid IS NOT NULL)",
		"mx_members_fetched":     "room_id NOT IN (SELECT mxid FROM portal WHERE mxid IS NOT NULL)",
		"meta_instagram_user_id": "CAST(fbid AS TEXT) NOT IN (SELECT id FROM ghost)", "meta_thread": "message_id NOT IN (SELECT id FROM message)",
	} {
		var hay int
		if c.QueryRowContext(ctx, "SELECT COUNT(*) FROM pragma_table_info(?)", tabla).Scan(&hay) == nil && hay > 0 {
			if _, err := c.ExecContext(ctx, `DELETE FROM "`+tabla+`" WHERE `+donde); err != nil {
				return err
			}
		}
	}
	filas, err := c.QueryContext(ctx, "SELECT name FROM sqlite_master WHERE type = 'table'")
	if err != nil {
		return err
	}
	vaciar := []string{}
	for filas.Next() {
		var n string
		if err := filas.Scan(&n); err != nil {
			filas.Close()
			return err
		}
		if !aloSeQueda(n) {
			vaciar = append(vaciar, n)
		}
	}
	filas.Close()
	for _, n := range vaciar {
		if _, err := c.ExecContext(ctx, `DELETE FROM "`+strings.ReplaceAll(n, `"`, `""`)+`"`); err != nil {
			return err
		}
	}
	/* lo que dependía de lo borrado también se va (y no puede quedar nada colgando) */
	for vuelta := 0; vuelta < 5; vuelta++ {
		malas, err := c.QueryContext(ctx, "PRAGMA foreign_key_check")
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
		if vuelta == 4 {
			return errors.New("la copia no quedó coherente")
		}
		for _, f := range l {
			if _, err := c.ExecContext(ctx, `DELETE FROM "`+f.t+`" WHERE rowid = ?`, f.n); err != nil {
				return err
			}
		}
	}
	for _, q := range []string{"VACUUM", "PRAGMA wal_checkpoint(TRUNCATE)", "PRAGMA journal_mode = DELETE"} {
		if _, err := c.ExecContext(ctx, q); err != nil {
			return err
		}
	}
	return nil
}
