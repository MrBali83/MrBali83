package io.github.mrbali83.cleangram.data

import android.content.ContentValues
import android.content.Context
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.core.content.FileProvider
import io.github.mrbali83.cleangram.DebugLog
import io.github.mrbali83.cleangram.core.MediaSave
import java.io.File
import java.nio.ByteBuffer
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Saves a streamed reel: downloads the full video and audio tracks the
 * page already played, then joins them into one MP4 with Android's own
 * MediaMuxer (no extra libraries). Call off the main thread.
 */
object ReelSaver {

    sealed interface Result {
        data class Saved(val item: SavedItem) : Result
        data object NoVideo : Result
        data object Failed : Result
    }

    fun save(context: Context, urls: List<String>, folder: String, history: DownloadHistory, onProgress: (Int) -> Unit): Result {
        val work = File(context.cacheDir, "reel").apply { deleteRecursively(); mkdirs() }
        try {
            var video: Pair<File, Int>? = null
            var audio: Pair<File, Int>? = null
            val candidates = MediaSave.trackCandidates(urls)
            for ((i, url) in candidates.withIndex()) {
                if (video != null && audio != null) break
                val file = File(work, "t$i.mp4")
                runCatching { HttpFiles.download(url, file) { onProgress((i * 100 + it) / candidates.size.coerceAtLeast(1)) } }
                    .onFailure { DebugLog.d("Reel", "track $i failed: ${it.message}"); return@onFailure }
                    .getOrNull() ?: continue
                val (v, a) = trackIndexes(file)
                if (video == null && v >= 0) video = file to v
                if (audio == null && a >= 0) audio = file to a
            }
            val v = video ?: return Result.NoVideo
            val out = File(work, "out.mp4")
            mux(v, audio, out)
            val stamp = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date())
            val name = "CleanGram_$stamp.mp4"
            val dir = MediaSave.sanitizeFolder(folder)
            val uri = publish(context, out, dir, name) ?: return Result.Failed
            val item = SavedItem(downloadId = -System.currentTimeMillis(), name = "$dir/$name", timeMillis = System.currentTimeMillis(), uri = uri.toString())
            history.add(item)
            return Result.Saved(item)
        } catch (e: Exception) {
            DebugLog.d("Reel", "save failed: ${e.message}")
            return Result.Failed
        } finally {
            work.deleteRecursively()
        }
    }

    /** (video track index, audio track index), -1 when missing. */
    private fun trackIndexes(file: File): Pair<Int, Int> {
        val ex = MediaExtractor()
        return try {
            ex.setDataSource(file.path)
            var v = -1
            var a = -1
            for (i in 0 until ex.trackCount) {
                val mime = ex.getTrackFormat(i).getString(MediaFormat.KEY_MIME).orEmpty()
                if (v < 0 && mime.startsWith("video/")) v = i
                if (a < 0 && mime.startsWith("audio/")) a = i
            }
            v to a
        } catch (_: Exception) {
            -1 to -1
        } finally {
            ex.release()
        }
    }

    private fun mux(video: Pair<File, Int>, audio: Pair<File, Int>?, out: File) {
        val muxer = MediaMuxer(out.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
        val sources = listOfNotNull(video, audio).map { (file, track) ->
            MediaExtractor().apply { setDataSource(file.path); selectTrack(track) } to track
        }
        try {
            val outTracks = sources.map { (ex, track) -> muxer.addTrack(ex.getTrackFormat(track)) }
            muxer.start()
            val buffer = ByteBuffer.allocate(4 * 1024 * 1024)
            val info = MediaCodec.BufferInfo()
            sources.forEachIndexed { i, (ex, _) ->
                while (true) {
                    val size = ex.readSampleData(buffer, 0)
                    if (size < 0) break
                    info.set(0, size, ex.sampleTime, toBufferFlags(ex.sampleFlags))
                    muxer.writeSampleData(outTracks[i], buffer, info)
                    ex.advance()
                }
            }
            muxer.stop()
        } finally {
            sources.forEach { it.first.release() }
            muxer.release()
        }
    }

    private fun toBufferFlags(sampleFlags: Int): Int =
        if (sampleFlags and MediaExtractor.SAMPLE_FLAG_SYNC != 0) MediaCodec.BUFFER_FLAG_KEY_FRAME else 0

    /** Copies the file to Downloads/<dir>/<name> and returns a shareable content:// URI. */
    private fun publish(context: Context, file: File, dir: String, name: String): Uri? {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, name)
                put(MediaStore.MediaColumns.MIME_TYPE, "video/mp4")
                put(MediaStore.MediaColumns.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/$dir")
            }
            val uri = context.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: return null
            context.contentResolver.openOutputStream(uri)?.use { out -> file.inputStream().use { it.copyTo(out) } }
            uri
        } else {
            @Suppress("DEPRECATION")
            val target = File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "$dir/$name")
            target.parentFile?.mkdirs()
            file.copyTo(target, overwrite = true)
            FileProvider.getUriForFile(context, "${context.packageName}.files", target)
        }
    }
}
