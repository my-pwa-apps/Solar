// Space Voyage - Service Worker
// Version 3.2.4

const CACHE_VERSION = '3.2.4';
const CACHE_NAME = `space-voyage-v${CACHE_VERSION}`;
const RUNTIME_CACHE = `space-voyage-runtime-v${CACHE_VERSION}`;
const IMAGE_CACHE = `space-voyage-images-v${CACHE_VERSION}`;
const APP_CACHE_NAME_PATTERN = /^space-voyage-(?:v|runtime-v|images-v)\d+(?:\.\d+)*$/;

// Cache size limits (in number of items)
const CACHE_LIMITS = {
  runtime: 100,
  images: 50
};

// App shell — the app cannot work offline without these, so install fails loudly
// if any of them cannot be cached.
const CORE_CACHE_FILES = [
  './',
  './index.html',
  './src/main.js',
  './src/modules/storage.js',
  './src/modules/AppFeatures.js',
  './src/modules/FocusTrap.js',
  './src/modules/FatalError.js',
  './src/modules/PWAStorage.js',
  './src/i18n.js',
  './src/locales/en.js',
  './src/locales/nl.js',
  './src/locales/fr.js',
  './src/locales/de.js',
  './src/locales/es.js',
  './src/locales/pt.js',
  './src/bootstrap/installPromptCapture.js',
  './src/bootstrap/startApp.js',
  './src/bootstrap/initManagers.js',
  './src/modules/SceneManager.js',
  './src/modules/SolarSystemModule.js',
  './src/modules/PlanetTextures.js',
  './src/modules/PlanetFactory.js',
  './src/modules/PlanetAtmosphere.js',
  './src/modules/Timeline.js',
  './src/modules/SolarSimulation.js',
  './src/modules/SmallBodies.js',
  './src/modules/StarMap.js',
    './src/modules/VRMenu.js',
    './src/modules/BeltRocks.js',
  './src/modules/solarSystemData.js',
  './src/modules/ephemeris.js',
  './src/modules/TextureCache.js',
  './src/modules/UIManager.js',
  './src/modules/PanelManager.js',
  './src/modules/PWAManager.js',
  './src/modules/ServiceWorkerManager.js',
  './src/modules/LanguageManager.js',
  './src/modules/AudioManager.js',
  './src/modules/utils.js',
  './src/styles/main.css',
  './src/styles/ui.css',
  './manifest.json',
  './manifest.nl.json',
  './manifest.fr.json',
  './manifest.de.json',
  './manifest.es.json',
  './manifest.pt.json',
  './browserconfig.xml',
  './favicon.ico',
  // Self-hosted Three.js 0.188.0 core + full transitive addon closure
  './vendor/three@0.188.0/build/three.module.js',
  './vendor/three@0.188.0/build/three.core.js',
  './vendor/three@0.188.0/examples/jsm/controls/OrbitControls.js',
  './vendor/three@0.188.0/examples/jsm/libs/motion-controllers.module.js',
  './vendor/three@0.188.0/examples/jsm/loaders/GLTFLoader.js',
  './vendor/three@0.188.0/examples/jsm/loaders/DRACOLoader.js',
  './vendor/three@0.188.0/examples/jsm/postprocessing/EffectComposer.js',
  './vendor/three@0.188.0/examples/jsm/postprocessing/MaskPass.js',
  './vendor/three@0.188.0/examples/jsm/postprocessing/OutputPass.js',
  './vendor/three@0.188.0/examples/jsm/postprocessing/Pass.js',
  './vendor/three@0.188.0/examples/jsm/postprocessing/RenderPass.js',
  './vendor/three@0.188.0/examples/jsm/postprocessing/SMAAPass.js',
  './vendor/three@0.188.0/examples/jsm/postprocessing/ShaderPass.js',
  './vendor/three@0.188.0/examples/jsm/postprocessing/UnrealBloomPass.js',
  './vendor/three@0.188.0/examples/jsm/shaders/CopyShader.js',
  './vendor/three@0.188.0/examples/jsm/shaders/LuminosityHighPassShader.js',
  './vendor/three@0.188.0/examples/jsm/shaders/OutputShader.js',
  './vendor/three@0.188.0/examples/jsm/shaders/SMAAShader.js',
  './vendor/three@0.188.0/examples/jsm/utils/BufferGeometryUtils.js',
  './vendor/three@0.188.0/examples/jsm/utils/SkeletonUtils.js',
  './vendor/three@0.188.0/examples/jsm/webxr/XRControllerModelFactory.js'
];

