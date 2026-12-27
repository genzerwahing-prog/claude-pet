package app.claudepet

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.Icon
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.WindowInsets
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView

/** Shows the ragdoll in a window just big enough to hold it. The physics is in web/ragdoll.js. */
class OverlayService : Service() {
    private lateinit var windows: WindowManager
    private lateinit var params: WindowManager.LayoutParams
    private var pet: WebView? = null
    private var dp = 1f
    @Volatile private var screenW = 0f
    @Volatile private var screenH = 0f

    // Stop animating while the screen is off to save battery
    private val screen = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (intent.action == Intent.ACTION_SCREEN_OFF) pet?.onPause() else pet?.onResume()
        }
    }

    /** Called from the page's JavaScript, in dp. */
    inner class Host {
        @JavascriptInterface fun width() = screenW
        @JavascriptInterface fun height() = screenH
        @JavascriptInterface fun place(x: Float, y: Float, w: Float, h: Float) {
            pet?.post { move(x, y, w, h) }
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        goForeground()
        if (intent?.action == "stop" || !Settings.canDrawOverlays(this)) stopSelf()
        else if (pet == null) addPet()
        return START_NOT_STICKY
    }

    private fun goForeground() {
        getSystemService(NotificationManager::class.java)
            .createNotificationChannel(NotificationChannel("pet", "Floating pet", NotificationManager.IMPORTANCE_LOW))
        val stop = PendingIntent.getService(
            this, 0, Intent(this, OverlayService::class.java).setAction("stop"), PendingIntent.FLAG_IMMUTABLE)
        val icon = Icon.createWithResource(this, android.R.drawable.ic_menu_close_clear_cancel)
        val note = Notification.Builder(this, "pet")
            .setSmallIcon(android.R.drawable.star_on)
            .setContentTitle("Chibi Pet is floating")
            .addAction(Notification.Action.Builder(icon, "Dismiss", stop).build())
            .build()
        if (Build.VERSION.SDK_INT >= 34) startForeground(1, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        else startForeground(1, note)
    }

    private fun addPet() {
        windows = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        dp = resources.displayMetrics.density
        measureScreen()
        params = WindowManager.LayoutParams(
            (128 * dp).toInt(), (224 * dp).toInt(),
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS or WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            // Window positions must match the raw screen coordinates of touches
            if (Build.VERSION.SDK_INT >= 28) layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            if (Build.VERSION.SDK_INT >= 30) fitInsetsTypes = 0
        }
        val view = WebView(this)
        view.setBackgroundColor(Color.TRANSPARENT)
        view.settings.javaScriptEnabled = true
        view.addJavascriptInterface(Host(), "Host")
        view.setOnTouchListener { _, e ->
            if (e.actionMasked <= MotionEvent.ACTION_CANCEL) view.evaluateJavascript(
                "window.touch && touch(${e.actionMasked},${e.rawX / dp},${e.rawY / dp},${e.eventTime})", null)
            true
        }
        view.loadUrl("file:///android_asset/pet.html")
        windows.addView(view, params)
        pet = view
        registerReceiver(screen, IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_OFF)
            addAction(Intent.ACTION_SCREEN_ON)
        })
    }

    private fun move(cx: Float, cy: Float, w: Float, h: Float) {
        val view = pet ?: return
        val width = (w * dp).toInt()
        val height = (h * dp).toInt()
        val left = (cx * dp - width / 2f).toInt()
        val top = (cy * dp - height / 2f).toInt()
        if (left == params.x && top == params.y && width == params.width && height == params.height) return
        params.x = left
        params.y = top
        params.width = width
        params.height = height
        windows.updateViewLayout(view, params)
    }

    private fun measureScreen() {
        if (Build.VERSION.SDK_INT >= 30) {
            val metrics = windows.currentWindowMetrics
            val nav = metrics.windowInsets.getInsetsIgnoringVisibility(WindowInsets.Type.navigationBars())
            screenW = metrics.bounds.width() / dp
            screenH = (metrics.bounds.height() - nav.bottom) / dp
        } else {
            screenW = resources.displayMetrics.widthPixels / dp
            screenH = resources.displayMetrics.heightPixels / dp
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        if (pet != null) measureScreen()
    }

    override fun onDestroy() {
        pet?.let {
            unregisterReceiver(screen)
            windows.removeView(it)
            it.destroy()
        }
        pet = null
        super.onDestroy()
    }
}
