package io.github.mrbali83.cleangram.ui

/** 1.0 -> "1", 1.25 -> "1.25". */
fun formatSpeed(speed: Float): String =
    if (speed % 1f == 0f) speed.toInt().toString() else speed.toString().trimEnd('0')
