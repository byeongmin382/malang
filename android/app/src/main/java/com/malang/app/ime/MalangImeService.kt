package com.malang.app.ime

import android.content.Context
import android.content.Intent
import android.inputmethodservice.InputMethodService
import android.os.Build
import android.view.View
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.ViewCompositionStrategy
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.LifecycleRegistry
import androidx.lifecycle.ViewModelStore
import androidx.lifecycle.ViewModelStoreOwner
import androidx.lifecycle.setViewTreeLifecycleOwner
import androidx.lifecycle.setViewTreeViewModelStoreOwner
import androidx.savedstate.SavedStateRegistry
import androidx.savedstate.SavedStateRegistryController
import androidx.savedstate.SavedStateRegistryOwner
import androidx.savedstate.setViewTreeSavedStateRegistryOwner
import com.malang.app.MalangApp
import com.malang.app.llm.ActiveBackend
import com.malang.app.ui.MalangTheme
import com.malang.app.ui.MainActivity
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

data class ImeUiState(
    val modelReady: Boolean = false,
    val sensitiveField: Boolean = false,
    val draftText: String = "",
    val isSelection: Boolean = false,
    val rewriteLevel: Int = 0,
    val emojiLevel: Int = 3,
    val allowEdits: Boolean = false,
    val busy: Boolean = false,
    val statusText: String? = null,
    val errorText: String? = null,
    val options: List<String> = emptyList(),
    val appliedIndex: Int? = null,
    val undoText: String? = null,
    val undoSelectionOnly: Boolean = false,
    val lastBackend: ActiveBackend? = null,
    val lastTotalMs: Long? = null,
)

/**
 * Switch-to-Malang rewrite keyboard (`InputMethodService`).
 * Users type in Gboard / Samsung Keyboard, tap the globe icon to switch here,
 * tap "Malang it" (~1s on GPU), tap a rewrite card to replace the draft, and switch back.
 */
