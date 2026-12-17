package io.github.mrbali83.cleangram.data

import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/** Plain HTTPS download with progress and one retry. Call off the main thread. */
object HttpFiles {
    fun download(url: String, target: File, onProgress: (Int) -> Unit) {
        try {
            once(url, target, onProgress)
        } catch (e: IOException) {
            once(url, target, onProgress) // one retry for flaky mobile networks
        }
    }

    private fun once(url: String, target: File, onProgress: (Int) -> Unit) {
        val conn = URL(url).openConnection() as HttpURLConnection
        conn.connectTimeout = 15_000
        conn.readTimeout = 30_000
        try {
            if (conn.responseCode != 200) throw IOException("HTTP ${conn.responseCode}")
            val total = conn.contentLengthLong
            var done = 0L
            conn.inputStream.use { input ->
                target.outputStream().use { out ->
                    val buf = ByteArray(64 * 1024)
                    while (true) {
                        val n = input.read(buf)
                        if (n < 0) break
                        out.write(buf, 0, n)
                        done += n
                        if (total > 0) onProgress((done * 100 / total).toInt())
                    }
                }
            }
            if (total > 0 && done != total) throw IOException("incomplete download")
        } finally {
            conn.disconnect()
        }
    }
}
