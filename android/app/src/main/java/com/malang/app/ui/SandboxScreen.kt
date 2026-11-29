package com.malang.app.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.view.inputmethod.InputMethodManager
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.malang.app.core.MalangPrefs
import com.malang.app.core.MalangPrompts
import com.malang.app.llm.ActiveBackend
import com.malang.app.llm.DownloadProgress
import com.malang.app.llm.MalangEngine
import com.malang.app.llm.ModelStorage
import com.malang.app.llm.RewriteResult
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import java.util.Locale
import kotlin.math.roundToInt

private data class SamplePrompt(
    val label: String,
    val text: String,
)

private val SAMPLE_PROMPTS = listOf(
    SamplePrompt("밥 먹었어?", "밥 먹었어?"),
    SamplePrompt("보고 싶어", "보고 싶어"),
    SamplePrompt("Did you eat?", "Did you eat?"),
    SamplePrompt("야근 피곤", "오늘 야근해서 너무 피곤해 그냥 눕고 싶다"),
    SamplePrompt(
        "Gemma 3 vent",
        "근데 예상치 못했던 어려운 점이, 비싼 모델 안 쓰고, 구글 Gemma 3로만 만들고 있는데, 좀 아웃풋이 밤티다 ;;",
    ),
)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SandboxScreen(
    modelStorage: ModelStorage,
    malangEngine: MalangEngine,
    prefs: MalangPrefs,
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()

    var imeEnabled by remember { mutableStateOf(isMalangImeEnabled(context)) }
    var modelReady by remember { mutableStateOf(modelStorage.isModelReady()) }
    var partialBytes by remember { mutableStateOf(modelStorage.partialBytes()) }
    var downloadProgress by remember { mutableStateOf<DownloadProgress?>(null) }
    var downloadJob by remember { mutableStateOf<Job?>(null) }
    var engineLoaded by remember { mutableStateOf(malangEngine.isLoaded) }
    var activeBackend by remember { mutableStateOf<ActiveBackend?>(malangEngine.currentBackend) }
    var loadInfo by remember { mutableStateOf<String?>(null) }
    var preferGpu by remember { mutableStateOf(prefs.preferGpu) }

    var inputText by remember { mutableStateOf("") }
    var rewriteSlider by remember { mutableFloatStateOf(prefs.rewriteLevel.toFloat()) }
    var emojiSlider by remember { mutableFloatStateOf(prefs.emojiLevel.toFloat()) }

    var busy by remember { mutableStateOf(false) }
    var statusMessage by remember { mutableStateOf<String?>(null) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var lastResult by remember { mutableStateOf<RewriteResult?>(null) }
    var showRaw by remember { mutableStateOf(false) }

    // Re-check IME enabled status and prefs whenever user returns from Android Settings
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                imeEnabled = isMalangImeEnabled(context)
                modelReady = modelStorage.isModelReady()
                engineLoaded = malangEngine.isLoaded
                activeBackend = malangEngine.currentBackend
                rewriteSlider = prefs.rewriteLevel.toFloat()
                emojiSlider = prefs.emojiLevel.toFloat()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val rewriteLevel = rewriteSlider.roundToInt().coerceIn(0, 5)
    val emojiLevel = emojiSlider.roundToInt().coerceIn(0, 5)
    val rewriteMeta = MalangPrompts.getRewriteMeta(rewriteLevel)
    val emojiMeta = MalangPrompts.getEmojiMeta(emojiLevel)

    fun startDownload() {
        if (downloadJob?.isActive == true) return
        errorMessage = null
        statusMessage = "Downloading Gemma 4 E2B (~2.58 GB)…"
        downloadJob = scope.launch {
            try {
                modelStorage.downloadModel { progress ->
                    downloadProgress = progress
                }
                modelReady = modelStorage.isModelReady()
                partialBytes = modelStorage.partialBytes()
                downloadProgress = null
                statusMessage = "Gemma 4 E2B ready on device."
            } catch (_: CancellationException) {
                partialBytes = modelStorage.partialBytes()
                downloadProgress = null
                statusMessage = "Download paused — tap Resume to continue."
            } catch (t: Throwable) {
                partialBytes = modelStorage.partialBytes()
                downloadProgress = null
                errorMessage = t.message ?: "Download failed"
                statusMessage = null
            }
        }
    }

    fun warmUpEngine() {
        if (busy || !modelReady) return
        busy = true
        errorMessage = null
        statusMessage = "Loading Gemma 4 E2B (${if (preferGpu) "GPU" else "CPU"})…"
        scope.launch {
            try {
                val res = malangEngine.ensureLoaded(modelStorage.modelFile, preferGpu = preferGpu)
                engineLoaded = true
                activeBackend = res.backend
                loadInfo = buildString {
                    append("${res.backend.label} loaded in ${formatDuration(res.loadMs)}")
                    if (res.fallbackNote != null) append(" · ${res.fallbackNote}")
                }
                statusMessage = null
            } catch (t: Throwable) {
                errorMessage = "Engine init failed: ${t.message ?: t.javaClass.simpleName}"
                statusMessage = null
            } finally {
                busy = false
            }
        }
    }

    fun runRewrite() {
        val trimmed = inputText.trim()
        if (trimmed.isEmpty() || busy) return
        if (!modelReady && !(rewriteLevel == 0 && emojiLevel == 0)) {
            errorMessage = "Download Gemma 4 E2B first."
            return
        }

        busy = true
        errorMessage = null
        statusMessage = if (engineLoaded || (rewriteLevel == 0 && emojiLevel == 0)) {
            "Softening on device…"
        } else {
            "Loading Gemma 4 E2B & softening…"
        }

        scope.launch {
            try {
                val res = malangEngine.rewrite(
                    modelFile = modelStorage.modelFile,
                    text = trimmed,
                    rewriteLevel = rewriteLevel,
                    emojiLevel = emojiLevel,
                    count = 3,
                    preferGpu = preferGpu,
                )
                engineLoaded = malangEngine.isLoaded
                activeBackend = res.backend
                lastResult = res
                statusMessage = if (res.options.isEmpty()) {
                    "Model returned unparseable output — inspect raw output below."
                } else {
                    null
                }
            } catch (t: Throwable) {
                errorMessage = "Rewrite failed: ${t.message ?: t.javaClass.simpleName}"
                statusMessage = null
            } finally {
                busy = false
            }
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(MalangBgMid, MalangBgDeep, Color(0xFFFFF8F4)),
                ),
            )
            .safeDrawingPadding()
            .imePadding(),
        contentAlignment = Alignment.TopCenter,
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 600.dp)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 18.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            // Header
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(
                    text = "말랑",
                    fontSize = 44.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = MalangAccentDeep,
                )
                Text(
                    text = "MALANG · ANDROID KEYBOARD POC",
                    fontSize = 12.sp,
                    letterSpacing = 2.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = MalangAccent,
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "On-device Gemma 4 E2B rewrite keyboard + sandbox",
                    fontSize = 13.sp,
                    color = MalangInkSoft,
                    textAlign = TextAlign.Center,
                )
            }

            // Keyboard setup card (Milestone 2)
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = MalangSurface),
                border = BorderStroke(1.dp, MalangBorder),
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Text(
                        text = if (imeEnabled) "Malang Keyboard · Enabled ✓" else "1. Enable Malang Keyboard",
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.sp,
                        color = if (imeEnabled) MalangAccentDeep else MalangInk,
                    )
                    Text(
                        text = if (imeEnabled) {
                            "Type a draft in KakaoTalk / Messages (or the box below), tap the keyboard globe icon to switch to Malang, tap an option to replace, then tap Back ⌨️."
                        } else {
                            "Turn on Malang · 말랑 in Android Keyboard Settings, then switch to it with the globe / keyboard icon whenever you want to soften a draft."
                        },
                        fontSize = 12.sp,
                        color = MalangInkSoft,
                    )
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Button(
                            onClick = {
                                context.startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS))
                            },
                            shape = RoundedCornerShape(999.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (imeEnabled) MalangInkSoft else MalangAccent,
                            ),
                        ) {
                            Text(if (imeEnabled) "Keyboard settings" else "Enable Malang Keyboard")
                        }
                        if (imeEnabled) {
                            OutlinedButton(
                                onClick = {
                                    val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
                                    imm?.showInputMethodPicker()
                                },
                                shape = RoundedCornerShape(999.dp),
                            ) {
                                Text("Switch keyboard")
                            }
                        }
                    }
                }
            }

            // Model setup card
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = MalangSurface),
                border = BorderStroke(1.dp, MalangBorder),
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Gemma 4 E2B · LiteRT-LM",
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp,
                                color = MalangInk,
                            )
                            Text(
                                text = when {
                                    modelReady && engineLoaded ->
                                        "Ready · ${activeBackend?.label ?: "?"} engine loaded (shared with keyboard)"
                                    modelReady ->
                                        "Downloaded (${formatMb(modelStorage.modelFile.length())}) · tap Warm up or use keyboard"
                                    downloadProgress != null -> {
                                        val p = downloadProgress!!
                                        "Downloading ${formatMb(p.downloadedBytes)} / ${formatMb(p.totalBytes)} (${(p.fraction * 100).roundToInt()}%)"
                                    }
                                    partialBytes > 0L ->
                                        "Paused at ${formatMb(partialBytes)} / ${formatMb(ModelStorage.EXPECTED_BYTES)}"
                                    else ->
                                        "Not downloaded yet (~2.58 GB, Apache-2.0, Wi-Fi recommended)"
                                },
                                fontSize = 12.sp,
                                color = MalangInkSoft,
                            )
                        }
                    }

                    downloadProgress?.let { progress ->
                        LinearProgressIndicator(
                            progress = { progress.fraction },
                            modifier = Modifier.fillMaxWidth(),
                            color = MalangAccent,
                            trackColor = MalangBgMid,
                        )
                    }

                    // Backend selector chips
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = "Backend:",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = MalangInkSoft,
                        )
                        FilterChip(
                            selected = preferGpu,
                            onClick = {
                                if (!preferGpu) {
                                    preferGpu = true
                                    prefs.preferGpu = true
                                    scope.launch {
                                        malangEngine.unload()
                                        engineLoaded = false
                                        activeBackend = null
                                    }
                                }
                            },
                            label = { Text("GPU (default)", fontSize = 12.sp) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = MalangBgMid,
                                selectedLabelColor = MalangAccentDeep,
                            ),
                        )
                        FilterChip(
                            selected = !preferGpu,
                            onClick = {
                                if (preferGpu) {
                                    preferGpu = false
                                    prefs.preferGpu = false
                                    scope.launch {
                                        malangEngine.unload()
                                        engineLoaded = false
                                        activeBackend = null
                                    }
                                }
                            },
                            label = { Text("CPU", fontSize = 12.sp) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = MalangBgMid,
                                selectedLabelColor = MalangAccentDeep,
                            ),
                        )
                    }

                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        if (!modelReady) {
                            if (downloadJob?.isActive == true) {
                                OutlinedButton(
                                    onClick = { downloadJob?.cancel() },
                                    shape = RoundedCornerShape(999.dp),
                                ) {
                                    Text("Pause download")
                                }
                            } else {
                                Button(
                                    onClick = { startDownload() },
                                    shape = RoundedCornerShape(999.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = MalangAccent),
                                ) {
                                    Text(if (partialBytes > 0L) "Resume download" else "Download Gemma 4 E2B")
                                }
                            }
                        } else {
                            if (!engineLoaded) {
                                OutlinedButton(
                                    onClick = { warmUpEngine() },
                                    enabled = !busy,
                                    shape = RoundedCornerShape(999.dp),
                                ) {
                                    Text("Warm up")
                                }
                            } else {
                                OutlinedButton(
                                    onClick = {
                                        scope.launch {
                                            malangEngine.unload()
                                            engineLoaded = false
                                            activeBackend = null
                                            loadInfo = "Model unloaded from memory."
                                        }
                                    },
                                    enabled = !busy,
                                    shape = RoundedCornerShape(999.dp),
                                ) {
                                    Text("Unload RAM")
                                }
                            }
                            TextButton(
                                onClick = {
                                    scope.launch {
                                        malangEngine.unload()
                                        modelStorage.deleteModel()
                                        modelReady = false
                                        partialBytes = 0L
                                        engineLoaded = false
                                        activeBackend = null
                                        loadInfo = null
                                        statusMessage = "Deleted local model file."
                                    }
                                },
                                enabled = !busy,
                            ) {
                                Text("Delete model", color = MalangInkSoft)
                            }
                        }
                    }

                    loadInfo?.let { info ->
                        Text(
                            text = info,
                            fontSize = 12.sp,
                            color = MalangInkSoft,
                        )
                    }
                }
            }

            // Sample chips
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                SAMPLE_PROMPTS.forEach { sample ->
                    FilterChip(
                        selected = inputText == sample.text,
                        onClick = { inputText = sample.text },
                        label = { Text(sample.label, fontSize = 12.sp) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = MalangBgMid,
                            selectedLabelColor = MalangAccentDeep,
                        ),
                    )
                }
            }

            // Draft input (also doubles as a live keyboard test field!)
            OutlinedTextField(
                value = inputText,
                onValueChange = { inputText = it },
                modifier = Modifier.fillMaxWidth(),
                label = { Text("Your message (or test Malang Keyboard here)") },
                placeholder = { Text("밥 먹었어? / Did you eat?") },
                minLines = 3,
                maxLines = 6,
                shape = RoundedCornerShape(16.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = MalangSurface,
                    unfocusedContainerColor = MalangSurface,
                    focusedBorderColor = MalangAccent,
                    unfocusedBorderColor = MalangBorder,
                ),
            )

            // Sliders card
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = MalangSurface),
                border = BorderStroke(1.dp, MalangBorder),
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Text(
                            text = "REWRITE STRENGTH",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = MalangInkSoft,
                        )
                        Text(
                            text = rewriteMeta.label,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            color = MalangAccentDeep,
                        )
                    }
                    Slider(
                        value = rewriteSlider,
                        onValueChange = {
                            rewriteSlider = it
                            prefs.rewriteLevel = it.roundToInt().coerceIn(0, 5)
                        },
                        valueRange = 0f..5f,
                        steps = 4,
                        colors = SliderDefaults.colors(
                            thumbColor = MalangAccentDeep,
                            activeTrackColor = MalangAccent,
                            inactiveTrackColor = MalangBgMid,
                        ),
                    )
                    Text(
                        text = if (rewriteLevel == 0) {
                            "Step 4 word-slot mode: 100% original wording lock"
                        } else {
                            "Soft · ${rewriteMeta.label}"
                        },
                        fontSize = 11.sp,
                        color = MalangInkSoft,
                    )

                    Spacer(modifier = Modifier.height(2.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Text(
                            text = "EMOJI SPAM",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = MalangInkSoft,
                        )
                        Text(
                            text = buildString {
                                append(emojiMeta.label)
                                if (emojiMeta.preview.isNotEmpty()) append(" ${emojiMeta.preview}")
                            },
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            color = MalangAccentDeep,
                        )
                    }
                    Slider(
                        value = emojiSlider,
                        onValueChange = {
                            emojiSlider = it
                            prefs.emojiLevel = it.roundToInt().coerceIn(0, 5)
                        },
                        valueRange = 0f..5f,
                        steps = 4,
                        colors = SliderDefaults.colors(
                            thumbColor = MalangAccentDeep,
                            activeTrackColor = MalangAccent,
                            inactiveTrackColor = MalangBgMid,
                        ),
                    )
                }
            }

            // Action row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Button(
                    onClick = { runRewrite() },
                    enabled = inputText.trim().isNotEmpty() && !busy && (modelReady || (rewriteLevel == 0 && emojiLevel == 0)),
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(999.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = MalangAccent),
                ) {
                    Text(
                        text = if (busy) "Softening…" else "Malang it",
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(vertical = 4.dp),
                    )
                }

                if (lastResult != null) {
                    OutlinedButton(
                        onClick = { runRewrite() },
                        enabled = !busy,
                        shape = RoundedCornerShape(999.dp),
                    ) {
                        Text("Regenerate")
                    }
                }
            }

            statusMessage?.let { msg ->
                Text(text = msg, fontSize = 13.sp, color = MalangInkSoft)
            }
            errorMessage?.let { err ->
                Text(text = err, fontSize = 13.sp, color = MalangError)
            }

            // Results
            lastResult?.let { result ->
                val metrics = buildString {
                    append(result.backend?.label ?: "Fast path")
                    append(" · TTFT ${formatDuration(result.ttftMs)}")
                    append(" · Total ${formatDuration(result.totalMs)}")
                    if (result.totalMs > 0L && result.chunkCount > 0) {
                        val cps = result.chunkCount * 1000.0 / result.totalMs.toDouble()
                        append(String.format(Locale.US, " · %.1f chunks/s", cps))
                    }
                }
                Text(
                    text = metrics,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = MalangInkSoft,
                )

                result.options.forEach { option ->
                    Card(
                        onClick = { copyToClipboard(context, option) },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = MalangSurface),
                        border = BorderStroke(1.dp, MalangBorder),
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 14.dp, vertical = 12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = option,
                                modifier = Modifier.weight(1f),
                                fontSize = 15.sp,
                                lineHeight = 22.sp,
                                color = MalangInk,
                            )
                            Text(
                                text = "Copy",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = MalangAccentDeep,
                                modifier = Modifier.padding(start = 12.dp),
                            )
                        }
                    }
                }

                TextButton(onClick = { showRaw = !showRaw }) {
                    Text(
                        text = if (showRaw) "Hide raw model output" else "Show raw model output",
                        color = MalangInkSoft,
                        fontSize = 12.sp,
                    )
                }
                if (showRaw) {
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        colors = CardDefaults.cardColors(containerColor = Color(0x99FFFFFF)),
                        border = BorderStroke(1.dp, MalangBorder),
                    ) {
                        Text(
                            text = result.rawOutput.ifEmpty { "(empty)" },
                            fontFamily = FontFamily.Monospace,
                            fontSize = 11.sp,
                            color = MalangInkSoft,
                            modifier = Modifier.padding(12.dp),
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))
        }
    }
}

private fun isMalangImeEnabled(context: Context): Boolean {
    val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager ?: return false
    val pkg = context.packageName
    return imm.enabledInputMethodList.any { it.packageName == pkg }
}

private fun copyToClipboard(context: Context, text: String) {
    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return
    cm.setPrimaryClip(ClipData.newPlainText("Malang rewrite", text))
    Toast.makeText(context, "Copied", Toast.LENGTH_SHORT).show()
}

private fun formatMb(bytes: Long): String {
    val mb = bytes / (1024.0 * 1024.0)
    return String.format(Locale.US, "%,.0f MB", mb)
}

private fun formatDuration(ms: Long): String {
    return if (ms >= 1000L) {
        String.format(Locale.US, "%.2f s", ms / 1000.0)
    } else {
        "${ms} ms"
    }
}
