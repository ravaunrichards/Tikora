package com.tikora.app

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback

@CapacitorPlugin(
    name = "TikoraCallAudio",
    permissions = [
        Permission(
            alias = "bluetooth",
            strings = [Manifest.permission.BLUETOOTH_CONNECT],
        ),
    ],
)
class TikoraCallAudioPlugin : Plugin() {
    private var originalMode: Int? = null
    private var originalSpeakerphone: Boolean? = null
    private var originalBluetoothSco: Boolean? = null

    private fun audioManager(): AudioManager {
        return getContext().getSystemService(Context.AUDIO_SERVICE) as AudioManager
    }

    private fun hasBluetoothPermission(): Boolean {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
            getContext().checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED
    }

    private fun routeFor(device: AudioDeviceInfo): String? {
        return when (device.type) {
            AudioDeviceInfo.TYPE_BUILTIN_SPEAKER -> "speaker"
            AudioDeviceInfo.TYPE_BUILTIN_EARPIECE -> "earpiece"
            AudioDeviceInfo.TYPE_BLUETOOTH_SCO -> "bluetooth"
            AudioDeviceInfo.TYPE_BLE_HEADSET,
            AudioDeviceInfo.TYPE_BLE_SPEAKER -> "bluetooth"
            AudioDeviceInfo.TYPE_WIRED_HEADSET,
            AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
            AudioDeviceInfo.TYPE_USB_HEADSET,
            AudioDeviceInfo.TYPE_USB_DEVICE -> "wired"
            else -> null
        }
    }

    private fun routeLabel(route: String): String {
        return when (route) {
            "speaker" -> "Speaker"
            "earpiece" -> "Phone earpiece"
            "bluetooth" -> "Bluetooth"
            "wired" -> "Wired or USB headset"
            else -> "Automatic"
        }
    }

    @PluginMethod
    fun getAvailableRoutes(call: PluginCall) {
        val manager = audioManager()
        val available = linkedSetOf("auto")
        val devices = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            manager.availableCommunicationDevices
        } else {
            manager.getDevices(AudioManager.GET_DEVICES_OUTPUTS).toList()
        }

        devices.forEach { device ->
            val route = routeFor(device)
            if (route != "bluetooth" || hasBluetoothPermission()) {
                if (route != null) available.add(route)
            }
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !hasBluetoothPermission()) {
            // Expose an actionable route so the user can grant permission on demand.
            available.add("bluetooth")
        }

        val routes = JSArray()
        available.forEach { route ->
            val item = JSObject()
            item.put("id", route)
            item.put("label", if (route == "bluetooth" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !hasBluetoothPermission()) "Bluetooth (permission required)" else routeLabel(route))
            routes.put(item)
        }

        val result = JSObject()
        result.put("routes", routes)
        result.put("activeRoute", activeRoute(manager, devices))
        result.put("bluetoothPermissionGranted", hasBluetoothPermission())
        call.resolve(result)
    }

    private fun activeRoute(manager: AudioManager, devices: List<AudioDeviceInfo>): String {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val current = manager.communicationDevice
            return if (current == null) "auto" else routeFor(current) ?: "auto"
        }
        if (manager.isBluetoothScoOn) return "bluetooth"
        if (manager.isSpeakerphoneOn) return "speaker"
        return if (devices.any { routeFor(it) == "wired" }) "wired" else "earpiece"
    }

    @PluginMethod
    fun setAudioRoute(call: PluginCall) {
        val route = call.getString("route")?.trim()?.lowercase() ?: "auto"
        if (route !in setOf("auto", "speaker", "earpiece", "bluetooth", "wired")) {
            call.reject("Choose a supported call audio route.")
            return
        }

        if (route == "bluetooth" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !hasBluetoothPermission()) {
            requestPermissionForAlias("bluetooth", call, "onBluetoothPermissionResult")
            return
        }
        applyAudioRoute(call, route)
    }

    @PermissionCallback
    private fun onBluetoothPermissionResult(call: PluginCall) {
        if (getPermissionState("bluetooth") != PermissionState.GRANTED) {
            call.reject("Bluetooth permission was not granted. Other call audio routes remain available.")
            return
        }
        val route = call.getString("route")?.trim()?.lowercase() ?: "bluetooth"
        applyAudioRoute(call, route)
    }

    private fun applyAudioRoute(call: PluginCall, route: String) {
        val manager = audioManager()
        try {
            if (originalMode == null) {
                originalMode = manager.mode
                originalSpeakerphone = manager.isSpeakerphoneOn
                originalBluetoothSco = manager.isBluetoothScoOn
            }
            manager.mode = AudioManager.MODE_IN_COMMUNICATION

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (route == "auto") {
                    manager.clearCommunicationDevice()
                } else {
                    val device = manager.availableCommunicationDevices.firstOrNull { routeFor(it) == route }
                    if (device == null) {
                        call.reject("That audio route is not currently connected or available.")
                        return
                    }
                    if (!manager.setCommunicationDevice(device)) {
                        call.reject("Android could not switch to that audio route.")
                        return
                    }
                }
            } else {
                when (route) {
                    "auto" -> {
                        manager.stopBluetoothSco()
                        manager.isBluetoothScoOn = false
                        manager.isSpeakerphoneOn = originalSpeakerphone ?: false
                    }
                    "speaker" -> {
                        manager.stopBluetoothSco()
                        manager.isBluetoothScoOn = false
                        manager.isSpeakerphoneOn = true
                    }
                    "earpiece" -> {
                        manager.stopBluetoothSco()
                        manager.isBluetoothScoOn = false
                        manager.isSpeakerphoneOn = false
                    }
                    "wired" -> {
                        manager.stopBluetoothSco()
                        manager.isBluetoothScoOn = false
                        manager.isSpeakerphoneOn = false
                    }
                    "bluetooth" -> {
                        if (!manager.isBluetoothScoAvailableOffCall) {
                            call.reject("Bluetooth call audio is not available on this Android version.")
                            return
                        }
                        manager.isSpeakerphoneOn = false
                        manager.startBluetoothSco()
                        manager.isBluetoothScoOn = true
                    }
                }
            }

            val result = JSObject()
            result.put("active", true)
            result.put("route", route)
            result.put("label", routeLabel(route))
            call.resolve(result)
        } catch (error: Exception) {
            call.reject(error.message ?: "Android could not change the call audio route.")
        }
    }

    @PluginMethod
    fun restoreAudioRoute(call: PluginCall) {
        restoreAudioRouteInternal()
        val result = JSObject()
        result.put("restored", true)
        call.resolve(result)
    }

    private fun restoreAudioRouteInternal() {
        val manager = audioManager()
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                manager.clearCommunicationDevice()
            } else {
                manager.stopBluetoothSco()
                manager.isBluetoothScoOn = originalBluetoothSco ?: false
                manager.isSpeakerphoneOn = originalSpeakerphone ?: false
            }
            originalMode?.let { manager.mode = it }
        } catch (_: Exception) {
            // A route can disappear while a call is ending; restoration is best-effort.
        } finally {
            originalMode = null
            originalSpeakerphone = null
            originalBluetoothSco = null
        }
    }

    override fun handleOnDestroy() {
        restoreAudioRouteInternal()
        super.handleOnDestroy()
    }
}
