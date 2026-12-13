package cl.nekrodeinas.alo;

/* Aló! para Android — una sola pantalla: la app de siempre, dentro de un WebView.
   - Los archivos de la app vienen dentro de la APK (assets/app) y se sirven como http://appassets.androidplatform.net/
     (un origen fijo: así lo que guardas sigue ahí y la app abre sin internet).
   - El servidor de Aló! del PC de la casa habla http: se permite (red.xml y contenido mixto).
   - Elegir fotos, música y videos (estados y Reproductor) abre el selector de archivos del celu.
   - El botón atrás cierra lo que esté abierto en la app (menú, chat, ventana); si no hay nada, manda Aló! al fondo.
   - Los enlaces de afuera se abren en el navegador.
   - Se actualiza sola (Actualizador.java): si se bajó una app más nueva, se sirve esa en vez de la de la APK. */

import android.app.Activity;
import android.app.DownloadManager;
import android.content.ClipData;
import android.content.Context;
import android.database.Cursor;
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
    static final String HOST = "appassets.androidplatform.net";
    /* http y no https: así la app puede hablarle al servidor de la casa (http) sin que el WebView lo bloquee por
       "contenido mixto". Los archivos igual salen de adentro de la APK: nada viaja por internet. */
    static final String BASE = "http://" + HOST + "/";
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
        web = new WebView(this);
        web.setBackgroundColor(0xFF000000);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " AloAndroid/" + VERSION);
        web.setWebViewClient(new Cliente());
        web.setWebChromeClient(new Cromo());
        web.addJavascriptInterface(new Puente(), "AloAndroid");
        if (guardado == null || web.restoreState(guardado) == null) web.loadUrl(BASE + "index.html");
        web.postDelayed(new Runnable() {
            @Override
            public void run() {
                revisarVersion();
            }
        }, 12000);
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

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    long ultimaRevision = System.currentTimeMillis();

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        /* al volver a la app después de un rato, se revisa si hay versión nueva */
        if (System.currentTimeMillis() - ultimaRevision > 6 * 3600 * 1000L) {
            ultimaRevision = System.currentTimeMillis();
            revisarVersion();
        }
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    public void onBackPressed() {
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

    class Cliente extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest pedido) {
            Uri u = pedido.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String ruta = u.getPath();
            if (ruta == null || ruta.equals("/") || ruta.isEmpty()) ruta = "/index.html";
            if (ruta.equals("/alo-config.js")) {
                String js = "\"use strict\";window.ALO_CONFIG=Object.assign(window.ALO_CONFIG||{},{nativo:\"android\",version:\"" + VERSION + "\",versionApp:\"" + versionWeb() + "\"});";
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
            if (HOST.equals(u.getHost())) return false;
            abrirFuera(u.toString());
            return true;
        }
    }

    class Cromo extends WebChromeClient {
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

    void instalarApk(String url, String version) {
        if (!url.startsWith("https://")) return;
        final DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
        if (dm == null) {
            abrirFuera(url);
            return;
        }
        try {
            DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
            r.setTitle("Aló! " + version);
            r.setDescription("Bajando la versión nueva de Aló!");
            r.setMimeType("application/vnd.android.package-archive");
            r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            r.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, "Alo-" + version.replaceAll("[^0-9.]", "") + ".apk");
            final long id = dm.enqueue(r);
            avisar("window.App&&App.toast({titulo:'Aló! " + version.replaceAll("[^0-9.]", "") + "',texto:'Bajando la APK nueva… cuando termine, Android te pregunta si instalarla.',dura:6000})");
            /* se espera a que termine (sin permisos extra): luego se abre el instalador del sistema */
            new Thread(new Runnable() {
                @Override
                public void run() {
                    for (int i = 0; i < 1200; i++) {
                        try {
                            Thread.sleep(1000);
                        } catch (InterruptedException e) {
                            return;
                        }
                        Cursor c = dm.query(new DownloadManager.Query().setFilterById(id));
                        if (c == null) return;
                        try {
                            if (!c.moveToFirst()) return;
                            int estado = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                            if (estado == DownloadManager.STATUS_FAILED) return;
                            if (estado != DownloadManager.STATUS_SUCCESSFUL) continue;
                        } finally {
                            c.close();
                        }
                        final Uri apk = dm.getUriForDownloadedFile(id);
                        runOnUiThread(new Runnable() {
                            @Override
                            public void run() {
                                try {
                                    Intent i = new Intent(Intent.ACTION_VIEW);
                                    i.setDataAndType(apk, "application/vnd.android.package-archive");
                                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                                    startActivity(i);
                                } catch (Exception e) {
                                    abrirFuera(BASE_DESCARGAS + "Alo.apk");
                                }
                            }
                        });
                        return;
                    }
                }
            }).start();
        } catch (Exception e) {
            abrirFuera(url);
        }
    }
}
