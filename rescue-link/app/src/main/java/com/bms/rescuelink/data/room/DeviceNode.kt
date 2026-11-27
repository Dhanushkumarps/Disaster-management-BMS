package com.bms.rescuelink.data.room

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "device_nodes")
data class DeviceNode(
    @PrimaryKey val deviceId: String,
    val lastSeenTimestamp: Long,
    val batteryLevel: Int,
    val hasInternet: Boolean,
    val isClusterLeader: Boolean,
    val clusterId: String?,
    val macAddress: String,    // For direct connection
    val rssi: Int              // Signal strength for physical proximity estimation
)
