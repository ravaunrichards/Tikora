package com.tikora.app

import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.os.BatteryManager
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
            } else Intent(Settings.ACTION_WIFI_SETTINGS)

            "internet" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                Intent("android.settings.panel.action.INTERNET_CONNECTIVITY")
            } else Intent(Settings.ACTION_WIFI_SETTINGS)

            "bluetooth" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                Intent("android.settings.panel.action.BLUETOOTH")
            } else Intent(Settings.ACTION_BLUETOOTH_SETTINGS)

            "airplane" -> Intent("android.settings.AIRPLANE_MODE_SETTINGS")
            "sim_manager" -> Intent("android.settings.NETWORK_OPERATOR_SETTINGS")
            "mobile_data" -> Intent("android.settings.DATA_USAGE_SETTINGS")
            "mobile_network" -> Intent("android.settings.APN_SETTINGS")
            "data_roaming" -> Intent("android.settings.DATA_ROAMING_SETTINGS")
            "network_selection", "wifi_calling", "carrier_services" -> Intent(Settings.ACTION_NETWORK_OPERATOR_SETTINGS)
            "my_number" -> Intent("android.settings.DEVICE_INFO_SETTINGS")
            "sim_pin" -> Intent("android.settings.SECURITY_SETTINGS")
            "esim" -> Intent("android.settings.MANAGE_ALL_SIM_PROFILES_SETTINGS")
            "hotspot" -> Intent("android.settings.TETHER_SETTINGS")
            "ethernet" -> Intent("android.settings.ETHERNET_SETTINGS")
            "vpn" -> Intent("android.settings.VPN_SETTINGS")
            "private_dns" -> Intent("android.settings.PRIVATE_DNS_SETTINGS")
            "printing" -> Intent("android.settings.PRINT_SETTINGS")
            "connected_devices" -> Intent("android.settings.CONNECTED_DEVICE_SETTINGS")
            "location" -> Intent("android.settings.LOCATION_SOURCE_SETTINGS")
            "display" -> Intent("android.settings.DISPLAY_SETTINGS")
            "sound", "headphone_safety" -> Intent("android.settings.SOUND_SETTINGS")
            "battery", "battery_usage" -> Intent(Settings.ACTION_SETTINGS)
            "home" -> Intent("android.settings.HOME_SETTINGS")
            "security" -> Intent(Settings.ACTION_SECURITY_SETTINGS)
            "emergency_sos" -> Intent("android.settings.SAFETY_CENTER")
            "captioning" -> Intent(Settings.ACTION_CAPTIONING_SETTINGS)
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
                when (surface) {
                    "wifi_calling", "network_selection", "carrier_services", "sim_manager" -> Intent(Settings.ACTION_NETWORK_OPERATOR_SETTINGS)
                    "data_roaming" -> Intent(Settings.ACTION_DATA_USAGE_SETTINGS)
                    "my_number" -> Intent(Settings.ACTION_DEVICE_INFO_SETTINGS)
                    "esim" -> Intent(Settings.ACTION_NETWORK_OPERATOR_SETTINGS)
                    "headphone_safety", "battery", "battery_usage", "home", "search" -> Intent(Settings.ACTION_SETTINGS)
                    "captioning" -> Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
                    "emergency_sos" -> Intent(Settings.ACTION_SETTINGS)
                    else -> Intent(Settings.ACTION_SETTINGS)
                }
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
            "mobile_data", "data_roaming", "network_selection", "my_number",
            "wifi_calling", "mobile_network", "carrier_services", "sim_pin", "esim",
            "hotspot", "ethernet", "vpn", "private_dns", "printing",
            "connected_devices", "location", "display", "sound", "headphone_safety",
            "battery", "battery_usage", "home", "search", "security", "emergency_sos", "captioning",
            "accessibility", "date_time", "language", "notifications",
            "app_details", "apps",
        )
        val result = JSObject()
        result.put("surfaces", surfaces)
        result.put("delegatedToAndroid", true)
        call.resolve(result)
    }

    @PluginMethod
    fun getBatteryStatus(call: PluginCall) {
        try {
            val batteryManager = getContext().getSystemService(Context.BATTERY_SERVICE) as? BatteryManager
            val intent = getContext().registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
            if (batteryManager == null || intent == null) {
                val unavailable = JSObject()
                unavailable.put("available", false)
                call.resolve(unavailable)
                return
            }

            val rawLevel = intent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
            val scale = intent.getIntExtra(BatteryManager.EXTRA_SCALE, -1)
            val level = if (rawLevel >= 0 && scale > 0) ((rawLevel * 100f) / scale).toInt() else null
            val statusCode = intent.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
            val healthCode = intent.getIntExtra(BatteryManager.EXTRA_HEALTH, -1)
            val status = when (statusCode) {
                BatteryManager.BATTERY_STATUS_CHARGING -> "charging"
                BatteryManager.BATTERY_STATUS_DISCHARGING -> "discharging"
                BatteryManager.BATTERY_STATUS_NOT_CHARGING -> "not_charging"
                BatteryManager.BATTERY_STATUS_FULL -> "full"
                else -> "unknown"
            }
            val health = when (healthCode) {
                BatteryManager.BATTERY_HEALTH_GOOD -> "good"
                BatteryManager.BATTERY_HEALTH_OVERHEAT -> "overheat"
                BatteryManager.BATTERY_HEALTH_DEAD -> "dead"
                BatteryManager.BATTERY_HEALTH_OVER_VOLTAGE -> "over_voltage"
                BatteryManager.BATTERY_HEALTH_UNSPECIFIED_FAILURE -> "unspecified_failure"
                BatteryManager.BATTERY_HEALTH_COLD -> "cold"
                else -> "unknown"
            }
            val current = batteryManager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_NOW)
            val chargeCounter = batteryManager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CHARGE_COUNTER)
            val temperature = intent.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, Int.MIN_VALUE)
            val voltage = intent.getIntExtra(BatteryManager.EXTRA_VOLTAGE, Int.MIN_VALUE)

            val result = JSObject()
            result.put("available", true)
            result.put("levelPercent", level)
            result.put("charging", statusCode == BatteryManager.BATTERY_STATUS_CHARGING || statusCode == BatteryManager.BATTERY_STATUS_FULL)
            result.put("status", status)
            result.put("healthCondition", health)
            result.put("temperatureCelsius", if (temperature != Int.MIN_VALUE) temperature / 10.0 else null)
            result.put("voltageMillivolts", if (voltage > 0) voltage else null)
            result.put("currentMicroamps", if (current != Int.MIN_VALUE) current else null)
            result.put("chargeCounterMicroampHours", if (chargeCounter != Int.MIN_VALUE && chargeCounter >= 0) chargeCounter else null)
            call.resolve(result)
        } catch (error: Exception) {
            call.reject(error.message ?: "Android battery information is unavailable.")
        }
    }
}
