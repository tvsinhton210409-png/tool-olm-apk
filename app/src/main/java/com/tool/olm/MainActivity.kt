package com.tool.olm

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.InsetDrawable
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.webkit.*
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import javax.net.ssl.HttpsURLConnection

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var rootContainer: FrameLayout
    private lateinit var desktopToggleButton: Button

    private var customView: View? = null
    private var customViewCallback: WebChromeClient.CustomViewCallback? = null
    private var cachedScript: String = ""
    private var lastInjectedUrl: String? = null

    private var isDesktopMode = false
    private var isSwitchingMode = false
    private var defaultUserAgent: String = ""
    private val desktopUserAgent =
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36"

    private val currentVersionCode = 4
    private val versionJsonUrl =
        "https://raw.githubusercontent.com/tvsinhton210409-png/tool-olm-apk/main/version.json"
    private val toolScriptUrl =
        "https://raw.githubusercontent.com/tvsinhton210409-png/tool-olm-apk/main/app/src/main/assets/tool_olm.js"

    private val allowedKeyHosts = setOf(
        "olm-key-api.hgtvst09.workers.dev",
        "tool-key-api.nguyenduchuydeptraivcd.workers.dev"
    )

    // Lưu tạm trong RAM của phiên hiện tại: thoát hẳn app mở lại sẽ tự reset
    private val dismissedVersionCodesInSession = mutableSetOf<Int>()

    private val ioExecutor: ExecutorService = Executors.newCachedThreadPool()
    private val isSyncingScript = AtomicBoolean(false)
    private val isCheckingUpdate = AtomicBoolean(false)
    private val mainHandler = Handler(Looper.getMainLooper())

    private inner class KeyBridge(private val targetWebView: WebView) {

        @JavascriptInterface
        fun postJson(url: String, jsonBody: String, callbackId: String) {
            ioExecutor.execute {
                var conn: HttpsURLConnection? = null
                val payload = try {
                    val parsedUrl = URL(url)
                    val host = parsedUrl.host?.lowercase().orEmpty()
                    if (parsedUrl.protocol.equals("https", ignoreCase = true) && host in allowedKeyHosts) {
                        conn = (parsedUrl.openConnection() as HttpsURLConnection).apply {
                            requestMethod = "POST"
                            connectTimeout = 10000
                            readTimeout = 10000
                            doOutput = true
                            setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                            setRequestProperty("Accept", "application/json")
                        }
                        conn.outputStream.use { out ->
                            out.write(jsonBody.toByteArray(Charsets.UTF_8))
                        }
                        val statusCode = conn.responseCode
                        val stream = if (statusCode in 200..299) conn.inputStream else conn.errorStream
                        val responseText = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: "{}"

                        JSONObject().apply {
                            put("status", statusCode)
                            put("body", responseText)
                        }.toString()
                    } else {
                        JSONObject().apply {
                            put("status", 0)
                            put("error", "Domain không được phép")
                        }.toString()
                    }
                } catch (e: Exception) {
                    JSONObject().apply {
                        put("status", 0)
                        put("error", e.message ?: "Native request failed")
                    }.toString()
                } finally {
                    conn?.disconnect()
                }

                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    val safeCb = JSONObject.quote(callbackId)
                    val js = "window.__onNativeKeyResp && window.__onNativeKeyResp($safeCb, $payload);"
                    targetWebView.evaluateJavascript(js, null)
                }
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        rootContainer = FrameLayout(this)
        webView = WebView(this)
        rootContainer.addView(
            webView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )

        addDesktopToggleButton()
        setContentView(rootContainer)

        cachedScript = loadInitialScript()

        setupWebView()
        setupBackNavigation()

        webView.loadUrl("https://olm.vn")
        syncToolScriptFromRemote()
        checkForUpdate()
    }

    private fun getLocalScriptFile(): File = File(filesDir, "tool_olm.js")

    private fun readAssetScript(): String = try {
        assets.open("tool_olm.js").bufferedReader().use { it.readText() }
    } catch (_: Exception) {
        ""
    }

    private fun loadInitialScript(): String {
        val localFile = getLocalScriptFile()
        if (localFile.exists() && localFile.length() > 0L) {
            val localText = try {
                localFile.readText(Charsets.UTF_8)
            } catch (_: Exception) {
                ""
            }
            if (localText.isNotBlank() && isValidJsPayload(localText)) return localText
        }
        return readAssetScript()
    }

    private fun isValidJsPayload(text: String): Boolean {
        val trimmed = text.trimStart()
        if (trimmed.isEmpty()) return false
        if (trimmed.startsWith("<!DOCTYPE html", ignoreCase = true)) return false
        if (trimmed.startsWith("<html", ignoreCase = true)) return false
        return true
    }

    private fun syncToolScriptFromRemote() {
        if (!isSyncingScript.compareAndSet(false, true)) return
        ioExecutor.execute {
            var conn: HttpURLConnection? = null
            try {
                val sep = if (toolScriptUrl.contains("?")) "&" else "?"
                conn = (URL("${toolScriptUrl}${sep}t=${System.currentTimeMillis()}")
                    .openConnection() as HttpURLConnection).apply {
                    connectTimeout = 5000
                    readTimeout = 5000
                    requestMethod = "GET"
                    setRequestProperty("Cache-Control", "no-cache")
                }

                if (conn.responseCode in 200..299) {
                    val body = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                    if (isValidJsPayload(body)) {
                        val localFile = getLocalScriptFile()
                        val tempFile = File(filesDir, "tool_olm.js.tmp")
                        tempFile.writeText(body, Charsets.UTF_8)
                        if (localFile.exists()) localFile.delete()
                        tempFile.renameTo(localFile)

                        mainHandler.post {
                            if (isFinishing || isDestroyed) return@post
                            val changed = body != cachedScript
                            cachedScript = body
                            if (changed && ::webView.isInitialized) {
                                lastInjectedUrl = null
                                injectToolScript(webView, webView.url, forceReinject = true)
                            }
                        }
                    }
                }
            } catch (_: Exception) {
            } finally {
                conn?.disconnect()
                isSyncingScript.set(false)
            }
        }
    }

    private fun addDesktopToggleButton() {
        desktopToggleButton = Button(this).apply {
            textSize = 12f
            setTextColor(Color.WHITE)
            setPadding(dp(12), dp(6), dp(12), dp(6))
            background = GradientDrawable().apply {
                cornerRadius = dp(16).toFloat()
            }
            setOnClickListener { toggleDesktopMode() }
        }
        updateToggleButtonAppearance()

        val params = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            gravity = Gravity.BOTTOM or Gravity.END
            setMargins(0, 0, dp(16), dp(40))
        }

        rootContainer.addView(desktopToggleButton, params)
    }

    private fun updateToggleButtonAppearance() {
        if (isDesktopMode) {
            desktopToggleButton.text = "PC"
            (desktopToggleButton.background as? GradientDrawable)?.setColor(Color.parseColor("#DD0F766E"))
        } else {
            desktopToggleButton.text = "MOBILE"
            (desktopToggleButton.background as? GradientDrawable)?.setColor(Color.parseColor("#CC1E293B"))
        }
    }

    private fun toggleDesktopMode() {
        if (isSwitchingMode) return
        isSwitchingMode = true

        isDesktopMode = !isDesktopMode
        lastInjectedUrl = null
        applyUserAgentAndViewport()
        updateToggleButtonAppearance()

        webView.reload()

        desktopToggleButton.postDelayed({
            isSwitchingMode = false
        }, 1200)
    }

    private fun applyUserAgentAndViewport() {
        val settings = webView.settings
        if (defaultUserAgent.isEmpty()) {
            defaultUserAgent = settings.userAgentString
                .replace("; wv", "")
                .replace("wv", "")
                .trim()
        }

        settings.userAgentString = if (isDesktopMode) desktopUserAgent else defaultUserAgent
        settings.useWideViewPort = true
        settings.loadWithOverviewMode = true
    }

    private fun revealDesktopControlsIfNeeded(view: WebView?) {
        if (!isDesktopMode || view == null) return
        val js = """
            (function() {
                try {
                    var keywords = ['bản cũ', 'phiên bản cũ', 'giao diện cũ', 'quay lại bản cũ', 'old'];
                    var all = document.querySelectorAll('a, button, span, div, li');
                    for (var i = 0; i < all.length; i++) {
                        var el = all[i];
                        var txt = (el.innerText || el.textContent || '').trim().toLowerCase();
                        if (!txt || txt.length > 80) continue;
                        for (var k = 0; k < keywords.length; k++) {
                            if (txt.indexOf(keywords[k]) !== -1) {
                                var cur = el;
                                while (cur && cur !== document.body) {
                                    if (getComputedStyle(cur).display === 'none') {
                                        cur.style.setProperty('display', 'inline-flex', 'important');
                                    }
                                    if (getComputedStyle(cur).visibility === 'hidden') {
                                        cur.style.setProperty('visibility', 'visible', 'important');
                                    }
                                    if (parseFloat(getComputedStyle(cur).opacity || '1') === 0) {
                                        cur.style.setProperty('opacity', '1', 'important');
                                    }
                                    cur = cur.parentElement;
                                }
                                break;
                            }
                        }
                    }
                } catch (e) {}
            })();
        """.trimIndent()
        view.evaluateJavascript(js, null)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.allowFileAccess = true
        settings.allowContentAccess = true
        settings.loadsImagesAutomatically = true
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        settings.setSupportZoom(true)
        settings.builtInZoomControls = true
        settings.displayZoomControls = false
        applyUserAgentAndViewport()

        webView.removeJavascriptInterface("AndroidKeyBridge")
        webView.addJavascriptInterface(KeyBridge(webView), "AndroidKeyBridge")

        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        webView.webViewClient = object : WebViewClient() {
            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                super.onPageStarted(view, url, favicon)
                if (url != null && url != lastInjectedUrl) {
                    lastInjectedUrl = null
                }
                injectToolScript(view, url, forceReinject = false)
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                revealDesktopControlsIfNeeded(view)
                injectToolScript(view, url, forceReinject = true)
                CookieManager.getInstance().flush()
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val targetUrl = request?.url?.toString() ?: return false
                if (!targetUrl.contains("olm.vn")) {
                    return try {
                        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(targetUrl)))
                        true
                    } catch (_: Exception) {
                        false
                    }
                }
                return false
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                if (customView != null) {
                    callback?.onCustomViewHidden()
                    return
                }
                customView = view
                customViewCallback = callback
                webView.visibility = View.GONE
                desktopToggleButton.visibility = View.GONE
                rootContainer.addView(
                    view,
                    FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT,
                        FrameLayout.LayoutParams.MATCH_PARENT
                    )
                )
            }

            override fun onHideCustomView() {
                if (customView == null) return
                rootContainer.removeView(customView)
                customView = null
                customViewCallback?.onCustomViewHidden()
                webView.visibility = View.VISIBLE
                desktopToggleButton.visibility = View.VISIBLE
            }
        }
    }

    private fun injectToolScript(view: WebView?, url: String?, forceReinject: Boolean) {
        if (view == null || cachedScript.isEmpty()) return
        if (url == null || !url.contains("olm.vn")) return
        if (!forceReinject && lastInjectedUrl == url) return
        lastInjectedUrl = url

        val wrapper = """
            (function() {
                try {
                    window.__OLM_APP_INJECTED__ = true;
                    $cachedScript
                    if (document.readyState === 'complete' || document.readyState === 'interactive') {
                        window.dispatchEvent(new Event('DOMContentLoaded'));
                        window.dispatchEvent(new Event('load'));
                    }
                } catch (e) {}
            })();
        """.trimIndent()

        view.evaluateJavascript(wrapper, null)
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (customView != null) {
                    webView.webChromeClient?.onHideCustomView()
                } else if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun showModernUpdateDialog(
        remoteCode: Int,
        versionName: String,
        title: String,
        message: String,
        apkUrl: String,
        forceUpdate: Boolean
    ) {
        if (isFinishing || isDestroyed) return

        val cardBg = GradientDrawable().apply {
            setColor(Color.parseColor("#FFFFFF"))
            cornerRadius = dp(22).toFloat()
            setStroke(dp(1), Color.parseColor("#E2E8F0"))
        }

        val badgeBg = GradientDrawable().apply {
            setColor(Color.parseColor(if (forceUpdate) "#FEE2E2" else "#DBEAFE"))
            cornerRadius = dp(999).toFloat()
        }

        val noteBoxBg = GradientDrawable().apply {
            setColor(Color.parseColor("#F8FAFC"))
            cornerRadius = dp(14).toFloat()
            setStroke(dp(1), Color.parseColor("#E2E8F0"))
        }

        val laterBtnBg = GradientDrawable().apply {
            setColor(Color.parseColor("#F1F5F9"))
            cornerRadius = dp(12).toFloat()
            setStroke(dp(1), Color.parseColor("#CBD5E1"))
        }

        val updateBtnBg = GradientDrawable(
            GradientDrawable.Orientation.LEFT_RIGHT,
            if (forceUpdate) {
                intArrayOf(Color.parseColor("#DC2626"), Color.parseColor("#EA580C"))
            } else {
                intArrayOf(Color.parseColor("#2563EB"), Color.parseColor("#0284C7"))
            }
        ).apply {
            cornerRadius = dp(12).toFloat()
        }

        val cardLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = cardBg
            setPadding(dp(20), dp(20), dp(20), dp(18))
        }

        val topRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val badgeText = TextView(this).apply {
            text = when {
                forceUpdate && versionName.isNotBlank() -> "BẮT BUỘC v$versionName"
                forceUpdate -> "BẮT BUỘC #$remoteCode"
                versionName.isNotBlank() -> "BẢN MỚI v$versionName"
                else -> "BẢN MỚI #$remoteCode"
            }
            textSize = 11f
            setTypeface(typeface, Typeface.BOLD)
            setTextColor(Color.parseColor(if (forceUpdate) "#B91C1C" else "#1D4ED8"))
            background = badgeBg
            setPadding(dp(10), dp(4), dp(10), dp(4))
        }
        topRow.addView(badgeText)
        cardLayout.addView(topRow)

        val titleView = TextView(this).apply {
            text = title
            textSize = 18f
            setTypeface(typeface, Typeface.BOLD)
            setTextColor(Color.parseColor("#0F172A"))
            setPadding(0, dp(10), 0, dp(8))
        }
        cardLayout.addView(titleView)

        val noteBox = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = noteBoxBg
            setPadding(dp(14), dp(12), dp(14), dp(12))
        }

        val messageView = TextView(this).apply {
            text = message
            textSize = 13.5f
            setTextColor(Color.parseColor("#334155"))
            setLineSpacing(dp(3).toFloat(), 1.15f)
        }
        noteBox.addView(messageView)

        val noteParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            topMargin = dp(2)
            bottomMargin = dp(18)
        }
        cardLayout.addView(noteBox, noteParams)

        val buttonRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.END
        }

        val laterButton = Button(this).apply {
            text = "Để sau"
            isAllCaps = false
            textSize = 13.5f
            setTextColor(Color.parseColor("#475569"))
            background = laterBtnBg
            setPadding(dp(16), dp(10), dp(16), dp(10))
            minHeight = 0
            minimumHeight = 0
            visibility = if (forceUpdate) View.GONE else View.VISIBLE
        }

        val updateButton = Button(this).apply {
            text = "Cập nhật ngay"
            isAllCaps = false
            textSize = 13.5f
            setTypeface(typeface, Typeface.BOLD)
            setTextColor(Color.WHITE)
            background = updateBtnBg
            setPadding(dp(18), dp(10), dp(18), dp(10))
            minHeight = 0
            minimumHeight = 0
        }

        val laterParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            marginEnd = dp(10)
        }

        val updateParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        )

        buttonRow.addView(laterButton, laterParams)
        buttonRow.addView(updateButton, updateParams)
        cardLayout.addView(buttonRow)

        val dialog = AlertDialog.Builder(this)
            .setView(cardLayout)
            .setCancelable(!forceUpdate)
            .create()

        dialog.setCanceledOnTouchOutside(!forceUpdate)

        if (forceUpdate) {
            dialog.setOnKeyListener { _, keyCode, _ ->
                keyCode == KeyEvent.KEYCODE_BACK
            }
        }

        dialog.window?.setBackgroundDrawable(
            InsetDrawable(ColorDrawable(Color.TRANSPARENT), dp(18), dp(18), dp(18), dp(18))
        )

        laterButton.setOnClickListener {
            dismissedVersionCodesInSession.add(remoteCode)
            dialog.dismiss()
        }

        updateButton.setOnClickListener {
            try {
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(apkUrl)))
            } catch (_: Exception) {
            }
        }

        dialog.show()
    }

    private fun checkForUpdate() {
        if (!isCheckingUpdate.compareAndSet(false, true)) return
        ioExecutor.execute {
            var conn: HttpURLConnection? = null
            try {
                val sep = if (versionJsonUrl.contains("?")) "&" else "?"
                conn = (URL("${versionJsonUrl}${sep}t=${System.currentTimeMillis()}")
                    .openConnection() as HttpURLConnection).apply {
                    connectTimeout = 4000
                    readTimeout = 4000
                    requestMethod = "GET"
                }

                if (conn.responseCode in 200..299) {
                    val body = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                    val json = JSONObject(body)
                    val remoteCode = json.optInt("versionCode", 0)
                    val versionName = json.optString("version", "")
                    val title = json.optString("title", "Bản cập nhật mới")
                    val message = json.optString("message", "Đã có phiên bản mới.")
                    val apkUrl = json.optString("apk_url", "")
                    val forceUpdate = json.optBoolean("force_update", false)

                    if (
                        remoteCode > currentVersionCode &&
                        (forceUpdate || !dismissedVersionCodesInSession.contains(remoteCode)) &&
                        apkUrl.isNotBlank()
                    ) {
                        mainHandler.post {
                            showModernUpdateDialog(
                                remoteCode = remoteCode,
                                versionName = versionName,
                                title = title,
                                message = message,
                                apkUrl = apkUrl,
                                forceUpdate = forceUpdate
                            )
                        }
                    }
                }
            } catch (_: Exception) {
            } finally {
                conn?.disconnect()
                isCheckingUpdate.set(false)
            }
        }
    }

    override fun onDestroy() {
        mainHandler.removeCallbacksAndMessages(null)
        if (::webView.isInitialized) {
            webView.removeJavascriptInterface("AndroidKeyBridge")
            rootContainer.removeView(webView)
            webView.destroy()
        }
        ioExecutor.shutdownNow()
        super.onDestroy()
    }
}