// Icons and textures — cached best-effort. A single missing or oversized asset
// degrades one object's appearance; it must never break the whole install.
const ASSET_CACHE_FILES = [
  './ATTRIBUTION.md',
  './vendor/three@0.188.0/LICENSE',
  './vendor/xr-input-profiles/LICENSE.md',
  './vendor/xr-input-profiles/README.md',
  './models/small-bodies/67p.glb',
  './models/small-bodies/bennu.glb',
  './models/small-bodies/deimos.glb',
  './models/small-bodies/eros.glb',
  './models/small-bodies/itokawa.glb',
  './models/small-bodies/phobos.glb',
  './models/small-bodies/ryugu.glb',
  './models/small-bodies/vesta.glb',
  './models/spacecraft/hubble.glb',
  './models/spacecraft/iss.glb',
  './models/spacecraft/voyager.glb',
  './models/spacecraft/jwst.glb',
  './models/spacecraft/juno.glb',
  './models/spacecraft/cassini.glb',
  './models/spacecraft/new-horizons.glb',
  './models/spacecraft/pioneer.glb',
  './vendor/three@0.188.0/examples/jsm/libs/draco/gltf/draco_decoder.wasm',
  './vendor/three@0.188.0/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js',
  './vendor/three@0.188.0/examples/jsm/libs/draco/LICENSE',
  './vendor/three@0.188.0/examples/jsm/libs/draco/README.md',
  './textures/planets/mars_2k.webp',
  './textures/moons/io_1k.webp',
  './textures/moons/ganymede_1k.webp',
  './icons/windows11/Square44x44Logo.altform-unplated_targetsize-16.png',
  './icons/windows11/Square44x44Logo.altform-unplated_targetsize-24.png',
  './icons/windows11/Square44x44Logo.altform-unplated_targetsize-32.png',
  './icons/windows11/Square44x44Logo.altform-unplated_targetsize-48.png',
  './icons/windows11/Square44x44Logo.altform-unplated_targetsize-256.png',
  './icons/windows11/Square44x44Logo.altform-unplated_targetsize-44.png',
  './icons/windows11/Square44x44Logo.altform-unplated_targetsize-64.png',
  './icons/android/android-launchericon-48-48.png',
  './icons/apple-icon-180.png',
  './icons/manifest-icon-256.png',
  './icons/windows11/Square44x44Logo.targetsize-16.png',
  './icons/windows11/Square44x44Logo.targetsize-24.png',
  './icons/windows11/Square44x44Logo.targetsize-32.png',
  './icons/windows11/Square44x44Logo.targetsize-48.png',
  './icons/windows11/Square44x44Logo.targetsize-256.png',
  './icons/manifest-icon-192.maskable.png',
  './icons/manifest-icon-512.maskable.png',
  // Planet textures (self-hosted)
  './textures/planets/sun.webp',
  './textures/planets/mercury.webp',
  './textures/planets/venus.webp',
  './textures/planets/earth_2k.webp',
  './textures/planets/earth_1k.webp',
  './textures/planets/mars_1k.webp',
  './textures/planets/jupiter.webp',
  './textures/planets/saturn.webp',
  './textures/planets/uranus.webp',
  './textures/planets/neptune.webp',
  './textures/planets/sun_1k.webp',
  './textures/planets/mercury_1k.webp',
  './textures/planets/venus_1k.webp',
  './textures/planets/jupiter_1k.webp',
  './textures/planets/saturn_1k.webp',
  './textures/planets/uranus_1k.webp',
  './textures/planets/neptune_1k.webp',
  // Moon textures
  './textures/moons/moon_2k.webp',
  './textures/moons/moon_1k.webp',
  './textures/moons/io_2k.webp',
  './textures/moons/europa_2k.webp',
  './textures/moons/ganymede_2k.webp',
  './textures/moons/callisto_2k.webp',
  './textures/moons/titan_2k.webp',
  './textures/moons/enceladus_2k.webp',
  './textures/moons/rhea_2k.webp',
  './textures/moons/triton_2k.webp',
  './textures/moons/titania_2k.webp',
  './textures/moons/miranda_2k.webp',
  './textures/moons/charon_2k.webp',
  './textures/moons/enceladus_1k.webp',
  './textures/moons/rhea_1k.webp',
  './textures/moons/triton_1k.webp',
  './textures/moons/titania_1k.webp',
  './textures/moons/miranda_1k.webp',
  './textures/moons/mimas_1k.webp',
  './textures/moons/mimas_2k.webp',
  './textures/moons/iapetus_1k.webp',
  './textures/moons/iapetus_2k.webp',
  './textures/moons/ariel_1k.webp',
  './textures/moons/umbriel_1k.webp',
  './textures/moons/oberon_1k.webp',
  // Mars moons - real textures
  './textures/moons/phobos_viking.webp',
  './textures/moons/phobos_normal.webp',
  './textures/moons/deimos_viking.webp',
  './textures/moons/deimos_normal.webp',
  // Saturn ring texture
  './textures/rings/saturn_ring_alpha.webp',
  // Nebulae - real Hubble imagery
  './textures/nebulae/orion_nebula.webp',
  './textures/nebulae/crab_nebula.webp',
  './textures/nebulae/ring_nebula.webp',
  './textures/nebulae/eagle_nebula.webp',
  './textures/nebulae/helix_nebula.webp',
  './textures/nebulae/lagoon_nebula.webp',
  './textures/nebulae/butterfly_nebula.webp',
  // Galaxies - real NASA imagery
  './textures/galaxies/andromeda_galaxy.webp',
  './textures/galaxies/whirlpool_galaxy.webp',
  './textures/galaxies/sombrero_galaxy.webp',
  './textures/galaxies/milky_way_nasa.webp',
  './textures/galaxies/m33_triangulum_galaxy.webp',
  './textures/galaxies/m101_pinwheel_galaxy.webp',
  './textures/galaxies/m81_bodes_galaxy.webp',
  './textures/galaxies/m82_cigar_galaxy.webp',
  './textures/galaxies/ngc253_sculptor_galaxy.webp',
  './textures/galaxies/ngc5128_centaurus_a.webp',
  './textures/galaxies/lmc_galaxy.webp',
  './textures/galaxies/smc_galaxy.webp',
  // Dwarf planet textures
  './textures/dwarf-planets/pluto_2k.webp',
  './textures/dwarf-planets/pluto_1k.webp',
  './textures/dwarf-planets/ceres_2k.webp',
  './textures/dwarf-planets/ceres_1k.webp',
  './textures/dwarf-planets/haumea_2k.webp',
  './textures/dwarf-planets/makemake_2k.webp',
  './textures/dwarf-planets/eris_2k.webp'
];

