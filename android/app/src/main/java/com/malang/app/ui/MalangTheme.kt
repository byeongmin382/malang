package com.malang.app.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val ArcadeBlack = Color(0xFF100C0A)
val ArcadePanel = Color(0xFF1A120E)
val ArcadeSurface = Color(0xFF261812)
val ArcadeInk = Color(0xFFFFF6EE)
val ArcadeInkSoft = Color(0xFFCDB8A8)
val ArcadeCoral = Color(0xFFFF4D2E)
val ArcadeGold = Color(0xFFFFB020)
val ArcadeBorder = Color(0x66FF4D2E)
val ArcadeError = Color(0xFFFF8A7A)

private val ArcadeColorScheme = darkColorScheme(
    primary = ArcadeCoral,
    onPrimary = Color(0xFF1A0A06),
    primaryContainer = ArcadePanel,
    onPrimaryContainer = ArcadeGold,
    secondary = ArcadeGold,
    onSecondary = Color(0xFF1A0A06),
    background = ArcadeBlack,
    onBackground = ArcadeInk,
    surface = ArcadeSurface,
    onSurface = ArcadeInk,
    surfaceVariant = ArcadePanel,
    onSurfaceVariant = ArcadeInkSoft,
    outline = ArcadeBorder,
    error = ArcadeError,
)

val MalangBgDeep = ArcadeBlack
val MalangBgMid = ArcadePanel
val MalangSurface = ArcadeSurface
val MalangInk = ArcadeInk
val MalangInkSoft = ArcadeInkSoft
val MalangAccent = ArcadeCoral
val MalangAccentDeep = ArcadeGold
val MalangAccentSoft = ArcadeGold
val MalangBorder = ArcadeBorder
val MalangError = ArcadeError

@Composable
fun MalangTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = ArcadeColorScheme,
        content = content,
    )
}