class MalangImeService :
    InputMethodService(),
    LifecycleOwner,
    ViewModelStoreOwner,
    SavedStateRegistryOwner {

    private val lifecycleRegistry = LifecycleRegistry(this)
    private val store = ViewModelStore()
    private val savedStateRegistryController = SavedStateRegistryController.create(this)
    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    private lateinit var app: MalangApp
    private var rewriteJob: Job? = null

    private var uiState by mutableStateOf(ImeUiState())
    private var rewriteLevelState by mutableIntStateOf(3)
    private var emojiLevelState by mutableIntStateOf(2)

    override val lifecycle: Lifecycle
        get() = lifecycleRegistry

    override val viewModelStore: ViewModelStore
        get() = store

    override val savedStateRegistry: SavedStateRegistry
        get() = savedStateRegistryController.savedStateRegistry

    override fun onCreate() {
        super.onCreate()
        savedStateRegistryController.performRestore(null)
        lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_CREATE)

        app = application as MalangApp
        rewriteLevelState = 0
        emojiLevelState = app.prefs.emojiLevel.coerceIn(1, 5)
        uiState = uiState.copy(
            modelReady = app.modelStorage.isModelReady(),
            rewriteLevel = 0,
            emojiLevel = emojiLevelState,
            allowEdits = app.prefs.allowEdits,
            lastBackend = app.malangEngine.currentBackend,
        )
    }

    override fun onCreateInputView(): View {
        attachTreeOwnersToDecorView()
        return ComposeView(this).apply {
            setViewCompositionStrategy(ViewCompositionStrategy.DisposeOnViewTreeLifecycleDestroyed)
            setContent {
                MalangTheme {
                    MalangKeyboardUi(
                        state = uiState,
                        onSelectEmojiLevel = ::onSelectEmojiLevel,
                        onAllowEdits = ::onAllowEdits,
                        onRefreshDraft = ::refreshDraft,
                        onMalangIt = ::triggerRewrite,
                        onApplyOption = ::applyOption,
                        onUndo = ::undoReplacement,
                        onSwitchBack = ::switchToPreviousKeyboard,
                        onOpenSetupApp = ::openMainApp,
                    )
                }
            }
        }
    }

    override fun onStartInputView(editorInfo: EditorInfo?, restarting: Boolean) {
        super.onStartInputView(editorInfo, restarting)
        attachTreeOwnersToDecorView()
        app.cancelIdleUnload()

        rewriteLevelState = 0
        emojiLevelState = app.prefs.emojiLevel.coerceIn(1, 5)
        val allowEdits = app.prefs.allowEdits

        val sensitive = InputFieldHelper.isSensitiveField(editorInfo)
        val modelReady = app.modelStorage.isModelReady()

        if (sensitive) {
            rewriteJob?.cancel()
            uiState = ImeUiState(
                modelReady = modelReady,
                sensitiveField = true,
                rewriteLevel = 0,
                emojiLevel = emojiLevelState,
                allowEdits = allowEdits,
                lastBackend = app.malangEngine.currentBackend,
            )
            return
        }

        val captured = InputFieldHelper.captureDraft(currentInputConnection)
        val draftChanged = captured?.text != uiState.draftText

        uiState = uiState.copy(
            modelReady = modelReady,
            sensitiveField = false,
            draftText = captured?.text.orEmpty(),
            isSelection = captured?.isSelection ?: false,
            rewriteLevel = rewriteLevelState,
            emojiLevel = emojiLevelState,
            allowEdits = allowEdits,
            lastBackend = app.malangEngine.currentBackend,
            errorText = null,
            // Clear stale cards when switching to a brand-new input field
            options = if (draftChanged) emptyList() else uiState.options,
            appliedIndex = if (draftChanged) null else uiState.appliedIndex,
            undoText = if (draftChanged) null else uiState.undoText,
        )

        // Proactively warm up Gemma 4 E2B in the background while the user looks at sliders
        if (modelReady && !app.malangEngine.isLoaded) {
            serviceScope.launch {
                try {
                    app.malangEngine.ensureLoaded(
                        modelFile = app.modelStorage.modelFile,
                        preferGpu = app.prefs.preferGpu,
                    )
                    uiState = uiState.copy(lastBackend = app.malangEngine.currentBackend)
                } catch (_: Throwable) {
                    // Will report error if the user explicitly taps Malang it
                }
            }
        }
    }

    override fun onWindowShown() {
        super.onWindowShown()
        attachTreeOwnersToDecorView()
        lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_START)
        lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_RESUME)
        app.cancelIdleUnload()
    }

    override fun onWindowHidden() {
        super.onWindowHidden()
        rewriteJob?.cancel()
        lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_PAUSE)
        lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_STOP)
        app.scheduleIdleUnload()
    }

    override fun onDestroy() {
        rewriteJob?.cancel()
        serviceScope.cancel()
        lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_DESTROY)
        store.clear()
        super.onDestroy()
    }

    private fun attachTreeOwnersToDecorView() {
        val decorView = window?.window?.decorView ?: return
        decorView.setViewTreeLifecycleOwner(this)
        decorView.setViewTreeViewModelStoreOwner(this)
        decorView.setViewTreeSavedStateRegistryOwner(this)
    }

    private fun onSelectEmojiLevel(level: Int) {
        val clamped = level.coerceIn(1, 5)
        emojiLevelState = clamped
        app.prefs.emojiLevel = clamped
        uiState = uiState.copy(emojiLevel = clamped, rewriteLevel = 0)
    }

    private fun onAllowEdits(enabled: Boolean) {
        app.prefs.allowEdits = enabled
        uiState = uiState.copy(allowEdits = enabled)
    }

    private fun refreshDraft() {
        if (uiState.sensitiveField) return
        val captured = InputFieldHelper.captureDraft(currentInputConnection)
        uiState = uiState.copy(
            modelReady = app.modelStorage.isModelReady(),
            draftText = captured?.text.orEmpty(),
            isSelection = captured?.isSelection ?: false,
            errorText = null,
            statusText = if (captured == null) "먼저 글을 적고 새로고침 해 주세요." else null,
        )
    }

    private fun triggerRewrite() {
        if (uiState.sensitiveField || uiState.busy) return

        // Re-read the active draft if empty (or if we haven't applied a replacement yet)
        if (uiState.draftText.isBlank() || uiState.appliedIndex == null) {
            val captured = InputFieldHelper.captureDraft(currentInputConnection)
            if (captured != null) {
                uiState = uiState.copy(
                    draftText = captured.text,
                    isSelection = captured.isSelection,
                )
            }
        }

        val draft = uiState.draftText.trim()
        if (draft.isEmpty()) {
            uiState = uiState.copy(
                statusText = "글이 없어요. 평소 키보드로 먼저 적어 주세요.",
                errorText = null,
            )
            return
        }

        val eLevel = uiState.emojiLevel.coerceIn(1, 5)
        val allowEdits = uiState.allowEdits
        val modelReady = app.modelStorage.isModelReady()
        if (!modelReady) {
            uiState = uiState.copy(
                modelReady = false,
                errorText = "이모지네이터 앱에서 먼저 받아 주세요.",
            )
            return
        }

        rewriteJob?.cancel()
        uiState = uiState.copy(
            busy = true,
            errorText = null,
            statusText = null,
            rewriteLevel = 0,
            emojiLevel = eLevel,
        )

        rewriteJob = serviceScope.launch {
            try {
                val res = app.malangEngine.rewrite(
                    modelFile = app.modelStorage.modelFile,
                    text = draft,
                    rewriteLevel = 0,
                    emojiLevel = eLevel,
                    count = 3,
                    preferGpu = app.prefs.preferGpu,
                    allowEdits = allowEdits,
                )
                uiState = uiState.copy(
                    busy = false,
                    options = res.options,
                    appliedIndex = null,
                    lastBackend = res.backend,
                    lastTotalMs = res.totalMs,
                    statusText = if (res.options.isEmpty()) "다시 바꾸기!를 눌러 주세요." else null,
                    errorText = null,
                )
            } catch (_: CancellationException) {
                uiState = uiState.copy(busy = false, statusText = null)
            } catch (t: Throwable) {
                uiState = uiState.copy(
                    busy = false,
                    statusText = null,
                    errorText = t.message ?: "Rewrite failed",
                )
            }
        }
    }

    private fun applyOption(index: Int, optionText: String) {
        if (uiState.sensitiveField) return

        // Snapshot original draft on first replacement so Undo restores the user's original text
        val originalBeforeApply = uiState.undoText ?: uiState.draftText
        val selectionOnly = uiState.undoText?.let { uiState.undoSelectionOnly } ?: uiState.isSelection

        val ok = InputFieldHelper.replaceDraft(
            ic = currentInputConnection,
            replacement = optionText,
            replaceSelectionOnly = selectionOnly,
        )
        if (ok) {
            uiState = uiState.copy(
                appliedIndex = index,
                undoText = originalBeforeApply.ifEmpty { null },
                undoSelectionOnly = selectionOnly,
                statusText = "바꿨어요. 보내려면 Back, 원래 글은 Undo.",
                errorText = null,
            )
        } else {
            uiState = uiState.copy(errorText = "입력창을 바꾸지 못했어요.")
        }
    }

    private fun undoReplacement() {
        val original = uiState.undoText ?: return
        val ok = InputFieldHelper.replaceDraft(
            ic = currentInputConnection,
            replacement = original,
            replaceSelectionOnly = uiState.undoSelectionOnly,
        )
        if (ok) {
            uiState = uiState.copy(
                appliedIndex = null,
                undoText = null,
                draftText = original,
                statusText = "원래 글로 되돌렸어요.",
                errorText = null,
            )
        }
    }

    private fun switchToPreviousKeyboard() {
        val switched = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            switchToPreviousInputMethod()
        } else {
            false
        }
        if (!switched) {
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
            imm?.showInputMethodPicker()
        }
    }

    private fun openMainApp() {
        val intent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        startActivity(intent)
    }
}