// VR controller models are large and only usable in immersive VR, so pages
// request them after confirming headset support.
const XR_CACHE_FILES = [
  './vendor/xr-input-profiles/dist/profiles/profilesList.json',
  './vendor/xr-input-profiles/dist/profiles/generic-trigger/profile.json',
  './vendor/xr-input-profiles/dist/profiles/generic-trigger/left.glb',
  './vendor/xr-input-profiles/dist/profiles/generic-trigger/right.glb',
  './vendor/xr-input-profiles/dist/profiles/generic-trigger/none.glb',
  './vendor/xr-input-profiles/dist/profiles/oculus-touch-v2/profile.json',
  './vendor/xr-input-profiles/dist/profiles/oculus-touch-v2/left.glb',
  './vendor/xr-input-profiles/dist/profiles/oculus-touch-v2/right.glb',
  './vendor/xr-input-profiles/dist/profiles/oculus-touch-v3/profile.json',
  './vendor/xr-input-profiles/dist/profiles/oculus-touch-v3/left.glb',
  './vendor/xr-input-profiles/dist/profiles/oculus-touch-v3/right.glb',
  './vendor/xr-input-profiles/dist/profiles/meta-quest-touch-plus/profile.json',
  './vendor/xr-input-profiles/dist/profiles/meta-quest-touch-plus/left.glb',
  './vendor/xr-input-profiles/dist/profiles/meta-quest-touch-plus/right.glb'
];

// The optional real star map, cached only after someone turns it on.
const SKY_CACHE_FILES = [
  './textures/stars/starmap_4k.webp',
  './textures/stars/starmap_2k.webp'
];

// Full precache manifest. Everything here is served straight from cache without
// a background revalidation round-trip — CACHE_VERSION is the invalidation signal.
const STATIC_CACHE_FILES = [...CORE_CACHE_FILES, ...ASSET_CACHE_FILES];

