package cl.nekrodeinas.alo;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import org.json.JSONObject;

/* La conexión de avisos de la APK contra el Servidor de Aló! de verdad. args: puerto, puerto del impostor, token, dispositivo, token de cami, sala */
public class PruebaAvisos {
    static int fallas;

    static void revisar(boolean ok, String que) {
        System.out.println((ok ? "OK    " : "FALLA ") + que);
        if (!ok) fallas++;
    }

    static void curl(String metodo, String url, String token, String cuerpo) throws Exception {
        new ProcessBuilder("curl", "-s", "--noproxy", "*", "-X", metodo, "-H", "Authorization: Bearer " + token, "-H", "Content-Type: application/json", "-d", cuerpo, url).redirectErrorStream(true).start().waitFor();
    }

    public static void main(String[] a) throws Exception {
        final String bueno = "http://127.0.0.1:" + a[0], impostor = "http://127.0.0.1:" + a[1];
        final List<JSONObject> llegaron = Collections.synchronizedList(new ArrayList<JSONObject>());
        final String[] ult = {""};
        final boolean[] cerrada = {false};
        /* parte con una dirección muerta (saliste de la casa); conoce un impostor y la buena */
        final Avisos av = new Avisos("http://127.0.0.1:9", a[2], a[3], Arrays.asList(impostor, bueno), 0, new Avisos.Salida() {
            public void avisar(JSONObject x) { llegaron.add(x); }
            public void guardar(long pos, String hs) { ult[0] = hs; }
            public void cerrada() { cerrada[0] = true; }
        });
        av.pausaMaxima = 300;
        av.espera = 6000;
        revisar(!av.esElMio(impostor), "un servidor que no conoce tu sesión no pasa por el tuyo");
        revisar(av.esElMio(bueno), "el tuyo lo demuestra sin que le mandes el token");
        Thread t = new Thread(new Runnable() { public void run() { av.andar(); } });
        t.start();
        for (int i = 0; i < 80 && !ult[0].equals(bueno); i++) Thread.sleep(100);
        revisar(ult[0].equals(bueno), "si la dirección de antes no contesta, encuentra la otra: " + ult[0]);
        Thread.sleep(500);
        String envio = bueno + "/_matrix/client/v3/rooms/" + a[5] + "/send/m.room.message/";
        long t0 = System.currentTimeMillis();
        curl("PUT", envio + "p1", a[4], "{\"msgtype\":\"m.text\",\"body\":\"¿Vai a la feria?\"}");
        for (int i = 0; i < 60 && llegaron.isEmpty(); i++) Thread.sleep(100);
        revisar(llegaron.size() == 1 && llegaron.get(0).getString("texto").equals("¿Vai a la feria?") && llegaron.get(0).getString("titulo").equalsIgnoreCase("cami"), "llega el aviso con quién y qué (" + (System.currentTimeMillis() - t0) + " ms)");
        av.cambioLaRed(); // pasaste del WiFi a los datos
        Thread.sleep(200);
        curl("PUT", envio + "p2", a[4], "{\"msgtype\":\"m.image\",\"body\":\"foto.jpg\",\"url\":\"mxc://alo/x\"}");
        for (int i = 0; i < 80 && llegaron.size() < 2; i++) Thread.sleep(100);
        revisar(llegaron.size() == 2 && llegaron.get(1).getString("texto").startsWith("📷"), "después de cambiar de red sigue avisando, sin repetir el anterior");
        curl("POST", bueno + "/_matrix/client/v3/logout", a[2], "{}");
        t.join(9000);
        revisar(cerrada[0] && !t.isAlive(), "si cierran tu cuenta en este celu, se corta solo");
        System.out.println(fallas == 0 ? "\nTODO BIEN" : "\n" + fallas + " FALLAS");
        System.exit(fallas == 0 ? 0 : 1);
    }
}
