// ===========================
// TEXTURE CACHE SYSTEM
// ===========================
import { DEBUG, CONFIG, APP_VERSION } from './utils.js';

export class TextureCache {
 constructor() {
 this.cache = new Map();
 this.maxMemoryCacheSize = 200; // Evict oldest entries beyond this limit
 this.dbName = 'SolarSystemTextureCache';
 this.dbVersion = 1;
 this.storeName = 'textures';
 this.textureVersion = APP_VERSION; // Single source of truth — stays in sync with APP_VERSION in utils.js
 this.db = null;
 this.closed = false;
 globalThis.addEventListener?.('space-voyage-storage-reset', () => this.close());
 this.unavailableReason = null; // Set when IndexedDB cannot be opened; memory cache still works
 this.initPromise = this.initDB();
 }

 /**
  * Opens the persistent store. Never rejects: IndexedDB is unavailable in Safari
  * private mode, in sandboxed iframes and under some enterprise policies, and a
  * rejected `initPromise` that nobody awaits surfaces as an unhandled rejection
  * on every boot. Failure degrades to the in-memory cache only, and is recorded
  * on `unavailableReason` so it can be diagnosed instead of guessed at.
  */
 async initDB() {
 this.unavailableReason = null;
 return new Promise((resolve) => {
 let request;
 const timeout = setTimeout(() => fail(new Error('IndexedDB open timed out')), 5000);
 try {
 request = indexedDB.open(this.dbName, this.dbVersion);
 } catch (error) {
 this.unavailableReason = error;
 clearTimeout(timeout);
 console.warn('[Cache] IndexedDB unavailable; using memory cache:', error);
 resolve(null);
 return;
 }

 const fail = (reason) => {
 clearTimeout(timeout);
 this.closed = true;
 this.unavailableReason = reason;
 console.warn('[Cache] IndexedDB unavailable; using memory cache:', reason);
 resolve(null);
 };

 request.onerror = () => fail(request.error);
 request.onblocked = () => fail(new Error('IndexedDB blocked by another tab'));
 request.onsuccess = () => {
 clearTimeout(timeout);
 if (this.closed) {
 request.result.close();
 resolve(null);
 return;
 }
 this.db = request.result;
 this.db.onversionchange = () => this.close();
 this._checkVersion().then(() => resolve(this.db)).catch(() => resolve(this.db));
 };

 request.onupgradeneeded = (event) => {
 const db = event.target.result;
 if (!db.objectStoreNames.contains(this.storeName)) {
 db.createObjectStore(this.storeName);
 }
 };
 });
 }

 close() {
 this.closed = true;
 this.db?.close();
 this.db = null;
 this.cache.clear();
 }

 async _checkVersion() {
 try {
 const tx = this.db.transaction([this.storeName], 'readonly');
 const store = tx.objectStore(this.storeName);
 const stored = await new Promise((resolve) => {
 const req = store.get('__texture_cache_version__');
 req.onsuccess = () => resolve(req.result);
 req.onerror = () => resolve(null);
 });
 if (stored !== this.textureVersion) {
 if (DEBUG && DEBUG.enabled) console.log(`[Cache] Texture version changed (${stored} → ${this.textureVersion}), clearing stale textures`);
 // Clear and re-stamp in ONE transaction. Split across two, a tab closed in
 // between leaves an empty store still tagged with the old version, so the
 // next boot clears an already-empty store and re-downloads everything again.
 const writeTx = this.db.transaction([this.storeName], 'readwrite');
 const writeStore = writeTx.objectStore(this.storeName);
 writeStore.clear();
 writeStore.put(this.textureVersion, '__texture_cache_version__');
 await new Promise((resolve) => {
 writeTx.oncomplete = () => resolve();
 writeTx.onerror = () => resolve();
 writeTx.onabort = () => resolve();
 });
 this.cache.clear();
 }
 } catch (e) {
 if (DEBUG && DEBUG.enabled) console.warn('[Cache] Version check error:', e);
 }
 }

