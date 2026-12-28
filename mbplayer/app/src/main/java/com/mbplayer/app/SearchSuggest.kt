package com.mbplayer.app

import android.os.Handler
import android.os.Looper
import android.text.Editable
import android.text.TextWatcher
import android.view.View
import android.view.ViewGroup
import android.widget.AutoCompleteTextView
import android.widget.BaseAdapter
import android.widget.Filter
import android.widget.Filterable
import android.widget.TextView
import kotlin.concurrent.thread
import org.schabi.newpipe.extractor.ServiceList

/** Search suggestions as you type (YouTube's own suggestions), shown under the search box. */
object SearchSuggest {
    fun attach(box: AutoCompleteTextView, onPick: (String) -> Unit) {
        val adapter = Suggestions()
        box.setAdapter(adapter)
        box.threshold = 2
        box.setDropDownBackgroundResource(android.R.color.black)
        val handler = Handler(Looper.getMainLooper())
        var token = 0
        var picking = false
        box.setOnItemClickListener { _, _, position, _ ->
            val q = adapter.getItem(position)
            picking = true
            box.setText(q)
            box.setSelection(q.length)
            picking = false
            box.dismissDropDown()
            box.clearFocus()
            onPick(q)
        }
        box.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
            override fun afterTextChanged(s: Editable?) {
                val q = s?.toString()?.trim().orEmpty()
                val mine = ++token
                handler.removeCallbacksAndMessages(null)
                if (picking || q.length < 2 || q.startsWith("http")) {
                    adapter.set(emptyList()); return
                }
                // Wait for a short pause in typing, then ask YouTube.
                handler.postDelayed({
                    thread {
                        val list = runCatching {
                            ServiceList.YouTube.suggestionExtractor.suggestionList(q)
                        }.getOrDefault(emptyList()).take(8)
                        handler.post {
                            if (mine != token || !box.isAttachedToWindow) return@post
                            adapter.set(list)
                            if (list.isNotEmpty() && box.hasFocus()) box.showDropDown()
                        }
                    }
                }, 250)
            }
        })
    }

    private class Suggestions : BaseAdapter(), Filterable {
        private var items: List<String> = emptyList()
        fun set(list: List<String>) { items = list; notifyDataSetChanged() }
        override fun getCount() = items.size
        override fun getItem(position: Int) = items[position]
        override fun getItemId(position: Int) = position.toLong()
        override fun getView(position: Int, convertView: View?, parent: ViewGroup): View {
            val tv = (convertView as? TextView) ?: TextView(parent.context).apply {
                val pad = (14 * resources.displayMetrics.density).toInt()
                setPadding(pad, pad, pad, pad)
                setTextColor(0xFFFFFFFF.toInt())
                textSize = 16f
                setBackgroundColor(0xFF1F1F1F.toInt())
            }
            tv.text = "🔍  " + items[position]
            return tv
        }

        // Suggestions come already matched from YouTube: show them as they are.
        override fun getFilter() = object : Filter() {
            override fun performFiltering(constraint: CharSequence?) =
                FilterResults().apply { values = items; count = items.size }
            override fun publishResults(constraint: CharSequence?, results: FilterResults?) = notifyDataSetChanged()
        }
    }
}
