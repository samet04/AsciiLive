package io.github.samet04.asciilive

import android.annotation.TargetApi
import android.app.ActivityManager
import android.app.Presentation
import android.app.WallpaperColors
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.SharedPreferences
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.os.BatteryManager
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.StatFs
import android.os.SystemClock
import android.service.wallpaper.WallpaperService
import android.util.Log
import android.view.MotionEvent
import android.view.Surface
import android.view.SurfaceHolder
import android.view.ViewConfiguration
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.ImageView
import org.json.JSONObject
import kotlin.math.hypot

/**
 * Der eigentliche Live-Hintergrund. Android gibt einem Wallpaper nur eine Zeichenfläche und kein Fenster.
 * Darum entsteht darauf ein virtueller Bildschirm, und auf dem läuft das Wallpaper in einer WebView – mit Grafikbeschleunigung.
 */
class WallService : WallpaperService() {
    override fun onCreateEngine(): Engine = WallEngine()

    inner class WallEngine : Engine(), SharedPreferences.OnSharedPreferenceChangeListener {
        private val store = Store(this@WallService)
        private val ui = Handler(Looper.getMainLooper())
        private var display: VirtualDisplay? = null
        private var window: Presentation? = null
        private var web: WebView? = null
        private var cover: ImageView? = null // Vorschaubild, bis das Wallpaper gezeichnet hat
        private var surface: Surface? = null
        private var width = 0
        private var height = 0
        private var id = ""
        private var url = ""
        private var ready = false
        private var crashes = 0
        private var lastCrash = 0L
        private var lastMove = 0L
        private var tap = false
        private var downX = 0f
        private var downY = 0f
        private val slop by lazy { ViewConfiguration.get(this@WallService).scaledTouchSlop * 1.5f }

        private val power = object : BroadcastReceiver() {
            override fun onReceive(c: Context?, i: Intent?) = updateRunning()
        }
        private val stats = object : Runnable {
            override fun run() { ui.removeCallbacks(this); if (running() && id == "kacheln") { send(systemInfo()); ui.postDelayed(this, 5000) } }
        }
        private val tilt = Tilt(this@WallService) { x, y -> js("window.AsciiLive&&AsciiLive.tiltTo&&AsciiLive.tiltTo($x,$y)") }
        private val lifted = Runnable { mouse(-1f, -1f, inside = false, down = false) }

        override fun onCreate(holder: SurfaceHolder) {
            super.onCreate(holder)
            store.prefs.registerOnSharedPreferenceChangeListener(this)
            registerReceiver(power, IntentFilter(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED))
            setTouchEventsEnabled(store.settings.optBoolean("touch", true))
        }

        override fun onSurfaceChanged(holder: SurfaceHolder, format: Int, w: Int, h: Int) {
            super.onSurfaceChanged(holder, format, w, h)
            if (w <= 0 || h <= 0 || (w == width && h == height && surface == holder.surface && window != null)) return
            surface = holder.surface; width = w; height = h
            build()
        }

        override fun onSurfaceDestroyed(holder: SurfaceHolder) { release(); surface = null; super.onSurfaceDestroyed(holder) }

        override fun onDestroy() {
            store.prefs.unregisterOnSharedPreferenceChangeListener(this)
            unregisterReceiver(power)
            tilt.set(false)
            ui.removeCallbacksAndMessages(null)
            release()
            super.onDestroy()
        }

        // ------------------------------------------------------------ Aufbau
        private fun build() {
            release()
            val s = surface?.takeIf { it.isValid } ?: return
            try {
                val dm = getSystemService(DisplayManager::class.java)
                val vd = dm.createVirtualDisplay("ascii live", width, height, resources.displayMetrics.densityDpi, s, DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY) ?: return
                display = vd
                val p = Presentation(this@WallService, vd.display)
                p.window?.apply {
                    setType(WindowManager.LayoutParams.TYPE_PRIVATE_PRESENTATION)
                    addFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS)
                    setBackgroundDrawable(ColorDrawable(Color.BLACK))
                    setWindowAnimations(0)
                }
                val root = FrameLayout(p.context)
                val w = newWebView(p.context, Client())
                val img = ImageView(p.context).apply { scaleType = ImageView.ScaleType.CENTER_CROP; setBackgroundColor(Color.BLACK) }
                val full = ViewGroup.LayoutParams.MATCH_PARENT
                root.addView(w, full, full); root.addView(img, full, full)
                p.setContentView(root, ViewGroup.LayoutParams(full, full))
                p.show()
                p.window?.setLayout(full, full)
                window = p; web = w; cover = img; url = ""
                load()
            } catch (e: Exception) {
                Log.e(TAG, "Fenster für das Wallpaper ging nicht auf", e)
                release()
            }
        }

        private fun release() {
            ready = false
            web?.apply { stopLoading(); (parent as? ViewGroup)?.removeView(this); destroy() }
            web = null; cover = null
            try { window?.dismiss() } catch (_: Exception) { /* schon weg */ }
            window = null
            display?.release(); display = null
        }

        private fun load() {
            val w = web ?: return
            val next = store.url(store.current)
            if (next == url) return
            val changed = id != store.current
            val name = store.current
            id = name; url = next; ready = false
            cover?.apply { animate().cancel(); setImageBitmap(thumb(name)); alpha = 1f; visibility = ImageView.VISIBLE }
            w.loadUrl(next)
            if (changed) colors()
        }

