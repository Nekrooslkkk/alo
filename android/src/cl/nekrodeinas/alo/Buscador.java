package cl.nekrodeinas.alo;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.Socket;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Enumeration;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * Encuentra el Servidor de Aló! en el WiFi, para que nadie tenga que escribir direcciones (0.7.7).
 * Le toca la puerta (puerto 8008) a cada equipo de la red a la vez y, al que contesta, le pregunta si es Aló!
 * (GET /_alo/estado). Son unos 2 segundos en una red de casa. No usa nada de Android: se prueba en el PC con
 * test/prueba_buscador.sh.
 */
final class Buscador {
    static final int PUERTO = 8008;
    private static final int HILOS = 64, TOPE_EQUIPOS = 1024;

    interface Oyente {
        /** hs = "http://192.168.1.5:8008"; estado = el JSON que contestó */
        void hallado(String hs, String estado);

        /** redes = en cuántas redes de casa se buscó (0: el celu no está en ningún WiFi) */
        void fin(int redes);
    }

    private Buscador() {}

    /** bloquea hasta terminar: se llama desde un hilo aparte. primero = las direcciones que ya se conocían */
    static void buscar(List<String> primero, final int puerto, final Oyente o) {
        Set<String> metas = new LinkedHashSet<String>();
        for (String p : primero) if (p != null && p.matches("https?://[A-Za-z0-9.:\\-]+/?")) metas.add(p.replaceAll("/+$", ""));
        List<int[]> redes = redes();
        for (int[] r : redes) for (int i = 1; i <= r[1]; i++) metas.add("http://" + texto(r[0] + i) + ":" + puerto);
        ExecutorService ex = Executors.newFixedThreadPool(HILOS);
        for (final String hs : metas) {
            ex.execute(new Runnable() {
                @Override
                public void run() {
                    String e = preguntar(hs);
                    if (e != null) o.hallado(hs, e);
                }
            });
        }
        ex.shutdown();
        try {
            ex.awaitTermination(18, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        ex.shutdownNow();
        o.fin(redes.size());
    }

    /** las redes de casa de este equipo: {base, cuántos equipos}. También sirve si el celu le comparte internet al PC */
    static List<int[]> redes() {
        List<int[]> l = new ArrayList<int[]>();
        try {
            Enumeration<NetworkInterface> n = NetworkInterface.getNetworkInterfaces();
            while (n != null && n.hasMoreElements()) {
                NetworkInterface i = n.nextElement();
                if (!i.isUp() || i.isLoopback()) continue;
                for (InterfaceAddress a : i.getInterfaceAddresses()) {
                    InetAddress ip = a.getAddress();
                    if (!(ip instanceof Inet4Address) || !ip.isSiteLocalAddress()) continue;
                    int[] r = red(numero(ip.getAddress()), a.getNetworkPrefixLength());
                    boolean ya = false;
                    for (int[] x : l) if (x[0] == r[0]) ya = true;
                    if (!ya) l.add(r);
                }
            }
        } catch (Exception e) {
            /* sin permiso o sin red: no hay dónde buscar */
        }
        return l;
    }

    /** la red de una IP; si es muy grande (una empresa), solo los 254 vecinos más cercanos */
    static int[] red(int ip, int prefijo) {
        if (prefijo < 22 || prefijo > 30) prefijo = 24;
        int mascara = -1 << (32 - prefijo), cuantos = Math.min(~mascara - 1, TOPE_EQUIPOS);
        return new int[] {ip & mascara, cuantos};
    }

    static int numero(byte[] b) {
        return (b[0] & 255) << 24 | (b[1] & 255) << 16 | (b[2] & 255) << 8 | (b[3] & 255);
    }

    static String texto(int ip) {
        return (ip >>> 24) + "." + (ip >>> 16 & 255) + "." + (ip >>> 8 & 255) + "." + (ip & 255);
    }

    /** null si ahí no hay un Aló!. Las direcciones https (desde afuera) las prueba la app sola */
    static String preguntar(String hs) {
        if (!hs.startsWith("http://")) return null;
        Socket s = new Socket();
        try {
            URI u = URI.create(hs);
            int p = u.getPort() > 0 ? u.getPort() : 80;
            s.connect(new InetSocketAddress(u.getHost(), p), 700);
            s.setSoTimeout(2500);
            OutputStream out = s.getOutputStream();
            out.write(("GET /_alo/estado HTTP/1.0\r\nHost: " + u.getHost() + ":" + p + "\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
            out.flush();
            InputStream in = s.getInputStream();
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] t = new byte[4096];
            int n;
            while (b.size() < 65536 && (n = in.read(t)) > 0) b.write(t, 0, n);
            String r = new String(b.toByteArray(), StandardCharsets.UTF_8);
            int c = r.indexOf("\r\n\r\n");
            if (c < 0) return null;
            String cuerpo = r.substring(c + 4).trim();
            boolean alo = cuerpo.startsWith("{") && (cuerpo.contains("\"pide_invitacion\"") || cuerpo.contains("\"ALO_ENCENDIENDO\""));
            return alo ? cuerpo : null;
        } catch (Exception e) {
            return null;
        } finally {
            try {
                s.close();
            } catch (Exception e) {
                /* ya estaba cerrado */
            }
        }
    }
}
