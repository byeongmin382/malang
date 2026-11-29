package com.malang.app.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val MalangBgDeep = Color(0xFFFFF1EB)
val MalangBgMid = Color(0xFFFFE4EC)
val MalangSurface = Color(0xFFFFFCFA)
val MalangInk = Color(0xFF3A2430)
val MalangInkSoft = Color(0xFF6B4A57)
val MalangAccent = Color(0xFFE2557A)
val MalangAccentDeep = Color(0xFFC43D62)
val MalangAccentSoft = Color(0xFFFFB4C8)
val MalangBorder = Color(0x2EC43D62)
val MalangError = Color(0xFFA61E3A)

private val MalangColorScheme = lightColorScheme(
    primary = MalangAccent,
    onPrimary = Color(0xFFFFFAFB),
    primaryContainer = MalangBgMid,
    onPrimaryContainer = MalangAccentDeep,
    secondary = MalangAccentDeep,
    onSecondary = Color(0xFFFFFAFB),
    background = MalangBgDeep,
    onBackground = MalangInk,
    surface = MalangSurface,
    onSurface = MalangInk,
    surfaceVariant = Color(0xFFFFEDF2),
    onSurfaceVariant = MalangInkSoft,
    outline = MalangBorder,
    error = MalangError,
)

@Composable
fun MalangTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = MalangColorScheme,
        content = content,
    )
}
