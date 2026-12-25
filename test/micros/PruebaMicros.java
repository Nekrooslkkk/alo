package cl.nekrodeinas.alo;

import org.json.JSONArray;
import org.json.JSONObject;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.util.concurrent.atomic.AtomicInteger;

/* Las micros en vivo desde el celu (android/…/MicrosRed.java), probadas en el PC: la llave que vence, un solo servicio, el aviso, lo que no contesta. REAL=1: red.cl de verdad, una vez. */
class PruebaMicros {
    static int fallas;
    static void revisar(boolean ok, String q) { System.out.println((ok ? "OK    " : "FALLA ") + q); if (!ok) fallas++; }

    public static void main(String[] a) throws Exception {
        if ("1".equals(System.getenv("REAL"))) { System.out.println(MicrosRed.pedir("PA433,PA350")); return; }
        final AtomicInteger llaves = new AtomicInteger(), preguntas = new AtomicInteger();
        HttpServer s = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        s.createContext("/", new HttpHandler() {
            public void handle(HttpExchange x) throws java.io.IOException {
                String u = x.getRequestURI().toString(), r; int est = 200;
                if (u.contains("cuando-llega")) { r = "<script>$jwt = '" + java.util.Base64.getEncoder().encodeToString(("llave" + llaves.incrementAndGet()).getBytes()) + "';</script>"; }
                else {
                    preguntas.incrementAndGet();
                    if (u.contains("t=llave1&")) { est = 401; r = "{}"; } // la primera llave ya venció
                    else if (u.contains("PA9&") || u.endsWith("PA9")) r = "{\"nomett\":null}";
                    else if (u.endsWith("PB1")) r = "{\"nomett\":\"SOLO\",\"horaprediccion\":\"14:02\",\"servicios\":{\"item\":{\"codigorespuesta\":\"01\",\"servicio\":\"B14\",\"destino\":\"X\",\"distanciabus1\":\"90\",\"horaprediccionbus1\":\"Llegando.\",\"ppubus1\":\"FLXT-53\",\"distanciabus2\":null}}}";
                    else r = "{\"nomett\":\"PARADA 1\",\"horaprediccion\":\"14:02\",\"servicios\":{\"item\":[{\"codigorespuesta\":\"40\",\"servicio\":\"506\",\"destino\":\"Peñalolén\",\"respuestaServicio\":\"Parada inhabilitada\"},"
                        + "{\"codigorespuesta\":\"00\",\"servicio\":\"507\",\"destino\":\"Av. Grecia\",\"distanciabus1\":\"402\",\"horaprediccionbus1\":\"En menos de 4 min\",\"ppubus1\":\"PFXB-61\",\"distanciabus2\":\"2325\",\"horaprediccionbus2\":\"Entre 13 Y 17 min\",\"ppubus2\":\"GCBD-51\"},"
                        + "{\"codigorespuesta\":\"10\",\"servicio\":\"101\",\"destino\":\"Cerrillos\",\"respuestaServicio\":\"No hay buses\"}]}}";
                }
                byte[] b = r.getBytes("UTF-8"); x.sendResponseHeaders(est, b.length); x.getResponseBody().write(b); x.close();
            }
        });
        s.setExecutor(java.util.concurrent.Executors.newCachedThreadPool()); s.start(); MicrosRed.RED = "http://127.0.0.1:" + s.getAddress().getPort();
        JSONObject p = new JSONObject(MicrosRed.pedir("PA433,PB1,PA9,../x")).getJSONObject("paraderos");
        JSONArray v = p.getJSONObject("PA433").getJSONArray("servicios");
        revisar(p.length() == 3, "tres paraderos, y lo raro no se pregunta");
        revisar(v.getJSONObject(1).getJSONArray("micros").toString().equals("[{\"pat\":\"PFXB-61\",\"min\":0,\"max\":4,\"m\":402},{\"pat\":\"GCBD-51\",\"min\":13,\"max\":17,\"m\":2325}]") || (v.getJSONObject(1).getJSONArray("micros").length() == 2 && v.getJSONObject(1).getJSONArray("micros").getJSONObject(1).getInt("max") == 17), "la 507: a 402 m, y la otra entre 13 y 17 min");
        revisar(v.getJSONObject(0).optString("aviso").startsWith("Parada inhabilitada") && v.getJSONObject(2).optString("aviso").isEmpty(), "avisa si el paradero está inhabilitado");
        revisar(p.getJSONObject("PB1").getJSONArray("servicios").getJSONObject(0).getJSONArray("micros").getJSONObject(0).getInt("max") == 1, "un solo servicio también, y «Llegando»");
        revisar(!p.getJSONObject("PA9").optString("falla").isEmpty(), "un paradero que no existe lo dice");
        revisar(llaves.get() >= 2, "si la llave venció, pide otra");
        int n = preguntas.get(); MicrosRed.pedir("PA433,PB1"); revisar(preguntas.get() == n, "a los pocos segundos no vuelve a preguntar");
        s.stop(0); MicrosRed.RED = "http://127.0.0.1:9"; revisar(new JSONObject(MicrosRed.pedir("PC1")).getJSONObject("paraderos").getJSONObject("PC1").has("falla"), "sin internet: lo dice, no se cae");
        System.out.println(fallas == 0 ? "TODO BIEN" : "FALLAS: " + fallas); System.exit(fallas == 0 ? 0 : 1);
    }
}
