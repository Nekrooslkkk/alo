package cl.nekrodeinas.alo;

/* Aló! para Android — una sola pantalla: la app de siempre, dentro de un WebView.
   - Los archivos de la app vienen dentro de la APK (assets/app) y se sirven como http://appassets.androidplatform.net/
     (un origen fijo: así lo que guardas sigue ahí y la app abre sin internet).
   - El servidor de Aló! del PC de la casa habla http: se permite (red.xml y contenido mixto).
   - Elegir fotos, música y videos (estados y Reproductor) abre el selector de archivos del celu.
   - El botón atrás cierra lo que esté abierto en la app (menú, chat, ventana); si no hay nada, manda Aló! al fondo.
   - Los enlaces de afuera se abren en el navegador.
   - Se actualiza sola (Actualizador.java): si se bajó una app más nueva, se sirve esa en vez de la de la APK. */

import android.Manifest;
import android.app.Activity;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;
import java.io.OutputStream;
import android.content.Context;
import android.os.Environment;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
    static final String VERSION = "0.5.0";
    /* 0.7.5: la app se sirve como http://localhost/ (interceptado: no hay ningún servidor, salen de la APK).
       localhost es un «origen seguro» para el navegador: así hay micrófono y cámara (llamadas y notas de voz), y como
       sigue siendo http, la app le habla al servidor de la casa (http) sin el bloqueo de «contenido mixto».
       Antes era http://appassets.androidplatform.net/ (no seguro): lo guardado ahí se trae una vez (migrar). */
    static final String HOST = "localhost";
    static final String HOST_VIEJO = "appassets.androidplatform.net";
    static final String BASE = "http://" + HOST + "/";
    static final int PERMISOS = 8;
    PermissionRequest pendiente;
    static final int ELEGIR = 7;
    static final String BASE_DESCARGAS = "https://nekrooslkkk.github.io/alo/descargas/";

    WebView web;
    ValueCallback<Uri[]> alElegir;
    Actualizador actualizador;
    volatile File carpetaApp; // la app bajada (más nueva que la de la APK), o null

    @Override
    protected void onCreate(Bundle guardado) {
        super.onCreate(guardado);
        actualizador = new Actualizador(this);
        carpetaApp = actualizador.carpetaActual(VERSION);
        ig = new LlamadaInstagram(this);
        if (guardado == null && getIntent().getStringExtra("sala") != null) salaPendiente = getIntent().getStringExtra("sala");
        if (guardado == null) guardarEnlace(getIntent());
        web = new WebView(this);
        web.setBackgroundColor(0xFF000000);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setGeolocationEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " AloAndroid/" + VERSION);
        web.setWebViewClient(new Cliente());
        web.setWebChromeClient(new Cromo());
        web.addJavascriptInterface(new Puente(), "AloAndroid");
        /* una sola vez: lo guardado en el origen viejo (sesión, preferencias, chats locales) pasa al nuevo */
        if (!prefs().getBoolean("migrado075", false)) web.loadUrl("http://" + HOST_VIEJO + "/migrar.html");
        else if (guardado == null || web.restoreState(guardado) == null) web.loadUrl(BASE + "index.html");
        web.postDelayed(new Runnable() {
            @Override
            public void run() {
                revisarVersion();
            }
        }, 2500);
    }

    String versionWeb() {
        File d = carpetaApp;
        return d == null ? VERSION : d.getName();
    }

    void revisarVersion() {
        actualizador.revisar(VERSION, versionWeb(), new Actualizador.Aviso() {
            @Override
            public void actualizada(final String v) {
                carpetaApp = actualizador.carpetaActual(VERSION);
                avisar("window.AloActualizada&&window.AloActualizada(" + JSONString(v) + ")");
            }

            @Override
            public void instalador(String url, String v) {
                avisar("window.AloHayInstalador&&window.AloHayInstalador(" + JSONString(url) + "," + JSONString(v) + ")");
            }
        });
    }

    static String JSONString(String t) {
        return org.json.JSONObject.quote(t);
    }

    void avisar(final String js) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                web.evaluateJavascript(js, null);
            }
        });
    }

    /* tocaste un aviso: abre ese chat */
    volatile String salaPendiente = "";
    /* 0.9.5 · escaneaste el QR del PC (celu.html): la dirección y la llave para entrar. Solo la usa la pantalla de entrada, y preguntando */
    volatile String enlacePendiente = "";

    boolean guardarEnlace(Intent i) {
        Uri u = i == null ? null : i.getData();
        if (u == null || !"alo".equals(u.getScheme()) || !"entrar".equals(u.getHost())) return false;
        String s = u.toString();
        if (s.length() > 1200) return false;
        enlacePendiente = s;
        return true;
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (guardarEnlace(i)) { avisar("window.AloEnlace&&window.AloEnlace()"); return; }
        String sala = i.getStringExtra("sala");
        if (sala == null || sala.isEmpty()) return;
        salaPendiente = sala;
        avisar("window.AloAbrirSala&&window.AloAbrirSala()");
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    long ultimaRevision = System.currentTimeMillis();
    boolean alFrente;

    @Override
    protected void onResume() {
        super.onResume();
        alFrente = true;
        ServicioAvisos.aLaVista = true;
        ServicioAvisos.limpiar(this);
        ServicioAvisos.partir(this); // por si Android lo cerró
        web.onResume();
        /* al volver a la app después de un rato, se revisa si hay versión nueva */
        if (System.currentTimeMillis() - ultimaRevision > 3 * 60 * 1000L) {
            ultimaRevision = System.currentTimeMillis();
            revisarVersion();
        }
    }

    @Override
    protected void onPause() {
        alFrente = false;
        ServicioAvisos.aLaVista = false;
        if (!enLlamada && !ServicioViaje.andando) web.onPause(); // en una llamada o en camino, Aló! sigue aunque salgas de la app
        super.onPause();
    }

    @Override
    public void onBackPressed() {
        if (ig != null && ig.abierta()) {
            ig.atras();
            return;
        }
        web.evaluateJavascript("(typeof window.AloAtras==='function'&&window.AloAtras())?'si':'no'", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String r) {
                if (r == null || !r.contains("si")) moveTaskToBack(true);
            }
        });
    }

    void abrirFuera(String url) {
        if (url == null || !(url.startsWith("http://") || url.startsWith("https://"))) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (Exception e) {
            /* sin navegador: no pasa nada */
        }
    }

    static String tipo(String ruta) {
        String r = ruta.toLowerCase();
        if (r.endsWith(".html")) return "text/html";
        if (r.endsWith(".js")) return "text/javascript";
        if (r.endsWith(".css")) return "text/css";
        if (r.endsWith(".svg")) return "image/svg+xml";
        if (r.endsWith(".png")) return "image/png";
        if (r.endsWith(".jpg") || r.endsWith(".jpeg")) return "image/jpeg";
        if (r.endsWith(".woff2")) return "font/woff2";
        if (r.endsWith(".json")) return "application/json";
        if (r.endsWith(".webmanifest")) return "application/manifest+json";
        if (r.endsWith(".mp3")) return "audio/mpeg";
        return "application/octet-stream";
    }

    static WebResourceResponse respuesta(String tipo, InputStream datos, int codigo, String razon) {
        boolean texto = tipo.startsWith("text/") || tipo.endsWith("json") || tipo.endsWith("+xml");
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "no-cache");
        h.put("Access-Control-Allow-Origin", "*");
        return new WebResourceResponse(tipo, texto ? "utf-8" : null, codigo, razon, h, datos);
    }

    SharedPreferences prefs() {
        return getSharedPreferences("alo", MODE_PRIVATE);
    }

    File archivoMigracion() {
        return new File(getFilesDir(), "migracion075.json");
    }

    class Cliente extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest pedido) {
            Uri u = pedido.getUrl();
            /* la página que lee lo guardado en el origen viejo y se lo pasa a Java (AloAndroid.migrar) */
            if (HOST_VIEJO.equals(u.getHost()) && "/migrar.html".equals(u.getPath())) {
                String html = "<!DOCTYPE html><meta charset=utf-8><body style=background:#000><script>var d={};try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);d[k]=localStorage.getItem(k);}}catch(e){}AloAndroid.migrar(JSON.stringify(d));</script>";
                return respuesta("text/html", new ByteArrayInputStream(html.getBytes(StandardCharsets.UTF_8)), 200, "OK");
            }
            if (!HOST.equals(u.getHost())) return null;
            String ruta = u.getPath();
            if (ruta == null || ruta.equals("/") || ruta.isEmpty()) ruta = "/index.html";
            if (ruta.equals("/alo-config.js")) {
                String js = "\"use strict\";window.ALO_CONFIG=Object.assign(window.ALO_CONFIG||{},{nativo:\"android\",version:\"" + VERSION + "\",versionApp:\"" + versionWeb() + "\"});";
                /* lo traído del origen viejo se pone en localStorage antes que arranque la app (una vez) */
                File m = archivoMigracion();
                if (m.isFile()) {
                    try {
                        byte[] b = new byte[(int) m.length()];
                        try (FileInputStream in = new FileInputStream(m)) {
                            int n = 0;
                            while (n < b.length) {
                                int k = in.read(b, n, b.length - n);
                                if (k < 0) break;
                                n += k;
                            }
                        }
                        js += "(function(){try{var d=" + new String(b, StandardCharsets.UTF_8) + ";for(var k in d){if(localStorage.getItem(k)==null)localStorage.setItem(k,d[k]);}}catch(e){}})();";
                    } catch (IOException e) {
                        /* sin migración */
                    }
                    m.delete();
                }
                return respuesta("text/javascript", new ByteArrayInputStream(js.getBytes(StandardCharsets.UTF_8)), 200, "OK");
            }
            if (ruta.contains("..")) return respuesta("text/plain", new ByteArrayInputStream(new byte[0]), 404, "No");
            File d = carpetaApp;
            if (d != null) {
                File f = new File(d, ruta);
                try {
                    if (f.isFile() && f.getCanonicalPath().startsWith(d.getCanonicalPath() + File.separator))
                        return respuesta(tipo(ruta), new FileInputStream(f), 200, "OK");
                } catch (IOException e) {
                    /* se sirve la de la APK */
                }
            }
            try {
                return respuesta(tipo(ruta), getAssets().open("app" + ruta), 200, "OK");
            } catch (IOException e) {
                return respuesta("text/plain", new ByteArrayInputStream("no existe".getBytes(StandardCharsets.UTF_8)), 404, "No encontrado");
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest pedido) {
            Uri u = pedido.getUrl();
            if (HOST.equals(u.getHost()) || HOST_VIEJO.equals(u.getHost())) return false;
            abrirFuera(u.toString());
            return true;
        }
    }

    class Cromo extends WebChromeClient {
        /* «Mandar mi ubicación»: solo para la app misma, y con el permiso de Android */
        @Override
        public void onGeolocationPermissionsShowPrompt(String origen, android.webkit.GeolocationPermissions.Callback cb) {
            if (!HOST.equals(Uri.parse(origen).getHost())) {
                cb.invoke(origen, false, false);
                return;
            }
            if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                cb.invoke(origen, true, false);
                return;
            }
            lugarOrigen = origen;
            lugarPedido = cb;
            requestPermissions(new String[] {Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, PERMISOS_LUGAR);
        }

        /* la app pide micrófono (llamadas, notas de voz) o cámara (videollamadas): se pide el permiso de Android */
        @Override
        public void onPermissionRequest(final PermissionRequest r) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (r.getOrigin() == null || !HOST.equals(r.getOrigin().getHost())) {
                        r.deny();
                        return;
                    }
                    java.util.List<String> faltan = new java.util.ArrayList<>();
                    for (String res : r.getResources()) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res) && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED)
                            faltan.add(Manifest.permission.RECORD_AUDIO);
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res) && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED)
                            faltan.add(Manifest.permission.CAMERA);
                    }
                    if (faltan.isEmpty()) {
                        r.grant(r.getResources());
                        return;
                    }
                    if (pendiente != null) pendiente.deny();
                    pendiente = r;
                    requestPermissions(faltan.toArray(new String[0]), PERMISOS);
                }
            });
        }

        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (alElegir != null) alElegir.onReceiveValue(null);
            alElegir = cb;
            Intent i;
            try {
                i = p.createIntent();
            } catch (Exception e) {
                i = new Intent(Intent.ACTION_GET_CONTENT);
                i.setType("*/*");
            }
            i.addCategory(Intent.CATEGORY_OPENABLE);
            if (p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            try {
                startActivityForResult(Intent.createChooser(i, "Elegir"), ELEGIR);
            } catch (Exception e) {
                alElegir = null;
                return false;
            }
            return true;
        }
    }

    @Override
    public void onRequestPermissionsResult(int pedido, String[] permisos, int[] resultados) {
        if (pedido == PERMISOS_IG && ig != null) {
            ig.permisos(resultados);
            return;
        }
        if (pedido == PERMISOS_LUGAR && lugarPedido != null) {
            boolean alguno = false; // en Android 12+ se puede dar solo la ubicación aproximada: también sirve
            for (int x : resultados) if (x == PackageManager.PERMISSION_GRANTED) alguno = true;
            lugarPedido.invoke(lugarOrigen, alguno, false);
            lugarPedido = null;
            return;
        }
        if (pedido != PERMISOS || pendiente == null) return;
        boolean todos = resultados.length > 0;
        for (int x : resultados) if (x != PackageManager.PERMISSION_GRANTED) todos = false;
        if (todos) pendiente.grant(pendiente.getResources());
        else pendiente.deny();
        pendiente = null;
    }

    boolean enLlamada;
    static final int PERMISOS_IG = 9, PERMISOS_LUGAR = 10, PERMISOS_AVISOS = 11;
    String lugarOrigen;
    android.webkit.GeolocationPermissions.Callback lugarPedido;
    LlamadaInstagram ig;

    void ponerLlamada(boolean on) {
        enLlamada = on;
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        android.media.AudioManager am = (android.media.AudioManager) getSystemService(Context.AUDIO_SERVICE);
        if (am != null) am.setMode(on ? android.media.AudioManager.MODE_IN_COMMUNICATION : android.media.AudioManager.MODE_NORMAL);
    }

    @Override
    protected void onActivityResult(int pedido, int resultado, Intent datos) {
        if (pedido != ELEGIR || alElegir == null) {
            super.onActivityResult(pedido, resultado, datos);
            return;
        }
        Uri[] elegidos = WebChromeClient.FileChooserParams.parseResult(resultado, datos);
        if (resultado == RESULT_OK && datos != null && datos.getClipData() != null) {
            ClipData clip = datos.getClipData();
            elegidos = new Uri[clip.getItemCount()];
            for (int k = 0; k < clip.getItemCount(); k++) elegidos[k] = clip.getItemAt(k).getUri();
        }
        alElegir.onReceiveValue(elegidos);
        alElegir = null;
    }

    private void decirle(final String js) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (web != null) web.evaluateJavascript(js, null);
            }
        });
    }

    static volatile MainActivity viva;
    android.speech.tts.TextToSpeech voz;

    void decir(final String t) {
        if (voz != null) {
            voz.speak(t, android.speech.tts.TextToSpeech.QUEUE_FLUSH, null, "calle");
            return;
        }
        voz = new android.speech.tts.TextToSpeech(this, new android.speech.tts.TextToSpeech.OnInitListener() {
            @Override
            public void onInit(int estado) {
                if (estado != android.speech.tts.TextToSpeech.SUCCESS || voz == null) return;
                if (voz.setLanguage(new java.util.Locale("es", "CL")) < 0) voz.setLanguage(new java.util.Locale("es"));
                voz.speak(t, android.speech.tts.TextToSpeech.QUEUE_FLUSH, null, "calle");
            }
        });
    }

    /* del servicio del viaje a la app: dónde vas, y «Terminar» desde el aviso */
    static void posicion(android.location.Location l) {
        MainActivity a = viva;
        if (a == null || a.web == null) return;
        a.web.evaluateJavascript("window.AloGps&&AloGps(" + l.getLatitude() + "," + l.getLongitude() + "," + (l.hasAccuracy() ? l.getAccuracy() : 60) + "," + (l.hasSpeed() ? l.getSpeed() : -1) + "," + (l.hasBearing() ? l.getBearing() : -1) + ")", null);
    }

    static void terminarViaje() {
        MainActivity a = viva;
        if (a != null && a.web != null) a.web.evaluateJavascript("window.AloFinViaje&&AloFinViaje()", null);
    }

    /* lo que la app puede pedirle al celu (window.AloAndroid) */
    class Puente {
        @JavascriptInterface
        public void abrirFuera(final String url) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    MainActivity.this.abrirFuera(url);
                }
            });
        }

        @JavascriptInterface
        public String version() {
            return VERSION;
        }

        /* 0.8.1 · avisos con Aló! cerrado: {si, hs, token, dispositivo, direcciones, oculto} */
        @JavascriptInterface
        public void avisos(String json) {
            try {
                org.json.JSONObject j = new org.json.JSONObject(json);
                SharedPreferences d = ServicioAvisos.datos(MainActivity.this);
                if (!j.optBoolean("si")) {
                    d.edit().clear().apply();
                    stopService(new Intent(MainActivity.this, ServicioAvisos.class));
                    return;
                }
                boolean otra = !j.getString("token").equals(d.getString("token", ""));
                boolean igual = !otra && d.getBoolean("si", false) && j.getString("hs").equals(d.getString("hs", ""));
                SharedPreferences.Editor e = d.edit().putBoolean("si", true).putString("hs", j.getString("hs")).putString("token", j.getString("token")).putString("dispositivo", j.optString("dispositivo"))
                    .putString("direcciones", String.valueOf(j.optJSONArray("direcciones"))).putBoolean("oculto", j.optBoolean("oculto"));
                if (otra) e.putLong("pos", 0);
                e.apply();
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED && !d.getBoolean("preguntado", false)) {
                    d.edit().putBoolean("preguntado", true).apply();
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, PERMISOS_AVISOS);
                        }
                    });
                }
                if (!igual) ServicioAvisos.partir(MainActivity.this);
            } catch (Exception e) {
                /* datos raros: se queda como estaba */
            }
        }

        /* cómo están: permiso (Android 13+) y si el ahorro de batería los puede cortar */
        @JavascriptInterface
        public String avisosEstado() {
            android.app.NotificationManager nm = (android.app.NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            android.os.PowerManager pm = (android.os.PowerManager) getSystemService(Context.POWER_SERVICE);
            return "{\"permiso\":" + nm.areNotificationsEnabled() + ",\"bateria\":" + pm.isIgnoringBatteryOptimizations(getPackageName()) + ",\"si\":" + ServicioAvisos.encendidos(MainActivity.this) + "}";
        }

        /* abre los ajustes de Android que hacen falta: "permiso" o "bateria" */
        @JavascriptInterface
        public void avisosAjustes(String que) {
            Intent i = "bateria".equals(que)
                ? new Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()))
                : Build.VERSION.SDK_INT >= 26 ? new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName())
                : new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()));
            try {
                startActivity(i);
            } catch (Exception e) {
                /* ese celu no tiene esa pantalla */
            }
        }

        /* el QR del PC (una vez) */
        @JavascriptInterface
        public String enlacePendiente() {
            String s = enlacePendiente;
            enlacePendiente = "";
            return s;
        }

        /* el chat del aviso que tocaste (una vez) */
        @JavascriptInterface
        public String salaPendiente() {
            String s = salaPendiente;
            salaPendiente = "";
            return s;
        }

        /* 0.9 · ¿Aló! se puede actualizar sola? "si", "permiso" (falta darlo, una vez) o "no" (Android 11 o más viejo: un toque) */
        @JavascriptInterface
        public String actualizaSola() {
            return Build.VERSION.SDK_INT < 31 ? "no" : InstaladorApk.permitida(MainActivity.this) ? "si" : "permiso";
        }

        @JavascriptInterface
        public void dejarActualizar() {
            try {
                startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
            } catch (Exception e) {
                /* ese celu no tiene esa pantalla */
            }
        }

        /* 0.9 · Aló! sin el PC: el servidor adentro de este celu (Motor.java) */
        @JavascriptInterface
        public String motor() {
            return Motor.estado(MainActivity.this).toString();
        }

        /* lo baja si falta y lo enciende. La app mira cómo va con motor() */
        @JavascriptInterface
        public void motorPartir() {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Motor.instalar(getApplicationContext());
                    } catch (Exception e) {
                        return; // queda dicho en motor().falla
                    }
                    Motor.datos(MainActivity.this).edit().putBoolean("si", true).apply();
                    ServicioAvisos.partir(MainActivity.this);
                }
            }, "motor-instalar").start();
        }

        @JavascriptInterface
        public void motorParar() {
            Motor.parar(getApplicationContext());
            if (!ServicioAvisos.encendidos(MainActivity.this)) stopService(new Intent(MainActivity.this, ServicioAvisos.class));
            else ServicioAvisos.partir(MainActivity.this);
        }

        /* pedidos de administración al servidor de este celu; contesta en window.AloMotor(pedido, respuesta) */
        @JavascriptInterface
        public void motorPedir(final String pedido, final String ruta, final String json) {
            if (!ruta.matches("[a-z]{2,20}")) return;
            new Thread(new Runnable() {
                @Override
                public void run() {
                    avisar("window.AloMotor&&window.AloMotor(" + JSONString(pedido) + "," + JSONString(Motor.admin(MainActivity.this, ruta, json)) + ")");
                }
            }, "motor-pedir").start();
        }

        /* las micros en vivo, sin pasar por el PC (js/mapa/vivo.js) */
        @JavascriptInterface
        public void micros(final String pedido, final String codigos) {
            if (codigos == null || !codigos.matches("[A-Z0-9,]{2,60}")) return;
            new Thread(new Runnable() {
                @Override
                public void run() {
                    avisar("window.AloMicros&&window.AloMicros(" + JSONString(pedido) + "," + MicrosRed.pedir(codigos) + ")");
                }
            }, "micros").start();
        }

        /* ¿hay algo nuevo? la app lo pregunta cada 5 minutos mientras está abierta */
        @JavascriptInterface
        public void revisar() {
            ultimaRevision = System.currentTimeMillis();
            revisarVersion();
        }

        /* hay una APK nueva: se baja sola, y cuando está lista avisa con AloApkLista(version, sola) */
        @JavascriptInterface
        public void apkNueva(String url, String sha, String version) {
            instalador().bajar(url, sha, version);
        }

        /* el botón «Actualizar» */
        @JavascriptInterface
        public void instalarLista() {
            instalador().instalar();
        }

        /* 0.7.7 · busca el Servidor de Aló! en el WiFi: cada uno que halla llama a AloEncontrado, y al final AloBusquedaFin */
        @JavascriptInterface
        public void buscarServidor(final String opciones) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    java.util.List<String> primero = new java.util.ArrayList<String>();
                    try {
                        org.json.JSONArray l = new org.json.JSONObject(opciones).optJSONArray("primero");
                        for (int i = 0; l != null && i < Math.min(l.length(), 12); i++) primero.add(l.getString(i));
                    } catch (org.json.JSONException e) {
                        /* sin pistas: se busca en toda la red */
                    }
                    Buscador.buscar(primero, Buscador.PUERTO, new Buscador.Oyente() {
                        @Override
                        public void hallado(String hs, String estado) {
                            try {
                                org.json.JSONObject x = new org.json.JSONObject();
                                x.put("hs", hs);
                                x.put("estado", new org.json.JSONObject(estado));
                                /* U+2028/2029 cortan una línea de JavaScript en los WebView viejos */
                                decirle("window.AloEncontrado&&window.AloEncontrado(" + x.toString().replace("\u2028", " ").replace("\u2029", " ") + ")");
                            } catch (org.json.JSONException e) {
                                /* no era un Aló! */
                            }
                        }

                        @Override
                        public void fin(int redes) {
                            decirle("window.AloBusquedaFin&&window.AloBusquedaFin(" + redes + ")");
                        }
                    });
                }
            }, "buscador").start();
        }

        /* lo que había en el origen viejo: se guarda y se abre la app en el nuevo */
        @JavascriptInterface
        public void migrar(String json) {
            try (java.io.FileOutputStream out = new java.io.FileOutputStream(archivoMigracion())) {
                if (json != null && json.startsWith("{")) out.write(json.getBytes(StandardCharsets.UTF_8));
            } catch (IOException e) {
                /* se pierde lo guardado, pero la app abre igual */
            }
            prefs().edit().putBoolean("migrado075", true).apply();
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    web.loadUrl(BASE + "index.html");
                }
            });
        }

        /* 0.9.12 · en camino: {si, titulo, texto, alerta}. Prende y apaga el servicio que sigue con otra app abierta (ServicioViaje.java) */
        @JavascriptInterface
        public void viaje(final String json) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        org.json.JSONObject j = new org.json.JSONObject(json);
                        if (!j.optBoolean("si")) {
                            ServicioViaje.parar(MainActivity.this);
                            return;
                        }
                        viva = MainActivity.this;
                        ServicioViaje.partir(MainActivity.this);
                        ServicioViaje.decir(MainActivity.this, j.optString("titulo", "En camino"), j.optString("texto", ""), j.optBoolean("alerta"));
                    } catch (Exception e) {
                        /* datos raros: el mapa sigue igual */
                    }
                }
            });
        }

        /* el nombre de una calle, con la voz del celu (el WebView no trae la suya) */
        @JavascriptInterface
        public void decir(final String t) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    MainActivity.this.decir(t);
                }
            });
        }

        @JavascriptInterface
        public void callar() {
            android.speech.tts.TextToSpeech v = voz;
            if (v != null) v.stop();
        }

        /* durante una llamada: pantalla encendida y el WebView no se pausa */
        @JavascriptInterface
        public void enLlamada(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    ponerLlamada(on);
                }
            });
        }

        /* 0.7.5 · llamadas de Instagram dentro de Aló! (LlamadaInstagram.java) */
        @JavascriptInterface
        public void llamadaInstagram(final String datos) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    ig.abrir(datos);
                }
            });
        }

        /* 0.7.5 · «Llevar a Instagram»: guarda la imagen (un sticker de WhatsApp hecho PNG transparente) en Imágenes/Aló!
           y la abre en otra app (Instagram si está; si no, el «Compartir» de Android) */
        @JavascriptInterface
        public void compartirImagen(final String b64, final String mime, final String nombre, final String paquete) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    MainActivity.this.compartirImagen(b64, mime, nombre, paquete);
                }
            });
        }

        /* APK nueva: se baja con el gestor de descargas del celu y se abre el «Instalar» de Android */
        @JavascriptInterface
        public void instalarApk(final String url, final String version) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    MainActivity.this.instalarApk(url, version);
                }
            });
        }
    }

    void compartirImagen(String b64, String mime, String nombre, String paquete) {
        try {
            byte[] datos = Base64.decode(b64, Base64.DEFAULT);
            if (Build.VERSION.SDK_INT < 29) {
                avisar("window.App&&App.toast({titulo:'Llevar a Instagram',texto:'En este Android hay que hacerlo a mano: mantén apretado el sticker y guárdalo.',dura:6000})");
                return;
            }
            ContentResolver cr = getContentResolver();
            ContentValues v = new ContentValues();
            v.put(MediaStore.Images.Media.DISPLAY_NAME, nombre.replaceAll("[^A-Za-z0-9._-]", "_"));
            v.put(MediaStore.Images.Media.MIME_TYPE, mime.startsWith("image/") ? mime : "image/png");
            v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Alo");
            Uri u = cr.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            if (u == null) throw new IOException("sin lugar en Imágenes");
            OutputStream os = cr.openOutputStream(u);
            if (os == null) throw new IOException("no se pudo escribir");
            try {
                os.write(datos);
            } finally {
                os.close();
            }
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType(mime);
            i.putExtra(Intent.EXTRA_STREAM, u);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            if (paquete != null && !paquete.isEmpty()) {
                Intent directo = new Intent(i).setPackage(paquete);
                if (directo.resolveActivity(getPackageManager()) != null) {
                    startActivity(directo);
                    return;
                }
            }
            startActivity(Intent.createChooser(i, "Llevar el sticker a…"));
        } catch (Exception e) {
            avisar("window.App&&App.toast({titulo:'Llevar a Instagram',texto:'No se pudo: " + String.valueOf(e.getMessage()).replace("'", " ") + "',dura:6000})");
        }
    }

    /* APK de una app vieja que todavía lo pide así: se baja con la huella de la ficha (window.AloAndroid.apkNueva) */
    void instalarApk(String url, String version) {
        abrirFuera(url);
    }

    InstaladorApk instalador;

    InstaladorApk instalador() {
        if (instalador == null) instalador = new InstaladorApk(this, new InstaladorApk.Aviso() {
            @Override
            public boolean aLaVista() {
                return alFrente;
            }

            @Override
            public void lista(String v, boolean sola) {
                avisar("window.AloApkLista&&window.AloApkLista(" + JSONString(v) + "," + sola + ")");
            }

            @Override
            public void falla(String porque) {
                avisar("window.AloApkFalla&&window.AloApkFalla(" + JSONString(porque) + ")");
            }
        });
        return instalador;
    }

    @Override
    protected void onStop() {
        super.onStop();
        /* saliste de Aló! y hay una versión lista: se cambia ahora, que no te molesta */
        web.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (!alFrente && !enLlamada && !ServicioViaje.andando && instalador != null && instalador.hayLista() && instalador.sola()) instalador.instalar();
            }
        }, 4000);
    }

    @Override
    protected void onDestroy() {
        if (viva == this) viva = null;
        ServicioViaje.parar(this);
        if (voz != null) voz.shutdown();
        if (instalador != null) instalador.soltar();
        super.onDestroy();
    }
}
