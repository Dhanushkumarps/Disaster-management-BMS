package com.bms.rescuelink.mesh

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import com.bms.rescuelink.R

class MeshNetworkingService : Service() {

    companion object {
        private const val NOTIFICATION_ID = 1001
        private const val CHANNEL_ID = "rescue_link_mesh_channel"
        private const val TAG = "MeshNetworkingService"
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        startForeground(NOTIFICATION_ID, createNotification())
        
        // TODO: Initialize BLE Advertising and Scanning here
        Log.d(TAG, "Mesh Service Created and running in Foreground")
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == "ACTION_TRIGGER_SOS") {
            handleSosTrigger()
        }
        // STICKY to ensure it restarts if killed by system to keep mesh alive
        return START_STICKY
    }

    private fun handleSosTrigger() {
        Log.e(TAG, "Broadcasting SOS to Mesh Cluster...")
        // TODO: Create SosMessage packet and broadcast via BLE/WifiDirect
    }

    override fun onBind(intent: Intent?): IBinder? {
        return null
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val serviceChannel = NotificationChannel(
                CHANNEL_ID,
                "RescueLink Mesh Service",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Keeps the disaster communication mesh network active"
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(serviceChannel)
        }
    }

    private fun createNotification(): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("RescueLink Network Active")
            .setContentText("Maintaining mesh connections for emergency alerts")
            .setSmallIcon(R.drawable.ic_notification)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }
}