// Normalised same-origin paths of everything we precache, used to skip
// stale-while-revalidate for immutable, version-scoped assets.
const PRECACHED_PATHS = new Set(
  [...STATIC_CACHE_FILES, ...XR_CACHE_FILES, ...SKY_CACHE_FILES].map((file) => new URL(file, self.location).pathname)
);

async function addOrCopy(cache, previous, url) {
  try {
    await cache.add(url);
  } catch (error) {
    const stored = await previous.match(url);
    if (!stored) throw error;
    await cache.put(url, stored);
  }
}

// Optional downloads (VR controller models, star map) survive updates, even if
// the next launch is offline.
async function carryOverOptionalAssets(cache) {
  try {
    for (const name of (await caches.keys()).filter(key => key !== CACHE_NAME && APP_CACHE_NAME_PATTERN.test(key))) {
      const previous = await caches.open(name);
      const wanted = [];
      if (await previous.match(XR_CACHE_FILES[0])) wanted.push(...XR_CACHE_FILES);
      for (const url of SKY_CACHE_FILES) if (await previous.match(url)) wanted.push(url);
      await Promise.allSettled(wanted.map(url => addOrCopy(cache, previous, url)));
    }
  } catch (error) {
    console.warn('[SW] Optional assets could not be carried over:', error);
  }
}

// Install event - cache static files
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE_NAME);

        // App shell (including self-hosted Three.js + addons closure) must be
        // complete for the PWA to boot offline.
        await cache.addAll(CORE_CACHE_FILES);

        // Media is best-effort: addAll() is atomic, so a single 404 would
        // otherwise discard every successfully fetched asset.
        const assetResults = await Promise.allSettled(ASSET_CACHE_FILES.map((url) => cache.add(url)));
        assetResults.forEach((result, index) => {
          if (result.status === 'rejected') {
            console.warn('[SW] Optional asset could not be cached:', ASSET_CACHE_FILES[index], result.reason);
          }
        });
        await carryOverOptionalAssets(cache);
        
        // Notify clients that a new SW is installed and waiting
        broadcastMessage({
          type: 'SW_INSTALLED', version: CACHE_VERSION,
          optionalMissing: assetResults.filter(result => result.status === 'rejected').length
        });
        // Do NOT call self.skipWaiting() here — let the client show the
        // update notification first; skipWaiting is triggered via the
        // SKIP_WAITING message when the user clicks "Update".
      } catch (error) {
        // A failed install means the app will not work offline. Staying silent
        // here made this class of failure undiagnosable in the field, so it is
        // reported both to the console and to any already-controlled client.
        console.error('[SW] Installation failed:', error);
        broadcastMessage({
          type: 'SW_INSTALL_FAILED',
          version: CACHE_VERSION,
          message: error && error.message ? error.message : String(error)
        });
        throw error;
      }
    })()
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      const validCaches = [CACHE_NAME, RUNTIME_CACHE, IMAGE_CACHE];
      
      await Promise.all(
        cacheNames
          .filter(name => APP_CACHE_NAME_PATTERN.test(name) && !validCaches.includes(name))
          .map(name => caches.delete(name))
      );
      
      // Take control of all clients immediately
      await self.clients.claim();
      broadcastMessage({ type: 'SW_ACTIVATED', version: CACHE_VERSION });
    })()
  );
});

// Helper function to determine cache strategy
function isNavigationRequest(request) {
  return request.mode === 'navigate' || request.destination === 'document';
}

function shouldNormalizeCacheKey(request, url) {
  if (url.origin !== location.origin) {
    return false;
  }

  if (isNavigationRequest(request)) {
    return true;
  }

  if (['script', 'style', 'image', 'font', 'manifest', 'worker'].includes(request.destination)) {
    return true;
  }

  return /\.(css|js|mjs|json|woff2?|ttf|eot|jpg|jpeg|png|gif|webp|svg|ico)$/i.test(url.pathname);
}

function getCacheKey(request, url) {
  return shouldNormalizeCacheKey(request, url) ? `${url.origin}${url.pathname}` : request;
}

function getCacheStrategy(request, url) {
  // Images - cache first with size limit
  if (url.pathname.match(/\.(jpg|jpeg|png|gif|webp|svg|ico)$/i)) {
    return { cache: IMAGE_CACHE, limit: CACHE_LIMITS.images };
  }
  
  // Static assets - cache first
  if (url.pathname.match(/\.(css|js|woff2?|ttf|eot)$/i)) {
    return { cache: CACHE_NAME };
  }
  
  // A fully cached shell stays on this worker's release until it activates an
  // update. Workers deployed before this policy (including 2.10.326) still use
  // network-first HTML and can mix releases until they are replaced.
  if (isNavigationRequest(request) || url.pathname.match(/\.html?$/i) || url.pathname === '/' || url.pathname.endsWith('/')) {
    return { cache: CACHE_NAME };
  }
  
  // Everything else - runtime cache
  return { cache: RUNTIME_CACHE, limit: CACHE_LIMITS.runtime };
}

