package com.malang.app.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FreeformInsertTest {
    @Test
    fun offPathStillUsesWordSlots() {
        val user = MalangPrompts.buildUserMessage(
            text = "안녕하세요",
            count = 3,
            rewriteLevel = 0,
            emojiLevel = 3,
        )
        assertTrue(user.contains("Pick emoji slots"))
        assertFalse(user.contains("unspaced"))
    }

    @Test
    fun onPathAsksForMidRunEmojiInAnyScript() {
        val user = MalangPrompts.buildUserMessage(
            text = "안녕하세요",
            count = 3,
            rewriteLevel = 0,
            emojiLevel = 5,
            allowEdits = true,
        )
        assertTrue(user.contains("unspaced"))
        assertFalse(user.contains("Pick emoji slots"))
        assertTrue(user.contains("안녕하세요"))

        val system = MalangPrompts.buildSystemPrompt(
            rewriteLevel = 0,
            emojiLevel = 5,
            allowEdits = true,
        )
        assertTrue(system.contains("lolthisissolong"))
        assertFalse(system.contains("ORIGINAL MODE"))
    }

    @Test
    fun stripEmojiKeepsOriginalCharactersInOrder() {
        assertTrue(EmojiSlots.preservesOriginalText("안녕하세요", "안녕😍하세요"))
        assertTrue(EmojiSlots.preservesOriginalText("lolthisissolong", "lol😂thisissolong🔥"))
        assertFalse(EmojiSlots.preservesOriginalText("안녕하세요", "안녕 하세요"))
        assertFalse(EmojiSlots.preservesOriginalText("안녕하세요", "안녕하세"))
        assertEquals("hello", EmojiSlots.withoutEmoji("he🔥llo"))
    }

    @Test
    fun parserDropsOptionsThatChangeTheText() {
        val raw = """{"options":["안녕😍하세요","안녕 하세요","안녕하세요🥰"]}"""
        val kept = RewriteParser.parseFreeformInsert(raw, "안녕하세요", 3)
        assertEquals(listOf("안녕😍하세요", "안녕하세요🥰"), kept)
    }
}
