package com.mbplayer.app

import android.content.Context
import android.graphics.Typeface
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.widget.NestedScrollView
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.google.android.material.bottomsheet.BottomSheetDialog

/** Menus as bottom sheets: swipe down (or tap outside) to close. */
object Sheet {
    private fun dp(ctx: Context, v: Int) = (v * ctx.resources.displayMetrics.density).toInt()

    /** Rounded sheet body with a drag handle and optional title. */
    private fun body(ctx: Context, title: String?): LinearLayout {
        fun dp(v: Int) = dp(ctx, v)
        val list = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            background = android.graphics.drawable.GradientDrawable().apply {
                setColor(0xFF1F1F1F.toInt())
                val r = dp(20).toFloat()
                cornerRadii = floatArrayOf(r, r, r, r, 0f, 0f, 0f, 0f)
            }
            setPadding(0, dp(10), 0, dp(24))
        }
        list.addView(View(ctx).apply {
            layoutParams = LinearLayout.LayoutParams(dp(40), dp(4)).apply {
                gravity = Gravity.CENTER_HORIZONTAL
                bottomMargin = dp(12)
            }
            background = android.graphics.drawable.GradientDrawable().apply {
                setColor(0xFF666666.toInt()); cornerRadius = dp(2).toFloat()
            }
        })
        if (title != null) list.addView(TextView(ctx).apply {
            text = title
            setTextColor(0xFFFFFFFF.toInt())
            textSize = 18f
            setTypeface(typeface, Typeface.BOLD)
            setPadding(dp(20), dp(4), dp(20), dp(8))
        })
        return list
    }

    /**
     * NestedScrollView (not ScrollView) so a pull-down on the content drags the sheet closed
     * once the list is scrolled to the top.
     */
    private fun open(ctx: Context, dialog: BottomSheetDialog, list: LinearLayout) {
        dialog.setContentView(NestedScrollView(ctx).apply { addView(list) })
        (list.parent as? View)?.let { (it.parent as? View)?.setBackgroundColor(0) } // let rounded corners show
        // Tablets / landscape: open fully instead of a collapsed strip showing only the title.
        dialog.behavior.skipCollapsed = true
        dialog.behavior.state = BottomSheetBehavior.STATE_EXPANDED
        dialog.behavior.maxWidth = dp(ctx, 640)
        dialog.show()
    }

    /** Text sheet (What's new, update offer): pull down or tap outside to close. */
    fun message(ctx: Context, title: String, text: String, actions: List<Pair<String, () -> Unit>> = emptyList()) {
        fun dp(v: Int) = dp(ctx, v)
        val dialog = BottomSheetDialog(ctx)
        val list = body(ctx, title)
        list.addView(TextView(ctx).apply {
            this.text = text
            setTextColor(0xFFDDDDDD.toInt())
            textSize = 15f
            setLineSpacing(0f, 1.2f)
            setPadding(dp(20), dp(4), dp(20), dp(12))
        })
        val ripple = TypedValue().also {
            ctx.theme.resolveAttribute(android.R.attr.selectableItemBackground, it, true)
        }.resourceId
        actions.forEachIndexed { i, (label, run) ->
            list.addView(TextView(ctx).apply {
                this.text = label
                setTextColor(if (i == 0) 0xFFE53935.toInt() else 0xFFFFFFFF.toInt())
                setTypeface(typeface, Typeface.BOLD)
                textSize = 16f
                setPadding(dp(20), dp(14), dp(20), dp(14))
                setBackgroundResource(ripple)
                setOnClickListener { dialog.dismiss(); run() }
            })
        }
        open(ctx, dialog, list)
    }

    fun show(ctx: Context, title: String?, items: List<String>, checked: Int = -1, onPick: (Int) -> Unit) {
        fun dp(v: Int) = dp(ctx, v)
        val dialog = BottomSheetDialog(ctx)
        val list = body(ctx, title)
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
        open(ctx, dialog, list)
    }
}
