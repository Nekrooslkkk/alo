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
    /* el mismo script de Aló! para Windows (escritorio/instagram.go ▸ scriptIG), sin la parte de «te están llamando» */
    static final String SCRIPT = "(function () {\n"
        + "if (window.top !== window || !/(^|\\.)instagram\\.com$/.test(location.hostname) || window.__aloIg) return;\n"
        + "window.__aloIg = 1;\n"
        + "try {\n"
        + "var q = new URLSearchParams(location.search), pide = q.get(\"alo_llamar\");\n"
        + "if (pide) { sessionStorage.setItem(\"aloLlamar\", pide + \"|\" + Date.now()); sessionStorage.setItem(\"aloDestino\", location.href); sessionStorage.setItem(\"aloNombre\", q.get(\"alo_nombre\") || \"\"); }\n"
        + "} catch (e) {}\n"
        + "function quiere() {\n"
        + "var v = (sessionStorage.getItem(\"aloLlamar\") || \"\").split(\"|\");\n"
        + "return v[0] && Date.now() - (+v[1] || 0) < 60000 ? v[0] : \"\";\n"
        + "}\n"
        + "/* Instagram pide entrar: Aló! ya tiene tu sesión (la del puente), se la pone y vuelve al mismo chat. Una sola vez */\n"
        + "if (/^\\/accounts\\/login/.test(location.pathname)) {\n"
        + "setTimeout(function () { if (!sessionStorage.getItem(\"aloEntro\") && window.aloIgEntrar) { sessionStorage.setItem(\"aloEntro\", \"1\"); window.aloIgEntrar(sessionStorage.getItem(\"aloDestino\") || \"\"); } }, 300);\n"
        + "return;\n"
        + "}\n"
        + "sessionStorage.removeItem(\"aloEntro\");\n"
        + "var enLlamada = /^\\/call/.test(location.pathname);\n"
        + "var AUDIO = /(audio call|voice call|llamada de audio|llamada de voz|llamar|chamada de voz|appel audio)/i, VIDEO = /(video call|videollamada|video chat|chamada de vídeo|appel vidéo)/i;\n"
        + "/* mientras se arma la llamada se ve Aló!, no la página de Instagram */\n"
        + "var cortina = null;\n"
        + "function tapar() {\n"
        + "if (cortina || !document.body || !quiere() || quiere() === \"ver\") return;\n"
        + "cortina = document.createElement(\"div\");\n"
        + "cortina.style.cssText = \"position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;color:#fff;font:300 24px 'Segoe UI',Tahoma,sans-serif;text-align:center;background:radial-gradient(90% 60% at 50% 40%,#8c1626,#2a0209 55%,#000)\";\n"
        + "var b = document.createElement(\"b\"); b.style.cssText = \"font-weight:300;font-size:30px\"; b.textContent = sessionStorage.getItem(\"aloNombre\") || \"Instagram\";\n"
        + "var s = document.createElement(\"span\"); s.style.cssText = \"font-size:15px;opacity:.85\"; s.textContent = quiere() === \"video\" ? \"Videollamada por Instagram…\" : \"Llamando por Instagram…\";\n"
        + "var r = document.createElement(\"i\"); r.style.cssText = \"width:220px;height:14px;border:1px solid #050607;border-radius:2px;background:linear-gradient(90deg,#1d1f23 0,#1d1f23 30%,#7dea4c 45%,#7dea4c 55%,#1d1f23 70%) 0 0/300% 100%\"; if (r.animate) r.animate([{ backgroundPosition: \"150% 0\" }, { backgroundPosition: \"-50% 0\" }], { duration: 1800, iterations: Infinity });\n"
        + "var v = document.createElement(\"button\"); v.style.cssText = \"margin-top:18px;padding:7px 14px;border:1px solid #000;border-radius:2px;color:#fff;background:linear-gradient(#4e535b,#202327 50%,#2c3035);font:13px Tahoma\"; v.textContent = \"Ver la página\"; v.onclick = destapar;\n"
        + "cortina.append(b, s, r, v); document.body.appendChild(cortina);\n"
        + "}\n"
        + "function destapar() { if (cortina) { cortina.remove(); cortina = null; } }\n"
        + "var n = 0, t = setInterval(function () {\n"
        + "var cual = enLlamada ? \"entrar\" : quiere();\n"
        + "if (!cual || cual === \"ver\" || ++n > 120) { clearInterval(t); destapar(); return; }\n"
        + "if (!enLlamada) tapar();\n"
        + "var l = document.querySelectorAll(\"svg[aria-label], [role=button], button\");\n"
        + "for (var i = 0; i < l.length; i++) {\n"
        + "var et = l[i].getAttribute(\"aria-label\") || (enLlamada ? l[i].textContent : \"\") || \"\";\n"
        + "if (cortina && cortina.contains(l[i])) continue;\n"
        + "var calza = enLlamada ? /^(start call|join call|iniciar (la )?llamada|unirse( a la llamada)?|empezar llamada)$/i.test(et.trim()) : (cual === \"video\" ? VIDEO : AUDIO).test(et) && !(cual !== \"video\" && VIDEO.test(et));\n"
        + "if (calza) {\n"
        + "var b = l[i].closest(\"[role=button],button,a\") || l[i];\n"
        + "sessionStorage.removeItem(\"aloLlamar\");\n"
        + "clearInterval(t);\n"
        + "b.click();\n"
        + "setTimeout(destapar, 3500);\n"
        + "return;\n"
        + "}\n"
        + "}\n"
        + "}, 500);\n"
        + "})();\n";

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
        boolean video, solo;
        String nombre, usuario;
        try {
            JSONObject d = new JSONObject(datos);
            url = d.getString("url");
            video = d.optBoolean("video");
            solo = d.optBoolean("solo");
            nombre = d.optString("nombre");
            usuario = d.optString("usuario");
        } catch (Exception e) {
            return;
        }
        if (!url.startsWith("https://www.instagram.com/")) return;
        if (capa == null) crear();
        final String destino = url + (url.contains("?") ? "&" : "?") + "alo_llamar=" + (solo ? "ver" : video ? "video" : "audio") + "&alo_nombre=" + android.net.Uri.encode(nombre);
        String ya = CookieManager.getInstance().getCookie("https://www.instagram.com/");
        if (!Motor.encendido(a) || ya != null && ya.contains("sessionid=")) web.loadUrl(destino);
        else entrarCon(usuario, destino);
        a.ponerLlamada(!solo);
    }

    /* con Aló! adentro del celu, la sesión de Instagram ya la tiene el puente: la ventana entra con ella (0.9) */
    private void entrarCon(final String usuario, final String destino) {
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    JSONObject c = new JSONObject(Motor.admin(a, "instagram", new JSONObject().put("usuario", usuario).toString())).getJSONObject("cookies");
                    java.util.Iterator<String> k = c.keys();
                    while (k.hasNext()) {
                        String n = k.next();
                        CookieManager.getInstance().setCookie("https://www.instagram.com/", n + "=" + c.getString(n) + "; Domain=.instagram.com; Path=/; Secure; Max-Age=31536000" + (n.equals("sessionid") ? "; HttpOnly" : ""));
                    }
                } catch (Exception e) {
                    /* sin sesión del puente: se entra a mano, una vez */
                }
                a.runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        if (web != null) web.loadUrl(destino);
                    }
                });
            }
        }, "ig-entrar").start();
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
