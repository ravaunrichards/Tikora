package com.tikora.app

import android.app.Activity
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(32, 32, 32, 32)
        }
        val title = TextView(this).apply {
            text = "TIKORA"
            textSize = 32f
            gravity = Gravity.CENTER
        }
        val subtitle = TextView(this).apply {
            text = "Create. Connect. Go LIVE."
            textSize = 16f
            gravity = Gravity.CENTER
            setPadding(0, 12, 0, 24)
        }
        val status = TextView(this).apply {
            text = "Your TIKORA Android app foundation is ready."
            gravity = Gravity.CENTER
        }
        val action = Button(this).apply {
            text = "Explore TIKORA"
            setOnClickListener { status.text = "Connect the authenticated feed service to load your content." }
        }
        root.addView(title)
        root.addView(subtitle)
        root.addView(status)
        root.addView(action)
        setContentView(root)
    }
}
