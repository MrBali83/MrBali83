package com.mbplayer.app

import android.content.Context
import android.graphics.Rect
import android.util.AttributeSet
import android.view.View
import androidx.appcompat.widget.AppCompatImageView
import androidx.recyclerview.widget.GridLayoutManager
import androidx.recyclerview.widget.RecyclerView

/** Video preview that is always 16:9 of its width, so cards never jump while images load. */
class ThumbView @JvmOverloads constructor(context: Context, attrs: AttributeSet? = null) :
    AppCompatImageView(context, attrs) {
    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val w = MeasureSpec.getSize(widthMeasureSpec)
        setMeasuredDimension(w, w * 9 / 16)
    }
}

/** Phones: one column. Tablets: 2 columns upright, 3 turned (about 360dp per card). */
fun videoColumns(ctx: Context): Int = (ctx.resources.configuration.screenWidthDp / 360).coerceIn(1, 4)

private class GridGap(private val px: Int) : RecyclerView.ItemDecoration() {
    override fun getItemOffsets(out: Rect, view: View, parent: RecyclerView, state: RecyclerView.State) {
        val spans = (parent.layoutManager as? GridLayoutManager)?.spanCount ?: 1
        if (spans > 1) out.set(px, px, px, 0) else out.set(0, 0, 0, 0)
    }
}

/** Lays a video list out as a grid that fits the screen; call again after the screen turns. */
fun RecyclerView.useVideoGrid(columns: Int? = null): GridLayoutManager {
    val spans = columns ?: videoColumns(context)
    val lm = layoutManager as? GridLayoutManager
    if (lm != null) {
        if (lm.spanCount != spans) { lm.spanCount = spans; invalidateItemDecorations() }
        return lm
    }
    val grid = GridLayoutManager(context, spans)
    layoutManager = grid
    addItemDecoration(GridGap((6 * resources.displayMetrics.density).toInt()))
    return grid
}