// Fetch event - intelligent caching strategies
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  
  // Only handle same-origin requests (all dependencies and assets are self-hosted)
  if (url.origin !== location.origin) {
    return;
  }
  
  // Skip chrome-extension and other special protocols
  if (!request.url.startsWith('http')) {
    return;
  }
  
  // Only cache GET requests
  if (request.method !== 'GET') {
    return;
  }
  
  event.respondWith(
    (async () => {
      try {
        const { cache, limit } = getCacheStrategy(request, url);
        const cacheKey = getCacheKey(request, url);
        // Cache first for the installed shell and its precached modules. Cache
        // misses still use the network, and forced activation can briefly affect
        // an already-running tab before its controllerchange reload completes.
        let cachedResponse = await findCachedResponse(cache, cacheKey);
        if (!cachedResponse && cache !== CACHE_NAME) {
          // Precached media lives in the app-shell cache; runtime image responses
          // live in IMAGE_CACHE. Never search origin-wide caches for a matching
          // path because Cache Storage is shared by every app on the origin.
          cachedResponse = await findCachedResponse(CACHE_NAME, cacheKey);
        }
        if (cachedResponse) {
          // Precached assets are immutable for the lifetime of this CACHE_VERSION.
          // Revalidating them would re-download the whole app shell plus every
          // texture on every single page load.
          const isImmutable = url.origin === location.origin && PRECACHED_PATHS.has(url.pathname);
          if (!isImmutable) {
            event.waitUntil(updateCache(request, cache, cacheKey));
          }
          return cachedResponse;
        }

        // A storage read/open failure is not a network failure. Still try the
        // network and return its response even if persistence is unavailable.
        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.status === 200) {
          await storeResponse(cache, cacheKey, networkResponse);
          if (limit) event.waitUntil(trimCache(cache, limit));
        }
        return networkResponse;
      } catch {
        // Expected whenever the user is offline and the asset was never cached;
        // only surfaced for navigations, which fall through to the offline page.
        if (!isNavigationRequest(request)) {
          return Response.error();
        }
        
        // If offline and no cache, return offline page
        const cachedResponse = await findCachedResponse(CACHE_NAME, './index.html');
        if (cachedResponse) {
          return cachedResponse;
        }
        
        // Return a basic offline response
        return new Response(
          `<!DOCTYPE html>
          <html lang="en">
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Space Voyage - Offline</title>
            <style>
              body {
                margin: 0;
                padding: 0;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
                background: linear-gradient(135deg, #000011 0%, #1a1a2e 100%);
                color: white;
                display: flex;
                justify-content: center;
                align-items: center;
                height: 100vh;
                text-align: center;
              }
              .offline-content {
                padding: 2rem;
              }
              h1 {
                font-size: 3rem;
                margin-bottom: 1rem;
              }
              p {
                font-size: 1.2rem;
                opacity: 0.8;
              }
              .button {
                margin-top: 2rem;
                padding: 1rem 2rem;
                font-size: 1rem;
                background: #0078D4;
                color: white;
                border: none;
                border-radius: 4px;
                cursor: pointer;
                text-decoration: none;
                display: inline-block;
              }
              .button:hover {
                background: #106ebe;
              }
            </style>
          </head>
          <body>
            <div class="offline-content">
              <h1>Offline</h1>
              <p>You're currently offline. Please check your internet connection.</p>
              <a class="button" href="./">Try Again</a>
            </div>
          </body>
          </html>`,
          {
            headers: { 'Content-Type': 'text/html' }
          }
        );
      }
    })()
  );
});

// Update cache in background (stale-while-revalidate)
async function updateCache(request, cacheName = CACHE_NAME, cacheKey = request) {
  try {
    const response = await fetch(request);
    if (response && response.status === 200) {
      await storeResponse(cacheName, cacheKey, response);
    }
  } catch {
    // Silently fail - we're already serving from cache
  }
}

