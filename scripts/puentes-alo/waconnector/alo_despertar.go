// ALÓ! · pkg/connector/alo_despertar.go (lo copia scripts/parchar_puentes.py dentro de mautrix-whatsapp al armar los puentes)
// Volver a conectarse YA (0.9.14.1). La función original solo sirve si WhatsApp cree que está conectado. Si ya sabe que no, está durmiendo entre un
// intento y otro, y cada espera es 2 segundos más larga que la anterior: después de una noche sin internet, más de cinco minutos.
package connector

func (wa *WhatsAppClient) aloDespertar() {
	cli := wa.Client
	if cli == nil || cli.Store.ID == nil {
		return
	}
	cli.AutoReconnectErrors = 0
	if cli.IsConnected() {
		cli.ResetConnection() // corta la que está muerta, y la reconexión sale al tiro
		return
	}
	wa.Disconnect() // termina la espera
	wa.Connect(wa.UserLogin.Log.WithContext(wa.Main.Bridge.BackgroundCtx))
}
