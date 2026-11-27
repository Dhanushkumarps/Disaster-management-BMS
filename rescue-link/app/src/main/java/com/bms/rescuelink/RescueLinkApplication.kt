package com.bms.rescuelink

import android.app.Application
import android.content.Intent
import android.content.IntentFilter
import androidx.core.content.ContextCompat
import com.bms.rescuelink.services.HardwareButtonReceiver

class RescueLinkApplication : Application() {

    private lateinit var hardwareButtonReceiver: HardwareButtonReceiver

    override fun onCreate() {
        super.onCreate()
        
        // Register screen on/off receiver globally to track rapid power button presses
        hardwareButtonReceiver = HardwareButtonReceiver()
        val filter = IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_ON)
            addAction(Intent.ACTION_SCREEN_OFF)
        }
        ContextCompat.registerReceiver(
            this,
            hardwareButtonReceiver,
            filter,
            ContextCompat.RECEIVER_NOT_EXPORTED
        )
    }

    override fun onTerminate() {
        super.onTerminate()
        unregisterReceiver(hardwareButtonReceiver)
    }
}
