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
import de.sciss.jump3r.mp3.BitStream
import de.sciss.jump3r.mp3.GainAnalysis
import de.sciss.jump3r.mp3.ID3Tag
import de.sciss.jump3r.mp3.Lame
import de.sciss.jump3r.mp3.LameGlobalFlags
import de.sciss.jump3r.mp3.MPEGMode
import de.sciss.jump3r.mp3.Presets
import de.sciss.jump3r.mp3.Quantize
import de.sciss.jump3r.mp3.QuantizePVT
import de.sciss.jump3r.mp3.Reservoir
import de.sciss.jump3r.mp3.Takehiro
import de.sciss.jump3r.mp3.VBRTag
import de.sciss.jump3r.mp3.Version
import de.sciss.jump3r.mpg.Common
import de.sciss.jump3r.mpg.Interface
import de.sciss.jump3r.mpg.MPGLib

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
    fun mux(video: File, audio: File, out: File, webm: Boolean = false) {
        val muxer = MediaMuxer(
            out.path,
            if (webm) MediaMuxer.OutputFormat.MUXER_OUTPUT_WEBM else MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4
        )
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

    /** Decodes AAC audio and re-encodes it as a 320 kbps MP3 (LAME, pure Java). */
    fun toMp3(input: File, out: File, onProgress: (Int) -> Unit) {
        val ex = MediaExtractor().apply { setDataSource(input.path) }
        val track = (0 until ex.trackCount).first {
            ex.getTrackFormat(it).getString(MediaFormat.KEY_MIME)!!.startsWith("audio/")
        }
        ex.selectTrack(track)
        val format = ex.getTrackFormat(track)
        val durationUs = if (format.containsKey(MediaFormat.KEY_DURATION)) format.getLong(MediaFormat.KEY_DURATION) else 0L
        val decoder = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME)!!)
        decoder.configure(format, null, null, 0)
        decoder.start()

        var mp3: Mp3Encoder? = null
        val info = MediaCodec.BufferInfo()
        var inputDone = false
        out.outputStream().buffered().use { os ->
            while (true) {
                if (!inputDone) {
                    val inIndex = decoder.dequeueInputBuffer(10_000)
                    if (inIndex >= 0) {
                        val size = ex.readSampleData(decoder.getInputBuffer(inIndex)!!, 0)
                        if (size < 0) {
                            decoder.queueInputBuffer(inIndex, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                            inputDone = true
                        } else {
                            decoder.queueInputBuffer(inIndex, 0, size, ex.sampleTime, 0)
                            ex.advance()
                        }
                    }
                }
                val outIndex = decoder.dequeueOutputBuffer(info, 10_000)
                if (outIndex >= 0) {
                    if (info.size > 0) {
                        val enc = mp3 ?: decoder.outputFormat.let {
                            Mp3Encoder(it.getInteger(MediaFormat.KEY_SAMPLE_RATE), it.getInteger(MediaFormat.KEY_CHANNEL_COUNT))
                        }.also { mp3 = it }
                        val buf = decoder.getOutputBuffer(outIndex)!!
                        buf.position(info.offset)
                        buf.limit(info.offset + info.size)
                        val pcm = buf.order(java.nio.ByteOrder.nativeOrder()).asShortBuffer()
                        val samples = ShortArray(pcm.remaining()).also { pcm.get(it) }
                        os.write(enc.encode(samples))
                        if (durationUs > 0) onProgress((info.presentationTimeUs * 100 / durationUs).toInt().coerceIn(0, 100))
                    }
                    decoder.releaseOutputBuffer(outIndex, false)
                    if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
                }
            }
            mp3?.let { os.write(it.flush()) }
        }
        decoder.stop()
        decoder.release()
        ex.release()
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

/** Thin wrapper around jump3r (Java port of LAME), 320 kbps CBR, high quality. */
private class Mp3Encoder(sampleRate: Int, private val channels: Int) {
    private val lame = Lame()
    private val gfp: LameGlobalFlags

    init {
        val ga = GainAnalysis(); val bs = BitStream(); val p = Presets(); val qupvt = QuantizePVT()
        val qu = Quantize(); val vbr = VBRTag(); val ver = Version(); val id3 = ID3Tag()
        val rv = Reservoir(); val tak = Takehiro(); val mpg = MPGLib(); val intf = Interface(); val common = Common()
        lame.setModules(ga, bs, p, qupvt, qu, vbr, ver, id3, mpg)
        bs.setModules(ga, mpg, ver, vbr); id3.setModules(bs, ver); p.setModules(lame)
        qu.setModules(bs, rv, qupvt, tak); qupvt.setModules(tak, rv, lame.enc.psy); rv.setModules(bs)
        tak.setModules(qupvt); vbr.setModules(lame, bs, ver); mpg.setModules(intf, common); intf.setModules(vbr, common)
        gfp = lame.lame_init()
        gfp.num_channels = channels.coerceAtMost(2)
        gfp.in_samplerate = sampleRate
        gfp.out_samplerate = if (sampleRate in setOf(32000, 44100, 48000)) sampleRate else 44100
        gfp.brate = 320
        gfp.quality = 2
        gfp.mode = if (channels >= 2) MPEGMode.JOINT_STEREO else MPEGMode.MONO
        id3.id3tag_init(gfp)
        gfp.write_id3tag_automatic = false
        check(lame.lame_init_params(gfp) >= 0) { "MP3 encoder init failed" }
    }

    /** Interleaved 16-bit PCM in, MP3 bytes out. */
    fun encode(pcm: ShortArray): ByteArray {
        val frames = pcm.size / channels
        val left = IntArray(frames)
        val right = IntArray(frames)
        for (i in 0 until frames) {
            left[i] = pcm[i * channels].toInt() shl 16
            right[i] = if (channels > 1) pcm[i * channels + 1].toInt() shl 16 else left[i]
        }
        val out = ByteArray(frames * 5 / 4 + 7200)
        val n = lame.lame_encode_buffer_int(gfp, left, right, frames, out, 0, out.size)
        return out.copyOf(n.coerceAtLeast(0))
    }

    fun flush(): ByteArray {
        val out = ByteArray(7200)
        return out.copyOf(lame.lame_encode_flush(gfp, out, 0, out.size).coerceAtLeast(0))
    }
}
