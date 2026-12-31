// ALÓ! · bridgev2/matrix/alo_copia_test.go — la copia de un puente, contra las tablas de verdad de mautrix (scripts/puente-prueba.sh la corre).
// Dos personas en el mismo servidor. En la copia de una tiene que ir todo lo suyo, y nada de la otra ni de ninguna sesión.
package matrix

import (
	"context"
	"database/sql"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"go.mau.fi/util/dbutil"
	_ "go.mau.fi/util/dbutil/litestream"

	"maunium.net/go/mautrix/bridgev2/database"
)

func aloBase(t testing.TB, ruta string, mensajes int) *dbutil.Database {
	db, err := dbutil.NewWithDialect("file:"+aloURI(ruta)+"?_txlock=immediate", "sqlite3-fk-wal")
	if err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()
	if err := database.New("b", database.MetaTypes{}, db).Upgrade(ctx); err != nil {
		t.Fatal(err)
	}
	/* como los puentes de verdad: tablas propias, unas que van y otras que jamás */
	for _, q := range []string{
		`CREATE TABLE whatsmeow_device (jid TEXT PRIMARY KEY, noise_key BLOB NOT NULL)`, `INSERT INTO whatsmeow_device VALUES ('yo@s', x'5345435245544f')`,
		`CREATE TABLE IF NOT EXISTS mx_room_state (room_id TEXT PRIMARY KEY, power_levels TEXT)`, `CREATE TABLE IF NOT EXISTS mx_user_profile (room_id TEXT, user_id TEXT, displayname TEXT, PRIMARY KEY (room_id, user_id))`,
		`INSERT INTO "user" (bridge_id, mxid, access_token) VALUES ('b', '@yo:alo', 'SECRETOTOKEN'), ('b', '@otra:alo', 'SECRETOTOKEN2')`,
		`INSERT INTO user_login (bridge_id, user_mxid, id, remote_name, metadata) VALUES ('b', '@yo:alo', 'cta-yo', 'Yo', '{"cookies":"SECRETOGALLETA"}'), ('b', '@otra:alo', 'cta-otra', 'OTRAPERSONA', '{}')`,
		`INSERT INTO kv_store (bridge_id, key, value) VALUES ('b', 'algo', 'uno')`,
	} {
		if _, err := db.Exec(ctx, q); err != nil {
			t.Fatal(q, err)
		}
	}
	err = db.DoTxn(ctx, nil, func(ctx context.Context) error {
		haz := func(q string, a ...any) {
			if _, err := db.Exec(ctx, q, a...); err != nil {
				panic(fmt.Sprint(q, err))
			}
		}
		portal := func(id, receptor, otro, sala string) {
			haz(`INSERT INTO portal (bridge_id, id, receiver, mxid, other_user_id, name, topic, avatar_id, avatar_hash, avatar_mxc, name_set, avatar_set, topic_set, in_space, room_type, relay_bridge_id, relay_login_id, metadata)
				VALUES ('b', $1, $2, $3, $4, $5, '', '', '', '', true, true, true, true, 'dm', CASE WHEN $2 = 'cta-yo' THEN 'b' END, CASE WHEN $2 = 'cta-yo' THEN 'cta-yo' END, '{}')`, id, receptor, sala, dbutil.StrPtr(otro), "chat "+id)
			haz(`INSERT INTO mx_room_state VALUES ($1, '{}')`, sala)
			haz(`INSERT INTO mx_user_profile VALUES ($1, '@x:alo', $1)`, sala)
		}
		fantasma := func(id string) {
			haz(`INSERT INTO ghost (bridge_id, id, name, avatar_id, avatar_hash, avatar_mxc, name_set, avatar_set, contact_info_set, is_bot, identifiers, metadata) VALUES ('b', $1, $1, '', '', '', true, true, true, false, '[]', '{}')`, id)
		}
		miembro := func(yo, cta, id, receptor string) {
			haz(`INSERT INTO user_portal (bridge_id, user_mxid, login_id, portal_id, portal_receiver, in_space, preferred) VALUES ('b', $1, $2, $3, $4, false, false)`, yo, cta, id, receptor)
		}
		for i := 0; i < 40; i++ {
			fantasma(fmt.Sprintf("amiga%d", i))
			portal(fmt.Sprintf("amiga%d", i), "cta-yo", fmt.Sprintf("amiga%d", i), fmt.Sprintf("!mia%d:alo", i))
			miembro("@yo:alo", "cta-yo", fmt.Sprintf("amiga%d", i), "cta-yo")
		}
		fantasma("AJENA")
		fantasma("SOLOAJENA")
		portal("AJENA", "cta-otra", "AJENA", "!AJENA:alo")
		miembro("@otra:alo", "cta-otra", "AJENA", "cta-otra")
		portal("curso", "", "", "!curso:alo") // un grupo donde están las dos
		miembro("@yo:alo", "cta-yo", "curso", "")
		miembro("@otra:alo", "cta-otra", "curso", "")
		portal("GRUPOAJENO", "", "", "!GRUPOAJENO:alo") // y uno solo de la otra
		miembro("@otra:alo", "cta-otra", "GRUPOAJENO", "")
		mensaje := func(id, sala, receptor, de string) {
			haz(`INSERT INTO message (bridge_id, id, part_id, mxid, room_id, room_receiver, sender_id, sender_mxid, timestamp, edit_count, metadata) VALUES ('b', $1, '', $2, $3, $4, $5, $6, 1, 0, '{"algo":"para que pese como de verdad, con su largo de siempre"}')`, id, "$"+id, sala, receptor, de, "@wa_"+de+":alo")
		}
		for i := 0; i < mensajes; i++ {
			a := fmt.Sprintf("amiga%d", i%40)
			if i%5 == 0 {
				mensaje(fmt.Sprintf("g%d", i), "curso", "", a)
			} else {
				mensaje(fmt.Sprintf("m%d", i), a, "cta-yo", a)
			}
			if i%10 == 1 {
				haz(`INSERT INTO reaction (bridge_id, message_id, message_part_id, sender_id, emoji_id, room_id, room_receiver, mxid, timestamp, emoji, metadata) VALUES ('b', $1, '', $2, '', $2, 'cta-yo', $3, 1, '❤️', '{}')`, fmt.Sprintf("m%d", i), a, fmt.Sprintf("$r%d", i))
			}
		}
		mensaje("AJENO1", "AJENA", "cta-otra", "AJENA")
		mensaje("AJENO2", "GRUPOAJENO", "", "SOLOAJENA")
		haz(`INSERT INTO reaction (bridge_id, message_id, message_part_id, sender_id, emoji_id, room_id, room_receiver, mxid, timestamp, emoji, metadata) VALUES ('b', 'AJENO1', '', 'AJENA', '', 'AJENA', 'cta-otra', '$AJENOR', 1, '❤️', '{}')`)
		haz(`INSERT INTO disappearing_message (bridge_id, mx_room, mxid, type, timer) VALUES ('b', '!mia1:alo', '$m1', 'after_send', 5), ('b', '!AJENA:alo', '$AJENO1', 'after_send', 5)`)
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	return db
}

func TestAloCopiar(t *testing.T) {
	ctx, dir := context.Background(), filepath.Join(t.TempDir(), "una carpeta con ñ y 'comillas' %41") // como «C:\Users\José Núñez»
	if err := os.MkdirAll(dir, 0o700); err != nil {
		t.Fatal(err)
	}
	db := aloBase(t, filepath.Join(dir, "puente.db"), 3000)
	defer db.Close()
	a := filepath.Join(dir, "copia.db")
	/* sobre una copia anterior a medias, y con alguien escribiendo al mismo tiempo */
	_ = os.WriteFile(a, []byte("basura de una copia que se cortó"), 0o600)
	fin := make(chan int)
	go func() {
		n := 0
		for i := 0; ctx.Err() == nil && i < 200; i++ {
			if _, err := db.Exec(ctx, `UPDATE portal SET name = $1 WHERE id = 'amiga3'`, fmt.Sprint("chat", i)); err != nil {
				t.Error("mientras se copiaba no se podía escribir:", err)
				break
			}
			n++
		}
		fin <- n
	}()
	if err := aloCopiar(ctx, db.RawDB, a, "@yo:alo"); err != nil {
		t.Fatal(err)
	}
	<-fin
	crudo, err := os.ReadFile(a)
	if err != nil {
		t.Fatal(err)
	}
	for _, x := range []string{"SECRETO", "AJEN", "OTRAPERSONA", "@otra"} {
		if strings.Contains(string(crudo), x) {
			t.Errorf("en la copia quedó %q", x)
		}
	}
	for _, x := range []string{"-wal", "-shm", "-journal"} {
		if _, err := os.Stat(a + x); err == nil {
			t.Error("quedó tirado copia.db" + x)
		}
	}
	c, err := sql.Open("sqlite3-fk-wal", "file:"+aloURI(a))
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	cuantos := func(d *sql.DB, q string) (n int) {
		if err := d.QueryRow(q).Scan(&n); err != nil {
			t.Fatal(q, err)
		}
		return n
	}
	for q, quiero := range map[string]int{
		`SELECT COUNT(*) FROM message`: 3000, `SELECT COUNT(*) FROM reaction`: 300, `SELECT COUNT(*) FROM portal`: 41, `SELECT COUNT(*) FROM ghost`: 40, `SELECT COUNT(*) FROM "user"`: 1,
		`SELECT COUNT(*) FROM user_login`: 0, `SELECT COUNT(*) FROM user_portal`: 0, `SELECT COUNT(*) FROM whatsmeow_device`: 0, `SELECT COUNT(*) FROM kv_store`: 1, `SELECT COUNT(*) FROM disappearing_message`: 1,
		`SELECT COUNT(*) FROM mx_room_state`: 41, `SELECT COUNT(*) FROM mx_user_profile`: 41, `SELECT COUNT(*) FROM portal WHERE relay_login_id IS NOT NULL`: 0,
		`SELECT COUNT(*) FROM pragma_foreign_key_check`: 0, `SELECT COUNT(*) FROM pragma_integrity_check WHERE integrity_check <> 'ok'`: 0,
	} {
		if n := cuantos(c, q); n != quiero {
			t.Errorf("%s: %d, esperaba %d", q, n, quiero)
		}
	}
	/* mismas tablas, mismos índices, y mautrix la reconoce como suya, al día */
	const planos = `SELECT COUNT(*) FROM sqlite_master WHERE sql IS NOT NULL`
	if x, y := cuantos(db.RawDB, planos), cuantos(c, planos); x != y {
		t.Errorf("tablas e índices: %d allá, %d en la copia", x, y)
	}
	nueva, err := dbutil.NewWithDB(c, "sqlite3-fk-wal")
	if err != nil {
		t.Fatal(err)
	}
	if err := database.New("b", database.MetaTypes{}, nueva).Upgrade(ctx); err != nil {
		t.Error("mautrix no la reconoce:", err)
	}
	if _, err := c.Exec(`INSERT INTO message (bridge_id, id, part_id, mxid, room_id, room_receiver, sender_id, sender_mxid, timestamp, edit_count, metadata) VALUES ('b', 'nuevo', '', '$nuevo', 'amiga1', 'cta-yo', 'amiga1', '', 1, 0, '{}')`); err != nil {
		t.Error("no se le puede seguir escribiendo:", err)
	}
}

/* cuánto se demora con una cuenta grande (ALO_GRANDE=200000 mensajes) */
func TestAloCopiarGrande(t *testing.T) {
	n := 0
	if _, _ = fmt.Sscan(os.Getenv("ALO_GRANDE"), &n); n == 0 {
		t.Skip("solo con ALO_GRANDE")
	}
	dir := t.TempDir()
	db := aloBase(t, filepath.Join(dir, "puente.db"), n)
	defer db.Close()
	_, _ = db.RawDB.Exec("PRAGMA wal_checkpoint(TRUNCATE)")
	z := time.Now()
	if err := aloCopiar(context.Background(), db.RawDB, filepath.Join(dir, "copia.db"), "@yo:alo"); err != nil {
		t.Fatal(err)
	}
	i, _ := os.Stat(filepath.Join(dir, "puente.db"))
	j, _ := os.Stat(filepath.Join(dir, "copia.db"))
	t.Logf("%d mensajes, base de %d MB: copia de %d MB en %v", n, i.Size()>>20, j.Size()>>20, time.Since(z).Round(time.Millisecond))
}
