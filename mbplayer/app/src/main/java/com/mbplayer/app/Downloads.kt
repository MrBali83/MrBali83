package com.mbplayer.app

import android.content.ContentValues
import android.content.Context
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import okhttp3.RequestBody.Companion.toRequestBody
import org.schabi.newpipe.extractor.services.youtube.YoutubeParsingHelper
import org.schabi.newpipe.extractor.stream.Stream
import java.io.File
import java.io.IOException
import java.nio.ByteBuffer

/** Saves videos/audio for offline use into Downloads/MBplayer. */
object Downloads {
    private const val CHUNK = 5L * 1024 * 1024

    /** Downloads a stream in small chunks (YouTube throttles big single requests). */
    fun fetch(stream: Stream, out: File, onProgress: (Long, Long) -> Unit) {
        val total = stream.itagItem?.contentLength ?: -1L
        val ua = if (YoutubeParsingHelper.isVisionOsStreamingUrl(stream.content))
            YoutubeParsingHelper.getVisionOsUserAgent(null) else USER_AGENT
        var pos = 0L
        var rn = 0
        out.outputStream().use { os ->
            while (true) {
                val request = okhttp3.Request.Builder()
                    .url("${stream.content}&range=$pos-${pos + CHUNK - 1}&rn=${rn++}")
                    .header("User-Agent", ua)
                    .post(byteArrayOf(0x78, 0).toRequestBody())
                    .build()
                val bytes = OkDownloader.client.newCall(request).execute().use { resp ->
                    if (!resp.isSuccessful) throw IOException("HTTP ${resp.code}")
                    resp.body!!.bytes()
                }
                os.write(bytes)
                pos += bytes.size
                onProgress(pos, total)
                if (bytes.size < CHUNK || (total > 0 && pos >= total)) break
            }
        }
    }

    /** Combines a video-only and an audio-only MP4 into one MP4, without re-encoding. */
    fun mux(video: File, audio: File, out: File) {
        val muxer = MediaMuxer(out.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
        val extractors = mutableListOf<MediaExtractor>()
        val tracks = listOf(video to "video/", audio to "audio/").map { (file, prefix) ->
            val ex = MediaExtractor().apply { setDataSource(file.path) }
            val track = (0 until ex.trackCount).first {
                ex.getTrackFormat(it).getString(MediaFormat.KEY_MIME)!!.startsWith(prefix)
            }
            ex.selectTrack(track)
            extractors += ex
            muxer.addTrack(ex.getTrackFormat(track))
        }
        muxer.start()
        val buffer = ByteBuffer.allocate(8 * 1024 * 1024)
        val info = MediaCodec.BufferInfo()
        val done = BooleanArray(2)
        // Write samples interleaved by time.
        while (!done.all { it }) {
            val i = (0..1).filter { !done[it] }.minBy { extractors[it].sampleTime }
            val ex = extractors[i]
            val size = ex.readSampleData(buffer, 0)
            if (size < 0) {
                done[i] = true
                continue
            }
            val flags = if (ex.sampleFlags and MediaExtractor.SAMPLE_FLAG_SYNC != 0) MediaCodec.BUFFER_FLAG_KEY_FRAME else 0
            info.set(0, size, ex.sampleTime, flags)
            muxer.writeSampleData(tracks[i], buffer, info)
            ex.advance()
        }
        muxer.stop()
        muxer.release()
        extractors.forEach { it.release() }
    }

    /** Copies a finished file into the public Downloads/MBplayer folder. Returns where it went. */
    fun publish(ctx: Context, file: File, name: String, mime: String): String {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, name)
                put(MediaStore.Downloads.MIME_TYPE, mime)
                put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/MBplayer")
            }
            val uri = ctx.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                ?: throw IOException("Could not create file")
            ctx.contentResolver.openOutputStream(uri)!!.use { out -> file.inputStream().use { it.copyTo(out) } }
            return "Downloads/MBplayer"
        }
        val dir = File(ctx.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "MBplayer").apply { mkdirs() }
        file.copyTo(File(dir, name), overwrite = true)
        return dir.path
    }

    fun safeName(title: String) = title.replace(Regex("[\\\\/:*?\"<>|\\n]"), "_").trim().take(80).ifEmpty { "video" }
}
