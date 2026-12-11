package cl.nekrodeinas.alo;

/* Prueba del Actualizador de la APK en un PC (sin celular): una página de descargas falsa con una app nueva,
   una trampa (huella cambiada), una APK que exige cáscara nueva y un zip que intenta escaparse de su carpeta.
   La corre test/prueba_actualizador_apk.sh. */

import com.sun.net.httpserver.HttpServer;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

public class PruebaActualizador {
    static int fallas = 0;
    static volatile String ficha = "{}";
    static byte[] zipBueno, zipMalo;

    static void revisar(boolean ok, String que) {
        System.out.println((ok ? "OK    " : "FALLA ") + que);
        if (!ok) fallas++;
    }

    static byte[] zip(String nombre, String contenido) throws Exception {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        try (ZipOutputStream z = new ZipOutputStream(b)) {
            z.putNextEntry(new ZipEntry(nombre));
            z.write(contenido.getBytes(StandardCharsets.UTF_8));
            z.closeEntry();
        }
        return b.toByteArray();
    }

    static String sha(byte[] d) throws Exception {
        return Actualizador.hex(MessageDigest.getInstance("SHA-256").digest(d));
    }

    /* espera el aviso del hilo de fondo */
    static String[] revisarYEsperar(Actualizador a, String apk, String web) throws Exception {
        final CountDownLatch listo = new CountDownLatch(1);
        final AtomicReference<String[]> r = new AtomicReference<>(new String[]{"nada"});
        a.revisar(apk, web, new Actualizador.Aviso() {
            public void actualizada(String v) { r.set(new String[]{"actualizada", v}); listo.countDown(); }
            public void instalador(String url, String v) { r.set(new String[]{"instalador", url, v}); listo.countDown(); }
        });
        listo.await(8, TimeUnit.SECONDS);
        return r.get();
    }

    public static void main(String[] args) throws Exception {
        zipBueno = zip("index.html", "<title>Aló! 0.9.0</title>");
        zipMalo = zip("../fuera.txt", "me escapé");
        HttpServer s = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        s.createContext("/", ex -> {
            String ruta = ex.getRequestURI().getPath();
            byte[] cuerpo = ruta.endsWith("version.json") ? ficha.getBytes(StandardCharsets.UTF_8)
                    : ruta.endsWith("app.zip") ? zipBueno : ruta.endsWith("malo.zip") ? zipMalo : null;
            if (cuerpo == null) { ex.sendResponseHeaders(404, -1); ex.close(); return; }
            ex.sendResponseHeaders(200, cuerpo.length);
            try (OutputStream o = ex.getResponseBody()) { o.write(cuerpo); }
        });
        s.start();
        String base = "http://127.0.0.1:" + s.getAddress().getPort() + "/";
        File raiz = new File(args[0]);
        Actualizador a = new Actualizador(raiz, base);

        /* 1. trampa: dice ser nueva pero la huella no calza */
        ficha = "{\"version\":\"0.9.0\",\"app\":{\"version\":\"0.9.0\",\"nativo_minimo\":\"0.6.0\",\"archivo\":\"app.zip\",\"bytes\":" + zipBueno.length + ",\"sha256\":\"" + "0".repeat(64) + "\"}}";
        String[] r = revisarYEsperar(a, "0.6.0", "0.6.0");
        revisar(r[0].equals("nada") && a.carpetaActual("0.6.0") == null, "una app con la huella cambiada no se instala");

        /* 2. la buena */
        ficha = "{\"version\":\"0.9.0\",\"app\":{\"version\":\"0.9.0\",\"nativo_minimo\":\"0.6.0\",\"archivo\":\"app.zip\",\"bytes\":" + zipBueno.length + ",\"sha256\":\"" + sha(zipBueno) + "\"}}";
        r = revisarYEsperar(a, "0.6.0", "0.6.0");
        File d = a.carpetaActual("0.6.0");
        revisar(r[0].equals("actualizada") && "0.9.0".equals(r[1]), "baja la app 0.9.0 y avisa «se actualizó»");
        revisar(d != null && new File(d, "index.html").isFile(), "la app nueva queda lista en files/app/0.9.0 (y se sirve en vez de la de la APK)");
        revisar(a.carpetaActual("0.9.0") == null, "si la APK ya trae esa versión (o una más nueva), se usa la de la APK");

        /* 3. la app nueva necesita una APK nueva: se avisa el instalador */
        ficha = "{\"version\":\"1.0.0\",\"android\":{\"archivo\":\"Alo.apk\",\"bytes\":1,\"sha256\":\"x\"},\"app\":{\"version\":\"1.0.0\",\"nativo_minimo\":\"1.0.0\",\"archivo\":\"app.zip\",\"bytes\":1,\"sha256\":\"x\"}}";
        r = revisarYEsperar(a, "0.6.0", "0.9.0");
        revisar(r[0].equals("instalador") && r[1].endsWith("Alo.apk"), "si cambió la APK misma, avisa que hay una APK nueva para instalar");

        /* 4. un zip que intenta escribir fuera de su carpeta */
        boolean fallo = false;
        try {
            a.instalar(base + "malo.zip", sha(zipMalo), zipMalo.length, "0.9.5");
        } catch (Exception e) {
            fallo = true;
        }
        revisar(fallo && !new File(raiz, "fuera.txt").exists() && !new File(raiz.getParentFile(), "fuera.txt").exists(), "un zip con ../ no puede escribir fuera de su carpeta");
        revisar(a.carpetaActual("0.6.0") != null && a.carpetaActual("0.6.0").getName().equals("0.9.0"), "después del zip malo sigue la app buena (0.9.0)");
        s.stop(0);
        System.out.println(fallas == 0 ? "\nTODO BIEN" : "\n" + fallas + " FALLAS");
        System.exit(fallas == 0 ? 0 : 1);
    }
}
