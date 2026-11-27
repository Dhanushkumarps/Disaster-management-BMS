package com.bms.rescuelink.domain

import com.bms.rescuelink.data.room.DeviceNode
import kotlin.random.Random

class ClusterElectionManager {

    /**
     * Determines whether this device should promote itself to Cluster Leader based on visible neighbors.
     * Criteria:
     * 1. Internet connection overrules everything else.
     * 2. Highest battery > 50%.
     * 3. Highest RSSI accumulated score (most central node).
     * 4. Tie-breaker via Device MAC/ID string comparison.
     */
    fun shouldBecomeLeader(myDevice: DeviceNode, neighbors: List<DeviceNode>): Boolean {
        if (myDevice.hasInternet) return true
        
        // Find if anyone else has internet
        if (neighbors.any { it.hasInternet }) return false
        
        // Filter out low battery candidates
        val viableCandidates = (neighbors + myDevice).filter { it.batteryLevel >= 40 }
        
        if (viableCandidates.isEmpty()) {
            return false // Too low battery to sustain mesh leadership routing overhead
        }
        
        val bestCandidate = viableCandidates.maxWithOrNull(
            compareBy<DeviceNode> { it.batteryLevel }
            .thenBy { it.rssi } // Simulated centrality
            .thenBy { it.deviceId } // Tie breaker
        )
        
        return bestCandidate?.deviceId == myDevice.deviceId
    }
}
