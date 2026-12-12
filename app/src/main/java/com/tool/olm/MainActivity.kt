package com.tool.olm

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.webkit.*
import android.widget.Button
import android.widget.FrameLayout
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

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

    private val currentVersionCode = 2
    private val versionJsonUrl =
        "https://raw.githubusercontent.com/tvsinhton210409-png/tool-olm-apk/main/version.json"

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

        cachedScript = try {
            assets.open("tool_olm.js").bufferedReader().use { it.readText() }
        } catch (_: Exception) {
            ""
        }

        setupWebView()
        setupBackNavigation()

        webView.loadUrl("https://olm.vn")
        checkForUpdate()
    }

    private fun addDesktopToggleButton() {
        desktopToggleButton = Button(this).apply {
            textSize = 12f
            setTextColor(Color.WHITE)
            setPadding(24, 12, 24, 12)
            background = GradientDrawable().apply {
                cornerRadius = 32f
            }
            setOnClickListener {
                toggleDesktopMode()
            }
        }
        updateToggleButtonAppearance()

        val params = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            gravity = Gravity.BOTTOM or Gravity.END
            setMargins(0, 0, 32, 80)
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

        if (isDesktopMode) {
            settings.userAgentString = desktopUserAgent
            settings.useWideViewPort = true
            settings.loadWithOverviewMode = true
        } else {
            settings.userAgentString = defaultUserAgent
            settings.useWideViewPort = true
            settings.loadWithOverviewMode = true
        }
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
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(targetUrl)))
                        return true
                    } catch (_: Exception) {}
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

    private fun checkForUpdate() {
        Thread {
            try {
                val prefs = getSharedPreferences("tool_olm_update_prefs", MODE_PRIVATE)
                val ignoredCode = prefs.getInt("ignored_version_code", -1)

                val sep = if (versionJsonUrl.contains("?")) "&" else "?"
                val conn = (URL("${versionJsonUrl}${sep}t=${System.currentTimeMillis()}")
                    .openConnection() as HttpURLConnection).apply {
                    connectTimeout = 3500
                    readTimeout = 3500
                    requestMethod = "GET"
                }

                if (conn.responseCode in 200..299) {
                    val body = conn.inputStream.bufferedReader().use { it.readText() }
                    val json = JSONObject(body)
                    val remoteCode = json.optInt("versionCode", 0)
                    val versionName = json.optString("version", "")
                    val title = json.optString("title", "Bản cập nhật mới")
                    val message = json.optString("message", "Đã có phiên bản mới.")
                    val apkUrl = json.optString("apk_url", "")

                    if (remoteCode > currentVersionCode && remoteCode != ignoredCode && apkUrl.isNotBlank()) {
                        runOnUiThread {
                            if (!isFinishing && !isDestroyed) {
                                val dialogTitle = if (versionName.isNotBlank()) "$title ($versionName)" else title
                                AlertDialog.Builder(this)
                                    .setTitle(dialogTitle)
                                    .setMessage(message)
                                    .setPositiveButton("Cập nhật") { _, _ ->
                                        try {
                                            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(apkUrl)))
                                        } catch (_: Exception) {}
                                    }
                                    .setNegativeButton("Để sau") { _, _ ->
                                        prefs.edit().putInt("ignored_version_code", remoteCode).apply()
                                    }
                                    .show()
                            }
                        }
                    }
                }
                conn.disconnect()
            } catch (_: Exception) {
            }
        }.start()
    }
}