 async get(key) {
 // Check memory cache first
 if (this.cache.has(key)) {
 if (DEBUG && DEBUG.PERFORMANCE) console.log(`🗄️ Cache HIT (memory): ${key}`);
 return this.cache.get(key);
 }

 // Check IndexedDB
 try {
 await this.initPromise;
 if (!this.db) return null;
 const tx = this.db.transaction([this.storeName], 'readonly');
 const store = tx.objectStore(this.storeName);
 
 return new Promise((resolve) => {
 const request = store.get(key);
 request.onsuccess = () => {
 if (request.result) {
 if (DEBUG && DEBUG.PERFORMANCE) console.log(`🗄️ Cache HIT (IndexedDB): ${key}`);
 this.cache.set(key, request.result); // Promote to memory cache
 resolve(request.result);
 } else {
 if (DEBUG && DEBUG.PERFORMANCE) console.log(`❌ Cache MISS: ${key}`);
 resolve(null);
 }
 };
 // A read failure is a cache miss, not an application error. Rejecting here
 // escaped the surrounding try/catch (the promise is returned, not awaited)
 // and surfaced as an unhandled rejection in every texture-loading path.
 request.onerror = () => {
 if (DEBUG && DEBUG.enabled) console.warn('Cache read error:', request.error);
 resolve(null);
 };
 });
 } catch (error) {
 if (DEBUG && DEBUG.enabled) console.warn('Cache read error:', error);
 return null;
 }
 }

 async set(key, dataURL) {
 // Evict oldest entries if memory cache is at capacity
 if (this.cache.size >= this.maxMemoryCacheSize && !this.cache.has(key)) {
 const oldest = this.cache.keys().next().value;
 this.cache.delete(oldest);
 }
 // Set in memory cache
 this.cache.set(key, dataURL);

 // Set in IndexedDB for persistence
 try {
 await this.initPromise;
 if (!this.db) return;
 const tx = this.db.transaction([this.storeName], 'readwrite');
 const store = tx.objectStore(this.storeName);
 
 return new Promise((resolve) => {
 const request = store.put(dataURL, key);
 request.onsuccess = () => {
 if (DEBUG && DEBUG.PERFORMANCE) console.log(`💾 Cache SET: ${key} (${typeof dataURL === 'string' ? (dataURL.length / 1024).toFixed(0) + 'KB' : 'blob'})`);
 resolve();
 };
 request.onerror = () => {
 if (DEBUG && DEBUG.enabled) console.warn('Cache write error:', request.error);
 resolve(); // Don't reject, just continue
 };
 });
 } catch (error) {
 if (DEBUG && DEBUG.enabled) console.warn('Cache write error:', error);
 }
 }

 async clear() {
 this.cache.clear();
 try {
 await this.initPromise;
 if (!this.db) return;
 const tx = this.db.transaction([this.storeName], 'readwrite');
 const store = tx.objectStore(this.storeName);
 await new Promise((resolve, reject) => {
 const request = store.clear();
 request.onsuccess = () => resolve();
 request.onerror = () => reject(request.error);
 });
 if (DEBUG && DEBUG.enabled) console.log('[Cache] Texture cache cleared');
 } catch (error) {
 if (DEBUG && DEBUG.enabled) console.warn('[Cache] Cache clear error:', error);
 }
 }
}

// Global texture cache instance
export const TEXTURE_CACHE = new TextureCache();

// Warm up cache with essential textures (run in background)
// This preloads from IndexedDB into memory so synchronous lookups work
export async function warmupTextureCache() {
 const textureSize = CONFIG.QUALITY?.textureSize || 4096;

 const essentialTextures = [
 `earth_texture_${textureSize}`,
 `earth_bump_${Math.min(textureSize, 1024)}`
 ];
 
 if (DEBUG && DEBUG.PERFORMANCE) console.log('Warming up texture cache from IndexedDB...');
 let cached = 0;
 
 for (const key of essentialTextures) {
 const dataURL = await TEXTURE_CACHE.get(key);
 if (dataURL) {
 cached++;
 if (DEBUG && DEBUG.PERFORMANCE) console.log(`  Loaded ${key} into memory`);
 
 // The bump generator needs its cached canvas synchronously.
 if (key.startsWith('earth_bump_')) {
 const canvasKey = `${key}_canvas`;
 
 // Create canvas from data URL (async)
 const img = new Image();
 await new Promise((resolve) => {
 img.onload = () => {
 const canvas = document.createElement('canvas');
 canvas.width = img.naturalWidth || img.width;
 canvas.height = img.naturalHeight || img.height;
 const ctx = canvas.getContext('2d');
 ctx.drawImage(img, 0, 0);
 
 // Store canvas in memory for synchronous access
 TEXTURE_CACHE.cache.set(canvasKey, canvas);
 if (DEBUG && DEBUG.PERFORMANCE) console.log(`    Canvas cached: ${canvasKey}`);
 resolve();
 };
 img.onerror = () => {
 console.warn(`[Cache] Could not decode ${key}; it will be regenerated.`);
 resolve();
 };
 img.src = dataURL;
 });
 }
 }
 }
 
 if (DEBUG && DEBUG.PERFORMANCE) console.log(`Texture cache warmup: ${cached}/${essentialTextures.length} textures loaded into memory`);
 
 return cached === essentialTextures.length;
}
