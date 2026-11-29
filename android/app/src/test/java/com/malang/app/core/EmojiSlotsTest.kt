package com.malang.app.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class EmojiSlotsTest {
    private val hardKoVent =
        "근데 예상치 못했던 어려운 점이, 비싼 모델 안 쓰고, 구글 Gemma 3로만 만들고 있는데, 좀 아웃풋이 밤티다 ;;"

    @Test
    fun tokenizeMergesStandaloneTrailingPunctuation() {
        val (_, slots) = EmojiSlots.tokenize(hardKoVent)
        assertEquals("점이,", slots[4].raw)
        assertEquals("쓰고,", slots[8].raw)
        assertEquals("밤티다 ;;", slots.last().raw)
        assertTrue(EmojiSlots.formatSlotsForPrompt(slots).contains("[4] 점이,"))
    }

    @Test
    fun continuingCommaPlacesEmojiBeforeCommaAndEndingPunctAfter() {
        val (_, slots) = EmojiSlots.tokenize(hardKoVent)
        val spliced = EmojiSlots.applyEmojiSlots(
            hardKoVent,
            listOf(
                EmojiSlotPick(4, "😵‍💫"),
                EmojiSlotPick(5, "💸"),
                EmojiSlotPick(8, "💰"),
                EmojiSlotPick(slots.lastIndex, "😭📉"),
            ),
        )
        assertEquals(
            "근데 예상치 못했던 어려운 점이 😵‍💫, 비싼 💸 모델 안 쓰고 💰, 구글 Gemma 3로만 만들고 있는데, 좀 아웃풋이 밤티다 ;; 😭📉",
            spliced,
        )
    }

    @Test
    fun sanitizeEmojiOnlyStripsWordsAndPunctuationWhilePreservingZwj() {
        assertEquals("🍚😵‍💫", EmojiSlots.sanitizeEmojiOnly("haha 🍚! nope 😵‍💫?"))
        assertEquals("🚶‍♀️", EmojiSlots.sanitizeEmojiOnly("🚶‍♀️"))
        assertEquals("", EmojiSlots.sanitizeEmojiOnly("plain text 123!"))
    }

    @Test
    fun parseSlotOptionsHandlesFlatMapsAndLegacyArrays() {
        val flatJson = """{"options":[{"0":"🍚😋","1":"🥺💕✨🥰"},{"0":"🍽️🥢","1":"❤️😊✨💛"}]}"""
        val flatOut = EmojiSlots.parseSlotOptions(flatJson, "밥 먹었어?", 3)
        assertEquals(
            listOf("밥 🍚😋 먹었어? 🥺💕✨🥰", "밥 🍽️🥢 먹었어? ❤️😊✨💛"),
            flatOut,
        )

        val legacyBroken =
            """{"options": [[{"i": 0, "e": "🍚🥺"},{"i": 1, "e": "😋💖✨"}],[{"i": 0, "e": "🍲🤤"},{"i": 1, "e": "❤️🥰😍"}]]}"""
        val legacyOut = EmojiSlots.parseSlotOptions(legacyBroken, "밥 먹었어?", 3)
        assertEquals(
            listOf("밥 🍚🥺 먹었어? 😋💖✨", "밥 🍲🤤 먹었어? ❤️🥰😍"),
            legacyOut,
        )
    }

    @Test
    fun parseSlotOptionsRecoversFromMissingClosingQuoteOn2bModels() {
        val missingQuotes =
            """{"options": [{"0": "🏡💖", "2": "🚗💨}, {"0": "🏠😊", "2": "🎉🥳}, {"0": "🏡✨", "2": "💖🥰"}]}"""
        val out = EmojiSlots.parseSlotOptions(missingQuotes, "나 집 도착했어", 3)
        assertEquals(
            listOf(
                "나 🏡💖 집 도착했어 🚗💨",
                "나 🏠😊 집 도착했어 🎉🥳",
                "나 🏡✨ 집 도착했어 💖🥰",
            ),
            out,
        )
    }
}
