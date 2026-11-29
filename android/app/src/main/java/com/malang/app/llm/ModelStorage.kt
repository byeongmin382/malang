package com.malang.app.llm

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

data class DownloadProgress(
    val downloadedBytes: Long,
    val totalBytes: Long,
) {
    val fraction: Float
        get() = if (totalBytes > 0L) (downloadedBytes.toFloat() / totalBytes.toFloat()).coerceIn(0f, 1f) else 0f
}

/**
 * Manages on-device storage and resumable HTTP download of `gemma-4-E2B-it.litertlm`.
 * Never bundles the 2.58 GB model in the APK or `assets/`.
 */
class ModelStorage(context: Context) {
    private val modelsDir: File = File(context.filesDir, "models")

    val modelFile: File
        get() = File(modelsDir, MODEL_FILENAME)

    val partialFile: File
        get() = File(modelsDir, "$MODEL_FILENAME.part")

    fun isModelReady(): Boolean {
        val f = modelFile
        return f.exists() && f.length() >= MIN_VALID_BYTES
    }

    fun partialBytes(): Long {
        val p = partialFile
        return if (p.exists()) p.length() else 0L
    }

    fun deleteModel(): Boolean {
        var deleted = false
        if (partialFile.exists()) deleted = partialFile.delete() || deleted
        if (modelFile.exists()) deleted = modelFile.delete() || deleted
        return deleted
    }

    /**
     * Resumable download into `filesDir/models/gemma-4-E2B-it.litertlm.part`,
     * atomically renamed to `gemma-4-E2B-it.litertlm` once complete.
     */
    suspend fun downloadModel(
        onProgress: (DownloadProgress) -> Unit,
    ): File = withContext(Dispatchers.IO) {
        if (!modelsDir.exists() && !modelsDir.mkdirs()) {
            throw IOException("Could not create models directory: ${modelsDir.absolutePath}")
        }
        if (isModelReady()) {
            onProgress(DownloadProgress(modelFile.length(), modelFile.length()))
            return@withContext modelFile
        }

        val part = partialFile
        val existingBytes = if (part.exists()) part.length() else 0L

        val neededBytes = maxOf(0L, EXPECTED_BYTES - existingBytes) + 128L * 1024L * 1024L
        if (modelsDir.usableSpace < neededBytes) {
            val freeMb = modelsDir.usableSpace / (1024 * 1024)
            throw IOException("Not enough free storage (${freeMb} MB free; need ~2,700 MB for Gemma 4 E2B).")
        }

        val connection = openFollowingRedirects(MODEL_URL, existingBytes)
        try {
            val code = connection.responseCode
            val resumeAccepted = code == HttpURLConnection.HTTP_PARTIAL && existingBytes > 0L
            if (code != HttpURLConnection.HTTP_OK && !resumeAccepted) {
                throw IOException("Model download failed (HTTP $code)")
            }

            val contentLength = connection.contentLengthLong
            val startOffset = if (resumeAccepted) existingBytes else 0L
            val totalBytes = when {
                contentLength > 0L -> startOffset + contentLength
                else -> EXPECTED_BYTES
            }

            if (!resumeAccepted && part.exists()) {
                part.delete()
            }

            onProgress(DownloadProgress(startOffset, totalBytes))

            var downloaded = startOffset
            var lastEmit = 0L
            val buffer = ByteArray(128 * 1024)

            connection.inputStream.use { input ->
                FileOutputStream(part, resumeAccepted).use { output ->
                    while (true) {
                        currentCoroutineContext().ensureActive()
                        val read = input.read(buffer)
                        if (read == -1) break
                        output.write(buffer, 0, read)
                        downloaded += read
                        val now = System.currentTimeMillis()
                        if (now - lastEmit >= 150L) {
                            onProgress(DownloadProgress(downloaded, totalBytes))
                            lastEmit = now
                        }
                    }
                    output.flush()
                }
            }

            onProgress(DownloadProgress(downloaded, totalBytes))

            if (downloaded < MIN_VALID_BYTES) {
                throw IOException("Downloaded file is smaller than expected ($downloaded bytes).")
            }
            if (contentLength > 0L && downloaded < totalBytes) {
                throw IOException("Download ended early ($downloaded / $totalBytes bytes). Tap Resume to continue.")
            }

            if (modelFile.exists()) {
                modelFile.delete()
            }
            if (!part.renameTo(modelFile)) {
                throw IOException("Could not finalize downloaded model file.")
            }
            modelFile
        } finally {
            connection.disconnect()
        }
    }

    private fun openFollowingRedirects(
        startUrl: String,
        rangeStart: Long,
        maxRedirects: Int = 6,
    ): HttpURLConnection {
        var currentUrl = startUrl
        repeat(maxRedirects) {
            val conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = 20_000
                readTimeout = 60_000
                requestMethod = "GET"
                if (rangeStart > 0L) {
                    setRequestProperty("Range", "bytes=$rangeStart-")
                }
                setRequestProperty("User-Agent", "MalangAndroid/0.1")
            }
            val code = conn.responseCode
            if (code in listOf(
                    HttpURLConnection.HTTP_MOVED_PERM,
                    HttpURLConnection.HTTP_MOVED_TEMP,
                    HttpURLConnection.HTTP_SEE_OTHER,
                    307,
                    308,
                )
            ) {
                val location = conn.getHeaderField("Location")
                conn.disconnect()
                if (location.isNullOrBlank()) {
                    throw IOException("Redirect without Location header (HTTP $code)")
                }
                currentUrl = URL(URL(currentUrl), location).toString()
            } else {
                return conn
            }
        }
        throw IOException("Too many redirects downloading model")
    }

    companion object {
        const val MODEL_FILENAME = "gemma-4-E2B-it.litertlm"
        const val MODEL_URL =
            "https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/main/$MODEL_FILENAME"
        const val EXPECTED_BYTES = 2_583_085_056L
        const val MIN_VALID_BYTES = 2_000_000_000L
    }
}
