package cl.nekrodeinas.alo;

import android.annotation.TargetApi;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.os.Build;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.security.MessageDigest;

/**
 * La APK se actualiza sola (0.8). La baja en segundo plano, revisa su huella y la deja lista.
 *   - Android 12 o más nuevo: una app se puede actualizar a sí misma sin preguntar (USER_ACTION_NOT_REQUIRED). Se instala
 *     cuando sales de Aló!, así no te corta nada: la próxima vez que la abres ya es la nueva.
 *   - Android 11 o más viejo (o si el celu igual quiere preguntar): sale el botón «Actualizar» y es un solo toque.
 * Android comprueba siempre que venga firmada por los mismos: una APK ajena no entra.
 */
final class InstaladorApk {
    interface Aviso {
        /** ¿Aló! está a la vista? Desde atrás Android no deja abrir su ventana de «¿Actualizar?» */
        boolean aLaVista();

        /** lista para instalar. sola = no hace falta tocar nada */
        void lista(String version, boolean sola);

        void falla(String porque);
    }

    private static final String ACCION = "cl.nekrodeinas.alo.INSTALADA";
    private final Activity act;
    private final Aviso aviso;
    private volatile File apk;
    private volatile String version = "";
    private volatile boolean bajando, instalando, pregunta; // pregunta: este celu quiso preguntar igual
    private BroadcastReceiver oyente;

    InstaladorApk(Activity act, Aviso aviso) {
        this.act = act;
        this.aviso = aviso;
    }

    boolean sola() {
        return Build.VERSION.SDK_INT >= 31 && !pregunta && permitida(act);
    }

    /** Android solo deja que Aló! se actualice sola si la persona le dio una vez el permiso «instalar apps desconocidas» */
    static boolean permitida(Context c) {
        return Build.VERSION.SDK_INT < 26 || c.getPackageManager().canRequestPackageInstalls();
    }

    boolean hayLista() {
        return apk != null && !instalando;
    }

    void bajar(final String url, final String sha, final String v) {
        if (bajando || !url.startsWith("https://") || !sha.matches("[0-9a-fA-F]{64}")) return;
        if (apk != null && version.equals(v)) {
            aviso.lista(v, sola());
            return;
        }
        bajando = true;
        new Thread(new Runnable() {
            @Override
            public void run() {
                File f = new File(act.getCacheDir(), "alo-nueva.apk");
                try {
                    MessageDigest h = MessageDigest.getInstance("SHA-256");
                    HttpURLConnection c = Actualizador.abrir(url);
                    try (InputStream in = new BufferedInputStream(c.getInputStream()); OutputStream out = new FileOutputStream(f)) {
                        byte[] b = new byte[65536];
                        long n = 0;
                        int k;
                        while ((k = in.read(b)) > 0) {
                            if ((n += k) > 100L << 20) throw new IOException("muy grande");
                            h.update(b, 0, k);
                            out.write(b, 0, k);
                        }
                    } finally {
                        c.disconnect();
                    }
                    if (!Actualizador.hex(h.digest()).equalsIgnoreCase(sha)) throw new IOException("la huella no calza");
                    version = v;
                    apk = f;
                    aviso.lista(v, sola());
                } catch (Exception e) {
                    f.delete();
                    aviso.falla(String.valueOf(e.getMessage()));
                } finally {
                    bajando = false;
                }
            }
        }, "bajar-apk").start();
    }

    /** instala la que está lista. Si Android quiere preguntar, abre su ventana */
    void instalar() {
        final File f = apk;
        if (f == null || instalando) return;
        instalando = true;
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    PackageInstaller pi = act.getPackageManager().getPackageInstaller();
                    /* las que quedaron a medias (dijiste que no, o se cortó): si se juntan muchas, Android no deja crear más */
                    for (PackageInstaller.SessionInfo v : pi.getMySessions()) {
                        try {
                            pi.abandonSession(v.getSessionId());
                        } catch (Exception x) {
                            /* ya no estaba */
                        }
                    }
                    PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                    p.setAppPackageName(act.getPackageName());
                    p.setSize(f.length());
                    if (Build.VERSION.SDK_INT >= 31) sinPreguntar(p);
                    int id = pi.createSession(p);
                    PackageInstaller.Session s = pi.openSession(id);
                    try (InputStream in = new FileInputStream(f); OutputStream out = s.openWrite("alo", 0, f.length())) {
                        byte[] b = new byte[65536];
                        int k;
                        while ((k = in.read(b)) > 0) out.write(b, 0, k);
                        s.fsync(out);
                    }
                    oir();
                    int banderas = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                    Intent i = new Intent(ACCION).setPackage(act.getPackageName());
                    s.commit(PendingIntent.getBroadcast(act, id, i, banderas).getIntentSender());
                    s.close();
                } catch (Exception e) {
                    instalando = false;
                    aviso.falla(String.valueOf(e.getMessage()));
                }
            }
        }, "instalar-apk").start();
    }

    @TargetApi(31)
    private static void sinPreguntar(PackageInstaller.SessionParams p) {
        p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
    }

    private synchronized void oir() {
        if (oyente != null) return;
        oyente = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent i) {
                int e = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                if (e == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    Intent ventana = i.getParcelableExtra(Intent.EXTRA_INTENT);
                    instalando = false;
                    pregunta = true;
                    if (!aviso.aLaVista()) aviso.lista(version, false); // al volver a Aló! está el botón «Actualizar»
                    else if (ventana != null) {
                        try {
                            act.startActivity(ventana.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                        } catch (Exception x) {
                            aviso.falla(String.valueOf(x.getMessage()));
                        }
                    }
                } else if (e != PackageInstaller.STATUS_SUCCESS) {
                    instalando = false;
                    if (e != PackageInstaller.STATUS_FAILURE_ABORTED) aviso.falla(String.valueOf(i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)));
                }
            }
        };
        IntentFilter f = new IntentFilter(ACCION);
        if (Build.VERSION.SDK_INT >= 33) act.registerReceiver(oyente, f, Context.RECEIVER_NOT_EXPORTED);
        else act.registerReceiver(oyente, f);
    }

    void soltar() {
        if (oyente != null) {
            try {
                act.unregisterReceiver(oyente);
            } catch (Exception e) {
                /* ya estaba suelto */
            }
            oyente = null;
        }
    }
}
