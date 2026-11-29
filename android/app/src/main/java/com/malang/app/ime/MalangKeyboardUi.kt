package com.malang.app.ime

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.malang.app.core.MalangPrompts
import com.malang.app.ui.MalangAccent
import com.malang.app.ui.MalangAccentDeep
import com.malang.app.ui.MalangBgDeep
import com.malang.app.ui.MalangBgMid
import com.malang.app.ui.MalangBorder
import com.malang.app.ui.MalangError
import com.malang.app.ui.MalangInk
import com.malang.app.ui.MalangInkSoft
import com.malang.app.ui.MalangSurface
import java.util.Locale

@Composable
fun MalangKeyboardUi(
    state: ImeUiState,
    onSelectRewriteLevel: (Int) -> Unit,
    onSelectEmojiLevel: (Int) -> Unit,
    onRefreshDraft: () -> Unit,
    onMalangIt: () -> Unit,
    onApplyOption: (Int, String) -> Unit,
    onUndo: () -> Unit,
    onSwitchBack: () -> Unit,
    onOpenSetupApp: () -> Unit,
) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .background(
                Brush.verticalGradient(
                    colors = listOf(MalangBgMid, MalangBgDeep, Color(0xFFFFF8F4)),
                ),
            )
            .navigationBarsPadding()
            .padding(horizontal = 10.dp, vertical = 8.dp),
        contentAlignment = Alignment.TopCenter,
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 580.dp)
                .fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            // Top bar: brand + latency pill + Undo + Back to keyboard
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "말랑",
                        fontSize = 20.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = MalangAccentDeep,
                    )
                    val pillText = buildString {
                        if (state.lastBackend != null) append(state.lastBackend.label)
                        else if (state.modelReady) append("E2B")
                        else append("No model")
                        state.lastTotalMs?.let { ms ->
                            append(" · ")
                            append(formatShortMs(ms))
                        }
                    }
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = Color(0x99FFFFFF),
                        border = BorderStroke(1.dp, MalangBorder),
                    ) {
                        Text(
                            text = pillText,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = MalangInkSoft,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                        )
                    }
                }

                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    if (state.undoText != null) {
                        OutlinedButton(
                            onClick = onUndo,
                            shape = RoundedCornerShape(999.dp),
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                            modifier = Modifier.height(32.dp),
                        ) {
                            Text("Undo", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }

                    OutlinedButton(
                        onClick = onSwitchBack,
                        shape = RoundedCornerShape(999.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                        modifier = Modifier.height(32.dp),
                    ) {
                        Text("Back ⌨️", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = MalangInk)
                    }
                }
            }

            // Password / sensitive field guard
            if (state.sensitiveField) {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = MalangSurface),
                    border = BorderStroke(1.dp, MalangBorder),
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text(
                            text = "Password field detected — Malang is paused for privacy.",
                            fontSize = 13.sp,
                            color = MalangInkSoft,
                        )
                        Button(
                            onClick = onSwitchBack,
                            shape = RoundedCornerShape(999.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = MalangAccent),
                        ) {
                            Text("Switch back to keyboard")
                        }
                    }
                }
                return@Column
            }

            // Model missing prompt
            if (!state.modelReady) {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = MalangSurface),
                    border = BorderStroke(1.dp, MalangBorder),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = "Gemma 4 E2B isn't downloaded yet.",
                            fontSize = 13.sp,
                            color = MalangInk,
                            modifier = Modifier.weight(1f),
                        )
                        Button(
                            onClick = onOpenSetupApp,
                            shape = RoundedCornerShape(999.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = MalangAccent),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                        ) {
                            Text("Open Malang", fontSize = 12.sp)
                        }
                    }
                }
            }

            // Draft preview + Malang it CTA
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
                colors = CardDefaults.cardColors(containerColor = MalangSurface),
                border = BorderStroke(1.dp, MalangBorder),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 10.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .clickable(onClick = onRefreshDraft),
                    ) {
                        Text(
                            text = if (state.isSelection) "SELECTED TEXT (tap to refresh)" else "ACTIVE DRAFT (tap to refresh)",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = MalangInkSoft,
                        )
                        Text(
                            text = state.draftText.ifBlank { "Type a message in your keyboard, then switch here" },
                            fontSize = 13.sp,
                            color = if (state.draftText.isBlank()) MalangInkSoft else MalangInk,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }

                    Button(
                        onClick = onMalangIt,
                        enabled = !state.busy,
                        shape = RoundedCornerShape(999.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = MalangAccent),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                        modifier = Modifier.height(36.dp),
                    ) {
                        Text(
                            text = when {
                                state.busy -> "Softening…"
                                state.options.isNotEmpty() -> "Again"
                                else -> "Malang it"
                            },
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                }
            }

            // Compact 6-step Rewrite + Emoji selectors (fast single-tap inside IME)
            LevelPillRow(
                label = "Rewrite",
                items = MalangPrompts.REWRITE_LEVELS.map { it.value to it.shortLabel },
                selected = state.rewriteLevel,
                onSelect = onSelectRewriteLevel,
            )
            LevelPillRow(
                label = "Emoji",
                items = listOf(
                    0 to "None",
                    1 to "♡",
                    2 to "❤️",
                    3 to "Med",
                    4 to "Heavy",
                    5 to "Spam",
                ),
                selected = state.emojiLevel,
                onSelect = onSelectEmojiLevel,
            )

            if (state.busy) {
                LinearProgressIndicator(
                    modifier = Modifier.fillMaxWidth(),
                    color = MalangAccent,
                    trackColor = MalangBgMid,
                )
            }

            state.errorText?.let { err ->
                Text(text = err, fontSize = 12.sp, color = MalangError)
            }
            state.statusText?.let { status ->
                if (state.errorText == null) {
                    Text(text = status, fontSize = 12.sp, color = MalangInkSoft)
                }
            }

            // Scrollable rewrite option cards (compact keyboard height)
            if (state.options.isNotEmpty()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 180.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    state.options.forEachIndexed { idx, option ->
                        val applied = state.appliedIndex == idx
                        Card(
                            onClick = { onApplyOption(idx, option) },
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(12.dp),
                            colors = CardDefaults.cardColors(
                                containerColor = if (applied) Color(0xFFFFE7EF) else MalangSurface,
                            ),
                            border = BorderStroke(
                                width = if (applied) 1.5.dp else 1.dp,
                                color = if (applied) MalangAccent else MalangBorder,
                            ),
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 12.dp, vertical = 9.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    text = option,
                                    fontSize = 14.sp,
                                    lineHeight = 20.sp,
                                    color = MalangInk,
                                    modifier = Modifier.weight(1f),
                                )
                                Text(
                                    text = if (applied) "Applied" else "Use",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = MalangAccentDeep,
                                    modifier = Modifier.padding(start = 10.dp),
                                )
                            }
                        }
                    }
                }
            } else if (!state.busy && state.draftText.isNotBlank()) {
                Spacer(modifier = Modifier.height(2.dp))
            }
        }
    }
}

@Composable
private fun LevelPillRow(
    label: String,
    items: List<Pair<Int, String>>,
    selected: Int,
    onSelect: (Int) -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = label,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            color = MalangInkSoft,
            modifier = Modifier.widthIn(min = 48.dp),
        )
        items.forEach { (value, text) ->
            val isActive = value == selected
            Box(
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(999.dp))
                    .background(if (isActive) MalangAccent else Color(0x99FFFFFF))
                    .clickable { onSelect(value) }
                    .padding(vertical = 5.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = text,
                    fontSize = 11.sp,
                    fontWeight = if (isActive) FontWeight.Bold else FontWeight.Medium,
                    color = if (isActive) Color.White else MalangInk,
                    maxLines = 1,
                )
            }
        }
    }
}

private fun formatShortMs(ms: Long): String {
    return if (ms >= 1000L) {
        String.format(Locale.US, "%.1fs", ms / 1000.0)
    } else {
        "${ms}ms"
    }
}