        private inner class Client : AssetClient(this@WallService) {
            override fun onPageFinished(view: WebView, u: String) {
                if (view !== web) return
                ready = true
                focus()
                updateRunning()
                stats.run()
                ui.postDelayed({ cover?.takeIf { ready }?.let { c -> c.animate().alpha(0f).setDuration(450).withEndAction { c.visibility = ImageView.GONE; c.setImageDrawable(null) } } }, 500)
            }
            /** Android hat den Darstellungsprozess beendet, meist wegen Speichermangel: Standbild zeigen und neu aufbauen */
            override fun gone() {
                ready = false
                web?.apply { (parent as? ViewGroup)?.removeView(this); destroy() }
                web = null
                cover?.apply { animate().cancel(); setImageBitmap(thumb(store.current)); alpha = 1f; visibility = ImageView.VISIBLE }
                val now = SystemClock.elapsedRealtime()
                if (now - lastCrash > 600_000) crashes = 0
                lastCrash = now
                if (crashes++ < 5) ui.postDelayed({ if (web == null) build() }, 1500L * crashes) // danach bleibt das Standbild
            }
        }

        // ------------------------------------------------------------ Laufen und Ruhen
        private fun running(): Boolean {
            if (!isVisible) return false
            val saver = getSystemService(PowerManager::class.java).isPowerSaveMode
            return !(saver && store.settings.optBoolean("saverStop", true))
        }

        override fun onVisibilityChanged(visible: Boolean) {
            super.onVisibilityChanged(visible)
            if (visible && !isPreview) store.rotateIfDue()
            if (visible) { load(); focus() }
            updateRunning()
        }

        private fun updateRunning() {
            val run = running()
            web?.apply { if (run || isVisible) onResume() else onPause() }
            js("window.AsciiLive&&AsciiLive.setPaused(${!run})")
            if (run) stats.run() else ui.removeCallbacks(stats)
            tilt.set(run && store.depth() > 0)
        }

        /** Fokus-Modus: Das Wallpaper rechnet selbst, es braucht nur Startzeit und Dauer */
        private fun focus() = js("window.AsciiLive&&AsciiLive.setFocus&&AsciiLive.setFocus(${store.focus})")

        override fun onSharedPreferenceChanged(p: SharedPreferences?, key: String?) {
            if (key == Store.DATA) setTouchEventsEnabled(store.settings.optBoolean("touch", true))
            if (isVisible) { load(); focus(); updateRunning() }
            else if (key == Store.CURRENT) colors()
        }

        // ------------------------------------------------------------ Berührungen
        /** Kurz antippen ist ein Klick. Halten, Ziehen und das Wischen zwischen den Startbildschirmen bewegen nur den Zeiger. */
        override fun onTouchEvent(e: MotionEvent) {
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> { ui.removeCallbacks(lifted); tap = true; downX = e.x; downY = e.y; mouse(e.x, e.y, inside = true, down = false) }
                MotionEvent.ACTION_POINTER_DOWN -> tap = false
                MotionEvent.ACTION_MOVE -> {
                    if (hypot(e.x - downX, e.y - downY) > slop) tap = false
                    val now = SystemClock.uptimeMillis()
                    if (now - lastMove >= 16) { lastMove = now; mouse(e.x, e.y, inside = true, down = false) }
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    if (tap && e.actionMasked == MotionEvent.ACTION_UP && e.eventTime - e.downTime < TAP) {
                        val x = e.x; val y = e.y
                        mouse(x, y, inside = true, down = true); ui.postDelayed({ mouse(x, y, inside = true, down = false) }, 70)
                    }
                    tap = false; ui.removeCallbacks(lifted); ui.postDelayed(lifted, 2500)
                }
            }
        }

        private fun mouse(x: Float, y: Float, inside: Boolean, down: Boolean) {
            if (width <= 0) return
            js("postMessage({asciilive:'mouse',fx:${x / width},fy:${y / height},inside:$inside,down:$down},'*')")
        }

        private fun send(json: JSONObject) = js("window.AsciiHost&&AsciiHost($json)")
        private fun js(code: String) { if (ready) web?.evaluateJavascript(code, null) }

        // ------------------------------------------------------------ Daten für „Mein Desktop“
        private fun systemInfo(): JSONObject {
            val gb = 1073741824.0
            val o = JSONObject().put("type", "system")
            val m = ActivityManager.MemoryInfo().also { getSystemService(ActivityManager::class.java).getMemoryInfo(it) }
            val used = (m.totalMem - m.availMem).toDouble()
            o.put("cpu", 0).put("ram", used / m.totalMem).put("ramUsed", used / gb).put("ramTotal", m.totalMem / gb)
            try {
                val s = StatFs(Environment.getDataDirectory().path)
                o.put("disk", 1.0 - s.availableBytes.toDouble() / s.totalBytes).put("diskFree", Math.round(s.availableBytes / gb))
            } catch (_: Exception) { /* Speicher nicht lesbar */ }
            val b = getSystemService(BatteryManager::class.java)
            val level = b.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
            if (level in 0..100) o.put("battery", level / 100.0).put("charging", b.isCharging)
            return o
        }

        // ------------------------------------------------------------ Farben für das System (Material You)
        private fun colors() { if (Build.VERSION.SDK_INT >= 27) notifyColorsChanged() }

        @TargetApi(27)
        override fun onComputeColors(): WallpaperColors? = thumb(store.current)?.let { WallpaperColors.fromBitmap(it) }

        private fun thumb(name: String) = try { assets.open("thumbs/$name.webp").use { BitmapFactory.decodeStream(it) } } catch (_: Exception) { null }
    }

    private companion object { const val TAG = "AsciiLive"; const val TAP = 300 }
}
