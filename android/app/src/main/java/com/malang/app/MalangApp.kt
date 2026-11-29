package com.malang.app

import android.app.Application
import android.content.ComponentCallbacks2
import com.malang.app.core.MalangPrefs
import com.malang.app.llm.MalangEngine
import com.malang.app.llm.ModelStorage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Holds process-wide singletons so MainActivity and MalangImeService share
 * the same warm LiteRT-LM Gemma 4 E2B engine (avoiding double-loading ~2.58 GB)
 * and automatically unload after idle timeout or background memory pressure.
 */
class MalangApp : Application() {
    val appScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    lateinit var modelStorage: ModelStorage
        private set
    lateinit var malangEngine: MalangEngine
        private set
    lateinit var prefs: MalangPrefs
        private set

    private var idleUnloadJob: Job? = null

    override fun onCreate() {
        super.onCreate()
        modelStorage = ModelStorage(applicationContext)
        malangEngine = MalangEngine(applicationContext)
        prefs = MalangPrefs(applicationContext)
    }

    fun cancelIdleUnload() {
        idleUnloadJob?.cancel()
        idleUnloadJob = null
    }

    fun scheduleIdleUnload(delayMs: Long = IDLE_UNLOAD_MS) {
        idleUnloadJob?.cancel()
        idleUnloadJob = appScope.launch {
            delay(delayMs)
            if (malangEngine.isLoaded) {
                malangEngine.unload()
            }
        }
    }

    @Suppress("DEPRECATION")
    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        if (level >= ComponentCallbacks2.TRIM_MEMORY_BACKGROUND && malangEngine.isLoaded) {
            appScope.launch {
                malangEngine.unload()
            }
        }
    }

    companion object {
        private const val IDLE_UNLOAD_MS = 5L * 60L * 1000L // 5 minutes
    }
}
