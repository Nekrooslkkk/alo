package cl.nekrodeinas.alo;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Los avisos con Aló! cerrado (0.8.1): una conexión abierta con TU servidor (servidor/avisos.go), sin pasar por Google.
 * Aquí está solo la conexión (Java puro, se prueba en el PC con test/prueba_avisos.sh); lo de Android está en ServicioAvisos.
 *
 * Si sales de la casa o el router le cambia la dirección al PC, prueba las otras direcciones que conoce; antes de mandarle tu
 * sesión a otra dirección, le pide que demuestre que es tu servidor (igual que Matrix.esElMio en js/matrix.js).
 */
class Avisos {
    interface Salida {
        /** hay que mostrar esto */
        void avisar(JSONObject aviso);

        /** en qué va, para seguir desde ahí si Android cierra el servicio */
        void guardar(long pos, String hs);

        /** cerraron la cuenta en este equipo: no hay nada más que hacer */
        void cerrada();
    }

    static final int ESPERA = 4 * 60 * 1000; // el servidor contesta antes si llega algo

    private final String token, dispositivo;
    private final List<String> direcciones = new ArrayList<>();
    private final Salida salida;
    private String hs;
    private long pos;
    private volatile boolean parar;
    private volatile HttpURLConnection abierta;
    int espera = ESPERA, pausaMaxima = 2 * 60 * 1000;

    Avisos(String hs, String token, String dispositivo, List<String> otras, long pos, Salida salida) {
        this.hs = limpia(hs);
        this.token = token;
        this.dispositivo = dispositivo;
        this.pos = pos;
        this.salida = salida;
        LinkedHashSet<String> l = new LinkedHashSet<>();
        l.add(this.hs);
        for (String o : otras) if (o != null && o.matches("https?://.+")) l.add(limpia(o));
        direcciones.addAll(l);
    }

    static String limpia(String u) {
        return u.replaceAll("/+$", "");
    }

    void parar() {
        parar = true;
        HttpURLConnection c = abierta;
        if (c != null) c.disconnect();
    }

    /** cambió la red (WiFi ↔ datos): no esperar a que la conexión vieja se dé cuenta */
    void cambioLaRed() {
        HttpURLConnection c = abierta;
        if (c != null) c.disconnect();
        synchronized (this) {
            notifyAll();
        }
    }

    void andar() {
        int fallas = 0;
        while (!parar) {
            try {
                JSONObject r = pedir(hs, "GET", "/_alo/avisos?desde=" + pos + "&espera=" + (pos == 0 ? 0 : espera), null, true, espera + 20000);
                fallas = 0;
                JSONArray l = r.optJSONArray("avisos");
                pos = r.optLong("pos", pos);
                salida.guardar(pos, hs);
                for (int i = 0; l != null && i < l.length(); i++) salida.avisar(l.getJSONObject(i));
            } catch (Cerrada e) {
                if (!parar) salida.cerrada();
                return;
            } catch (Exception e) {
                if (parar) return;
                fallas++;
                if (fallas % 2 == 0) buscarOtra();
                dormir(Math.min(pausaMaxima, 2000L << Math.min(fallas, 6)));
            }
        }
    }

    private synchronized void dormir(long ms) {
        try {
            if (!parar) wait(ms);
        } catch (InterruptedException e) {
            parar = true;
        }
    }

    private void buscarOtra() {
        for (String d : direcciones) {
            if (parar || d.equals(hs)) continue;
            if (esElMio(d)) {
                hs = d;
                salida.guardar(pos, hs);
                return;
            }
        }
    }

    /** ¿es mi servidor? Tiene que firmar un número al azar con mi sesión, que solo él conoce. El token no viaja */
    boolean esElMio(String d) {
        try {
            byte[] azar = new byte[24];
            new SecureRandom().nextBytes(azar);
            String reto = hex(azar);
            JSONObject r = pedir(d, "POST", "/_alo/soy-yo", new JSONObject().put("dispositivo", dispositivo).put("reto", reto).toString(), false, 5000);
            Mac m = Mac.getInstance("HmacSHA256");
            m.init(new SecretKeySpec(token.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] f = m.doFinal(("alo:" + reto).getBytes(StandardCharsets.UTF_8));
            return MessageDigest.isEqual(hex(f).getBytes(StandardCharsets.UTF_8), r.optString("firma").getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            return false;
        }
    }

    static String hex(byte[] b) {
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format("%02x", x));
        return s.toString();
    }

    static final class Cerrada extends IOException {
        Cerrada() {
            super("la sesión se cerró");
        }
    }

    /** un pedido suelto con la sesión (contestar o marcar leído desde el aviso) */
    static void mandar(String hs, String token, String metodo, String ruta, String cuerpo) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(hs + ruta).openConnection();
        c.setInstanceFollowRedirects(false);
        c.setConnectTimeout(8000);
        c.setReadTimeout(20000);
        c.setRequestMethod(metodo);
        c.setRequestProperty("Authorization", "Bearer " + token);
        c.setRequestProperty("Content-Type", "application/json");
        c.setDoOutput(true);
        try (OutputStream o = c.getOutputStream()) {
            o.write(cuerpo.getBytes(StandardCharsets.UTF_8));
        }
        int cod = c.getResponseCode();
        c.disconnect();
        if (cod / 100 != 2) throw new IOException("contestó " + cod);
    }

    private JSONObject pedir(String base, String metodo, String ruta, String cuerpo, boolean conToken, int tope) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(base + ruta).openConnection();
        c.setInstanceFollowRedirects(false); // que nadie se lleve el token a otra parte
        c.setConnectTimeout(8000);
        c.setReadTimeout(tope);
        c.setRequestMethod(metodo);
        if (conToken) {
            c.setRequestProperty("Authorization", "Bearer " + token);
            abierta = c;
        }
        try {
            if (cuerpo != null) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                try (OutputStream o = c.getOutputStream()) {
                    o.write(cuerpo.getBytes(StandardCharsets.UTF_8));
                }
            }
            int cod = c.getResponseCode();
            if (cod == 401 && conToken) throw new Cerrada();
            if (cod != 200) throw new IOException("contestó " + cod);
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            try (InputStream in = c.getInputStream()) {
                byte[] x = new byte[8192];
                int k;
                while ((k = in.read(x)) > 0 && b.size() < 1 << 20) b.write(x, 0, k);
            }
            return new JSONObject(new String(b.toByteArray(), StandardCharsets.UTF_8));
        } finally {
            if (abierta == c) abierta = null;
            c.disconnect();
        }
    }
}
