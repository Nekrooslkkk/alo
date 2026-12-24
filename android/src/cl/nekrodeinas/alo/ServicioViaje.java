package cl.nekrodeinas.alo;

import android.Manifest;
import android.annotation.TargetApi;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Looper;

/* 0.9.12 · «Vas en camino»: el mapa de Aló! te sigue guiando con otra app abierta o la pantalla apagada (pedido de Vicente).
   Mientras dura el viaje hay un aviso fijo con la próxima indicación y un botón para terminar. El GPS se prende solo aquí, y se apaga con el viaje.
   Las posiciones van a la app (window.AloGps) y a ninguna otra parte. */
public class ServicioViaje extends Service {
    static final String FIJO = "viaje", ALERTA = "viaje-alerta", TERMINAR = "cl.nekrodeinas.alo.TERMINAR_VIAJE";
    static final int ID = 41, ID_ALERTA = 42;
    static volatile boolean andando;
    static volatile String titulo = "En camino", texto = "Aló! te va avisando aquí";
    private LocationManager lm;
    private LocationListener oido;
    private long ultimoGps;

    static boolean puede(Context c) {
        return Build.VERSION.SDK_INT < 23 || c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    static void partir(Context c) {
        if (andando || !puede(c)) return;
        try {
            Intent i = new Intent(c, ServicioViaje.class);
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i);
            else c.startService(i);
        } catch (Exception e) {
            /* Android no dejó (por ejemplo, partió con la app ya cerrada): el mapa sigue mientras esté abierta */
        }
    }

    static void parar(Context c) {
        c.stopService(new Intent(c, ServicioViaje.class));
        ((NotificationManager) c.getSystemService(NOTIFICATION_SERVICE)).cancel(ID_ALERTA);
    }

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        canales(this);
        Notification n = fijo(this);
        try {
            if (Build.VERSION.SDK_INT >= 29) adelante(n);
            else startForeground(ID, n);
        } catch (Exception e) {
            stopSelf();
            return;
        }
        andando = true;
        lm = (LocationManager) getSystemService(LOCATION_SERVICE);
        oido = new LocationListener() {
            @Override
            public void onLocationChanged(Location l) {
                boolean gps = LocationManager.GPS_PROVIDER.equals(l.getProvider());
                if (gps) ultimoGps = System.currentTimeMillis();
                else if (System.currentTimeMillis() - ultimoGps < 8000) return; // la red solo sirve cuando no hay GPS (Metro, túneles)
                MainActivity.posicion(l);
            }

            @Override
            public void onStatusChanged(String p, int e, Bundle b) {
            }

            @Override
            public void onProviderEnabled(String p) {
            }

            @Override
            public void onProviderDisabled(String p) {
            }
        };
        for (String p : new String[] {LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER}) {
            try {
                if (lm.getAllProviders().contains(p)) lm.requestLocationUpdates(p, p.equals(LocationManager.GPS_PROVIDER) ? 1000 : 5000, 0, oido, Looper.getMainLooper());
            } catch (SecurityException e) {
                /* sin permiso para este */
            }
        }
    }

    @TargetApi(29)
    private void adelante(Notification n) {
        startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
    }

    @Override
    public int onStartCommand(Intent i, int banderas, int id) {
        if (i != null && TERMINAR.equals(i.getAction())) {
            MainActivity.terminarViaje();
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    /* sacaron Aló! de las apps abiertas: sin la app no hay quién guíe */
    @Override
    public void onTaskRemoved(Intent i) {
        stopSelf();
    }

    @Override
    public void onDestroy() {
        andando = false;
        if (lm != null && oido != null) lm.removeUpdates(oido);
        super.onDestroy();
    }

    static void canales(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE);
        NotificationChannel f = new NotificationChannel(FIJO, "En camino", NotificationManager.IMPORTANCE_LOW);
        f.setShowBadge(false);
        nm.createNotificationChannel(f);
        NotificationChannel a = new NotificationChannel(ALERTA, "Indicaciones del camino", NotificationManager.IMPORTANCE_HIGH);
        a.enableVibration(true);
        a.setVibrationPattern(new long[] {0, 220, 120, 220});
        a.setSound(null, null); // la voz de Aló! lo dice
        a.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(a);
    }

    private static Notification.Builder armar(Context c, String canal) {
        int fija = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, canal) : new Notification.Builder(c);
        return b.setSmallIcon(R.drawable.aviso).setColor(0xFFC8182A).setContentTitle(titulo).setContentText(texto).setStyle(new Notification.BigTextStyle().bigText(texto)).setCategory("navigation")
            .setVisibility(Notification.VISIBILITY_PUBLIC).setContentIntent(PendingIntent.getActivity(c, 41, new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK), fija));
    }

    @SuppressWarnings("deprecation")
    private static Notification fijo(Context c) {
        int fija = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent fin = PendingIntent.getService(c, 42, new Intent(c, ServicioViaje.class).setAction(TERMINAR), fija);
        return armar(c, FIJO).setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false).addAction(new Notification.Action.Builder(0, "Terminar", fin).build()).build();
    }

    /* la próxima indicación. Con alerta, además sale arriba de lo que estés viendo (si Aló! no está a la vista) */
    static void decir(Context c, String t, String x, boolean alerta) {
        titulo = t;
        texto = x;
        if (!andando) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE);
        nm.notify(ID, fijo(c));
        if (!alerta || ServicioAvisos.aLaVista) return;
        Notification.Builder b = armar(c, ALERTA).setAutoCancel(true);
        if (Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(12000);
        else b.setPriority(Notification.PRIORITY_HIGH).setVibrate(new long[] {0, 220, 120, 220});
        nm.notify(ID_ALERTA, b.build());
    }
}
