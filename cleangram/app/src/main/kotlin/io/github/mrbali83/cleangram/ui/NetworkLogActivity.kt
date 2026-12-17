package io.github.mrbali83.cleangram.ui

import android.os.Bundle
import android.text.SpannableStringBuilder
import android.text.style.ForegroundColorSpan
import androidx.appcompat.app.AppCompatActivity
import com.google.android.material.color.MaterialColors
import io.github.mrbali83.cleangram.CleanGramApp
import io.github.mrbali83.cleangram.R
import io.github.mrbali83.cleangram.databinding.ActivityNetworkLogBinding
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Shows every request the page made, and which ones were blocked. */
class NetworkLogActivity : AppCompatActivity() {

    private lateinit var binding: ActivityNetworkLogBinding
    private val log get() = (application as CleanGramApp).networkLog
    private val time = SimpleDateFormat("HH:mm:ss", Locale.US)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        applyAccent()
        binding = ActivityNetworkLogBinding.inflate(layoutInflater)
        setContentView(binding.root)
        binding.root.applySystemBarPadding()
        binding.toolbar.setNavigationOnClickListener { finish() }
        binding.toolbar.setOnMenuItemClickListener {
            if (it.itemId == R.id.action_clear) log.clear()
            render()
            true
        }
        render()
    }

    private fun render() {
        binding.allowedCount.text = log.allowedCount.toString()
        binding.blockedCount.text = log.blockedCount.toString()
        val entries = log.snapshot()
        if (entries.isEmpty()) {
            binding.entries.text = getString(R.string.log_empty)
            return
        }
        val blockedColor = MaterialColors.getColor(binding.entries, androidx.appcompat.R.attr.colorError)
        val dimColor = MaterialColors.getColor(binding.entries, com.google.android.material.R.attr.colorOnSurfaceVariant)
        val text = SpannableStringBuilder()
        entries.forEach { e ->
            val start = text.length
            text.append(time.format(Date(e.timeMillis))).append("  ")
            text.setSpan(ForegroundColorSpan(dimColor), start, text.length, 0)
            val lineStart = text.length
            val reason = e.reason?.let { "  ✕ $it" }.orEmpty()
            text.append(e.host).append(e.path.take(60)).append(reason).append('\n')
            if (e.blocked) text.setSpan(ForegroundColorSpan(blockedColor), lineStart, text.length, 0)
        }
        binding.entries.text = text
    }
}
