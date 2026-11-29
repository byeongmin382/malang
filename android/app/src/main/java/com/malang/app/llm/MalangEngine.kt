package com.malang.app.llm

import android.content.Context
import android.os.SystemClock
import com.google.ai.edge.litertlm.Backend
import com.google.ai.edge.litertlm.Contents
import com.google.ai.edge.litertlm.ConversationConfig
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig
import com.google.ai.edge.litertlm.SamplerConfig
import com.google.ai.edge.litertlm.ThinkingConfig
import com.malang.app.core.MalangPrompts
import com.malang.app.core.RewriteParser
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.File

enum class ActiveBackend(val label: String) {
    GPU("GPU"),
    CPU("CPU"),
}

data class EngineLoadResult(
    val backend: ActiveBackend,
    val loadMs: Long,
    val fallbackNote: String? = null,
)

data class RewriteResult(
    val options: List<String>,
    val rawOutput: String,
    val backend: ActiveBackend?,
    val ttftMs: Long,
    val totalMs: Long,
    val chunkCount: Int,
)

/**
 * Manages the on-device LiteRT-LM Gemma 4 E2B Engine off the UI thread.
 * Tries GPU first (best for Galaxy Z Fold 8 Adreno GPU) and falls back cleanly to CPU.
 */
class MalangEngine(private val context: Context) {
    private val mutex = Mutex()
    private var engine: Engine? = null
    private var loadedPath: String? = null
    private var activeBackend: ActiveBackend? = null

    val currentBackend: ActiveBackend?
        get() = activeBackend

    val isLoaded: Boolean
        get() = engine != null

    suspend fun ensureLoaded(
        modelFile: File,
        preferGpu: Boolean = true,
    ): EngineLoadResult = mutex.withLock {
        val path = modelFile.absolutePath
        if (engine != null && loadedPath == path && activeBackend != null) {
            return@withLock EngineLoadResult(activeBackend!!, 0L)
        }

        closeLocked()

        withContext(Dispatchers.IO) {
            if (!modelFile.exists()) {
                error("Model file not found: $path")
            }

            val cacheDir = context.cacheDir.absolutePath
            var gpuError: Throwable? = null

            if (preferGpu) {
                val startGpu = SystemClock.elapsedRealtime()
                try {
                    val gpuEngine = Engine(
                        EngineConfig(
                            modelPath = path,
                            backend = Backend.GPU(),
                            cacheDir = cacheDir,
                        ),
                    )
                    gpuEngine.initialize()
                    engine = gpuEngine
                    loadedPath = path
                    activeBackend = ActiveBackend.GPU
                    return@withContext EngineLoadResult(
                        backend = ActiveBackend.GPU,
                        loadMs = SystemClock.elapsedRealtime() - startGpu,
                    )
                } catch (t: Throwable) {
                    gpuError = t
                }
            }

            val startCpu = SystemClock.elapsedRealtime()
            val cpuEngine = Engine(
                EngineConfig(
                    modelPath = path,
                    backend = Backend.CPU(),
                    cacheDir = cacheDir,
                ),
            )
            cpuEngine.initialize()
            engine = cpuEngine
            loadedPath = path
            activeBackend = ActiveBackend.CPU
            EngineLoadResult(
                backend = ActiveBackend.CPU,
                loadMs = SystemClock.elapsedRealtime() - startCpu,
                fallbackNote = gpuError?.let { "GPU unavailable (${it.message ?: it.javaClass.simpleName}); fell back to CPU." },
            )
        }
    }

