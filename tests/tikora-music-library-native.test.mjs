import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const plugin = await readFile(new URL("../android-native/TikoraMusicLibraryPlugin.kt", import.meta.url), "utf8");
const prepare = await readFile(new URL("../scripts/prepare-android.mjs", import.meta.url), "utf8");
const feature = await readFile(new URL("../src/MixWaveFeature.tsx", import.meta.url), "utf8");

test("Android music folder access uses explicit read-only Storage Access Framework grants", () => {
  assert.match(plugin, /Intent\.ACTION_OPEN_DOCUMENT_TREE/);
  assert.match(plugin, /FLAG_GRANT_READ_URI_PERMISSION/);
  assert.match(plugin, /FLAG_GRANT_PERSISTABLE_URI_PERMISSION/);
  assert.match(plugin, /takePersistableUriPermission/);
  assert.doesNotMatch(plugin, /FLAG_GRANT_WRITE_URI_PERMISSION/);
  assert.doesNotMatch(plugin, /deleteDocument|renameDocument|createDocument/);
  assert.doesNotMatch(prepare, /READ_EXTERNAL_STORAGE|MANAGE_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE/);
});

test("Android preparation copies and registers the native music library plugin", () => {
  assert.match(prepare, /TikoraMusicLibraryPlugin\.kt/);
  assert.match(prepare, /registerPlugin\(TikoraMusicLibraryPlugin\.class\)/);
});

test("TIKORA exposes the native music bridge only inside its Android Capacitor host", () => {
  assert.match(feature, /registerPlugin<.*TikoraMusicLibrary/);
  assert.match(feature, /Capacitor\.getPlatform\(\) === 'android'/);
  assert.match(feature, /Capacitor\.convertFileSrc/);
  assert.match(feature, /window\.TikoraMusicLibrary/);
});
