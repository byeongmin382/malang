package com.malang.app.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MalangPromptsTest {
    @Test
    fun originalModeUsesSlotPromptAndNeverLeaksFullRewrite() {
        val sys = MalangPrompts.buildSystemPrompt(rewriteLevel = 0, emojiLevel = 5)
        assertTrue(sys.contains("ORIGINAL MODE (Word-Slot Emoji Picker)"))
        assertFalse(sys.contains("FULL REWRITE"))

        val user = MalangPrompts.buildUserMessage("밥 먹었어?", count = 3, rewriteLevel = 0, emojiLevel = 5)
        assertTrue(user.contains("[0] 밥 | [1] 먹었어?"))
        assertTrue(user.contains("Pick emoji slots"))
    }

    @Test
    fun englishInputHasNoKoreanPrimingInUserMessage() {
        val user = MalangPrompts.buildUserMessage("Did you eat?", count = 3, rewriteLevel = 3, emojiLevel = 2)
        assertFalse(Regex("[가-힣]").containsMatchIn(user))
    }

    @Test
    fun koreanInputIncludesSpeechLevelLockInUserMessage() {
        val user = MalangPrompts.buildUserMessage("보고 싶어", count = 3, rewriteLevel = 3, emojiLevel = 3)
        assertTrue(user.contains("반말 stays 반말"))
    }

    @Test
    fun rewriteParserParsesJsonAndBulletFallback() {
        val json = """```json
            {"options": ["Did you eat yet? 🥰", "Have you had something yummy? 🍽️"]}
        ```"""
        val parsed = RewriteParser.parse(json, "Did you eat?", rewriteLevel = 3, count = 3)
        assertEquals(
            listOf("Did you eat yet? 🥰", "Have you had something yummy? 🍽️"),
            parsed,
        )

        val bullets = "1. 보고 싶어 ❤️\n2. 보고 싶다 🥺"
        val fallback = RewriteParser.parse(bullets, "보고 싶어", rewriteLevel = 3, count = 3)
        assertEquals(listOf("보고 싶어 ❤️", "보고 싶다 🥺"), fallback)
    }
}
