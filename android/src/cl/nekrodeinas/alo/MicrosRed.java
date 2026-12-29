package cl.nekrodeinas.alo;

import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/* Aló! · MicrosRed.java — las micros en vivo, preguntándole a red.cl desde el mismo celular (0.9.12.1, pedido de Vicente): antes pasaban por el PC, y en la
   calle con el PC apagado no salía ninguna. Hace lo mismo que servidor/micros.go y contesta igual. A red.cl solo le llega el código del paradero: ni quién
   pregunta, ni para dónde va. Cada paradero se recuerda 12 segundos, y nunca se piden más de 8 a la vez. */
final class MicrosRed {
    static String RED = "https://www.red.cl"; // las pruebas ponen otra (test/micros)
    private static final Pattern LLAVE = Pattern.compile("\\$jwt\\s*=\\s*'([A-Za-z0-9+/=]+)'"), PARADERO = Pattern.compile("P[A-J][0-9]{1,4}"), NUMERO = Pattern.compile("\\d+");
    private static final long FRESCO = 12000, FALLO = 2500; // lo que falló se vuelve a intentar pronto: en la calle la señal va y viene
    private static final Map<String, Object[]> cajon = new HashMap<>(); // código → {cuándo, JSONObject}
    private static String llave = "";
    private static long vence;

    private MicrosRed() { }

    /* "PA433,PB1" → {"paraderos": {"PA433": {nombre, hora, servicios: […]}}} */
    static String pedir(String codigos) {
        final JSONObject o = new JSONObject();
        java.util.List<Thread> hilos = new java.util.ArrayList<>();
        int n = 0;
        for (final String c : codigos.toUpperCase(java.util.Locale.ROOT).split(",")) {
            if (!PARADERO.matcher(c).matches() || n++ >= 8) continue;
            Thread h = new Thread(new Runnable() {
                @Override
                public void run() {
                    JSONObject p = paradero(c);
                    synchronized (o) { try { o.put(c, p); } catch (JSONException e) { /* no pasa */ } }
                }
            }, "red-" + c);
            hilos.add(h);
            if (hilos.size() % 4 == 0) { h.start(); esperar(hilos); } else h.start(); // de a cuatro, como el servidor
        }
        esperar(hilos);
        synchronized (o) { try { return new JSONObject().put("paraderos", o).toString(); } catch (JSONException e) { return "{}"; } }
    }

    private static void esperar(java.util.List<Thread> l) {
        long tope = System.currentTimeMillis() + 15000;
        for (Thread h : l) try { h.join(Math.max(1, tope - System.currentTimeMillis())); } catch (InterruptedException e) { return; }
    }

    private static JSONObject paradero(String cod) {
        synchronized (cajon) { Object[] g = cajon.get(cod); if (g != null && System.currentTimeMillis() - (Long) g[0] < (((JSONObject) g[1]).has("falla") ? FALLO : FRESCO)) return (JSONObject) g[1]; }
        JSONObject p = null;
        String falla = "red.cl no contesta";
        for (int i = 0; i < 2 && p == null; i++) { // si la llave venció, se pide otra
            try {
                String x = traer("/predictorPlus/prediccion?t=" + URLEncoder.encode(pase(i > 0), "UTF-8") + "&codsimt=" + cod);
                if (x == null) { falla = "red.cl no está dando los datos ahora"; continue; }
                p = leer(x);
                if (p == null) { falla = "red.cl no conoce ese paradero"; break; }
            } catch (IOException e) { break; } catch (JSONException e) { falla = "red.cl contestó algo raro"; break; }
        }
        try { if (p == null) p = new JSONObject().put("falla", falla).put("servicios", new JSONArray()); } catch (JSONException e) { /* no pasa */ }
        synchronized (cajon) { if (cajon.size() > 1500) cajon.clear(); cajon.put(cod, new Object[]{System.currentTimeMillis(), p}); }
        return p;
    }

