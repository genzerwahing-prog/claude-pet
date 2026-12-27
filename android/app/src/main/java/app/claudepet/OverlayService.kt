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
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.Icon
import android.os.Build
import android.os.IBinder
import android.os.SystemClock
import android.provider.Settings
import android.view.Choreographer
import android.view.Gravity
import android.view.MotionEvent
import android.view.VelocityTracker
import android.view.ViewConfiguration
import android.view.WindowManager
import android.webkit.WebView
import kotlin.math.hypot
import kotlin.math.min
import kotlin.random.Random

/** A pet-sized overlay window: touches outside it go to the app underneath. */
class OverlayService : Service() {
    private lateinit var windows: WindowManager
    private lateinit var params: WindowManager.LayoutParams
    private var pet: WebView? = null
    private var dp = 1f
    private var x = 0f
    private var y = 0f
    private var vx = 0f
    private var vy = 0f
    private var targetX = 0f
    private var targetY = 0f
    private var state = "fly"
    private var sent = ""
    private var until = 0L
    private var nextMove = 0L
    private var lastFrame = 0L
    private var downX = 0f
    private var downY = 0f
    private var grabX = 0f
    private var grabY = 0f
    private var moved = false
    private var velocity: VelocityTracker? = null

    private val loop = object : Choreographer.FrameCallback {
        override fun doFrame(nanos: Long) {
            val dt = if (lastFrame == 0L) 0f else min((nanos - lastFrame) / 1e9f, 0.05f)
            lastFrame = nanos
            step(dt)
            Choreographer.getInstance().postFrameCallback(this)
        }
    }

    // Stop animating while the screen is off to save battery
    private val screen = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (intent.action == Intent.ACTION_SCREEN_OFF) pause() else resume()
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
            .setContentTitle("Claude Pet is flying")
            .addAction(Notification.Action.Builder(icon, "Dismiss", stop).build())
            .build()
        if (Build.VERSION.SDK_INT >= 34) startForeground(1, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        else startForeground(1, note)
    }

    private fun addPet() {
        windows = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        dp = resources.displayMetrics.density
        params = WindowManager.LayoutParams(
            (110 * dp).toInt(), (119 * dp).toInt(),
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
            PixelFormat.TRANSLUCENT
        ).apply { gravity = Gravity.TOP or Gravity.START }
        x = 40 * dp
        y = 160 * dp
        params.x = x.toInt()
        params.y = y.toInt()
        val view = WebView(this)
        view.setBackgroundColor(Color.TRANSPARENT)
        view.settings.javaScriptEnabled = true
        view.setOnTouchListener { _, event -> touch(event); true }
        view.loadUrl("file:///android_asset/pet.html")
        windows.addView(view, params)
        pet = view
        registerReceiver(screen, IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_OFF)
            addAction(Intent.ACTION_SCREEN_ON)
        })
        resume()
    }

    private fun touch(e: MotionEvent) {
        // Measure speed in screen coordinates, because the window moves with the finger
        val raw = MotionEvent.obtain(e).apply { setLocation(e.rawX, e.rawY) }
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                velocity = VelocityTracker.obtain().apply { addMovement(raw) }
                downX = e.rawX; downY = e.rawY
                grabX = e.rawX - x; grabY = e.rawY - y
                moved = false
                state = "held"
            }
            MotionEvent.ACTION_MOVE -> {
                velocity?.addMovement(raw)
                x = e.rawX - grabX
                y = e.rawY - grabY
                if (hypot(e.rawX - downX, e.rawY - downY) > ViewConfiguration.get(this).scaledTouchSlop) moved = true
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                velocity?.let {
                    it.addMovement(raw)
                    it.computeCurrentVelocity(1000)
                    vx = it.xVelocity
                    vy = it.yVelocity
                    it.recycle()
                }
                velocity = null
                if (moved) {
                    state = "thrown"
                    until = SystemClock.uptimeMillis() + 2500
                } else {
                    vx = 0f
                    vy = -120 * dp
                    state = "happy"
                    until = SystemClock.uptimeMillis() + 1200
                }
            }
        }
        raw.recycle()
    }

    private fun step(dt: Float) {
        val view = pet ?: return
        val metrics = resources.displayMetrics
        val maxX = (metrics.widthPixels - params.width).toFloat()
        val maxY = metrics.heightPixels - params.height - 48 * dp
        val now = SystemClock.uptimeMillis()
        if (state != "held") {
            if (state == "thrown") {
                vy += 1400 * dp * dt
            } else {
                if (now > nextMove) {
                    targetX = Random.nextFloat() * maxX
                    targetY = Random.nextFloat() * maxY
                    nextMove = now + Random.nextLong(2500, 6000)
                }
                vx += ((targetX - x) * 2 - vx * 2) * dt
                vy += ((targetY - y) * 2 - vy * 2) * dt
            }
            x += vx * dt
            y += vy * dt
            if ((x < 0 && vx < 0) || (x > maxX && vx > 0)) vx *= -0.75f
            if ((y < 0 && vy < 0) || (y > maxY && vy > 0)) { vy *= -0.75f; vx *= 0.9f }
            if (state != "fly" && now > until) state = "fly"
        }
        x = x.coerceIn(0f, maxX)
        y = y.coerceIn(0f, maxY)
        if (params.x != x.toInt() || params.y != y.toInt()) {
            params.x = x.toInt()
            params.y = y.toInt()
            windows.updateViewLayout(view, params)
        }
        val lean = if (state == "fly") (vx / dp / 48).toInt().coerceIn(-4, 4) * 4 else 0
        val js = "window.pose && pose('$state', $lean)"
        if (js != sent) {
            sent = js
            view.evaluateJavascript(js, null)
        }
    }

    private fun resume() {
        Choreographer.getInstance().removeFrameCallback(loop)
        lastFrame = 0L
        pet?.onResume()
        Choreographer.getInstance().postFrameCallback(loop)
    }

    private fun pause() {
        Choreographer.getInstance().removeFrameCallback(loop)
        pet?.onPause()
    }

    override fun onDestroy() {
        pet?.let {
            Choreographer.getInstance().removeFrameCallback(loop)
            unregisterReceiver(screen)
            windows.removeView(it)
            it.destroy()
        }
        pet = null
        super.onDestroy()
    }
}
