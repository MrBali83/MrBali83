package io.github.mrbali83.cleangram.ui

import android.content.ActivityNotFoundException
import android.content.Intent
import android.os.Bundle
import android.text.format.DateUtils
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import io.github.mrbali83.cleangram.R
import io.github.mrbali83.cleangram.data.DownloadHistory
import io.github.mrbali83.cleangram.data.MediaDownloader
import io.github.mrbali83.cleangram.data.SavedItem
import io.github.mrbali83.cleangram.databinding.ActivityDownloadsBinding
import io.github.mrbali83.cleangram.databinding.ItemDownloadBinding

/** Download history: tap to open, share or delete. */
class DownloadsActivity : AppCompatActivity() {

    private lateinit var binding: ActivityDownloadsBinding
    private lateinit var history: DownloadHistory
    private var items: List<SavedItem> = emptyList()

    private val adapter = object : BaseAdapter() {
        override fun getCount() = items.size
        override fun getItem(position: Int) = items[position]
        override fun getItemId(position: Int) = items[position].downloadId
        override fun getView(position: Int, convertView: View?, parent: ViewGroup): View {
            val row = convertView?.tag as? ItemDownloadBinding
                ?: ItemDownloadBinding.inflate(layoutInflater, parent, false).also { it.root.tag = it }
            val item = items[position]
            row.name.text = item.name
            row.time.text = DateUtils.getRelativeTimeSpanString(item.timeMillis)
            row.root.setOnClickListener { open(item) }
            row.share.setOnClickListener { share(item) }
            row.delete.setOnClickListener { delete(item) }
            return row.root
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        applyAccent()
        binding = ActivityDownloadsBinding.inflate(layoutInflater)
        setContentView(binding.root)
        binding.root.applySystemBarPadding()
        binding.toolbar.setNavigationOnClickListener { finish() }
        history = DownloadHistory(this)
        binding.list.adapter = adapter
    }

    override fun onResume() {
        super.onResume()
        reload()
    }

    private fun reload() {
        items = history.all()
        binding.empty.visibility = if (items.isEmpty()) View.VISIBLE else View.GONE
        adapter.notifyDataSetChanged()
    }

    private fun open(item: SavedItem) {
        val uri = MediaDownloader.uriFor(this, item.downloadId) ?: return notReady()
        val intent = Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, MediaDownloader.mimeFor(this, item.downloadId))
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        try {
            startActivity(intent)
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, R.string.no_app_to_open, Toast.LENGTH_SHORT).show()
        }
    }

    private fun share(item: SavedItem) {
        val uri = MediaDownloader.uriFor(this, item.downloadId) ?: return notReady()
        val send = Intent(Intent.ACTION_SEND)
            .setType(MediaDownloader.mimeFor(this, item.downloadId))
            .putExtra(Intent.EXTRA_STREAM, uri)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        startActivity(Intent.createChooser(send, getString(R.string.share)))
    }

    private fun delete(item: SavedItem) {
        MediaDownloader.delete(this, item.downloadId, history)
        reload()
    }

    private fun notReady() {
        Toast.makeText(this, R.string.download_not_ready, Toast.LENGTH_SHORT).show()
    }
}
