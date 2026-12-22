package cl.nekrodeinas.alo;

/* Aló! para Android se actualiza sola: lee descargas/version.json (la "ficha"), y si hay una app más nueva la baja,
   revisa su huella (sha256: si no calza, se bota), la abre en files/app/<versión> y avisa "toca para recargar".
   Si cambió la APK misma (la "cáscara"), avisa que hay una APK nueva para instalar encima. */

import android.content.Context;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

final class Actualizador {
    static final String DESCARGAS = "https://nekrooslkkk.github.io/alo/descargas/";
    final File raiz;
    final String descargas;

    interface Aviso {
        void actualizada(String version);

        void instalador(String url, String version);
    }

    Actualizador(Context c) {
        this(new File(c.getFilesDir(), "app"), DESCARGAS);
    }

    /* para las pruebas (test/prueba_actualizador_apk.sh): otra carpeta y otra página de descargas */
    Actualizador(File raiz, String descargas) {
        this.raiz = raiz;
        this.descargas = descargas;
    }

    /* "0.6.10" > "0.6.9" */
    static boolean mayor(String a, String b) {
        String[] x = a.split("\\."), y = b.split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = i < x.length ? num(x[i]) : 0, q = i < y.length ? num(y[i]) : 0;
            if (p != q) return p > q;
        }
        return false;
    }

    static int num(String s) {
        try {
            return Integer.parseInt(s.replaceAll("[^0-9].*$", ""));
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    /* la carpeta de la app bajada, si es más nueva que la que trae la APK (si no, null) */
    File carpetaActual(String versionApk) {
        String v = leer(new File(raiz, "actual.txt"));
        if (v == null || !v.matches("[0-9.]+") || !mayor(v, versionApk)) return null;
        File d = new File(raiz, v);
        return new File(d, "index.html").isFile() ? d : null;
    }

    void revisar(final String versionApk, final String versionWeb, final Aviso aviso) {
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    JSONObject f = new JSONObject(new String(bajarBytes(descargas + "version.json?t=" + System.currentTimeMillis(), 1 << 20), StandardCharsets.UTF_8));
                    JSONObject app = f.optJSONObject("app");
                    if (app == null) return;
                    String v = app.getString("version");
                    if (!v.matches("[0-9.]+") || !mayor(v, versionWeb)) return;
                    String minimo = app.optString("nativo_minimo", "");
                    if (!minimo.isEmpty() && mayor(minimo, versionApk)) {
                        JSONObject apk = f.optJSONObject("android");
                        if (apk != null) aviso.instalador(direccion(apk), f.optString("version", v));
                        return;
                    }
                    instalar(direccion(app), app.getString("sha256"), app.optLong("bytes", 0), v);
                    aviso.actualizada(v);
                } catch (Exception e) {
                    /* sin internet o ficha rara: se intenta la próxima vez */
                }
            }
        }).start();
    }

    String direccion(JSONObject a) throws Exception {
        String u = a.optString("url", "");
        return u.isEmpty() ? descargas + a.getString("archivo") : u;
    }

    void instalar(String url, String sha, long bytes, String version) throws Exception {
        if (!raiz.isDirectory() && !raiz.mkdirs()) throw new IOException("sin carpeta");
        File zip = new File(raiz, "app-" + version + ".zip");
        MessageDigest h = MessageDigest.getInstance("SHA-256");
        HttpURLConnection c = abrir(url);
        long n = 0;
        try (InputStream in = new BufferedInputStream(c.getInputStream()); OutputStream out = new FileOutputStream(zip)) {
            byte[] buf = new byte[65536];
            int k;
            while ((k = in.read(buf)) > 0) {
                n += k;
                if (n > 200L << 20) throw new IOException("demasiado grande");
                h.update(buf, 0, k);
                out.write(buf, 0, k);
            }
        } finally {
            c.disconnect();
        }
        if ((bytes > 0 && n != bytes) || !hex(h.digest()).equalsIgnoreCase(sha)) {
            zip.delete();
            throw new IOException("la huella no calza");
        }
        File tmp = new File(raiz, version + ".abriendo"), dest = new File(raiz, version);
        borrar(tmp);
        try {
            descomprimir(zip, tmp);
        } finally {
            zip.delete();
        }
        if (!new File(tmp, "index.html").isFile()) {
            borrar(tmp);
            throw new IOException("sin index.html");
        }
        borrar(dest);
        if (!tmp.renameTo(dest)) throw new IOException("no se pudo dejar lista");
        File act = new File(raiz, "actual.txt"), actTmp = new File(raiz, "actual.txt.tmp");
        try (OutputStream o = new FileOutputStream(actTmp)) {
            o.write(version.getBytes(StandardCharsets.UTF_8));
        }
        if (!actTmp.renameTo(act)) throw new IOException("no se pudo marcar");
        File[] viejas = raiz.listFiles();
        if (viejas != null) for (File d : viejas) if (d.isDirectory() && !d.getName().equals(version)) borrar(d);
    }

    /* abre el zip sin dejar que nada se escape de la carpeta */
    static void descomprimir(File zip, File dest) throws IOException {
        String base = dest.getCanonicalPath() + File.separator;
        long total = 0;
        try (ZipInputStream z = new ZipInputStream(new BufferedInputStream(new FileInputStream(zip)))) {
            ZipEntry e;
            byte[] buf = new byte[65536];
            while ((e = z.getNextEntry()) != null) {
                File f = new File(dest, e.getName());
                if (!f.getCanonicalPath().startsWith(base)) throw new IOException("ruta peligrosa: " + e.getName());
                if (e.isDirectory()) {
                    f.mkdirs();
                    continue;
                }
                File p = f.getParentFile();
                if (p != null) p.mkdirs();
                try (OutputStream o = new FileOutputStream(f)) {
                    int k;
                    while ((k = z.read(buf)) > 0) {
                        total += k;
                        if (total > 200L << 20) throw new IOException("demasiado grande");
                        o.write(buf, 0, k);
                    }
                }
            }
        }
    }

    static HttpURLConnection abrir(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(20000);
        c.setReadTimeout(60000);
        c.setRequestProperty("Cache-Control", "no-cache");
        if (c.getResponseCode() != 200) {
            c.disconnect();
            throw new IOException("contestó " + c.getResponseCode());
        }
        return c;
    }

    static byte[] bajarBytes(String url, int max) throws IOException {
        HttpURLConnection c = abrir(url);
        try (InputStream in = c.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int k;
            while ((k = in.read(buf)) > 0) {
                out.write(buf, 0, k);
                if (out.size() > max) throw new IOException("demasiado grande");
            }
            return out.toByteArray();
        } finally {
            c.disconnect();
        }
    }

    static String hex(byte[] b) {
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format("%02x", x));
        return s.toString();
    }

    static String leer(File f) {
        try (InputStream in = new FileInputStream(f)) {
            byte[] b = new byte[64 << 10];
            int n = 0, k;
            while (n < b.length && (k = in.read(b, n, b.length - n)) > 0) n += k;
            return n > 0 ? new String(b, 0, n, StandardCharsets.UTF_8).trim() : null;
        } catch (IOException e) {
            return null;
        }
    }

    static void borrar(File f) {
        if (f.isDirectory()) {
            File[] l = f.listFiles();
            if (l != null) for (File x : l) borrar(x);
        }
        f.delete();
    }
}
