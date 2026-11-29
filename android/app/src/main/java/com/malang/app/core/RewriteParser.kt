package com.malang.app.core

import org.json.JSONArray
import org.json.JSONObject

object RewriteParser {
    private val FENCE_RE = Regex("```(?:json)?", RegexOption.IGNORE_CASE)
    private val BULLET_RE = Regex("^\\s*[-*\\d.)]+\\s*")
    private val EDGE_QUOTES_RE = Regex("^[\"']|[\"']$")

    fun parseFreeformInsert(content: String, originalText: String, count: Int = 3): List<String> {
        return parseStringOptions(content, count)
            .filter { EmojiSlots.preservesOriginalText(originalText, it) }
    }

    fun parse(
        rawContent: String,
        originalText: String,
        rewriteLevel: Int,
        count: Int = 3,
    ): List<String> {
        if (rewriteLevel.coerceIn(0, 5) == 0) {
            return EmojiSlots.parseSlotOptions(rawContent, originalText, count)
        }
        return parseStringOptions(rawContent, count)
    }

    fun parseStringOptions(content: String, count: Int = 3): List<String> {
        val cleaned = content
            .replace(FENCE_RE, "")
            .replace("```", "")
            .trim()

        val start = cleaned.indexOf('{')
        val end = cleaned.lastIndexOf('}')
        if (start != -1 && end > start) {
            val slice = cleaned.substring(start, end + 1)
            try {
                val obj = JSONObject(slice)
                val arr = obj.optJSONArray("options")
                if (arr != null) {
                    val flat = flattenStrings(arr)
                    if (flat.isNotEmpty()) return flat.take(count)
                }
            } catch (_: Exception) {
                // fall through to line parsing
            }
        }

        return cleaned
            .lines()
            .map { line ->
                line
                    .replace(BULLET_RE, "")
                    .replace(EDGE_QUOTES_RE, "")
                    .trim()
            }
            .filter { line ->
                line.isNotEmpty() && !line.startsWith("{") && !line.startsWith("}")
            }
            .take(count)
    }

    private fun flattenStrings(arr: JSONArray): List<String> {
        val out = mutableListOf<String>()
        for (i in 0 until arr.length()) {
            when (val item = arr.opt(i)) {
                is String -> {
                    val trimmed = item.trim()
                    if (trimmed.isNotEmpty()) out.add(trimmed)
                }
                is JSONArray -> out.addAll(flattenStrings(item))
            }
        }
        return out
    }
}
