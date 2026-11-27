package com.bms.rescuelink

import android.content.Intent
import android.os.Bundle
import android.preference.PreferenceManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.bms.rescuelink.mesh.MeshNetworkingService
import com.bms.rescuelink.ui.screens.DashboardScreen
import com.bms.rescuelink.ui.screens.DisasterMapScreen
import com.bms.rescuelink.ui.theme.RescueLinkTheme
import org.osmdroid.config.Configuration

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        
        // Initialize OSMDroid config
        Configuration.getInstance().load(
            applicationContext,
            PreferenceManager.getDefaultSharedPreferences(applicationContext)
        )

        // Start Foreground Mesh Service
        val serviceIntent = Intent(this, MeshNetworkingService::class.java)
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            startForegroundService(serviceIntent)
        } else {
            startService(serviceIntent)
        }

        setContent {
            RescueLinkTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    val navController = rememberNavController()
                    
                    NavHost(navController = navController, startDestination = "dashboard") {
                        composable("dashboard") {
                            DashboardScreen(
                                onSosClick = {
                                    // Trigger local SOS and pass to service
                                    val sosIntent = Intent(this@MainActivity, MeshNetworkingService::class.java)
                                    sosIntent.action = "ACTION_TRIGGER_SOS"
                                    startService(sosIntent)
                                },
                                onMapClick = {
                                    navController.navigate("map")
                                }
                            )
                        }
                        
                        composable("map") {
                            DisasterMapScreen(
                                onBack = { navController.popBackStack() }
                            )
                        }
                    }
                }
            }
        }
    }
}
