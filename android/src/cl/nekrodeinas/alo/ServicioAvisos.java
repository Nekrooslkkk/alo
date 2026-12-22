package cl.nekrodeinas.alo;

import android.annotation.TargetApi;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.os.Build;
import android.os.IBinder;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Los avisos con Aló! cerrado (0.8.1). Android solo deja una conexión abierta a un servicio que se ve: por eso queda una línea
 * chica, sin sonido, que dice «Aló! está atento». Es el precio de no pasar por Google. Se apaga en Opciones ▸ Avisos.
 */
public class ServicioAvisos extends Service {
    static final String CANAL_FIJO = "atento", CANAL_MENSAJES = "mensajes", CANAL_LLAMADAS = "llamadas";
    static volatile boolean aLaVista; // Aló! está abierto adelante: avisa la app misma
    private Avisos avisos;
    private ConnectivityManager.NetworkCallback red;
    private final Map<String, List<String>> porChat = new LinkedHashMap<>();

    static SharedPreferences datos(Context c) {
        return c.getSharedPreferences("avisos", MODE_PRIVATE);
    }

    static boolean encendidos(Context c) {
        return datos(c).getBoolean("si", false) && !datos(c).getString("token", "").isEmpty();
    }

    static void partir(Context c) {
        if (!encendidos(c)) return;
        Intent i = new Intent(c, ServicioAvisos.class);
        try {
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i);
            else c.startService(i);
        } catch (Exception e) {
            /* Android no dejó partir desde atrás: parte al abrir Aló! */
        }
    }

    /** al encender el celu y después de actualizarse, sigue atento */
    public static class AlEncender extends BroadcastReceiver {
        @Override
        public void onReceive(Context c, Intent i) {
            partir(c);
        }
    }

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        canales(this);
        Notification n = fijo();
        if (Build.VERSION.SDK_INT >= 34) adelante(n);
        else startForeground(1, n);
        escucharRed();
    }

    @TargetApi(34)
    private void adelante(Notification n) {
        startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_REMOTE_MESSAGING);
    }

    @Override
    public int onStartCommand(Intent i, int banderas, int id) {
        if (!encendidos(this)) {
            stopSelf();
            return START_NOT_STICKY;
        }
        conectar();
        return START_STICKY;
    }

    private synchronized void conectar() {
        if (avisos != null) avisos.parar();
        final SharedPreferences d = datos(this);
        List<String> otras = new ArrayList<>();
        try {
            JSONArray l = new JSONArray(d.getString("direcciones", "[]"));
            for (int k = 0; k < l.length(); k++) otras.add(l.getString(k));
        } catch (Exception e) {
            /* sin otras direcciones */
        }
        final Avisos a = avisos = new Avisos(d.getString("hs", ""), d.getString("token", ""), d.getString("dispositivo", ""), otras, d.getLong("pos", 0), new Avisos.Salida() {
            @Override
            public void avisar(JSONObject x) {
                if (!aLaVista) mostrar(x);
            }

            @Override
            public void guardar(long pos, String hs) {
                d.edit().putLong("pos", pos).putString("hs", hs).apply();
            }

            @Override
            public void cerrada() {
                d.edit().clear().apply();
                stopSelf();
            }
        });
        new Thread(new Runnable() {
            @Override
            public void run() {
                a.andar();
            }
        }, "avisos").start();
    }

    private void escucharRed() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
        if (cm == null || Build.VERSION.SDK_INT < 24) return;
        red = new ConnectivityManager.NetworkCallback() {
            @Override
            public void onAvailable(Network n) {
                Avisos a = avisos;
                if (a != null) a.cambioLaRed();
            }
        };
        try {
            cm.registerDefaultNetworkCallback(red);
        } catch (Exception e) {
            red = null;
        }
    }

    @Override
    public void onDestroy() {
        if (avisos != null) avisos.parar();
        ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
        if (red != null && cm != null) cm.unregisterNetworkCallback(red);
        super.onDestroy();
    }

    /* ---------- lo que se ve ---------- */
    static void canales(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE);
        NotificationChannel f = new NotificationChannel(CANAL_FIJO, "Aló! está atento", NotificationManager.IMPORTANCE_MIN);
        f.setShowBadge(false);
        nm.createNotificationChannel(f);
        nm.createNotificationChannel(new NotificationChannel(CANAL_MENSAJES, "Mensajes", NotificationManager.IMPORTANCE_HIGH));
        NotificationChannel l = new NotificationChannel(CANAL_LLAMADAS, "Llamadas", NotificationManager.IMPORTANCE_HIGH);
        l.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build());
        l.enableVibration(true);
        nm.createNotificationChannel(l);
    }

    private Notification.Builder armar(String canal) {
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, canal) : new Notification.Builder(this);
        return b.setSmallIcon(R.drawable.aviso).setColor(0xFFC8182A);
    }

    private PendingIntent abrir(String sala, int codigo) {
        Intent i = new Intent(this, MainActivity.class).setAction("cl.nekrodeinas.alo.CHAT." + sala).putExtra("sala", sala).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(this, codigo, i, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
    }

    private Notification fijo() {
        return armar(CANAL_FIJO).setContentTitle("Aló! está atento").setContentText("Conectado a tu servidor, sin pasar por Google.").setContentIntent(abrir("", 1)).setOngoing(true).setShowWhen(false).build();
    }

    private void mostrar(JSONObject x) {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        String sala = x.optString("sala"), titulo = x.optString("titulo", "Aló!"), quien = x.optString("quien"), texto = x.optString("texto");
        boolean llamada = x.optBoolean("llamada"), oculto = datos(this).getBoolean("oculto", false);
        int id = oculto ? 2 : 100 + (sala.hashCode() & 0xffffff);
        Notification.Builder b = armar(llamada ? CANAL_LLAMADAS : CANAL_MENSAJES);
        if (oculto) { // con candado, el aviso no cuenta quién ni qué
            b.setContentTitle("Aló!").setContentText(llamada ? "Te están llamando" : "Tienes mensajes nuevos").setContentIntent(abrir("", 2));
        } else {
            List<String> l = porChat.get(sala);
            boolean sigue = false; // si ya lo tocaste o lo barriste, parte de cero
            for (android.service.notification.StatusBarNotification n : nm.getActiveNotifications()) if (n.getId() == id) sigue = true;
            if (l == null || !sigue) porChat.put(sala, l = new ArrayList<>());
            l.add(quien.isEmpty() ? texto : quien + ": " + texto);
            while (l.size() > 6) l.remove(0);
            StringBuilder t = new StringBuilder();
            for (String s : l) t.append(t.length() > 0 ? "\n" : "").append(s);
            b.setContentTitle(titulo).setContentText(l.get(l.size() - 1)).setSubText(red(x.optString("red"))).setContentIntent(abrir(sala, id)).setStyle(new Notification.BigTextStyle().bigText(t));
        }
        b.setWhen(x.optLong("t", System.currentTimeMillis())).setShowWhen(true).setAutoCancel(true).setCategory(llamada ? Notification.CATEGORY_CALL : Notification.CATEGORY_MESSAGE).setVisibility(Notification.VISIBILITY_PRIVATE);
        if (llamada && Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(45000);
        if (Build.VERSION.SDK_INT < 26) b.setDefaults(Notification.DEFAULT_ALL).setPriority(Notification.PRIORITY_HIGH);
        nm.notify(id, b.build());
    }

    static String red(String r) {
        switch (r) {
            case "wa": return "WhatsApp";
            case "ig": return "Instagram";
            case "fb": return "Messenger";
            case "tg": return "Telegram";
            default: return "Aló!";
        }
    }

    /** abriste Aló!: lo pendiente ya lo estás viendo */
    static void limpiar(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE);
        for (android.service.notification.StatusBarNotification n : nm.getActiveNotifications()) if (n.getId() != 1) nm.cancel(n.getId());
    }
}