    suspend fun rewrite(
        modelFile: File,
        text: String,
        rewriteLevel: Int,
        emojiLevel: Int,
        count: Int = 3,
        preferGpu: Boolean = true,
        allowEdits: Boolean = false,
    ): RewriteResult {
        val trimmed = text.trim()
        if (trimmed.isEmpty()) {
            return RewriteResult(emptyList(), "", activeBackend, 0L, 0L, 0)
        }

        // Fast path: ORIGINAL + Emoji None needs zero inference.
        if (rewriteLevel <= 0 && emojiLevel <= 0) {
            return RewriteResult(
                options = listOf(trimmed),
                rawOutput = trimmed,
                backend = activeBackend,
                ttftMs = 0L,
                totalMs = 0L,
                chunkCount = 0,
            )
        }

        ensureLoaded(modelFile, preferGpu)

        return mutex.withLock {
            val loadedEngine = engine ?: error("Malang engine is not initialized")
            val backend = activeBackend

            withContext(Dispatchers.IO) {
                if (allowEdits && rewriteLevel <= 0) {
                    val freeform = generateFreeformInsert(
                        loadedEngine = loadedEngine,
                        text = trimmed,
                        emojiLevel = emojiLevel,
                        count = count,
                    )
                    if (freeform != null) {
                        return@withContext freeform.copy(backend = backend)
                    }
                }

                val systemPrompt = MalangPrompts.buildSystemPrompt(
                    rewriteLevel = rewriteLevel,
                    emojiLevel = emojiLevel,
                )
                val userMessage = MalangPrompts.buildUserMessage(
                    text = trimmed,
                    count = count,
                    rewriteLevel = rewriteLevel,
                    emojiLevel = emojiLevel,
                )

                val conversationConfig = ConversationConfig(
                    systemInstruction = Contents.of(systemPrompt),
                    samplerConfig = SamplerConfig(
                        topK = 40,
                        topP = 0.95,
                        temperature = if (rewriteLevel == 0) 0.6 else 0.75,
                    ),
                    extraContext = mapOf("enable_thinking" to false),
                    maxOutputToken = if (rewriteLevel == 0) 384 else 768,
                    thinkingConfig = ThinkingConfig(
                        enableThinking = false,
                        thinkingTokenBudget = 0,
                    ),
                )

                val startMs = SystemClock.elapsedRealtime()
                var firstTokenMs: Long? = null
                var chunks = 0
                val rawBuilder = StringBuilder()

                loadedEngine.createConversation(conversationConfig).use { conversation ->
                    conversation.sendMessageAsync(userMessage).collect { message ->
                        val piece = message.toString()
                        if (piece.isNotEmpty()) {
                            if (firstTokenMs == null) {
                                firstTokenMs = SystemClock.elapsedRealtime() - startMs
                            }
                            chunks += 1
                            rawBuilder.append(piece)
                        }
                    }
                }

                val totalMs = SystemClock.elapsedRealtime() - startMs
                val rawOutput = rawBuilder.toString().trim()
                val options = RewriteParser.parse(
                    rawContent = rawOutput,
                    originalText = trimmed,
                    rewriteLevel = rewriteLevel,
                    count = count,
                )

                RewriteResult(
                    options = options,
                    rawOutput = rawOutput,
                    backend = backend,
                    ttftMs = firstTokenMs ?: totalMs,
                    totalMs = totalMs,
                    chunkCount = chunks,
                )
            }
        }
    }

    private suspend fun generateFreeformInsert(
        loadedEngine: Engine,
        text: String,
        emojiLevel: Int,
        count: Int,
    ): RewriteResult? {
        repeat(2) {
            val systemPrompt = MalangPrompts.buildSystemPrompt(
                rewriteLevel = 0,
                emojiLevel = emojiLevel,
                allowEdits = true,
            )
            val userMessage = MalangPrompts.buildUserMessage(
                text = text,
                count = count,
                rewriteLevel = 0,
                emojiLevel = emojiLevel,
                allowEdits = true,
            )
            val generated = completeConversation(
                loadedEngine = loadedEngine,
                systemPrompt = systemPrompt,
                userMessage = userMessage,
                temperature = 0.6,
                maxTokens = 768,
            )
            val options = RewriteParser.parseFreeformInsert(generated.raw, text, count)
            if (options.isNotEmpty()) {
                return RewriteResult(
                    options = options,
                    rawOutput = generated.raw,
                    backend = null,
                    ttftMs = generated.ttftMs,
                    totalMs = generated.totalMs,
                    chunkCount = generated.chunkCount,
                )
            }
        }
        return null
    }

    private data class Completion(
        val raw: String,
        val ttftMs: Long,
        val totalMs: Long,
        val chunkCount: Int,
    )

    private suspend fun completeConversation(
        loadedEngine: Engine,
        systemPrompt: String,
        userMessage: String,
        temperature: Double,
        maxTokens: Int,
    ): Completion {
        val conversationConfig = ConversationConfig(
            systemInstruction = Contents.of(systemPrompt),
            samplerConfig = SamplerConfig(
                topK = 40,
                topP = 0.95,
                temperature = temperature,
            ),
            extraContext = mapOf("enable_thinking" to false),
            maxOutputToken = maxTokens,
            thinkingConfig = ThinkingConfig(
                enableThinking = false,
                thinkingTokenBudget = 0,
            ),
        )
        val startMs = SystemClock.elapsedRealtime()
        var firstTokenMs: Long? = null
        var chunks = 0
        val rawBuilder = StringBuilder()
        loadedEngine.createConversation(conversationConfig).use { conversation ->
            conversation.sendMessageAsync(userMessage).collect { message ->
                val piece = message.toString()
                if (piece.isNotEmpty()) {
                    if (firstTokenMs == null) {
                        firstTokenMs = SystemClock.elapsedRealtime() - startMs
                    }
                    chunks += 1
                    rawBuilder.append(piece)
                }
            }
        }
        val totalMs = SystemClock.elapsedRealtime() - startMs
        return Completion(
            raw = rawBuilder.toString().trim(),
            ttftMs = firstTokenMs ?: totalMs,
            totalMs = totalMs,
            chunkCount = chunks,
        )
    }

    suspend fun unload() = mutex.withLock {
        withContext(Dispatchers.IO) {
            closeLocked()
        }
    }

    private fun closeLocked() {
        try {
            engine?.close()
        } catch (_: Throwable) {
            // ignore close failures
        } finally {
            engine = null
            loadedPath = null
            activeBackend = null
        }
    }
}
