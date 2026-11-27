package com.bms.rescuelink.services

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log

class HardwareButtonReceiver : BroadcastReceiver() {

    companion object {
        private const val SOS_PRESS_THRESHOLD = 8
        private const val TIME_WINDOW_MS = 5000L // 5 seconds to press 8 times
        private var pressCount = 0
        private var firstPressTime = 0L
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_SCREEN_OFF || intent.action == Intent.ACTION_SCREEN_ON) {
            val currentTime = System.currentTimeMillis()

            if (pressCount == 0 || (currentTime - firstPressTime > TIME_WINDOW_MS)) {
                // Reset if time window expired or first press
                pressCount = 1
                firstPressTime = currentTime
            } else {
                pressCount++
                Log.d("HardwareButton", "Power button pressed: $pressCount times")

                if (pressCount >= SOS_PRESS_THRESHOLD) {
                    triggerSos(context)
                    pressCount = 0 // Reset after triggering
                }
            }
        }
    }

    private fun triggerSos(context: Context) {
        Log.e("HardwareButton", "SOS TRIGGERED VIA HARDWARE BUTTONS!")
        // TODO: Intent to start SOS transmission via MeshNetworkingService
        val sosIntent = Intent(context, com.bms.rescuelink.mesh.MeshNetworkingService::class.java).apply {
            action = "ACTION_TRIGGER_SOS"
        }
        context.startService(sosIntent)
    }
}
