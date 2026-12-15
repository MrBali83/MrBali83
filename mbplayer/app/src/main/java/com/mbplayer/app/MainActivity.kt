package com.mbplayer.app

import android.content.Intent
import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.ImageView
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import coil.load
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.stream.StreamInfoItem
import kotlin.concurrent.thread

class MainActivity : AppCompatActivity() {
    private val adapter = VideoAdapter { item ->
        startActivity(Intent(this, PlayerActivity::class.java).putExtra(PlayerActivity.EXTRA_URL, item.url))
    }
    private lateinit var loading: ProgressBar

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        loading = findViewById(R.id.loading)
        findViewById<RecyclerView>(R.id.results).apply {
            layoutManager = LinearLayoutManager(this@MainActivity)
            adapter = this@MainActivity.adapter
        }
        val search = findViewById<EditText>(R.id.search)
        search.setOnEditorActionListener { v, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_SEARCH) {
                getSystemService(InputMethodManager::class.java).hideSoftInputFromWindow(v.windowToken, 0)
                runSearch(v.text.toString().trim())
                true
            } else false
        }
    }

    private fun runSearch(query: String) {
        if (query.isEmpty()) return
        loading.visibility = View.VISIBLE
        thread {
            val result = runCatching {
                val extractor = ServiceList.YouTube.getSearchExtractor(query)
                extractor.fetchPage()
                extractor.initialPage.items.filterIsInstance<StreamInfoItem>()
            }
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                loading.visibility = View.GONE
                result.onSuccess { adapter.submit(it) }
                    .onFailure { Toast.makeText(this, "Search failed: ${it.message}", Toast.LENGTH_LONG).show() }
            }
        }
    }
}

class VideoAdapter(private val onClick: (StreamInfoItem) -> Unit) :
    RecyclerView.Adapter<VideoAdapter.Holder>() {
    private var items: List<StreamInfoItem> = emptyList()

    fun submit(newItems: List<StreamInfoItem>) {
        items = newItems
        notifyDataSetChanged()
    }

    class Holder(view: View) : RecyclerView.ViewHolder(view) {
        val thumb: ImageView = view.findViewById(R.id.thumb)
        val title: TextView = view.findViewById(R.id.title)
        val meta: TextView = view.findViewById(R.id.meta)
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int) =
        Holder(LayoutInflater.from(parent.context).inflate(R.layout.item_video, parent, false))

    override fun getItemCount() = items.size

    override fun onBindViewHolder(holder: Holder, position: Int) {
        val item = items[position]
        holder.title.text = item.name
        holder.meta.text = listOfNotNull(item.uploaderName, formatDuration(item.duration)).joinToString(" · ")
        holder.thumb.load(item.thumbnails.maxByOrNull { it.height }?.url)
        holder.itemView.setOnClickListener { onClick(item) }
    }

    private fun formatDuration(seconds: Long): String? {
        if (seconds <= 0) return null
        val h = seconds / 3600
        val m = (seconds % 3600) / 60
        val s = seconds % 60
        return if (h > 0) "%d:%02d:%02d".format(h, m, s) else "%d:%02d".format(m, s)
    }
}
