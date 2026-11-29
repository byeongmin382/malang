package com.malang.app.ime

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.malang.app.ui.ArcadeBlack
import com.malang.app.ui.ArcadeCoral
import com.malang.app.ui.ArcadeGold
import com.malang.app.ui.ArcadeInk
import com.malang.app.ui.ArcadeInkSoft
import com.malang.app.ui.ArcadePanel
import com.malang.app.ui.ArcadeSurface
import kotlin.math.roundToInt

private val INTENSITY_FACES = listOf("🙂", "😊", "😍", "🤩", "💥")

@Composable
fun MalangKeyboardUi(
    state: ImeUiState,
    onSelectEmojiLevel: (Int) -> Unit,
    onAllowEdits: (Boolean) -> Unit,
    onRefreshDraft: () -> Unit,
    onMalangIt: () -> Unit,
    onApplyOption: (Int, String) -> Unit,
    onUndo: () -> Unit,
    onSwitchBack: () -> Unit,
    onOpenSetupApp: () -> Unit,
) {
    val intensity = state.emojiLevel.coerceIn(1, 5)
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .background(ArcadeBlack)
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
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column {
                    Text(
                        text = "이모지네이터",
                        fontSize = 18.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color.White,
                    )
                    Text(
                        text = "이모지 폭격기",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = ArcadeGold,
                    )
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
                            border = BorderStroke(1.dp, Color(0xFF8A7C72)),
                        ) {
                            Text("Undo", fontSize = 12.sp, color = ArcadeInkSoft)
                        }
                    }
                    OutlinedButton(
                        onClick = onSwitchBack,
                        shape = RoundedCornerShape(999.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                        modifier = Modifier.height(32.dp),
                        border = BorderStroke(1.dp, Color(0xFF8A7C72)),
                    ) {
                        Text("Back ⌨️", fontSize = 12.sp, color = ArcadeInkSoft)
                    }
                }
            }

            if (state.sensitiveField) {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = ArcadeSurface),
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text(
                            text = "비밀번호 칸이에요. 이모지네이터는 여기서 쉬어요.",
                            fontSize = 13.sp,
                            color = ArcadeInkSoft,
                        )
                        Button(
                            onClick = onSwitchBack,
                            shape = RoundedCornerShape(999.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = ArcadeCoral),
                        ) {
                            Text("이전 키보드", color = Color.White)
                        }
                    }
                }
                return@Column
            }

            if (!state.modelReady) {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = ArcadeSurface),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = "아직 휴대폰에 준비되지 않았어요.",
                            fontSize = 13.sp,
                            color = ArcadeInk,
                            modifier = Modifier.weight(1f),
                        )
                        Button(
                            onClick = onOpenSetupApp,
                            shape = RoundedCornerShape(999.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = ArcadeCoral),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                        ) {
                            Text("앱 열기", fontSize = 12.sp, color = Color.White)
                        }
                    }
                }
            }

            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
                colors = CardDefaults.cardColors(containerColor = ArcadeSurface),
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
                            text = if (state.isSelection) "선택한 글" else "지금 글",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = ArcadeInkSoft,
                        )
                        Text(
                            text = state.draftText.ifBlank { "키보드로 적고 여기로 넘어오세요" },
                            fontSize = 13.sp,
                            color = if (state.draftText.isBlank()) ArcadeInkSoft else ArcadeInk,
                            maxLines = 2,
                        )
                    }
                    Button(
                        onClick = onMalangIt,
                        enabled = !state.busy,
                        shape = RoundedCornerShape(999.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = ArcadeCoral,
                            contentColor = Color.White,
                            disabledContainerColor = Color(0xFF8A5A4E),
                            disabledContentColor = Color(0xFFB9A498),
                        ),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                        modifier = Modifier.height(36.dp),
                    ) {
                        Text(
                            text = "바꾸기!",
                            fontSize = 14.sp,
                            fontWeight = FontWeight.ExtraBold,
                        )
                    }
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = "강도",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = ArcadeInk,
                    )
                    Text(
                        text = INTENSITY_FACES[intensity - 1],
                        fontSize = 16.sp,
                    )
                }
                Slider(
                    value = intensity.toFloat(),
                    onValueChange = { onSelectEmojiLevel(it.roundToInt().coerceIn(1, 5)) },
                    valueRange = 1f..5f,
                    steps = 3,
                    colors = SliderDefaults.colors(
                        thumbColor = ArcadeGold,
                        activeTrackColor = lerpWarm(intensity),
                        inactiveTrackColor = Color(0xFF7A7068),
                    ),
                )
                Row(modifier = Modifier.fillMaxWidth()) {
                    INTENSITY_FACES.forEachIndexed { index, face ->
                        val level = index + 1
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(8.dp))
                                .clickable { onSelectEmojiLevel(level) }
                                .padding(vertical = 2.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = face,
                                fontSize = if (level == intensity) 18.sp else 14.sp,
                            )
                        }
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "수정 허용",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    color = ArcadeInk,
                )
                Switch(
                    checked = state.allowEdits,
                    onCheckedChange = onAllowEdits,
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = ArcadeGold,
                        checkedTrackColor = ArcadeCoral,
                        uncheckedThumbColor = ArcadeInkSoft,
                        uncheckedTrackColor = Color(0xFF7A7068),
                    ),
                )
            }

            if (state.busy) {
                EmojiMarquee()
            }

            state.errorText?.let { err ->
                Text(text = err, fontSize = 12.sp, color = Color(0xFFFF8A7A))
            }
            if (!state.busy) {
                state.statusText?.let { status ->
                    if (state.errorText == null) {
                        Text(text = status, fontSize = 12.sp, color = ArcadeInkSoft)
                    }
                }
            }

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
                                containerColor = if (applied) Color(0xFF7A4E40) else ArcadeSurface,
                            ),
                            border = BorderStroke(
                                width = if (applied) 1.5.dp else 1.dp,
                                color = if (applied) ArcadeCoral else Color(0xFF8A7C72),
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
                                    color = ArcadeInk,
                                    modifier = Modifier.weight(1f),
                                )
                                Text(
                                    text = if (applied) "적용됨" else "사용",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = ArcadeGold,
                                    modifier = Modifier.padding(start = 10.dp),
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun EmojiMarquee() {
    val strip = "😀😍🤩💥🔥✨💖😜🥳😎💫⭐😆🤣😘🤪🎉💛🧡💥🎯🌈😜🫠🥹😀😍🤩💥🔥✨💖😜🥳😎💫⭐"
    var stripWidth by remember { mutableIntStateOf(0) }
    val transition = rememberInfiniteTransition(label = "emoji-strip")
    val shift by transition.animateFloat(
        initialValue = 0f,
        targetValue = -stripWidth.toFloat().coerceAtLeast(1f),
        animationSpec = infiniteRepeatable(
            animation = tween(
                durationMillis = (stripWidth.coerceAtLeast(800) / 0.12f).toInt().coerceIn(5000, 16000),
                easing = LinearEasing,
            ),
        ),
        label = "emoji-shift",
    )
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(40.dp)
            .clip(RoundedCornerShape(10.dp))
            .background(ArcadePanel),
        contentAlignment = Alignment.CenterStart,
    ) {
        Row(
            modifier = Modifier.offset { IntOffset(shift.roundToInt(), 0) },
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = strip,
                fontSize = 22.sp,
                maxLines = 1,
                softWrap = false,
                onTextLayout = { stripWidth = it.size.width },
            )
            Text(
                text = strip,
                fontSize = 22.sp,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}

private fun lerpWarm(level: Int): Color {
    val t = ((level - 1) / 4f).coerceIn(0f, 1f)
    return Color(
        red = ArcadeCoral.red + (ArcadeGold.red - ArcadeCoral.red) * t,
        green = ArcadeCoral.green + (ArcadeGold.green - ArcadeCoral.green) * t,
        blue = ArcadeCoral.blue + (ArcadeGold.blue - ArcadeCoral.blue) * t,
    )
}
