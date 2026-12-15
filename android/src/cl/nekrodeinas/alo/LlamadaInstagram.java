package cl.nekrodeinas.alo;

/* 0.7.5 · Las llamadas y videollamadas de Instagram DENTRO de Aló! (en el celu).
   Instagram no tiene un protocolo de llamadas abierto, así que Aló! abre el cliente de llamadas de instagram.com (la
   versión de computador, que es la que llama) en una capa encima de la app: entras una vez con tu cuenta y queda
   guardado. Abre el chat y toca solo el botón de llamar. «Colgar y volver» cierra la capa y corta la llamada. */

import android.Manifest;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Message;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

class LlamadaInstagram {
    static final String AGENTE = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    /* el mismo script que usa Aló! para Windows (escritorio/instagram.go): toca el botón de llamar */
    static final String SCRIPT = "(function(){if(window.top!==window||!/(^|\\.)instagram\\.com$/.test(location.hostname))return;"
        + "try{var q=new URLSearchParams(location.search),p=q.get('alo_llamar');if(p)sessionStorage.setItem('aloLlamar',p+'|'+Date.now());}catch(e){}"
        + "if(window.__aloIg)return;window.__aloIg=1;"
        + "function quiere(){var v=(sessionStorage.getItem('aloLlamar')||'').split('|');return v[0]&&Date.now()-(+v[1]||0)<60000?v[0]:'';}"
        + "var A=/(audio call|voice call|llamada de audio|llamada de voz|llamar|chamada de voz|appel audio)/i,V=/(video call|videollamada|video chat|chamada de vídeo|appel vidéo)/i;"
        + "var n=0,t=setInterval(function(){var c=quiere();if(!c||++n>120){clearInterval(t);return;}"
        + "var l=document.querySelectorAll('svg[aria-label],[role=button][aria-label],button[aria-label]');"
        + "for(var i=0;i<l.length;i++){var et=l[i].getAttribute('aria-label')||'';if((c==='video'?V:A).test(et)&&!(c!=='video'&&V.test(et))){"
        + "var b=l[i].closest('[role=button],button,a')||l[i];sessionStorage.removeItem('aloLlamar');clearInterval(t);b.click();return;}}},500);})();";

    final MainActivity a;
    FrameLayout capa;
    WebView web, ventanita;
    PermissionRequest pendiente;

    LlamadaInstagram(MainActivity a) {
        this.a = a;
    }

    boolean abierta() {
        return capa != null;
    }

    void abrir(String datos) {
        String url;
        boolean video;
        try {
            JSONObject d = new JSONObject(datos);
            url = d.getString("url");
            video = d.optBoolean("video");
        } catch (Exception e) {
            return;
        }
        if (!url.startsWith("https://www.instagram.com/")) return;
        if (capa == null) crear();
        web.loadUrl(url + (url.contains("?") ? "&" : "?") + "alo_llamar=" + (video ? "video" : "audio"));
        a.ponerLlamada(true);
    }

    WebView nuevaWeb() {
        WebView w = new WebView(a);
        w.setBackgroundColor(Color.BLACK);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportMultipleWindows(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setUserAgentString(AGENTE); // la versión de computador de Instagram es la que tiene llamadas
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(w, true);
        w.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String u) {
                v.evaluateJavascript(SCRIPT, null);
            }
        });
        w.setWebChromeClient(new Cromo());
        return w;
    }

    void crear() {
        capa = new FrameLayout(a);
        capa.setBackgroundColor(Color.BLACK);
        LinearLayout col = new LinearLayout(a);
        col.setOrientation(LinearLayout.VERTICAL);
        LinearLayout barra = new LinearLayout(a);
        barra.setOrientation(LinearLayout.HORIZONTAL);
        barra.setGravity(Gravity.CENTER_VERTICAL);
        barra.setBackgroundColor(0xFF15181D);
        barra.setPadding(16, 8, 8, 8);
        TextView t = new TextView(a);
        t.setText("Instagram · dentro de Aló!");
        t.setTextColor(Color.WHITE);
        t.setTextSize(14);
        barra.addView(t, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        Button b = new Button(a);
        b.setText("Colgar y volver");
        b.setAllCaps(false);
        b.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                cerrar();
            }
        });
        barra.addView(b);
        col.addView(barra, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        web = nuevaWeb();
        col.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        capa.addView(col, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        ((ViewGroup) a.findViewById(android.R.id.content)).addView(capa, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    /* cerrar = cortar: se destruyen las páginas (y con ellas la llamada); la sesión de Instagram queda guardada */
    void cerrar() {
        if (capa == null) return;
        CookieManager.getInstance().flush();
        if (ventanita != null) {
            ventanita.destroy();
            ventanita = null;
        }
        if (web != null) {
            web.loadUrl("about:blank");
            web.destroy();
            web = null;
        }
        ((ViewGroup) a.findViewById(android.R.id.content)).removeView(capa);
        capa = null;
        a.ponerLlamada(false);
    }

    /* atrás: primero la ventanita de la llamada, después la página, después se cierra */
    void atras() {
        if (ventanita != null) {
            capa.removeView(ventanita);
            ventanita.destroy();
            ventanita = null;
        } else if (web != null && web.canGoBack()) web.goBack();
        else cerrar();
    }

    void permisos(int[] resultados) {
        if (pendiente == null) return;
        boolean todos = resultados.length > 0;
        for (int x : resultados) if (x != PackageManager.PERMISSION_GRANTED) todos = false;
        if (todos) pendiente.grant(pendiente.getResources());
        else pendiente.deny();
        pendiente = null;
    }

    class Cromo extends WebChromeClient {
        @Override
        public void onPermissionRequest(final PermissionRequest r) {
            a.runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    String h = r.getOrigin() == null ? "" : String.valueOf(r.getOrigin().getHost());
                    if (!(h.equals("instagram.com") || h.endsWith(".instagram.com"))) {
                        r.deny();
                        return;
                    }
                    java.util.List<String> faltan = new java.util.ArrayList<>();
                    for (String res : r.getResources()) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res) && a.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED)
                            faltan.add(Manifest.permission.RECORD_AUDIO);
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res) && a.checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED)
                            faltan.add(Manifest.permission.CAMERA);
                    }
                    if (faltan.isEmpty()) {
                        r.grant(r.getResources());
                        return;
                    }
                    if (pendiente != null) pendiente.deny();
                    pendiente = r;
                    a.requestPermissions(faltan.toArray(new String[0]), MainActivity.PERMISOS_IG);
                }
            });
        }

        /* Instagram abre la llamada en una ventana aparte: aquí es una capa más, encima */
        @Override
        public boolean onCreateWindow(WebView v, boolean dialogo, boolean gesto, Message m) {
            if (capa == null) return false;
            if (ventanita != null) {
                capa.removeView(ventanita);
                ventanita.destroy();
            }
            ventanita = nuevaWeb();
            capa.addView(ventanita, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            ((WebView.WebViewTransport) m.obj).setWebView(ventanita);
            m.sendToTarget();
            return true;
        }

        @Override
        public void onCloseWindow(WebView v) {
            if (v == ventanita && capa != null) {
                capa.removeView(ventanita);
                ventanita.destroy();
                ventanita = null;
            }
        }
    }
}
