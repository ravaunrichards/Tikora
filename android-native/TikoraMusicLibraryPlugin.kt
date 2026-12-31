package com.tikora.app

import android.content.Context
import android.content.Intent
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.DocumentsContract
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.util.UUID

@CapacitorPlugin(name = "TikoraMusicLibrary")
class TikoraMusicLibraryPlugin : Plugin() {
    private val preferences by lazy {
        getContext().getSharedPreferences("tikora_device_music_folders", Context.MODE_PRIVATE)
    }

    @PluginMethod
    fun pickMusicFolder(call: PluginCall) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
            addFlags(
                Intent.FLAG_GRANT_READ_URI_PERMISSION or
                    Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION or
                    Intent.FLAG_GRANT_PREFIX_URI_PERMISSION
            )
        }
        startActivityForResult(call, intent, "onMusicFolderPicked")
    }

    @ActivityCallback
    private fun onMusicFolderPicked(call: PluginCall?, result: ActivityResult?) {
        if (call == null) return
        val data = result?.data
        val uri = data?.data
        if (result?.resultCode != android.app.Activity.RESULT_OK || data == null || uri == null) {
            call.reject("Folder selection was cancelled.")
            return
        }
        try {
            val flags = data.flags and Intent.FLAG_GRANT_READ_URI_PERMISSION
            if (flags == 0) {
                call.reject("Android did not grant read access to the selected folder.")
                return
            }
            getContext().contentResolver.takePersistableUriPermission(uri, flags)
            val folderId = UUID.randomUUID().toString()
            val folderName = queryDisplayName(uri) ?: "Music folder"
            preferences.edit()
                .putString("uri:$folderId", uri.toString())
                .putString("name:$folderId", folderName)
                .apply()
            val response = JSObject()
            response.put("id", folderId)
            response.put("name", folderName)
            response.put("addedAt", System.currentTimeMillis())
            response.put("permission", "granted")
            call.resolve(response)
        } catch (error: Exception) {
            call.reject(error.message ?: "Tikora could not keep read access to this folder.")
        }
    }

    @PluginMethod
    fun listMusicFiles(call: PluginCall) {
        val folders = JSArray()
        val tracks = JSArray()
        val issues = JSArray()
        val storedIds = preferences.all.keys
            .filter { it.startsWith("uri:") }
            .map { it.removePrefix("uri:") }
            .sorted()
        var scannedCount = 0

        for (folderId in storedIds) {
            val uriString = preferences.getString("uri:$folderId", null) ?: continue
            val folderName = preferences.getString("name:$folderId", "Music folder") ?: "Music folder"
            val treeUri = runCatching { Uri.parse(uriString) }.getOrNull()
            if (treeUri == null) {
                issues.put("$folderName: stored folder reference is invalid.")
                continue
            }
            try {
                val folder = JSObject()
                folder.put("id", folderId)
                folder.put("name", folderName)
                folder.put("addedAt", 0)
                folder.put("permission", "granted")
                folders.put(folder)
                val rootDocumentId = DocumentsContract.getTreeDocumentId(treeUri)
                scannedCount = scanDirectory(treeUri, rootDocumentId, folderId, folderName, "", tracks, issues, scannedCount, 0)
            } catch (error: Exception) {
                val issue = JSObject()
                issue.put("folderId", folderId)
                issue.put("message", error.message ?: "The folder is disconnected or no longer accessible.")
                issues.put(issue)
            }
            if (scannedCount >= MAX_TRACKS) {
                issues.put("Scan limit reached. Reopen a narrower music folder to browse the remaining files.")
                break
            }
        }

        val response = JSObject()
        response.put("folders", folders)
        response.put("tracks", tracks)
        response.put("issues", issues)
        call.resolve(response)
    }

    @PluginMethod
    fun removeMusicFolder(call: PluginCall) {
        val folderId = call.getString("folderId")?.trim().orEmpty()
        if (folderId.isBlank() || !folderId.matches(Regex("^[0-9a-fA-F-]{36}$"))) {
            call.reject("A valid music folder identifier is required.")
            return
        }
        val stored = preferences.getString("uri:$folderId", null)
        if (stored != null) {
            runCatching {
                getContext().contentResolver.releasePersistableUriPermission(
                    Uri.parse(stored),
                    Intent.FLAG_GRANT_READ_URI_PERMISSION
                )
            }
        }
        preferences.edit().remove("uri:$folderId").remove("name:$folderId").apply()
        val response = JSObject()
        response.put("removed", true)
        call.resolve(response)
    }

    private fun scanDirectory(
        treeUri: Uri,
        documentId: String,
        folderId: String,
        folderName: String,
        parentPath: String,
        tracks: JSArray,
        issues: JSArray,
        currentCount: Int,
        depth: Int
    ): Int {
        if (depth > MAX_DEPTH || currentCount >= MAX_TRACKS) return currentCount
        val childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, documentId)
        val projection = arrayOf(
            DocumentsContract.Document.COLUMN_DOCUMENT_ID,
            DocumentsContract.Document.COLUMN_DISPLAY_NAME,
            DocumentsContract.Document.COLUMN_MIME_TYPE,
            DocumentsContract.Document.COLUMN_SIZE,
            DocumentsContract.Document.COLUMN_LAST_MODIFIED
        )
        var count = currentCount
        getContext().contentResolver.query(childrenUri, projection, null, null, null)?.use { cursor ->
            while (cursor.moveToNext() && count < MAX_TRACKS) {
                val childId = cursor.getString(cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DOCUMENT_ID))
                val name = cursor.getString(cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DISPLAY_NAME)) ?: continue
                val mime = cursor.getString(cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_MIME_TYPE)) ?: ""
                val path = if (parentPath.isBlank()) name else "$parentPath/$name"
                if (mime == DocumentsContract.Document.MIME_TYPE_DIR) {
                    count = scanDirectory(treeUri, childId, folderId, folderName, path, tracks, issues, count, depth + 1)
                } else if (isAudio(name, mime)) {
                    try {
                        val sizeIndex = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_SIZE)
                        val modifiedIndex = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_LAST_MODIFIED)
                        val size = if (sizeIndex >= 0 && !cursor.isNull(sizeIndex)) cursor.getLong(sizeIndex) else 0L
                        val modified = if (modifiedIndex >= 0 && !cursor.isNull(modifiedIndex)) cursor.getLong(modifiedIndex) else 0L
                        val contentUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, childId)
                        val metadata = runCatching { readMetadata(contentUri) }.getOrDefault(Triple(0.0, "", ""))
                        val track = JSObject()
                        track.put("id", "$folderId::$path")
                        track.put("folderId", folderId)
                        track.put("folderName", folderName)
                        track.put("relativePath", path)
                        track.put("name", name.substringBeforeLast('.', name))
                        track.put("type", mime.ifBlank { "audio file" })
                        track.put("size", size)
                        track.put("lastModified", modified)
                        track.put("duration", metadata.first)
                        track.put("artist", metadata.second)
                        track.put("album", metadata.third)
                        track.put("contentUri", contentUri.toString())
                        tracks.put(track)
                        count += 1
                    } catch (error: Exception) {
                        val issue = JSObject()
                        issue.put("path", path)
                        issue.put("message", error.message ?: "Could not read audio metadata.")
                        issues.put(issue)
                    }
                }
            }
        }
        return count
    }

    private fun readMetadata(uri: Uri): Triple<Double, String, String> {
        val retriever = MediaMetadataRetriever()
        return try {
            retriever.setDataSource(getContext(), uri)
            val duration = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)
                ?.toDoubleOrNull()?.div(1000.0) ?: 0.0
            val artist = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST).orEmpty()
            val album = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUM).orEmpty()
            Triple(duration, artist, album)
        } finally {
            runCatching { retriever.release() }
        }
    }

    private fun queryDisplayName(uri: Uri): String? {
        val rootId = runCatching { DocumentsContract.getTreeDocumentId(uri) }.getOrNull() ?: return null
        val documentUri = DocumentsContract.buildDocumentUriUsingTree(uri, rootId)
        val projection = arrayOf(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
        return getContext().contentResolver.query(documentUri, projection, null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) cursor.getString(0) else null
        }
    }

    private fun isAudio(name: String, mime: String): Boolean {
        return mime.startsWith("audio/") ||
            name.matches(Regex("(?i)^.+\\.(mp3|wav|flac|aac|m4a|ogg|oga|opus|aiff|aif|wma)$"))
    }

    companion object {
        private const val MAX_DEPTH = 12
        private const val MAX_TRACKS = 10000
    }
}
