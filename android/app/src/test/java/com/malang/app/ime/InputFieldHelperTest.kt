package com.malang.app.ime

import android.text.InputType
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class InputFieldHelperTest {
    @Test
    fun detectsPasswordAndPinFieldsAsSensitive() {
        assertTrue(
            InputFieldHelper.isSensitiveInputType(
                InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD,
            ),
        )
        assertTrue(
            InputFieldHelper.isSensitiveInputType(
                InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD,
            ),
        )
        assertTrue(
            InputFieldHelper.isSensitiveInputType(
                InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD,
            ),
        )
        assertTrue(
            InputFieldHelper.isSensitiveInputType(
                InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_VARIATION_PASSWORD,
            ),
        )
    }

    @Test
    fun allowsNormalChatAndMultilineTextFields() {
        assertFalse(
            InputFieldHelper.isSensitiveInputType(
                InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE,
            ),
        )
        assertFalse(
            InputFieldHelper.isSensitiveInputType(
                InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_SHORT_MESSAGE,
            ),
        )
        assertFalse(InputFieldHelper.isSensitiveInputType(InputType.TYPE_CLASS_NUMBER))
    }
}
