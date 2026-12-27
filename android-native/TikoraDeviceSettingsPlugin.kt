package com.tikora.app

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "TikoraDeviceSettings")
class TikoraDeviceSettingsPlugin : Plugin() {
    private fun settingsIntent(surface: String): Intent? {
        val context = getContext()
        return when (surface) {
            "wifi" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                Intent("android.settings.panel.action.WIFI")
            } else Intent("android.settings.WIFI_SETTINGS")

            "internet" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                Intent("android.settings.panel.action.INTERNET_CONNECTIVITY")
            } else Intent("android.settings.WIFI_SETTINGS")

            "bluetooth" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                Intent("android.settings.panel.action.BLUETOOTH")
            } else Intent("android.settings.BLUETOOTH_SETTINGS")

            "airplane" -> Intent("android.settings.AIRPLANE_MODE_SETTINGS")
            "sim_manager" -> Intent("android.settings.NETWORK_OPERATOR_SETTINGS")
            "mobile_data" -> Intent("android.settings.DATA_USAGE_SETTINGS")
            "hotspot" -> Intent("android.settings.TETHER_SETTINGS")
            "ethernet" -> Intent("android.settings.ETHERNET_SETTINGS")
            "vpn" -> Intent("android.settings.VPN_SETTINGS")
            "private_dns" -> Intent("android.settings.PRIVATE_DNS_SETTINGS")
            "printing" -> Intent("android.settings.PRINT_SETTINGS")
            "connected_devices" -> Intent("android.settings.CONNECTED_DEVICE_SETTINGS")
            "location" -> Intent("android.settings.LOCATION_SOURCE_SETTINGS")
            "display" -> Intent("android.settings.DISPLAY_SETTINGS")
            "sound" -> Intent("android.settings.SOUND_SETTINGS")
            "battery" -> Intent("android.settings.BATTERY_SAVER_SETTINGS")
            "security" -> Intent("android.settings.SECURITY_SETTINGS")
            "accessibility" -> Intent("android.settings.ACCESSIBILITY_SETTINGS")
            "date_time" -> Intent("android.settings.DATE_SETTINGS")
            "language" -> Intent("android.settings.LOCALE_SETTINGS")
            "notifications" -> Intent("android.settings.APP_NOTIFICATION_SETTINGS")
                .putExtra("android.provider.extra.APP_PACKAGE", context.packageName)
            "app_details" -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
                .setData(Uri.parse("package:" + context.packageName))
            "apps" -> Intent("android.settings.MANAGE_APPLICATIONS_SETTINGS")
            else -> null
        }
    }

    @PluginMethod
    fun openSettings(call: PluginCall) {
        val surface = call.getString("surface")?.trim()?.lowercase()
        if (surface.isNullOrBlank()) {
            call.reject("Choose a device settings section.")
            return
        }

        val intent = settingsIntent(surface)
        if (intent == null) {
            call.reject("This device settings section is not supported by Tikora.")
            return
        }

        try {
            val target = if (intent.resolveActivity(getContext().packageManager) != null) {
                intent
            } else {
                Intent(Settings.ACTION_SETTINGS)
            }
            target.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            getActivity().startActivity(target)

            val result = JSObject()
            result.put("opened", true)
            result.put("surface", surface)
            result.put("delegatedToAndroid", true)
            call.resolve(result)
        } catch (error: Exception) {
            call.reject(error.message ?: "Android could not open that settings screen.")
        }
    }

    @PluginMethod
    fun getSupportedSurfaces(call: PluginCall) {
        val surfaces = listOf(
            "wifi", "internet", "bluetooth", "airplane", "sim_manager",
            "mobile_data", "hotspot", "ethernet", "vpn", "private_dns",
            "printing", "connected_devices", "location", "display", "sound",
            "battery", "security", "accessibility", "date_time", "language",
            "notifications", "app_details", "apps",
        )
        val result = JSObject()
        result.put("surfaces", surfaces)
        result.put("delegatedToAndroid", true)
        call.resolve(result)
    }
}
