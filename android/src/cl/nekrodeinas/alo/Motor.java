package cl.nekrodeinas.alo;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.ServerSocket;
import java.net.InetAddress;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.TimeZone;
import org.json.JSONObject;

/**
 * El Servidor de Aló! adentro del celu (0.9): Aló! ya no necesita el PC.
 *
 * Es el mismo programa del PC (servidor/, en Go), compilado para Android. Se baja una vez de la página de Aló!, se revisa su
 * huella, y corre como un programa aparte cuidado por ServicioAvisos: si se cae, vuelve a partir. Solo contesta a este mismo
 * celu (127.0.0.1): nadie del WiFi puede llegar a él. Los puentes de WhatsApp, Instagram… los baja y actualiza él mismo.
 *
 * Android 10+ no deja ejecutar un archivo bajado, pero sí que el cargador del sistema (linker64) lo abra: así corre.
 */
final class Motor {
    interface Avance {
        void va(long hecho, long total);
    }

    static final int REINICIAR = 7, PUERTO_OCUPADO = 3; // los códigos de salida del servidor (servidor/main.go)
    private static volatile Process proceso;
    private static volatile Thread cuidador;
    private static volatile boolean bajando;
    static volatile long hecho, total;
    static volatile String falla = "";

    static SharedPreferences datos(Context c) {
        return c.getSharedPreferences("motor", Context.MODE_PRIVATE);
    }

    static File raiz(Context c) {
        return new File(c.getFilesDir(), "motor");
    }

    static File programa(Context c) {
        return new File(raiz(c), "AloServidor");
    }

    static File carpetaDatos(Context c) {
        return new File(raiz(c), "datos");
    }

    /** en qué se compiló: "android-arm64" (los celus de los últimos 8 o 9 años) */
    static String plataforma() {
        for (String a : Build.SUPPORTED_ABIS) {
            if (a.equals("arm64-v8a")) return "android-arm64";
            if (a.equals("x86_64")) return "android-amd64";
        }
        return "";
    }

    static boolean encendido(Context c) {
        return datos(c).getBoolean("si", false) && programa(c).isFile();
    }

    static int puerto(Context c) {
        return datos(c).getInt("puerto", 8008);
    }

    static JSONObject estado(Context c) {
        JSONObject j = new JSONObject();
        try {
            j.put("puede", !plataforma().isEmpty()).put("instalado", programa(c).isFile()).put("si", encendido(c)).put("vivo", vivo()).put("puerto", puerto(c)).put("bajando", bajando).put("hecho", hecho).put("total", total).put("falla", falla);
        } catch (Exception e) {
            /* sin datos */
        }
        return j;
    }

    static boolean vivo() {
        Process p = proceso;
        if (p == null) return false;
        try {
            p.exitValue();
            return false;
        } catch (IllegalThreadStateException e) {
            return true;
        }
    }

    /** baja el servidor (una vez) y lo deja listo para partir. Se llama desde un hilo aparte */
    static synchronized void instalar(Context c) throws Exception {
        if (programa(c).isFile()) return;
        bajando = true;
        falla = "";
        hecho = 0;
        try {
            JSONObject ficha = new JSONObject(new String(Actualizador.bajarBytes(Actualizador.DESCARGAS + "version.json?t=" + System.currentTimeMillis(), 1 << 20), StandardCharsets.UTF_8));
            JSONObject s = ficha.getJSONObject("servidor"), a = s.getJSONObject("archivos").optJSONObject(plataforma());
            if (a == null) throw new IOException("todavía no hay Aló! completo para este tipo de celular");
            total = a.optLong("bytes");
            String url = a.optString("url", "");
            if (url.isEmpty()) url = Actualizador.DESCARGAS + a.getString("archivo");
            File tmp = new File(raiz(c), "AloServidor.bajando");
            raiz(c).mkdirs();
            MessageDigest h = MessageDigest.getInstance("SHA-256");
            HttpURLConnection con = Actualizador.abrir(url);
            try (InputStream in = new BufferedInputStream(con.getInputStream()); OutputStream out = new FileOutputStream(tmp)) {
                byte[] b = new byte[65536];
                int k;
                while ((k = in.read(b)) > 0) {
                    if ((hecho += k) > 200L << 20) throw new IOException("muy grande");
                    h.update(b, 0, k);
                    out.write(b, 0, k);
                }
            } finally {
                con.disconnect();
            }
            if (!Actualizador.hex(h.digest()).equalsIgnoreCase(a.getString("sha256"))) {
                tmp.delete();
                throw new IOException("la huella no calza");
            }
            tmp.setExecutable(true, true);
            try (OutputStream v = new FileOutputStream(new File(raiz(c), "AloServidor.version"))) {
                v.write(s.getString("version").getBytes(StandardCharsets.UTF_8));
            }
            if (!tmp.renameTo(programa(c))) throw new IOException("no se pudo guardar");
        } catch (Exception e) {
            falla = String.valueOf(e.getMessage());
            throw e;
        } finally {
            bajando = false;
        }
    }

