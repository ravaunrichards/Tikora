package com.tikora.app

import android.Manifest
import android.os.Build
import androidx.core.app.NotificationManagerCompat
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import com.google.firebase.messaging.FirebaseMessaging

@CapacitorPlugin(
    name = "TikoraCallPush",
    permissions = [
        Permission(alias = "notifications", strings = [Manifest.permission.POST_NOTIFICATIONS])
    ]
)
class TikoraCallPushPlugin : Plugin() {
    @PluginMethod
    fun register(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            getPermissionState("notifications") != PermissionState.GRANTED
        ) {
            requestPermissionForAlias("notifications", call, "notificationPermissionCallback")
            return
        }
        fetchToken(call)
    }

    @PermissionCallback
    private fun notificationPermissionCallback(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            getPermissionState("notifications") != PermissionState.GRANTED
        ) {
            call.reject("Allow notifications to receive incoming TIKORA calls.")
            return
        }
        fetchToken(call)
    }

    @PluginMethod
    fun getToken(call: PluginCall) {
        if (!NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) {
            call.reject("Notifications are disabled for TIKORA in Android settings.")
            return
        }
        fetchToken(call)
    }

    private fun fetchToken(call: PluginCall) {
        try {
            FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
                if (!task.isSuccessful) {
                    call.reject("Android could not register this device for incoming calls: " + (task.exception?.message ?: "unknown Firebase error"))
                    return@addOnCompleteListener
                }
                val token = task.result
                if (token.isNullOrBlank()) {
                    call.reject("Firebase returned an empty device token.")
                    return@addOnCompleteListener
                }
                call.resolve(JSObject().put("token", token))
            }
        } catch (error: Exception) {
            call.reject("Firebase Messaging is not configured for this Android build: " + (error.message ?: "unknown configuration error"))
        }
    }

    @PluginMethod
    fun deleteToken(call: PluginCall) {
        try {
            FirebaseMessaging.getInstance().deleteToken().addOnCompleteListener { task ->
                if (!task.isSuccessful) {
                    call.reject("Android could not unregister this device's call notifications: " + (task.exception?.message ?: "unknown Firebase error"))
                    return@addOnCompleteListener
                }
                call.resolve(JSObject().put("unregistered", true))
            }
        } catch (error: Exception) {
            call.reject("Firebase Messaging is not configured for this Android build.", error)
        }
    }
}