async function findCachedResponse(cacheName, cacheKey) {
  try {
    const cache = await caches.open(cacheName);
    return await cache.match(cacheKey);
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    const requestUrl = cacheKey instanceof Request ? cacheKey.url : String(cacheKey);
    console.warn('[SW] Cache read failed; trying network:', requestUrl, error);
    broadcastMessage({
      type: 'SW_CACHE_READ_FAILED',
      cache: cacheName,
      url: requestUrl,
      message
    });
    return null;
  }
}

async function storeResponse(cacheName, cacheKey, response) {
  try {
    const cache = await caches.open(cacheName);
    await cache.put(cacheKey, response.clone());
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    const requestUrl = cacheKey instanceof Request ? cacheKey.url : String(cacheKey);
    console.warn('[SW] Cache write failed; serving network response:', requestUrl, error);
    broadcastMessage({
      type: 'SW_CACHE_WRITE_FAILED',
      cache: cacheName,
      url: requestUrl,
      message
    });
  }
}

// Trim cache to specified size limit
async function trimCache(cacheName, maxItems) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    
    if (keys.length > maxItems) {
      // Remove oldest entries (FIFO)
      const keysToDelete = keys.slice(0, keys.length - maxItems);
      await Promise.all(keysToDelete.map(key => cache.delete(key)));
    }
  } catch {
    // Silently fail - cache trimming is optimization
  }
}

// Handle messages from the client
self.addEventListener('message', (event) => {
  if (event.data?.type === 'CACHE_SKY' && SKY_CACHE_FILES.includes(event.data.file)) {
    event.waitUntil((async () => {
      try {
        const cache = await caches.open(CACHE_NAME);
        if (!(await cache.match(event.data.file))) await cache.add(event.data.file);
      } catch (error) {
        console.warn('[SW] Star map could not be cached:', error);
      }
    })());
  }
  if (event.data?.type === 'CACHE_XR_ASSETS') {
    event.waitUntil((async () => {
      try {
        const cache = await caches.open(CACHE_NAME);
        const results = await Promise.allSettled(XR_CACHE_FILES.map(async (url) => {
          if (!(await cache.match(url))) await cache.add(url);
        }));
        results.forEach((result, index) => {
          if (result.status === 'rejected') console.warn('[SW] VR asset could not be cached:', XR_CACHE_FILES[index], result.reason);
        });
      } catch (error) {
        console.warn('[SW] VR asset caching failed:', error);
      }
    })());
  }
  if (event.data?.type === 'GET_OFFLINE_STATUS' || event.data?.type === 'RETRY_OFFLINE_CACHE') {
    event.waitUntil((async () => {
      try {
        const cache = await caches.open(CACHE_NAME);
        if (event.data.type === 'RETRY_OFFLINE_CACHE') {
          const results = await Promise.allSettled(STATIC_CACHE_FILES.map(async (url) => {
            if (!(await cache.match(url))) await cache.add(url);
          }));
          results.forEach((result, index) => {
            if (result.status === 'rejected') console.warn('[SW] Offline retry failed:', STATIC_CACHE_FILES[index], result.reason);
          });
        }
        const present = await Promise.all(STATIC_CACHE_FILES.map(url => cache.match(url)));
        const message = {
          type: 'SW_CACHE_STATUS', version: CACHE_VERSION,
          requiredMissing: present.slice(0, CORE_CACHE_FILES.length).filter(value => !value).length,
          optionalMissing: present.slice(CORE_CACHE_FILES.length).filter(value => !value).length
        };
        if (event.source) event.source.postMessage(message);
      } catch (error) {
        console.warn('[SW] Offline availability check failed:', error);
        event.source?.postMessage({ type: 'SW_INSTALL_FAILED', message: error.message, version: CACHE_VERSION });
      }
    })());
  }
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting().then(() => {
      broadcastMessage({ type: 'SW_SKIP_WAITING_COMPLETE', version: CACHE_VERSION });
    });
  }
  
  if (event.data && event.data.type === 'CACHE_URLS') {
    event.waitUntil(
      caches.open(RUNTIME_CACHE).then((cache) => {
        return cache.addAll(event.data.urls);
      })
    );
  }
});

// Broadcast helper to send messages to all window clients
function broadcastMessage(message) {
  return self.clients.matchAll({ includeUncontrolled: true, type: 'window' })
    .then(clients => {
      for (const client of clients) client.postMessage(message);
    })
    .catch(error => console.warn('[SW] Client notification failed:', error));
}



