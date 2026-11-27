package com.bms.rescuelink.data.room

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface DeviceNodeDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertOrUpdateNode(node: DeviceNode)

    @Query("SELECT * FROM device_nodes WHERE ((:currentTime - lastSeenTimestamp) < 300000)") // Active last 5 mins
    fun getActiveNodesFlow(currentTime: Long): Flow<List<DeviceNode>>
    
    @Query("SELECT * FROM device_nodes WHERE isClusterLeader = 1 AND ((:currentTime - lastSeenTimestamp) < 300000)")
    suspend fun getActiveClusterLeaders(currentTime: Long): List<DeviceNode>

    @Query("DELETE FROM device_nodes WHERE (:currentTime - lastSeenTimestamp) >= 300000") // 5 minutes stale
    suspend fun deleteStaleNodes(currentTime: Long)
}