    /** el más nuevo entre el que se bajó primero y el que él mismo actualizó (servidor/actualizar.go) */
    static File elegir(Context c) {
        File nuevo = new File(carpetaDatos(c), "bin/AloServidor");
        String va = Actualizador.leer(new File(raiz(c), "AloServidor.version")), vn = Actualizador.leer(new File(nuevo.getPath() + ".version"));
        return nuevo.isFile() && vn != null && !vn.isEmpty() && (va == null || Actualizador.mayor(vn.trim(), va.trim())) ? nuevo : programa(c);
    }

    static synchronized void partir(final Context c) {
        if (!encendido(c) || (cuidador != null && cuidador.isAlive())) return;
        cuidador = new Thread(new Runnable() {
            @Override
            public void run() {
                cuidar(c);
            }
        }, "motor");
        cuidador.start();
    }

    static void parar(Context c) {
        datos(c).edit().putBoolean("si", false).apply();
        Process p = proceso;
        if (p != null) p.destroy();
    }

    private static void cuidar(Context c) {
        int caidas = 0;
        while (encendido(c)) {
            File prog = elegir(c);
            long t = System.currentTimeMillis();
            int salida = -1;
            try {
                proceso = lanzar(c, prog);
                salida = proceso.waitFor();
            } catch (Exception e) {
                falla = String.valueOf(e.getMessage());
            }
            proceso = null;
            if (!encendido(c)) return;
            if (salida == REINICIAR) continue; // se actualizó, o llegó la copia del PC
            if (salida == PUERTO_OCUPADO) datos(c).edit().putInt("puerto", libre()).apply();
            if (System.currentTimeMillis() - t > 60000) caidas = 0;
            caidas++;
            /* el que se bajó después no sirvió: se vuelve al de antes */
            if (caidas == 3 && !prog.equals(programa(c))) prog.renameTo(new File(prog.getPath() + ".malo"));
            try {
                Thread.sleep(Math.min(60000, 1000L << Math.min(caidas, 6)));
            } catch (InterruptedException e) {
                return;
            }
        }
    }

    private static int libre() {
        try (ServerSocket s = new ServerSocket(0, 1, InetAddress.getByName("127.0.0.1"))) {
            return s.getLocalPort();
        } catch (IOException e) {
            return 8108;
        }
    }

    private static Process lanzar(Context c, File prog) throws IOException {
        List<String> l = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= 29) l.add("/system/bin/linker64");
        else prog.setExecutable(true, true);
        Collections.addAll(l, prog.getPath(), "-datos", carpetaDatos(c).getPath(), "-puerto", String.valueOf(puerto(c)), "-solo-aqui", "-sin-pausa");
        ProcessBuilder b = new ProcessBuilder(l).directory(raiz(c)).redirectErrorStream(true);
        Map<String, String> e = b.environment();
        e.put("ALO_API", String.valueOf(Build.VERSION.SDK_INT));
        e.put("ALO_SUPERVISADO", "1");
        e.put("HOME", raiz(c).getPath());
        e.put("TMPDIR", c.getCacheDir().getPath());
        e.put("TZ", TimeZone.getDefault().getID());
        final Process p = b.start();
        p.getOutputStream().close();
        /* lo que diga se bota (queda en datos/servidor.log): si nadie lo lee, el programa se tranca */
        new Thread(new Runnable() {
            @Override
            public void run() {
                try (InputStream in = p.getInputStream()) {
                    byte[] x = new byte[4096];
                    while (in.read(x) >= 0) {
                        /* nada */
                    }
                } catch (IOException e) {
                    /* se cerró */
                }
            }
        }, "motor-salida").start();
        return p;
    }

    /** le habla al servidor de este celu con su clave de administración, que está en la carpeta privada de la app */
    static String admin(Context c, String ruta, String cuerpo) {
        try {
            JSONObject cfg = new JSONObject(Actualizador.leer(new File(carpetaDatos(c), "config.json")));
            HttpURLConnection con = (HttpURLConnection) new URL("http://127.0.0.1:" + puerto(c) + "/_alo/admin/" + ruta).openConnection();
            con.setConnectTimeout(4000);
            con.setReadTimeout(20000);
            con.setRequestMethod("POST");
            con.setRequestProperty("X-Alo-Admin", cfg.getString("admin"));
            con.setRequestProperty("Content-Type", "application/json");
            con.setDoOutput(true);
            try (OutputStream o = con.getOutputStream()) {
                o.write(cuerpo.getBytes(StandardCharsets.UTF_8));
            }
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            try (InputStream in = con.getResponseCode() < 400 ? con.getInputStream() : con.getErrorStream()) {
                byte[] x = new byte[8192];
                int k;
                while (in != null && (k = in.read(x)) > 0 && b.size() < 1 << 20) b.write(x, 0, k);
            }
            return new String(b.toByteArray(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return "{\"errcode\":\"ALO_APAGADO\",\"error\":\"El Aló! de este celu todavía no contesta\"}";
        }
    }
}
