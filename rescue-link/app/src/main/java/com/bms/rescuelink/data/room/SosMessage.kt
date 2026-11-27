package com.bms.rescuelink.data.room

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "sos_messages")
data class SosMessage(
    @PrimaryKey val messageId: String,
    val senderId: String,       // deviceId of sender
    val timestamp: Long,
    val latitude: Double,
    val longitude: Double,
    val batteryLevel: Int,
    val disasterType: String,
    val isDeliveredToInternet: Boolean,
    val hopCount: Int
)
