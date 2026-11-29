package com.malang.app.ui

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.malang.app.MalangApp

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        val app = application as MalangApp
        app.cancelIdleUnload()

        setContent {
            MalangTheme {
                SandboxScreen(
                    modelStorage = app.modelStorage,
                    malangEngine = app.malangEngine,
                    prefs = app.prefs,
                )
            }
        }
    }

    override fun onStop() {
        super.onStop()
        (application as MalangApp).scheduleIdleUnload()
    }
}
