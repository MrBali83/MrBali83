package com.mbplayer.app

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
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
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import coil.load
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.stream.StreamInfoItem
import java.util.concurrent.Callable
import java.util.concurrent.Executors
import kotlin.concurrent.thread

class MainActivity : AppCompatActivity() {
    private enum class Tab { SEARCH, SUBS, HISTORY }

    private val adapter = VideoAdapter { item ->
        startActivity(Intent(this, PlayerActivity::class.java).putExtra(PlayerActivity.EXTRA_URL, item.url))
    }
    private lateinit var loading: ProgressBar
    private lateinit var empty: TextView
    private lateinit var subsTab: TextView
    private lateinit var historyTab: TextView
    private var tab = Tab.SUBS
    private var loadId = 0

    private val exportFile = registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        uri ?: return@registerForActivityResult
        runCatching {
            contentResolver.openOutputStream(uri)!!.use { it.write(Library.exportJson(this).toByteArray()) }
        }.onSuccess { toast("Backup saved") }.onFailure { toast("Export failed: ${it.message}") }
    }

    private val importFile = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        uri ?: return@registerForActivityResult
        runCatching {
            val text = contentResolver.openInputStream(uri)!!.use { it.readBytes().decodeToString() }
            Library.importJson(this, text)
        }.onSuccess { (subs, videos) ->
            toast("Imported $subs channels, $videos videos")
            if (tab != Tab.SEARCH) show(tab)
        }.onFailure { toast("Not a valid MBplayer backup") }
    }

    private fun toast(text: String) = Toast.makeText(this, text, Toast.LENGTH_LONG).show()

    private fun showSettingsMenu() {
        AlertDialog.Builder(this)
            .setTitle("Settings")
            .setItems(arrayOf("Open YouTube links with MBplayer", "Export backup to file", "Import backup from file")) { _, which ->
                when (which) {
                    0 -> showLinkOpenerHelp()
                    1 -> exportFile.launch("mbplayer-backup.json")
                    else -> importFile.launch(arrayOf("application/json", "text/plain", "application/octet-stream"))
                }
            }
            .show()
    }

    /** Android lets only the user pick the default app for links, so guide them there. */
    private fun showLinkOpenerHelp() {
        AlertDialog.Builder(this)
            .setTitle("Open YouTube links with MBplayer")
            .setMessage(
                "1. Tap \"MBplayer\", then \"Add link\" and tick all YouTube links. Turn on \"Open supported links\".\n\n" +
                    "2. If the YouTube app is installed, tap \"YouTube app\" and turn OFF \"Open supported links\"."
            )
            .setPositiveButton("MBplayer") { _, _ -> openByDefaultSettings(packageName) }
            .setNeutralButton("YouTube app") { _, _ -> openByDefaultSettings("com.google.android.youtube") }
            .show()
    }

    private fun openByDefaultSettings(pkg: String) {
        val uri = Uri.parse("package:$pkg")
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S)
            Intent(Settings.ACTION_APP_OPEN_BY_DEFAULT_SETTINGS, uri)
        else Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, uri)
        runCatching { startActivity(intent) }.onFailure {
            runCatching { startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, uri)) }
                .onFailure { toast("App not found") }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        loading = findViewById(R.id.loading)
        empty = findViewById(R.id.empty)
        subsTab = findViewById(R.id.tabSubs)
        historyTab = findViewById(R.id.tabHistory)
        findViewById<RecyclerView>(R.id.results).apply {
            layoutManager = LinearLayoutManager(this@MainActivity)
            adapter = this@MainActivity.adapter
        }
        findViewById<EditText>(R.id.search).setOnEditorActionListener { v, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_SEARCH) {
                getSystemService(InputMethodManager::class.java).hideSoftInputFromWindow(v.windowToken, 0)
                runSearch(v.text.toString().trim())
                true
            } else false
        }
        findViewById<TextView>(R.id.tabBackup).setOnClickListener { showSettingsMenu() }
        subsTab.setOnClickListener { show(Tab.SUBS) }
        historyTab.setOnClickListener { show(Tab.HISTORY) }
        historyTab.setOnLongClickListener {
            Library.clearHistory(this)
            Toast.makeText(this, "History cleared", Toast.LENGTH_SHORT).show()
            if (tab == Tab.HISTORY) show(Tab.HISTORY)
            true
        }
    }

    override fun onResume() {
        super.onResume()
        // Refresh after coming back from the player (new history / subscriptions).
        if (tab != Tab.SEARCH) show(tab)
    }

    private fun show(newTab: Tab) {
        tab = newTab
        subsTab.alpha = if (tab == Tab.SUBS) 1f else 0.5f
        historyTab.alpha = if (tab == Tab.HISTORY) 1f else 0.5f
        when (tab) {
            Tab.HISTORY -> setItems(Library.history(this), "No history yet.\nLong-press History to clear it.")
            Tab.SUBS -> loadFeed()
            Tab.SEARCH -> Unit
        }
    }

    private fun loadFeed() {
        val subs = Library.subscriptions(this)
        if (subs.isEmpty()) {
            setItems(emptyList(), "No subscriptions yet.\nOpen a video and tap Subscribe.")
            return
        }
        load(emptyText = "No new videos.") {
            val pool = Executors.newFixedThreadPool(4)
            try {
                pool.invokeAll(subs.map { ch ->
                    Callable {
                        runCatching {
                            val feed = ServiceList.YouTube.getFeedExtractor(ch.url)
                            feed.fetchPage()
                            feed.initialPage.items.filterIsInstance<StreamInfoItem>().map { it.toVideo() }
                        }.getOrDefault(emptyList())
                    }
                }).flatMap { it.get() }.sortedByDescending { it.date }.take(150)
            } finally {
                pool.shutdown()
            }
        }
    }

    private fun runSearch(query: String) {
        if (query.isEmpty()) return
        tab = Tab.SEARCH
        subsTab.alpha = 0.5f
        historyTab.alpha = 0.5f
        load(emptyText = "No results.") {
            val extractor = ServiceList.YouTube.getSearchExtractor(query)
            extractor.fetchPage()
            extractor.initialPage.items.filterIsInstance<StreamInfoItem>().map { it.toVideo() }
        }
    }

    private fun load(emptyText: String, task: () -> List<Video>) {
        val id = ++loadId
        loading.visibility = View.VISIBLE
        empty.visibility = View.GONE
        thread {
            val result = runCatching(task)
            runOnUiThread {
                if (isDestroyed || id != loadId) return@runOnUiThread
                loading.visibility = View.GONE
                result.onSuccess { setItems(it, emptyText) }
                    .onFailure { setItems(emptyList(), "Couldn't load: ${it.message}") }
            }
        }
    }

    private fun setItems(items: List<Video>, emptyText: String) {
        loadId++
        loading.visibility = View.GONE
        adapter.submit(items)
        empty.text = emptyText
        empty.visibility = if (items.isEmpty()) View.VISIBLE else View.GONE
    }
}

class VideoAdapter(private val onClick: (Video) -> Unit) :
    RecyclerView.Adapter<VideoAdapter.Holder>() {
    private var items: List<Video> = emptyList()

    fun submit(newItems: List<Video>) {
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
        holder.title.text = item.title
        holder.meta.text = listOfNotNull(item.uploader, formatDuration(item.duration)).joinToString(" · ")
        holder.thumb.load(item.thumb)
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
