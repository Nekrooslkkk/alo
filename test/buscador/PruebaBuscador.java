package cl.nekrodeinas.alo;

import java.util.ArrayList;
import java.util.List;

/** prueba el Buscador de la APK en el PC contra un Servidor de Aló! encendido en el puerto args[0] */
public class PruebaBuscador {
    static int fallas = 0;

    static void revisar(boolean ok, String que) {
        System.out.println((ok ? "OK    " : "FALLA ") + que);
        if (!ok) fallas++;
    }

    static String red(String ip, int prefijo) {
        String[] p = ip.split("\\.");
        byte[] b = new byte[4];
        for (int i = 0; i < 4; i++) b[i] = (byte) Integer.parseInt(p[i]);
        int[] r = Buscador.red(Buscador.numero(b), prefijo);
        return Buscador.texto(r[0] + 1) + "-" + Buscador.texto(r[0] + r[1]);
    }

    public static void main(String[] a) {
        revisar(red("192.168.1.57", 24).equals("192.168.1.1-192.168.1.254"), "red de casa /24: " + red("192.168.1.57", 24));
        revisar(red("192.168.0.200", 23).equals("192.168.0.1-192.168.1.254"), "red /23: " + red("192.168.0.200", 23));
        revisar(red("10.20.30.40", 8).equals("10.20.30.1-10.20.30.254"), "red enorme: solo los vecinos: " + red("10.20.30.40", 8));
        revisar(red("172.20.10.3", 28).equals("172.20.10.1-172.20.10.14"), "internet compartido /28: " + red("172.20.10.3", 28));
        final List<String> l = new ArrayList<String>();
        final int[] redes = {-1};
        long t = System.currentTimeMillis();
        List<String> primero = new ArrayList<String>();
        primero.add("http://127.0.0.1:" + a[0]);
        primero.add("http://127.0.0.1:" + a[1]); // aquí hay otra página que no es Aló!
        primero.add("ftp://malo; rm -rf");
        Buscador.buscar(primero, Integer.parseInt(a[0]), new Buscador.Oyente() {
            @Override
            public synchronized void hallado(String hs, String estado) {
                l.add(hs + " " + estado);
            }

            @Override
            public void fin(int n) {
                redes[0] = n;
            }
        });
        t = System.currentTimeMillis() - t;
        boolean esta = false, otra = false;
        for (String x : l) {
            esta |= x.startsWith("http://127.0.0.1:" + a[0]) && x.contains("\"pide_invitacion\"");
            otra |= x.contains(":" + a[1]);
        }
        revisar(esta, "encuentra el servidor y trae su estado (" + l.size() + " respuestas, " + redes[0] + " redes, " + t + " ms)");
        revisar(!otra, "no confunde otra página web con Aló!");
        revisar(redes[0] >= 0 && t < 19000, "termina a tiempo");
        System.out.println(fallas == 0 ? "\nTODO BIEN" : "\n" + fallas + " FALLAS");
        System.exit(fallas == 0 ? 0 : 1);
    }
}
