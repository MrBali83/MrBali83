package io.github.mrbali83.cleangram.ui

import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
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
        binding.summary.text = getString(R.string.log_summary, log.allowedCount, log.blockedCount)
        val entries = log.snapshot()
        binding.entries.text = if (entries.isEmpty()) {
            getString(R.string.log_empty)
        } else {
            entries.joinToString("\n") { e ->
                val mark = if (e.blocked) "BLOCK" else "ok   "
                val reason = e.reason?.let { " ($it)" }.orEmpty()
                "${time.format(Date(e.timeMillis))} $mark ${e.host}${e.path.take(60)}$reason"
            }
        }
    }
}
