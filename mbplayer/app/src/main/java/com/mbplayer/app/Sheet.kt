package com.mbplayer.app

import android.content.Context
import android.graphics.Typeface
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.google.android.material.bottomsheet.BottomSheetDialog

/** Menus as bottom sheets: swipe down (or tap outside) to close. */
object Sheet {
    fun show(ctx: Context, title: String?, items: List<String>, checked: Int = -1, onPick: (Int) -> Unit) {
        fun dp(v: Int) = (v * ctx.resources.displayMetrics.density).toInt()
        val dialog = BottomSheetDialog(ctx)
        val list = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(0xFF1F1F1F.toInt())
            setPadding(0, dp(10), 0, dp(24))
        }
        // Drag handle
        list.addView(View(ctx).apply {
            layoutParams = LinearLayout.LayoutParams(dp(40), dp(4)).apply {
                gravity = Gravity.CENTER_HORIZONTAL
                bottomMargin = dp(12)
            }
            setBackgroundColor(0xFF666666.toInt())
        })
        if (title != null) list.addView(TextView(ctx).apply {
            text = title
            setTextColor(0xFFFFFFFF.toInt())
            textSize = 18f
            setTypeface(typeface, Typeface.BOLD)
            setPadding(dp(20), dp(4), dp(20), dp(8))
        })
        val ripple = TypedValue().also {
            ctx.theme.resolveAttribute(android.R.attr.selectableItemBackground, it, true)
        }.resourceId
        items.forEachIndexed { i, label ->
            list.addView(TextView(ctx).apply {
                text = label
                setTextColor(if (i == checked) 0xFFE53935.toInt() else 0xFFFFFFFF.toInt())
                if (i == checked) setTypeface(typeface, Typeface.BOLD)
                textSize = 16f
                setPadding(dp(20), dp(14), dp(20), dp(14))
                setBackgroundResource(ripple)
                setOnClickListener {
                    dialog.dismiss()
                    onPick(i)
                }
            })
        }
        dialog.setContentView(ScrollView(ctx).apply { addView(list) })
        // Tablets / landscape: open fully instead of a collapsed strip showing only the title.
        dialog.behavior.skipCollapsed = true
        dialog.behavior.state = BottomSheetBehavior.STATE_EXPANDED
        dialog.behavior.maxWidth = dp(640)
        dialog.show()
    }
}
