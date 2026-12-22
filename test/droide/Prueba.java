package cl.nekrodeinas.alo;

import android.app.Activity;
import android.os.Bundle;
import android.util.Log;
import org.json.JSONObject;

/* Solo en la APK de prueba (ALO_APK_PRUEBA): maneja las piezas nativas sin abrir la pantalla de Aló!, para probarlas en un
   Android simulado (test/prueba_droide.sh). Las órdenes llegan con «am start … --es que motor»; contesta en el registro. */
public class Prueba extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        final String que = String.valueOf(getIntent().getStringExtra("que")), dato = String.valueOf(getIntent().getStringExtra("dato"));
        new Thread(new Runnable() {
            @Override
            public void run() {
                String r;
                try {
                    r = hacer(que, dato);
                } catch (Throwable e) {
                    r = "ERROR " + e;
                }
                for (int i = 0; i < r.length() || i == 0; i += 3000) Log.i("ALOPRUEBA", que + "> " + r.substring(i, Math.min(r.length(), i + 3000)));
                finish(); // recién ahora: Android solo deja encender el servicio con la app a la vista
            }
        }).start();
    }

    String hacer(String que, String dato) throws Exception {
        switch (que) {
            case "motor":
                Motor.instalar(getApplicationContext());
                Motor.datos(this).edit().putBoolean("si", true).apply();
                ServicioAvisos.partir(getApplicationContext());
                for (int i = 0; i < 120; i++) {
                    if (Motor.admin(this, "cuentas", "{}").contains("cuentas")) return "contesta a los " + i / 2 + " s " + Motor.estado(this);
                    Thread.sleep(500);
                }
                return "no contesta " + Motor.estado(this);
            case "traer":
                Motor.admin(this, "traer", dato);
                String ultima = "";
                for (int i = 0; i < 200; i++) {
                    String a = Motor.admin(this, "copia", "{}");
                    if (!a.contains("errcode")) ultima = a;
                    if (a.contains("falla\"") || i > 4 && Motor.admin(this, "cuentas", "{}").contains(new JSONObject(dato).optString("quien", "@"))) return ultima + " | " + Motor.admin(this, "cuentas", "{}");
                    Thread.sleep(300);
                }
                return "no terminó " + ultima;
            case "admin":
                return Motor.admin(this, dato.substring(0, dato.indexOf(' ')), dato.substring(dato.indexOf(' ') + 1));
            case "avisos":
                JSONObject j = new JSONObject(dato);
                ServicioAvisos.datos(this).edit().putBoolean("si", true).putString("hs", j.getString("hs")).putString("token", j.getString("token")).putString("dispositivo", j.getString("dispositivo")).putString("direcciones", "[]").putBoolean("oculto", j.optBoolean("oculto")).apply();
                ServicioAvisos.partir(getApplicationContext());
                return "avisando";
            case "actualizar": // dato = url sha version
                String[] d = dato.split(" ");
                final InstaladorApk[] ins = new InstaladorApk[1];
                final String[] que2 = {""};
                ins[0] = new InstaladorApk(this, new InstaladorApk.Aviso() {
                    public boolean aLaVista() {
                        return false;
                    }

                    public void lista(String version, boolean sola) {
                        que2[0] += "lista " + version + " sola=" + sola + "; ";
                        ins[0].instalar();
                    }

                    public void falla(String porque) {
                        que2[0] += "falla " + porque + "; ";
                    }
                });
                ins[0].bajar(d[0], d[1], d[2]);
                for (int i = 0; i < 100 && !que2[0].contains("falla"); i++) Thread.sleep(500);
                return que2[0]; // si se instaló, a esta altura Android ya cerró esta versión
            case "parar":
                Motor.parar(getApplicationContext());
                return "parado";
            default:
                return Motor.estado(this).toString();
        }
    }
}
