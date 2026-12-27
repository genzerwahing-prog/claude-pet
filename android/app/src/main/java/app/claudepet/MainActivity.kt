package app.claudepet

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.Toast

class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(64, 64, 64, 64)
        }
        fun button(label: String, action: () -> Unit) =
            box.addView(Button(this).apply { text = label; setOnClickListener { action() } })
        button("Summon pet") { summon() }
        button("Dismiss pet") { stopService(Intent(this, OverlayService::class.java)) }
        button("Mute / unmute sounds") {
            val prefs = getSharedPreferences("pet", MODE_PRIVATE)
            val muted = !prefs.getBoolean("muted", false)
            prefs.edit().putBoolean("muted", muted).apply()
            Toast.makeText(this, if (muted) "Sounds off" else "Sounds on", Toast.LENGTH_SHORT).show()
        }
        setContentView(box)
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
    }

    private fun summon() {
        if (Settings.canDrawOverlays(this)) {
            startForegroundService(Intent(this, OverlayService::class.java))
        } else {
            Toast.makeText(this, "Allow “Display over other apps”, then tap Summon again", Toast.LENGTH_LONG).show()
            startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
        }
    }
}
