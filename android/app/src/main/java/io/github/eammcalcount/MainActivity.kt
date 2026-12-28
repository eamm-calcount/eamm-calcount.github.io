package io.github.eammcalcount

import android.Manifest
import android.app.Activity
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.MediaStore
import android.util.Base64
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.content.FileProvider
import java.io.File

// La app es la web de CalCount dentro de un WebView. Lo que el WebView no trae de serie
// (cámara, elegir archivos, descargar y compartir) se resuelve aquí; el puente CalCountAndroid
// además alimenta el widget de la pantalla de inicio (TodayWidget).
class MainActivity : Activity() {
    private lateinit var web: WebView
    private var pendingCam: PermissionRequest? = null
    private var fileCb: ValueCallback<Array<Uri>>? = null
    private var camUri: Uri? = null
    private var captureAfterPerm = false

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        web = WebView(this)
        setContentView(web)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            @Suppress("DEPRECATION") databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false // el vídeo de la cámara arranca solo
            allowFileAccess = false
        }
        web.addJavascriptInterface(Bridge(), "CalCountAndroid")
        web.webViewClient = object : WebViewClient() {
            // Solo CalCount se abre dentro; cualquier otro enlace va al navegador.
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                if (r.url.host == HOST) return false
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, r.url)) }
                return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(r: PermissionRequest) {
                if (PermissionRequest.RESOURCE_VIDEO_CAPTURE !in r.resources) return r.deny()
                if (camGranted()) r.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
                else { pendingCam = r; requestPermissions(arrayOf(Manifest.permission.CAMERA), REQ_CAM) }
            }

            override fun onShowFileChooser(v: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
                fileCb?.onReceiveValue(null)
                fileCb = cb
                // <input capture> abre la cámara directamente; el resto, el selector de archivos/galería.
                if (p.isCaptureEnabled && p.acceptTypes.any { it.startsWith("image") }) {
                    if (camGranted()) openCamera()
                    else { captureAfterPerm = true; requestPermissions(arrayOf(Manifest.permission.CAMERA), REQ_CAM) }
                } else {
                    try { startActivityForResult(p.createIntent(), REQ_FILE) }
                    catch (e: Exception) { fileCb = null; cb.onReceiveValue(null) }
                }
                return true
            }
        }
        if (state == null || web.restoreState(state) == null) web.loadUrl(URL)
    }

    override fun onSaveInstanceState(out: Bundle) { super.onSaveInstanceState(out); web.saveState(out) }

    // Al volver a la app (p. ej. al día siguiente) la web recalcula hoy y refresca el widget.
    override fun onResume() { super.onResume(); web.evaluateJavascript("window.syncWidget&&syncWidget()", null) }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        // Atrás: cierra la hoja abierta; si no hay, vuelve a Hoy; en Hoy sale de la app.
        web.evaluateJavascript(
            // "cancel" como la tecla Esc: la bienvenida sin perfil lo bloquea y no se cierra.
            "(()=>{const d=[...document.querySelectorAll('dialog[open]')].pop();" +
                "if(d){if(d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close();return 1}" +
                "if(typeof view==='function'&&view.cur&&view.cur!=='hoy'&&typeof profile!=='undefined'&&profile){view('hoy');return 1}return 0})()",
        ) { r -> if (r != "1") finish() }
    }

    private fun camGranted() = checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED

    private fun openCamera() {
        try {
            val f = File(File(cacheDir, "cam").apply { mkdirs() }, "foto-${System.currentTimeMillis()}.jpg")
            camUri = FileProvider.getUriForFile(this, "$packageName.files", f)
            val i = Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, camUri)
                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
            startActivityForResult(i, REQ_SHOT)
        } catch (e: Exception) { fileCb?.onReceiveValue(null); fileCb = null }
    }

    override fun onRequestPermissionsResult(code: Int, perms: Array<String>, res: IntArray) {
        if (code != REQ_CAM) return
        val ok = res.firstOrNull() == PackageManager.PERMISSION_GRANTED
        pendingCam?.let { if (ok) it.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) else it.deny() }
        pendingCam = null
        if (captureAfterPerm) {
            captureAfterPerm = false
            if (ok) openCamera() else { fileCb?.onReceiveValue(null); fileCb = null }
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        val cb = fileCb ?: return
        fileCb = null
        when (code) {
            REQ_FILE -> cb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data))
            REQ_SHOT -> cb.onReceiveValue(if (result == RESULT_OK) camUri?.let { arrayOf(it) } else null)
            else -> cb.onReceiveValue(null)
        }
    }

    // Métodos que la web llama como CalCountAndroid.x(...). Corren en un hilo aparte del WebView.
    inner class Bridge {
        @JavascriptInterface
        fun setToday(json: String) {
            getSharedPreferences(TodayWidget.PREFS, MODE_PRIVATE).edit().putString(TodayWidget.KEY, json).apply()
            TodayWidget.refresh(this@MainActivity)
        }

        // Barra de estado clara u oscura según el tema de la web.
        @JavascriptInterface
        fun setDark(dark: Boolean) = runOnUiThread {
            val c = if (dark) Color.BLACK else Color.WHITE
            window.statusBarColor = c
            window.navigationBarColor = c
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility =
                if (dark) 0 else View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        }

        // Guarda un archivo (copia JSON, CSV, imagen) en Descargas. Devuelve true si se guardó;
        // en Android 9 o anterior abre "Compartir" para que el usuario elija dónde guardarlo.
        @JavascriptInterface
        fun saveFile(b64: String, name: String, mime: String): Boolean {
            val bytes = Base64.decode(b64, Base64.DEFAULT)
            if (Build.VERSION.SDK_INT < 29) { share(bytes, name, mime, null); return false }
            val cv = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, name)
                put(MediaStore.Downloads.MIME_TYPE, mime)
            }
            val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv) ?: return false
            contentResolver.openOutputStream(uri)?.use { it.write(bytes) } ?: return false
            return true
        }

        @JavascriptInterface
        fun shareFile(b64: String, name: String, mime: String, title: String?) =
            share(Base64.decode(b64, Base64.DEFAULT), name, mime, title)

        @JavascriptInterface
        fun shareText(text: String, title: String?) = runOnUiThread {
            val i = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
            if (!title.isNullOrEmpty()) i.putExtra(Intent.EXTRA_SUBJECT, title)
            startActivity(Intent.createChooser(i, title))
        }

        private fun share(bytes: ByteArray, name: String, mime: String, title: String?) {
            val dir = File(cacheDir, "share").apply { mkdirs() }
            val f = File(dir, name.replace(Regex("[\\\\/:*?\"<>|]"), "_")).apply { writeBytes(bytes) }
            val uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.files", f)
            val i = Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            runOnUiThread { startActivity(Intent.createChooser(i, title)) }
        }
    }

    companion object {
        const val HOST = "eamm-calcount.github.io"
        const val URL = "https://$HOST/?app=android"
        const val REQ_CAM = 1
        const val REQ_FILE = 2
        const val REQ_SHOT = 3
    }
}
