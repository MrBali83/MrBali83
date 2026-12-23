package com.mbplayer.desktop

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.toComposeImageBitmap
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Window
import androidx.compose.ui.window.application
import androidx.compose.ui.window.rememberWindowState
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.awt.FileDialog
import java.awt.Frame
import java.io.File
import java.util.concurrent.ConcurrentHashMap

fun main() {
    YT.init()
    Player.updateYtDlpInBackground()
    application {
        Window(onCloseRequest = ::exitApplication, title = "MBplayer", state = rememberWindowState(width = 1200.dp, height = 800.dp)) {
            MaterialTheme(colorScheme = darkColorScheme(primary = Color(0xFFE53935))) {
                Surface(Modifier.fillMaxSize()) { App(window) }
            }
        }
    }
}

private sealed interface Screen {
    data object Home : Screen
    data object Subs : Screen
    data object History : Screen
    data object Settings : Screen
    data class Search(val query: String) : Screen
    data class ChannelPage(val url: String, val name: String) : Screen
}

@Composable
private fun App(frame: Frame) {
    var screen by remember { mutableStateOf<Screen>(Screen.Home) }
    var query by remember { mutableStateOf("") }
    var message by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    val play: (Video) -> Unit = { v ->
        message = "Opening ${v.title}…"
        scope.launch { message = withContext(Dispatchers.IO) { Player.play(v) } }
    }
    val openChannel: (Video) -> Unit = { v ->
        v.uploaderUrl?.let { screen = Screen.ChannelPage(it, v.uploader ?: "Channel") }
    }

    Column(Modifier.fillMaxSize()) {
        Row(Modifier.fillMaxWidth().padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("MBplayer", fontWeight = FontWeight.Bold, fontSize = 20.sp, color = MaterialTheme.colorScheme.primary)
            Spacer(Modifier.width(16.dp))
            listOf(Screen.Home to "Home", Screen.Subs to "Subscriptions", Screen.History to "History", Screen.Settings to "Settings")
                .forEach { (s, label) ->
                    TextButton(onClick = { screen = s }) {
                        Text(label, color = if (screen == s) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface)
                    }
                }
            Spacer(Modifier.width(16.dp))
            val search = { if (query.isNotBlank()) screen = Screen.Search(query.trim()) }
            OutlinedTextField(
                value = query, onValueChange = { query = it }, singleLine = true,
                placeholder = { Text("Search or paste a YouTube link") },
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                keyboardActions = KeyboardActions(onSearch = { search() }),
                modifier = Modifier.weight(1f).onPreviewKeyEvent { if (it.key == Key.Enter) { search(); true } else false },
            )
            Spacer(Modifier.width(8.dp))
            Button(onClick = search) { Text("Search") }
        }
        message?.let {
            Text(it, Modifier.padding(horizontal = 16.dp, vertical = 4.dp), fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Box(Modifier.weight(1f).fillMaxWidth()) {
            when (val s = screen) {
                Screen.Home -> {
                    val subs = remember { Library.subscriptions() }
                    if (subs.isEmpty()) Empty("Search for channels and press Subscribe, or import your phone backup in Settings.")
                    else Loader(s, "No new videos.", { YT.feed(subs) }, play, openChannel)
                }
                Screen.History -> {
                    VideoGrid(Library.history(), "Nothing watched yet.", play, openChannel)
                }
                Screen.Subs -> SubsList { screen = Screen.ChannelPage(it.url, it.name) }
                Screen.Settings -> Settings(frame) { message = it }
                is Screen.Search -> {
                    val direct = videoId(s.query)
                    if (direct != null && s.query.contains("/")) {
                        LaunchedEffect(s) { play(Video("https://www.youtube.com/watch?v=$direct", s.query, null, null, 0)) }
                        Empty("Playing the pasted link.")
                    } else Loader(s, "No results.", { YT.search(s.query) }, play, openChannel)
                }
                is Screen.ChannelPage -> Column {
                    var subscribed by remember(s) { mutableStateOf(Library.isSubscribed(s.url, s.name)) }
                    Row(Modifier.padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(s.name, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                        Spacer(Modifier.width(16.dp))
                        if (subscribed) OutlinedButton(onClick = { subscribed = Library.toggleSubscription(Channel(s.url, s.name)) }) { Text("Subscribed ✓") }
                        else Button(onClick = { subscribed = Library.toggleSubscription(Channel(s.url, s.name)) }) { Text("Subscribe") }
                    }
                    Loader(s, "No videos.", { YT.channel(s.url).second }, play, openChannel)
                }
            }
        }
    }
}

@Composable
private fun Loader(key: Any, emptyText: String, load: () -> List<Video>, play: (Video) -> Unit, openChannel: (Video) -> Unit) {
    var result by remember(key) { mutableStateOf<Result<List<Video>>?>(null) }
    LaunchedEffect(key) { result = withContext(Dispatchers.IO) { runCatching(load) } }
    val r = result
    when {
        r == null -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
        r.isFailure -> Empty("Couldn't load: ${r.exceptionOrNull()?.message}")
        else -> VideoGrid(r.getOrThrow(), emptyText, play, openChannel)
    }
}

@Composable
private fun Empty(text: String) = Box(Modifier.fillMaxSize().padding(32.dp), contentAlignment = Alignment.Center) { Text(text) }

@Composable
private fun VideoGrid(videos: List<Video>, emptyText: String, play: (Video) -> Unit, openChannel: (Video) -> Unit) {
    if (videos.isEmpty()) return Empty(emptyText)
    LazyVerticalGrid(GridCells.Adaptive(280.dp), contentPadding = PaddingValues(12.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        items(videos, key = { it.url }) { v -> VideoCard(v, play, openChannel) }
    }
}

@Composable
private fun VideoCard(v: Video, play: (Video) -> Unit, openChannel: (Video) -> Unit) {
    Column(Modifier.clip(RoundedCornerShape(8.dp)).clickable { play(v) }) {
        Box(Modifier.fillMaxWidth().aspectRatio(16f / 9f).clip(RoundedCornerShape(8.dp)).background(Color(0xFF222222))) {
            val img = thumbnail(v.thumb)
            if (img != null) Image(img, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
            if (v.duration > 0) Text(
                duration(v.duration), Modifier.align(Alignment.BottomEnd).padding(6.dp)
                    .background(Color(0xCC000000), RoundedCornerShape(4.dp)).padding(horizontal = 4.dp),
                fontSize = 12.sp, color = Color.White,
            )
        }
        Text(v.title, Modifier.padding(top = 6.dp), maxLines = 2, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.Medium)
        v.uploader?.let {
            Text(it, Modifier.clickable(enabled = v.uploaderUrl != null) { openChannel(v) }.padding(vertical = 2.dp),
                fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
        }
    }
}

private val thumbCache = ConcurrentHashMap<String, ImageBitmap>()

@Composable
private fun thumbnail(url: String?): ImageBitmap? {
    if (url == null) return null
    val img by produceState(thumbCache[url], url) {
        if (value == null) value = withContext(Dispatchers.IO) {
            runCatching {
                val bytes = http.newCall(okhttp3.Request.Builder().url(url).build()).execute().use { it.body!!.bytes() }
                org.jetbrains.skia.Image.makeFromEncoded(bytes).toComposeImageBitmap().also { thumbCache[url] = it }
            }.getOrNull()
        }
    }
    return img
}

private fun duration(s: Long) = if (s >= 3600) "%d:%02d:%02d".format(s / 3600, s / 60 % 60, s % 60) else "%d:%02d".format(s / 60, s % 60)

@Composable
private fun SubsList(open: (Channel) -> Unit) {
    var subs by remember { mutableStateOf(Library.subscriptions().sortedBy { it.name.lowercase() }) }
    if (subs.isEmpty()) return Empty("No subscriptions yet.")
    LazyColumn(contentPadding = PaddingValues(16.dp)) {
        items(subs, key = { it.url }) { ch ->
            Row(Modifier.fillMaxWidth().clickable { open(ch) }.padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(ch.name, Modifier.weight(1f), fontSize = 16.sp)
                TextButton(onClick = {
                    Library.toggleSubscription(ch)
                    subs = Library.subscriptions().sortedBy { it.name.lowercase() }
                }) { Text("Unsubscribe") }
            }
        }
    }
}

@Composable
private fun Settings(frame: Frame, notify: (String) -> Unit) {
    var sb by remember { mutableStateOf(Library.sponsorBlock) }
    var maxH by remember { mutableStateOf(Library.maxHeight) }
    Column(Modifier.padding(24.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Switch(sb, { sb = it; Library.sponsorBlock = it })
            Spacer(Modifier.width(12.dp))
            Text("Skip sponsors (SponsorBlock)")
        }
        Text("Max quality")
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(480, 720, 1080, 1440, 2160).forEach { h ->
                FilterChip(selected = maxH == h, onClick = { maxH = h; Library.maxHeight = h }, label = { Text(if (h == 2160) "4K" else "${h}p") })
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = {
                val f = pickFile(frame, "Import backup", FileDialog.LOAD) ?: return@Button
                notify(runCatching { Library.importJson(f.readText()) }
                    .fold({ (s, h) -> "Imported $s subscriptions and $h history videos." }, { "Not a MBplayer backup: ${it.message}" }))
            }) { Text("Import phone backup") }
            OutlinedButton(onClick = {
                val f = pickFile(frame, "Export backup", FileDialog.SAVE, "mbplayer-backup.json") ?: return@OutlinedButton
                f.writeText(Library.exportJson())
                notify("Saved ${f.name}")
            }) { Text("Export backup") }
            OutlinedButton(onClick = { Library.clearHistory(); notify("History cleared.") }) { Text("Clear history") }
        }
        Text("Version ${System.getProperty("mbplayer.version") ?: "dev"}. Videos play in mpv: Space pauses, F is full screen, arrows seek.",
            fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

private fun pickFile(frame: Frame, title: String, mode: Int, name: String? = null): File? {
    val d = FileDialog(frame, title, mode)
    if (name != null) d.file = name
    d.isVisible = true
    return d.file?.let { File(d.directory, it) }
}
