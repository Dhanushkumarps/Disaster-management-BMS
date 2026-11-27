package com.bms.rescuelink.data.room

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface SosMessageDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertMessage(message: SosMessage)

    @Query("SELECT * FROM sos_messages ORDER BY timestamp DESC")
    fun getAllMessagesFlow(): Flow<List<SosMessage>>

    @Query("SELECT * FROM sos_messages WHERE isDeliveredToInternet = 0")
    suspend fun getUndeliveredMessages(): List<SosMessage>
    
    @Query("UPDATE sos_messages SET isDeliveredToInternet = 1 WHERE messageId = :messageId")
    suspend fun markAsDelivered(messageId: String)
}
