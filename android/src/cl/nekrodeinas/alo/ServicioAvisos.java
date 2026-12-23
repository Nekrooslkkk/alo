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
    static final String CANAL_FIJO = "atento", CANAL_MENSAJES = "mensajes2", CANAL_ZUMBIDO = "zumbido", CANAL_LLAMADAS = "llamadas";
    static final long[] TIEMBLA = {0, 90, 60, 90, 60, 90, 60, 220, 90, 90, 60, 90, 60, 320};
    static volatile boolean aLaVista; // Aló! está abierto adelante: avisa la app misma
    private Avisos avisos;
    private ConnectivityManager.NetworkCallback red;
    private final Map<String, Chat> porChat = new LinkedHashMap<>();

    static SharedPreferences datos(Context c) {
        return c.getSharedPreferences("avisos", MODE_PRIVATE);
    }

    static boolean encendidos(Context c) {
        return datos(c).getBoolean("si", false) && !datos(c).getString("token", "").isEmpty();
    }

    static void partir(Context c) {
        if (!encendidos(c) && !Motor.encendido(c)) return;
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
        String accion = i == null ? null : i.getAction();
        if (RESPONDER.equals(accion) || LEIDO.equals(accion)) {
            desdeElAviso(i);
            return START_STICKY;
        }
        if (!encendidos(this) && !Motor.encendido(this)) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (Motor.encendido(this)) {
            Motor.partir(this);
            despierto(true);
        } else despierto(false);
        if (encendidos(this)) conectar();
        else if (avisos != null) avisos.parar();
        ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(1, fijo());
        return START_STICKY;
    }

    /* con el servidor adentro del celu, el procesador no se puede dormir del todo: WhatsApp cierra la conexión que no contesta */
    private android.os.PowerManager.WakeLock desvelo;

    private void despierto(boolean si) {
        if (si && desvelo == null) {
            desvelo = ((android.os.PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(android.os.PowerManager.PARTIAL_WAKE_LOCK, "alo:motor");
            desvelo.setReferenceCounted(false);
            desvelo.acquire();
        } else if (!si && desvelo != null) {
            desvelo.release();
            desvelo = null;
        }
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
                if (!Motor.encendido(ServicioAvisos.this)) stopSelf();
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
        despierto(false);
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
        /* la vibración de un canal no se puede cambiar después de creado: por eso es uno nuevo, y el de antes se va (0.9.10) */
        nm.deleteNotificationChannel("mensajes");
        NotificationChannel m = new NotificationChannel(CANAL_MENSAJES, "Mensajes", NotificationManager.IMPORTANCE_HIGH);
        m.enableVibration(true);
        nm.createNotificationChannel(m);
        NotificationChannel z = new NotificationChannel(CANAL_ZUMBIDO, "Zumbidos", NotificationManager.IMPORTANCE_HIGH);
        z.enableVibration(true);
        z.setVibrationPattern(TIEMBLA);
        nm.createNotificationChannel(z);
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
        boolean aqui = Motor.encendido(this);
        return armar(CANAL_FIJO).setContentTitle(aqui ? "Aló! vive en este celu" : "Aló! está atento").setContentText(aqui ? "Tus apps están conectadas aquí mismo, sin el PC." : "Conectado a tu servidor, sin pasar por Google.").setContentIntent(abrir("", 1)).setOngoing(true).setShowWhen(false).build();
    }

    /* ---------- cada chat, un aviso: el logo de su app a la izquierda, después de quién es, y se contesta ahí mismo ---------- */
    static final String RESPONDER = "cl.nekrodeinas.alo.RESPONDER", LEIDO = "cl.nekrodeinas.alo.LEIDO", TEXTO = "texto";

    private static final class Linea {
        final String quien, texto;
        final long t;

        Linea(String quien, String texto, long t) {
            this.quien = quien;
            this.texto = texto;
            this.t = t;
        }
    }

    private static final class Chat {
        String sala, red, titulo, ultimo;
        boolean grupo;
        final List<Linea> lineas = new ArrayList<>();
    }

    static int idDe(String sala) {
        return 100 + (sala.hashCode() & 0xffffff);
    }

    private void mostrar(JSONObject x) {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        String sala = x.optString("sala");
        boolean llamada = x.optBoolean("llamada"), zumbido = x.optBoolean("zumbido");
        long t = x.optLong("t", System.currentTimeMillis());
        if (datos(this).getBoolean("oculto", false)) { // con candado, el aviso no cuenta quién ni qué
            nm.notify(2, terminar(armar(llamada ? CANAL_LLAMADAS : zumbido ? CANAL_ZUMBIDO : CANAL_MENSAJES).setContentTitle("Aló!").setContentText(llamada ? "Te están llamando" : zumbido ? "¡Zumbido!" : "Tienes mensajes nuevos").setContentIntent(abrir("", 2)), llamada, t));
            return;
        }
        int id = idDe(sala);
        Chat ch;
        synchronized (porChat) {
            ch = porChat.get(sala);
            boolean sigue = false; // si ya lo tocaste o lo barriste, parte de cero
            for (android.service.notification.StatusBarNotification n : nm.getActiveNotifications()) if (n.getId() == id) sigue = true;
            if (ch == null || !sigue) porChat.put(sala, ch = new Chat());
            ch.sala = sala;
            ch.red = x.optString("red");
            ch.titulo = x.optString("titulo", "Aló!");
            ch.grupo = x.optBoolean("grupo");
            ch.ultimo = x.optString("ev");
            ch.lineas.add(new Linea(x.optString("quien"), x.optString("texto"), t));
            while (ch.lineas.size() > 7) ch.lineas.remove(0);
        }
        if (zumbido) nm.cancel(id); // si ya había un aviso de este chat, que igual tiemble
        nm.notify(id, armarChat(ch, llamada, zumbido, t));
    }

    private Notification armarChat(Chat ch, boolean llamada, boolean zumbido, long t) {
        int id = idDe(ch.sala);
        Notification.Builder b = armar(llamada ? CANAL_LLAMADAS : zumbido ? CANAL_ZUMBIDO : CANAL_MENSAJES).setSmallIcon(iconoChico(ch.red)).setColor(color(ch.red)).setContentTitle(ch.titulo).setSubText(red(ch.red)).setContentIntent(abrir(ch.sala, id));
        Linea u = ch.lineas.get(ch.lineas.size() - 1);
        b.setContentText(u.quien.isEmpty() ? u.texto : u.quien + ": " + u.texto);
        if (Build.VERSION.SDK_INT >= 28) estiloChat(b, ch);
        else {
            StringBuilder s = new StringBuilder();
            for (Linea l : ch.lineas) s.append(s.length() > 0 ? "\n" : "").append(l.quien.isEmpty() ? "" : l.quien + ": ").append(l.texto);
            b.setStyle(new Notification.BigTextStyle().bigText(s)).setLargeIcon(android.graphics.BitmapFactory.decodeResource(getResources(), logo(ch.red)));
        }
        if (zumbido && Build.VERSION.SDK_INT < 26) b.setVibrate(TIEMBLA);
        if (!llamada && Build.VERSION.SDK_INT >= 24) {
            android.app.RemoteInput r = new android.app.RemoteInput.Builder(TEXTO).setLabel("Responder por " + red(ch.red)).build();
            b.addAction(new Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this, R.drawable.aviso), "Responder", accion(RESPONDER, ch, id)).addRemoteInput(r).setAllowGeneratedReplies(true).build());
            b.addAction(new Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this, R.drawable.aviso), "Leído", accion(LEIDO, ch, id)).build());
        }
        return terminar(b, llamada, t);
    }

    private PendingIntent accion(String que, Chat ch, int id) {
        Intent i = new Intent(this, ServicioAvisos.class).setAction(que).putExtra("sala", ch.sala).putExtra("ev", ch.ultimo).setData(android.net.Uri.parse("alo:" + que + "/" + id));
        /* responder necesita que Android le escriba el texto adentro: por eso ese se puede cambiar (y solo lo abre esta app) */
        return PendingIntent.getService(this, id, i, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? (RESPONDER.equals(que) ? PendingIntent.FLAG_MUTABLE : PendingIntent.FLAG_IMMUTABLE) : 0));
    }

    /* el aviso «de conversación» de Android: el logo grande de la app a la izquierda y el nombre del chat al lado */
    @TargetApi(28)
    private void estiloChat(Notification.Builder b, Chat ch) {
        android.graphics.drawable.Icon logo = android.graphics.drawable.Icon.createWithResource(this, logo(ch.red));
        Notification.MessagingStyle m = new Notification.MessagingStyle(new android.app.Person.Builder().setName("Tú").build());
        for (Linea l : ch.lineas) {
            android.app.Person p = "\u0000".equals(l.quien) ? null : new android.app.Person.Builder().setName(ch.grupo && !l.quien.isEmpty() ? l.quien : ch.titulo).setIcon(logo).setKey(ch.sala + "/" + l.quien).build();
            m.addMessage(l.texto, l.t, p);
        }
        if (ch.grupo) m.setConversationTitle(ch.titulo).setGroupConversation(true);
        b.setStyle(m);
        if (Build.VERSION.SDK_INT >= 30) {
            /* sin un acceso directo, Android 11+ no lo trata como conversación y no muestra el logo grande */
            android.content.pm.ShortcutManager sm = (android.content.pm.ShortcutManager) getSystemService(SHORTCUT_SERVICE);
            try {
                String clave = "chat:" + ch.sala;
                Intent i = new Intent(this, MainActivity.class).setAction("cl.nekrodeinas.alo.CHAT." + ch.sala).putExtra("sala", ch.sala);
                android.app.Person p = new android.app.Person.Builder().setName(ch.titulo).setIcon(logo).setKey(ch.sala).build();
                sm.pushDynamicShortcut(new android.content.pm.ShortcutInfo.Builder(this, clave).setShortLabel(ch.titulo.isEmpty() ? "Chat" : ch.titulo).setLongLived(true).setIcon(logo).setPerson(p).setIntent(i).build());
                b.setShortcutId(clave).setLocusId(new android.content.LocusId(clave));
            } catch (Exception e) {
                /* muchos accesos directos: queda el aviso simple */
            }
        }
    }

    private Notification terminar(Notification.Builder b, boolean llamada, long t) {
        b.setWhen(t).setShowWhen(true).setAutoCancel(true).setCategory(llamada ? Notification.CATEGORY_CALL : Notification.CATEGORY_MESSAGE).setVisibility(Notification.VISIBILITY_PRIVATE);
        if (llamada && Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(45000);
        if (Build.VERSION.SDK_INT < 26) b.setDefaults(Notification.DEFAULT_ALL).setPriority(Notification.PRIORITY_HIGH);
        return b.build();
    }

    /* contestaste o tocaste «Leído» en el aviso: sale sin abrir Aló! */
    private void desdeElAviso(final Intent i) {
        final String sala = i.getStringExtra("sala"), ev = i.getStringExtra("ev");
        android.os.Bundle r = android.app.RemoteInput.getResultsFromIntent(i);
        final CharSequence texto = r == null ? null : r.getCharSequence(TEXTO);
        final NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        final int id = idDe(String.valueOf(sala));
        new Thread(new Runnable() {
            @Override
            public void run() {
                SharedPreferences d = datos(ServicioAvisos.this);
                String base = "/_matrix/client/v3/rooms/" + android.net.Uri.encode(sala), hs = d.getString("hs", ""), tok = d.getString("token", "");
                boolean bien = true;
                if (texto != null && texto.toString().trim().length() > 0) {
                    try {
                        String cuerpo = new JSONObject().put("msgtype", "m.text").put("body", texto.toString().trim()).toString();
                        Avisos.mandar(hs, tok, "PUT", base + "/send/m.room.message/aviso" + System.currentTimeMillis(), cuerpo);
                    } catch (Exception e) {
                        bien = false;
                    }
                }
                try {
                    if (bien && ev != null && !ev.isEmpty()) Avisos.mandar(hs, tok, "POST", base + "/receipt/m.read/" + android.net.Uri.encode(ev), "{}");
                } catch (Exception e) {
                    /* se marcará al abrirlo */
                }
                if (texto == null || bien && Build.VERSION.SDK_INT < 28) {
                    nm.cancel(id);
                    return;
                }
                Chat ch;
                synchronized (porChat) {
                    ch = porChat.get(sala);
                    if (ch == null) {
                        nm.cancel(id);
                        return;
                    }
                    ch.lineas.add(new Linea(bien ? "\u0000" : "", bien ? texto.toString() : "⚠ No se pudo mandar: " + texto, System.currentTimeMillis()));
                }
                /* se ve tu respuesta un momento, y el aviso se va solo */
                Notification.Builder b = Notification.Builder.recoverBuilder(ServicioAvisos.this, armarChat(ch, false, false, System.currentTimeMillis())).setOnlyAlertOnce(true);
                if (bien && Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(4000);
                nm.notify(id, b.build());
            }
        }, "responder").start();
    }

    static int iconoChico(String r) {
        switch (r) {
            case "wa": return R.drawable.chico_wa;
            case "ig": return R.drawable.chico_ig;
            case "fb": return R.drawable.chico_fb;
            case "tg": return R.drawable.chico_tg;
            case "mail": return R.drawable.chico_mail;
            default: return R.drawable.aviso;
        }
    }

    static int logo(String r) {
        switch (r) {
            case "wa": return R.drawable.logo_wa;
            case "ig": return R.drawable.logo_ig;
            case "fb": return R.drawable.logo_fb;
            case "tg": return R.drawable.logo_tg;
            case "mail": return R.drawable.logo_mail;
            default: return R.drawable.logo_alo;
        }
    }

    static int color(String r) {
        switch (r) {
            case "wa": return 0xFF1FA855;
            case "ig": return 0xFFC13584;
            case "fb": return 0xFF1877F2;
            case "tg": return 0xFF2AABEE;
            case "mail": return 0xFFE0A030;
            default: return 0xFFC8182A;
        }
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
