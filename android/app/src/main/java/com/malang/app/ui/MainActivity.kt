package com.malang.app.ui

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.lifecycle.lifecycleScope
import com.malang.app.llm.MalangEngine
import com.malang.app.llm.ModelStorage
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private lateinit var modelStorage: ModelStorage
    private lateinit var malangEngine: MalangEngine

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        modelStorage = ModelStorage(applicationContext)
        malangEngine = MalangEngine(applicationContext)

        setContent {
            MalangTheme {
                SandboxScreen(
                    modelStorage = modelStorage,
                    malangEngine = malangEngine,
                )
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        if (isFinishing) {
            lifecycleScope.launch {
                malangEngine.unload()
            }
        }
    }
}
