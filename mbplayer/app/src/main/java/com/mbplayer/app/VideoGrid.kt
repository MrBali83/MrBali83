package com.mbplayer.app

import android.content.Context
import android.graphics.Rect
import android.util.AttributeSet
import android.view.MotionEvent
import android.view.ScaleGestureDetector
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

/** Extra columns chosen by pinching a list (like a phone's gallery); 0 = the default size. */
private fun gridPrefs(ctx: Context) = ctx.getSharedPreferences("grid", Context.MODE_PRIVATE)

/** Phones: one column. Tablets: 2 columns upright, 3 turned (about 360dp per card). Pinch changes it. */
fun videoColumns(ctx: Context): Int {
    val base = (ctx.resources.configuration.screenWidthDp / 360).coerceIn(1, 4)
    return (base + gridPrefs(ctx).getInt("extra", 0)).coerceIn(1, base + 4)
}

/** Pinch in = smaller previews (more columns), pinch out = bigger (fewer), like a gallery. */
private class PinchColumns(private val list: RecyclerView) : RecyclerView.SimpleOnItemTouchListener() {
    private var total = 1f
    private var pinching = false
    private val detector = ScaleGestureDetector(list.context, object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
        override fun onScaleBegin(d: ScaleGestureDetector): Boolean { total = 1f; pinching = true; return true }
        override fun onScale(d: ScaleGestureDetector): Boolean {
            total *= d.scaleFactor
            val step = when { total < 0.75f -> 1; total > 1.33f -> -1; else -> 0 }
            if (step != 0) { change(step); total = 1f }
            return true
        }
    })

    private fun change(step: Int) {
        val ctx = list.context
        val lm = list.layoutManager as? GridLayoutManager ?: return
        val before = videoColumns(ctx)
        val prefs = gridPrefs(ctx)
        prefs.edit().putInt("extra", (prefs.getInt("extra", 0) + step).coerceIn(-3, 4)).apply()
        val after = videoColumns(ctx)
        if (after == before) { prefs.edit().putInt("extra", prefs.getInt("extra", 0) - step).apply(); return }
        val first = (lm.findFirstVisibleItemPosition()).coerceAtLeast(0)
        lm.spanCount = after
        list.invalidateItemDecorations()
        lm.scrollToPosition(first) // stay on the same videos
    }

    override fun onInterceptTouchEvent(rv: RecyclerView, e: MotionEvent): Boolean {
        detector.onTouchEvent(e)
        if (e.actionMasked == MotionEvent.ACTION_UP || e.actionMasked == MotionEvent.ACTION_CANCEL) pinching = false
        return pinching || e.pointerCount > 1
    }

    override fun onTouchEvent(rv: RecyclerView, e: MotionEvent) {
        detector.onTouchEvent(e)
        if (e.actionMasked == MotionEvent.ACTION_UP || e.actionMasked == MotionEvent.ACTION_CANCEL) pinching = false
    }
}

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
    addOnItemTouchListener(PinchColumns(this))
    return grid
}