    /* la llave que red.cl le da a cada visita: dura unos minutos */
    private static synchronized String pase(boolean nueva) throws IOException {
        if (!nueva && !llave.isEmpty() && System.currentTimeMillis() < vence) return llave;
        String x = traer("/planifica-tu-viaje/cuando-llega/?codsimt=PA433");
        Matcher g = LLAVE.matcher(x == null ? "" : x);
        if (!g.find()) throw new IOException("red.cl cambió su página");
        llave = new String(Base64.decode(g.group(1), Base64.DEFAULT), "UTF-8");
        vence = System.currentTimeMillis() + 4 * 60000;
        String[] p = llave.split("\\.");
        if (p.length == 3) try { long exp = new JSONObject(new String(Base64.decode(p[1], Base64.URL_SAFE), "UTF-8")).optLong("exp"); if (exp > 0) vence = exp * 1000 - 20000; } catch (JSONException | IllegalArgumentException e) { /* quedan los 4 minutos */ }
        return llave;
    }

    private static String traer(String ruta) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(RED + ruta).openConnection();
        c.setConnectTimeout(8000);
        c.setReadTimeout(10000);
        c.setRequestProperty("User-Agent", "Mozilla/5.0 (compatible; Alo/" + MainActivity.VERSION + ")");
        try {
            if (c.getResponseCode() != 200) return null;
            InputStream e = c.getInputStream();
            ByteArrayOutputStream s = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            for (int n; (n = e.read(b)) > 0 && s.size() < (2 << 20); ) s.write(b, 0, n);
            return s.toString("UTF-8");
        } finally { c.disconnect(); }
    }

    static JSONObject leer(String x) throws JSONException {
        JSONObject d = new JSONObject(x);
        String nombre = d.optString("nomett");
        if (nombre.isEmpty() || "null".equals(nombre)) return null;
        JSONArray sale = new JSONArray(), l;
        JSONObject s = d.optJSONObject("servicios");
        Object item = s == null ? null : s.opt("item");
        if (item instanceof JSONArray) l = (JSONArray) item; else { l = new JSONArray(); if (item instanceof JSONObject) l.put(item); } // con un solo servicio viene suelto
        for (int i = 0; i < l.length(); i++) {
            JSONObject v = l.getJSONObject(i);
            JSONArray micros = new JSONArray();
            for (int k = 1; k <= 2; k++) {
                String m = v.optString("distanciabus" + k).trim(), pat = v.optString("ppubus" + k);
                if (!m.matches("\\d{1,7}") || pat.isEmpty() || "null".equals(pat)) continue;
                int[] t = minutos(v.optString("horaprediccionbus" + k));
                JSONObject b = new JSONObject().put("m", Integer.parseInt(m)).put("min", t[0]).put("pat", pat);
                if (t[1] > 0) b.put("max", t[1]);
                micros.put(b);
            }
            JSONObject r = new JSONObject().put("n", v.optString("servicio")).put("hacia", v.optString("destino")).put("color", v.optString("color")).put("micros", micros);
            String cr = v.optString("codigorespuesta"), aviso = v.optString("respuestaServicio");
            if (micros.length() == 0 && !"10".equals(cr) && !"11".equals(cr) && !"null".equals(aviso)) r.put("aviso", aviso.length() > 160 ? aviso.substring(0, 160) : aviso);
            sale.put(r);
        }
        return new JSONObject().put("nombre", nombre).put("hora", d.optString("horaprediccion")).put("servicios", sale);
    }

    /* «En menos de 2 min» → 0–2 · «Entre 13 Y 17 min» → 13–17 · «Mas de 32 min» → 32–? */
    static int[] minutos(String t) {
        String l = t.toLowerCase(java.util.Locale.ROOT);
        Matcher g = NUMERO.matcher(l);
        int a = -1, b = 0;
        if (g.find()) a = Integer.parseInt(g.group());
        if (g.find()) b = Integer.parseInt(g.group());
        if (a < 0) return new int[]{0, 1}; // «Llegando»
        if (l.contains("menos")) return new int[]{0, a};
        if (l.contains("mas de") || l.contains("más de")) return new int[]{a, 0};
        return new int[]{a, b == 0 ? a : b};
    }
}
