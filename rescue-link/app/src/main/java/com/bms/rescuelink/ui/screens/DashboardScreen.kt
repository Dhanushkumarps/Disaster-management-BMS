package com.bms.rescuelink.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bms.rescuelink.ui.theme.AlertAmber
import com.bms.rescuelink.ui.theme.EmergencyRed
import com.bms.rescuelink.ui.theme.SafeGreen

@Composable
fun DashboardScreen(
    onSosClick: () -> Unit,
    onMapClick: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        // Top Bar Area
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("RescueLink", style = MaterialTheme.typography.headlineLarge)
            NetworkStatusIndicator(isConnected = true, peerCount = 4)
        }

        // Main SOS Button
        Spacer(modifier = Modifier.weight(1f))
        
        Button(
            onClick = onSosClick,
            modifier = Modifier
                .size(240.dp)
                .clip(CircleShape),
            colors = ButtonDefaults.buttonColors(containerColor = EmergencyRed)
        ) {
            Text(
                text = "SOS",
                color = Color.White,
                fontSize = 48.sp,
                fontWeight = FontWeight.Bold
            )
        }
        
        Text(
            text = "Press & Hold for 3s or Tap Power Button 8x",
            modifier = Modifier.padding(top = 24.dp),
            color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.7f)
        )
        
        Spacer(modifier = Modifier.weight(1f))

        // Action Buttons
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(bottom = 32.dp),
            horizontalArrangement = Arrangement.SpaceEvenly
        ) {
            Button(onClick = onMapClick) {
                Text("Disaster Map")
            }
            Button(
                onClick = { /* View Cluster Details */ },
                colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.tertiary)
            ) {
                Text("View Cluster (Leader)")
            }
        }
    }
}

@Composable
fun NetworkStatusIndicator(isConnected: Boolean, peerCount: Int) {
    val statusColor = if (isConnected) SafeGreen else AlertAmber
    
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(
            modifier = Modifier
                .size(12.dp)
                .clip(CircleShape)
                .background(statusColor)
        )
        Spacer(modifier = Modifier.width(8.dp))
        Text(
            text = if (isConnected) "$peerCount Nodes" else "Searching...",
            style = MaterialTheme.typography.bodyLarge
        )
    }
}
