package com.tikora.app

import android.app.Activity
import android.content.Context
import android.media.projection.MediaProjectionManager
import android.os.Build
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import io.livekit.android.ConnectOptions
import io.livekit.android.LiveKit
import io.livekit.android.events.RoomEvent
import io.livekit.android.events.collect
import io.livekit.android.room.Room
import io.livekit.android.room.track.screencapture.ScreenCaptureParams
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID

@CapacitorPlugin(name = "GameWaveCapture")
class GameWaveCapturePlugin : Plugin() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var captureRoom: Room? = null
    private var captureStarting = false
    private var stopping = false

    @PluginMethod
    fun startScreenShare(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.unavailable("Native gameplay capture requires Android 10 or later.")
            return
        }
        if (captureRoom != null || captureStarting) {
            call.reject("A GameWave screen-capture session is already active.")
            return
        }

        val roomName = call.getString("roomName")?.trim().orEmpty()
        val gameWaveRoomId = call.getString("gameWaveRoomId")?.trim()?.takeIf { it.isNotBlank() }
        if (gameWaveRoomId != null && (!gameWaveRoomId.matches(Regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$")) || roomName != "gamewave-$gameWaveRoomId")) {
            call.reject("The GameWave room identifier is invalid.")
            return
        }
        val supabaseUrl = call.getString("supabaseUrl")?.trim().orEmpty()
        val supabaseAnonKey = call.getString("supabaseAnonKey")?.trim().orEmpty()
        val accessToken = call.getString("accessToken")?.trim().orEmpty()
        if (!roomName.matches(Regex("^[a-zA-Z0-9_-]{3,90}$"))) {
            call.reject("A valid active LIVE room is required.")
            return
        }
        if (supabaseAnonKey.isBlank() || accessToken.isBlank() || !isSecureSupabaseUrl(supabaseUrl)) {
            call.reject("Tikora authentication is unavailable. Refresh your session and try again.")
            return
        }

        val projectionManager = getContext().getSystemService(Context.MEDIA_PROJECTION_SERVICE) as? MediaProjectionManager
        if (projectionManager == null) {
            call.unavailable("Android screen capture is not available on this device.")
            return
        }

        captureStarting = true
        startActivityForResult(
            call,
            projectionManager.createScreenCaptureIntent(),
            "onScreenCapturePermissionResult",
        )
    }

    @ActivityCallback
    private fun onScreenCapturePermissionResult(call: PluginCall?, result: ActivityResult?) {
        if (call == null) {
            captureStarting = false
            return
        }
        val permissionData = result?.data
        if (result?.resultCode != Activity.RESULT_OK || permissionData == null) {
            captureStarting = false
            call.reject("Screen-capture permission was cancelled.")
            return
        }

        val roomName = call.getString("roomName")?.trim().orEmpty()
        val gameWaveRoomId = call.getString("gameWaveRoomId")?.trim()?.takeIf { it.isNotBlank() }
        val supabaseUrl = call.getString("supabaseUrl")?.trim().orEmpty()
        val supabaseAnonKey = call.getString("supabaseAnonKey")?.trim().orEmpty()
        val accessToken = call.getString("accessToken")?.trim().orEmpty()

        scope.launch {
            var newRoom: Room? = null
            try {
                val credentials = withContext(Dispatchers.IO) {
                    requestScreenPublisherToken(
                        supabaseUrl = supabaseUrl,
                        supabaseAnonKey = supabaseAnonKey,
                        accessToken = accessToken,
                        roomName = roomName,
                        gameWaveRoomId = gameWaveRoomId,
                    )
                }

                val connectedRoom = LiveKit.create(getContext().applicationContext)
                newRoom = connectedRoom
                connectedRoom.connect(credentials.first, credentials.second, ConnectOptions(autoSubscribe = false))
                captureRoom = connectedRoom
                captureStarting = false
                scope.launch {
                    connectedRoom.events.collect { event ->
                        if (event is RoomEvent.Disconnected && captureRoom === connectedRoom && !stopping) {
                            stopCaptureSession(notifyListeners = true)
                        }
                    }
                }

                val params = ScreenCaptureParams(
                    mediaProjectionPermissionResultData = permissionData,
                    onStop = { handleProjectionStopped() },
                )
                val published = connectedRoom.localParticipant.setScreenShareEnabled(true, params)
                if (!published) {
                    throw IOException("LiveKit did not publish the Android screen-share track.")
                }

                val response = JSObject()
                response.put("active", true)
                call.resolve(response)
            } catch (error: Exception) {
                captureStarting = false
                if (captureRoom === newRoom) captureRoom = null
                newRoom?.let { failedRoom ->
                    runCatching { failedRoom.localParticipant.setScreenShareEnabled(false) }
                    failedRoom.release()
                }
                call.reject(error.message ?: "Unable to start native gameplay capture.")
            }
        }
    }

    @PluginMethod
    fun stopScreenShare(call: PluginCall) {
        scope.launch {
            stopCaptureSession(notifyListeners = false)
            val response = JSObject()
            response.put("active", false)
            call.resolve(response)
        }
    }

    private fun handleProjectionStopped() {
        if (stopping) return
        scope.launch {
            stopCaptureSession(notifyListeners = true)
        }
    }

    private suspend fun stopCaptureSession(notifyListeners: Boolean) {
        val currentRoom = captureRoom
        captureRoom = null
        captureStarting = false
        if (currentRoom == null) return

        stopping = true
        try {
            runCatching { currentRoom.localParticipant.setScreenShareEnabled(false) }
            currentRoom.release()
        } finally {
            stopping = false
        }

        if (notifyListeners) {
            notifyListeners("screenShareStopped", JSObject())
        }
    }

    private fun isSecureSupabaseUrl(value: String): Boolean {
        return try {
            val parsed = URL(value)
            (parsed.protocol == "https" || parsed.host == "localhost") &&
                parsed.host.isNotBlank() && parsed.userInfo == null &&
                parsed.query == null && parsed.ref == null
        } catch (_: Exception) {
            false
        }
    }

    private fun requestScreenPublisherToken(
        supabaseUrl: String,
        supabaseAnonKey: String,
        accessToken: String,
        roomName: String,
        gameWaveRoomId: String?,
    ): Pair<String, String> {
        val endpoint = URL(supabaseUrl.trimEnd('/') + "/functions/v1/livekit-token")
        val connection = endpoint.openConnection() as HttpURLConnection
        try {
            connection.requestMethod = "POST"
            connection.connectTimeout = 15_000
            connection.readTimeout = 20_000
            connection.doOutput = true
            connection.setRequestProperty("Authorization", "Bearer $accessToken")
            connection.setRequestProperty("apikey", supabaseAnonKey)
            connection.setRequestProperty("Content-Type", "application/json")

            val request = JSONObject()
                .put("roomName", roomName)
                .put("canPublish", true)
                .put("connectionId", UUID.randomUUID().toString())
                .put("mediaSource", "android_screen")
            if (gameWaveRoomId != null) request.put("gameWaveRoomId", gameWaveRoomId)
            val requestBody = request.toString()
            connection.outputStream.use { output ->
                output.write(requestBody.toByteArray(Charsets.UTF_8))
            }

            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val responseText = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            val response = runCatching { JSONObject(responseText) }.getOrNull()
            if (status !in 200..299) {
                val reason = response?.optString("error")?.takeIf { it.isNotBlank() }
                    ?: "Tikora could not authorize Android gameplay capture (HTTP $status)."
                throw IOException(reason)
            }

            val livekitUrl = response?.optString("url").orEmpty()
            val token = response?.optString("token").orEmpty()
            if (livekitUrl.isBlank() || token.isBlank()) {
                throw IOException("Tikora returned an incomplete LiveKit screen-publisher token.")
            }
            return livekitUrl to token
        } finally {
            connection.disconnect()
        }
    }

    override fun handleOnDestroy() {
        // Do not cancel the coroutine scope before the asynchronous LiveKit
        // unpublish/release cleanup has completed. Cancelling from inside the
        // cleanup coroutine can interrupt the suspend cleanup operations.
        val cleanup = scope.launch {
            stopCaptureSession(notifyListeners = false)
        }
        cleanup.invokeOnCompletion {
            scope.cancel()
        }
        super.handleOnDestroy()
    }
}
