import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const appHtml = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const importMap = appHtml.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1];

test.use({ serviceWorkers: 'block' });

async function setupPage(page) {
  await page.goto('/robots.txt');
  await page.setContent(`
    <html lang="en"><head>
      <link id="pwa-manifest" rel="manifest" href="./manifest.json">
      <script type="importmap">${importMap}</script>
    </head>
    <body>
      <button id="outside">Outside</button>
      <main id="canvas-container" tabindex="-1"></main>
      <aside id="info-panel" class="hidden" aria-hidden="true" inert><button>Close</button></aside>
      <span id="speed-mode-label"></span><small id="speed-timing-label" data-i18n="educationalMotion"></small>
      <div id="settings-modal" class="hidden">
        <button id="settings-close-btn">Close</button>
        <select id="language-selector"><option value="en">English</option><option value="fr">French</option><option value="nl">Dutch</option></select>
        <input id="sound-toggle" type="checkbox" style="display:none">
      </div>
      <div id="help-modal" class="hidden"><button id="help-close-btn">Close help</button><div id="help-content"></div></div>
      <div id="onboarding-overlay" class="hidden">
        <div class="onboarding-step active" data-step="1"></div><div class="onboarding-step" data-step="2"></div><div class="onboarding-step" data-step="3"></div>
        <button id="onboarding-skip">Skip</button><button id="onboarding-next">Next</button><button id="onboarding-start" class="hidden">Start</button>
      </div>
      <div id="install-prompt" class="hidden"><div class="install-icon"></div><h3 id="install-title"></h3><p></p><div class="install-buttons"><button id="install-accept">Install</button><button id="install-dismiss">Dismiss</button></div></div>
      <style>.hidden { display: none; }</style>
    </body></html>
  `);
}

test('controller profiles load their local textured model under the app CSP', async ({ page }) => {
  const errors = [];
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await setupPage(page);
  const csp = appHtml.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  await page.evaluate(async csp => {
    const meta = document.createElement('meta');
    meta.httpEquiv = 'Content-Security-Policy';
    meta.content = csp;
    document.head.append(meta);
    const THREE = await import('three');
    const { XRControllerModelFactory } = await import('three/addons/webxr/XRControllerModelFactory.js');
    window.testGrip = new THREE.Group();
    const factory = new XRControllerModelFactory().setPath('./vendor/xr-input-profiles/dist/profiles');
    window.testControllerModel = factory.createControllerModel(window.testGrip);
    window.testGrip.add(window.testControllerModel);
    window.testGrip.dispatchEvent({
      type: 'connected',
      data: { handedness: 'right', targetRayMode: 'tracked-pointer', profiles: ['oculus-touch-v3'], gamepad: { axes: [0, 0, 0, 0], buttons: [] } }
    });
  }, csp);
  await expect.poll(() => page.evaluate(() => window.testControllerModel.children.length)).toBeGreaterThan(0);
  const textured = await page.evaluate(() => {
    let count = 0;
    window.testControllerModel.traverse(child => { if (child.isMesh && child.material.map?.image?.width) count++; });
    return count;
  });
  expect(textured).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('spacecraft preference wins over late loads and failed media can retry', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2 }));
  await setupPage(page);
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route('**/models/spacecraft/iss.glb', async route => {
    await pending;
    await route.continue();
  });
  const requested = page.waitForRequest('**/models/spacecraft/iss.glb');
  const automatic = await page.evaluate(async () => {
    const THREE = await import('three');
    const { SolarSystemModule } = await import('/src/modules/SolarSystemModule.js');
    const solar = new SolarSystemModule(null);
    const craft = new THREE.Group();
    craft.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()));
    craft.userData = { nameKey: 'iss', name: 'ISS', actualSize: 1 };
    solar._addSpacecraftLOD(craft);
    solar.objects.push(craft);
    solar.focusedObject = craft;
    window.modelSolar = solar;
    window.modelCraft = craft;
    const automatic = solar._useImportedSpacecraftModels();
    solar.setSpacecraftModelMode('imported');
    window.modelPending = craft.userData.modelState.promise;
    return automatic;
  });
  expect(automatic).toBe(false);
  await requested;
  await page.evaluate(() => window.modelSolar.setSpacecraftModelMode('procedural'));
  release();
  await page.evaluate(() => window.modelPending);
  expect(await page.evaluate(() => ({
    state: window.modelCraft.userData.modelState ?? null,
    assets: window.modelSolar._spacecraftModelAssets.size,
    proceduralVisible: window.modelCraft.userData.lod.detail.children.every(child => child.visible)
  }))).toEqual({ state: null, assets: 0, proceduralVisible: true });

  await page.unroute('**/models/spacecraft/iss.glb');
  await page.route('**/models/spacecraft/iss.glb', route => route.abort());
  const failure = await page.evaluate(async () => {
    window.modelSolar.setSpacecraftModelMode('imported');
    await window.modelCraft.userData.modelState.promise;
    return {
      status: window.modelCraft.userData.modelState.status,
      visible: window.modelCraft.userData.lod.detail.children.every(child => child.visible),
      assets: window.modelSolar._spacecraftModelAssets.size
    };
  });
  expect(failure).toEqual({ status: 'fallback', visible: true, assets: 0 });
  await page.unroute('**/models/spacecraft/iss.glb');
  const retry = await page.evaluate(async () => {
    await window.modelSolar._loadSpacecraftModel(window.modelCraft);
    return window.modelCraft.userData.modelState.status;
  });
  expect(retry).toBe('ready');
  const cleanup = await page.evaluate(async () => {
    const THREE = await import('three');
    window.modelSolar.cleanup(new THREE.Scene());
    return { assets: window.modelSolar._spacecraftModelAssets.size, objects: window.modelSolar.objects.length };
  });
  expect(cleanup).toEqual({ assets: 0, objects: 0 });
});

test('Quest VR automatically loads spacecraft models without changing the saved preference', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'The Quest user agent is simulated explicitly.');
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { configurable: true, value: 'Mozilla/5.0 (Linux; Android 12; Quest 3) OculusBrowser' });
    Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: 2 });
    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: {
        isSessionSupported: async () => true,
        requestSession: async mode => ({ mode, environmentBlendMode: mode === 'immersive-ar' ? 'alpha-blend' : 'opaque' })
      }
    });
  });
  await setupPage(page);
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route('**/models/spacecraft/iss.glb', async route => {
    await pending;
    await route.continue();
  });
  await page.evaluate(async () => {
    const THREE = await import('three');
    const { SceneManager } = await import('/src/modules/SceneManager.js');
    const { SolarSystemModule } = await import('/src/modules/SolarSystemModule.js');
    const solar = new SolarSystemModule(null);
    solar.spacecraftModelMode = 'auto';
    const craft = new THREE.Group();
    craft.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()));
    craft.userData = { nameKey: 'iss', name: 'ISS', actualSize: 1 };
    solar._addSpacecraftLOD(craft);
    solar.focusedObject = craft;

    const xr = new THREE.EventDispatcher();
    xr.isPresenting = false;
    xr.setReferenceSpaceType = () => {};
    xr.getController = () => new THREE.Group();
    xr.getControllerGrip = () => new THREE.Group();
    xr.getSession = () => xr.session;
    xr.setSession = async session => {
      xr.session = session;
      xr.isPresenting = true;
      xr.dispatchEvent({ type: 'sessionstart' });
    };
    xr.endSession = () => {
      xr.isPresenting = false;
      xr.dispatchEvent({ type: 'sessionend' });
      xr.session = null;
    };
    const originalInit = SceneManager.prototype.init;
    SceneManager.prototype.init = () => {};
    const sm = new SceneManager();
    SceneManager.prototype.init = originalInit;
    sm.renderer = { xr };
    sm.controls = { target: new THREE.Vector3(), update() {} };
    document.body.insertAdjacentHTML('beforeend', '<div id="vr-button"></div><div id="ar-button"></div>');
    window.app = { sceneManager: sm, solarSystemModule: solar };
    window.modelSolar = solar;
    window.modelCraft = craft;
    window.xrFake = xr;
    sm.setupXR();
  });

  await expect(page.locator('#VRButton')).toBeVisible();
  await expect(page.locator('#ARButton')).toBeVisible();
  const savedBeforeVR = await page.evaluate(() => localStorage.getItem('spacecraftModelMode'));
  expect(await page.evaluate(() => window.modelSolar._useImportedSpacecraftModels())).toBe(false);
  await page.locator('#ARButton').click();
  expect(await page.evaluate(() => window.modelSolar._useImportedSpacecraftModels())).toBe(false);
  await page.evaluate(() => window.xrFake.endSession());

  const requested = page.waitForRequest('**/models/spacecraft/iss.glb');
  await page.locator('#VRButton').click();
  await requested;
  expect(await page.evaluate(() => ({
    enabled: window.modelSolar._useImportedSpacecraftModels(),
    mode: window.modelSolar.spacecraftModelMode,
    status: window.modelCraft.userData.modelState.status
  }))).toEqual({ enabled: true, mode: 'auto', status: 'loading' });
  expect(await page.evaluate(() => localStorage.getItem('spacecraftModelMode'))).toBe(savedBeforeVR);
  const loading = page.evaluate(() => {
    window.modelPending = window.modelCraft.userData.modelState.promise;
    window.xrFake.endSession();
  });
  await loading;
  release();
  await page.evaluate(() => window.modelPending);
  expect(await page.evaluate(() => ({
    enabled: window.modelSolar._useImportedSpacecraftModels(),
    state: window.modelCraft.userData.modelState ?? null,
    assets: window.modelSolar._spacecraftModelAssets.size
  }))).toEqual({ enabled: false, state: null, assets: 0 });

  await page.unroute('**/models/spacecraft/iss.glb');
  await page.locator('#VRButton').click();
  await expect.poll(() => page.evaluate(() => window.modelCraft.userData.modelState?.status), { timeout: 30_000 }).toBe('ready');
  await page.evaluate(() => window.modelSolar.setSpacecraftModelMode('procedural'));
  expect(await page.evaluate(() => ({
    enabled: window.modelSolar._useImportedSpacecraftModels(),
    state: window.modelCraft.userData.modelState ?? null,
    visible: window.modelCraft.userData.lod.detail.children.every(child => child.visible)
  }))).toEqual({ enabled: false, state: null, visible: true });
  await page.evaluate(() => window.modelSolar.setSpacecraftModelMode('auto'));
  await expect.poll(() => page.evaluate(() => window.modelCraft.userData.modelState?.status), { timeout: 30_000 }).toBe('ready');
  await page.evaluate(() => window.xrFake.endSession());
  expect(await page.evaluate(() => ({
    enabled: window.modelSolar._useImportedSpacecraftModels(),
    mode: window.modelSolar.spacecraftModelMode,
    state: window.modelCraft.userData.modelState ?? null
  }))).toEqual({ enabled: false, mode: 'auto', state: null });
  await page.evaluate(() => window.modelSolar.setSpacecraftModelMode('procedural'));
  await page.locator('#VRButton').click();
  expect(await page.evaluate(() => window.modelSolar._useImportedSpacecraftModels())).toBe(false);
  await page.evaluate(() => window.modelSolar.setSpacecraftModelMode('imported'));
  await expect.poll(() => page.evaluate(() => window.modelCraft.userData.modelState?.status), { timeout: 30_000 }).toBe('ready');
  await page.evaluate(() => window.xrFake.endSession());
  expect(await page.evaluate(() => ({
    enabled: window.modelSolar._useImportedSpacecraftModels(),
    mode: window.modelSolar.spacecraftModelMode,
    status: window.modelCraft.userData.modelState?.status
  }))).toEqual({ enabled: true, mode: 'imported', status: 'ready' });
});

test('fatal recovery traps summary focus and makes the background inert', async ({ page }) => {
  await setupPage(page);
  await page.evaluate(async () => {
    const { showFatalError } = await import('/src/modules/FatalError.js');
    showFatalError(new Error('Recovery focus regression'));
  });
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.locator('summary')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.locator('button').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  expect(await page.locator('#outside').evaluate(element => element.inert)).toBe(true);
});

test('native recovery closes texture database connections in this and another tab', async ({ page, context }) => {
  await setupPage(page);
  const openCache = async target => target.evaluate(async () => {
    const { TEXTURE_CACHE } = await import('/src/modules/TextureCache.js');
    await TEXTURE_CACHE.initPromise;
    if (!TEXTURE_CACHE.db) throw new Error('Expected a real open texture database');
    window.testTextureCache = TEXTURE_CACHE;
  });
  await openCache(page);
  const other = await context.newPage();
  await other.goto('/robots.txt');
  await other.addScriptTag({ type: 'importmap', content: importMap });
  await openCache(other);
  const result = await page.evaluate(async () => {
    const { clearPWAOwnedStorage } = await import('/src/modules/PWAStorage.js');
    return clearPWAOwnedStorage({ serviceWorkerContainer: null, cacheStorage: null });
  });
  expect(result).toEqual([]);
  expect(await page.evaluate(() => window.testTextureCache.db)).toBeNull();
  expect(await other.evaluate(() => window.testTextureCache.db)).toBeNull();
  await other.close();
});

test('modal tab order excludes hidden controls and restores nested focus', async ({ page }) => {
  await setupPage(page);
  await page.evaluate(async () => {
    const { UIManager } = await import('/src/modules/UIManager.js');
    const { pwaManager } = await import('/src/modules/PWAManager.js');
    window.testUI = new UIManager();
    window.testPWA = pwaManager;
    document.querySelector('#outside').focus();
    window.testUI.showSettings();
  });

  await expect(page.locator('#settings-close-btn')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#language-selector')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#settings-close-btn')).toBeFocused();

  await page.locator('#outside').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('#settings-close-btn')).toBeFocused();
  await page.locator('#language-selector').evaluate(element => { element.disabled = true; });
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#settings-close-btn')).toBeFocused();
  await page.locator('#language-selector').evaluate(element => { element.disabled = false; });
  await page.locator('#language-selector').focus();
  await page.evaluate(() => window.testUI.showHelp('Help'));
  await expect(page.locator('#help-close-btn')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#help-close-btn')).toBeFocused();
  await page.evaluate(() => window.testUI.closeHelpModal());
  await expect(page.locator('#language-selector')).toBeFocused();

  await page.evaluate(() => window.testPWA.setInstallPromptVisibility(true));
  await expect(page.locator('#install-accept')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#install-dismiss')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#install-accept')).toBeFocused();
  await page.evaluate(() => window.testPWA.setInstallPromptVisibility(false));
  await expect(page.locator('#language-selector')).toBeFocused();
  await page.evaluate(() => window.testUI.closeSettingsModal());
  await expect(page.locator('#outside')).toBeFocused();
});

test('closing the focused info panel restores focus before hiding it', async ({ page }) => {
  await setupPage(page);
  await page.evaluate(async () => {
    const { UIManager } = await import('/src/modules/UIManager.js');
    window.testUI = new UIManager();
    const panel = document.querySelector('#info-panel');
    panel.inert = false;
    panel.classList.remove('hidden');
    panel.setAttribute('aria-hidden', 'false');
    panel.querySelector('button').focus();
    window.testUI.closeInfoPanel();
  });

  await expect(page.locator('#canvas-container')).toBeFocused();
  await expect(page.locator('#info-panel')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('#info-panel')).toHaveJSProperty('inert', true);
});

test('onboarding traps focus as its buttons change and restores focus on close', async ({ page }) => {
  await setupPage(page);
  await page.evaluate(async () => {
    localStorage.removeItem('space_voyage_onboarding_complete');
    const { UIManager } = await import('/src/modules/UIManager.js');
    const { setupOnboarding } = await import('/src/modules/AppFeatures.js');
    document.querySelector('#outside').focus();
    setupOnboarding(new UIManager());
  });
  await expect(page.locator('#onboarding-skip')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#onboarding-next')).toBeFocused();
  await page.locator('#onboarding-next').click();
  await page.locator('#onboarding-next').click();
  await page.locator('#onboarding-skip').focus();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#onboarding-start')).toBeFocused();
  await page.locator('#onboarding-start').click();
  await expect(page.locator('#outside')).toBeFocused();
});

test('iOS install instructions focus and dismiss their only visible button', async ({ page }) => {
  await setupPage(page);
  await page.evaluate(async () => {
    const { pwaManager } = await import('/src/modules/PWAManager.js');
    document.querySelector('#outside').focus();
    pwaManager.showIOSInstructions();
  });
  await expect(page.locator('#install-dismiss')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#install-dismiss')).toBeFocused();
  await page.locator('#install-dismiss').click();
  await expect(page.locator('#install-prompt')).toBeHidden();
  await expect(page.locator('#outside')).toBeFocused();
});

test('scientific mode labels moon positions as illustrative', async ({ page }) => {
  await setupPage(page);
  const keys = await page.evaluate(async () => {
    const { UIManager } = await import('/src/modules/UIManager.js');
    window.t = key => key;
    window.app = { timeSpeed: 0 };
    const ui = new UIManager();
    ui.setSpeedMode('scientific');
    const label = document.querySelector('#speed-timing-label');
    const scientific = { key: label.dataset.i18n, hidden: label.hidden, text: label.textContent };
    ui.setSpeedMode('educational');
    return { scientific, educational: { key: label.dataset.i18n, hidden: label.hidden, text: label.textContent } };
  });
  expect(keys.scientific).toEqual({ key: 'scientificMoonPhasesApproximate', hidden: false, text: 'scientificMoonPhasesApproximate' });
  expect(keys.educational).toEqual({ key: 'educationalMotion', hidden: false, text: 'educationalMotion' });
});

test('a stale language load cannot commit while the latest request is pending', async ({ page }) => {
  await setupPage(page);
  await page.evaluate(() => localStorage.setItem('appLanguage', 'en'));
  let releaseDutch;
  let dutchRequested;
  const gate = new Promise(resolve => { releaseDutch = resolve; });
  const requested = new Promise(resolve => { dutchRequested = resolve; });
  await page.route('**/src/locales/nl.js', async route => {
    dutchRequested();
    await gate;
    await route.continue();
  });
  await page.evaluate(() => import('/src/i18n.js'));
  await page.evaluate(() => {
    window.earlierLanguage = window.setLanguage('fr');
    window.latestLanguage = window.setLanguage('nl');
  });
  await requested;
  expect(await page.evaluate(() => window.earlierLanguage)).toBe(false);
  expect(await page.evaluate(() => window.getCurrentLanguage())).toBe('en');
  releaseDutch();
  expect(await page.evaluate(() => window.latestLanguage)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('nl');
});

test('the last selected language wins when an earlier import resolves later', async ({ page }) => {
  await setupPage(page);
  await page.evaluate(() => localStorage.setItem('appLanguage', 'en'));
  let releaseFrench;
  let frenchRequested;
  const gate = new Promise(resolve => { releaseFrench = resolve; });
  const requested = new Promise(resolve => { frenchRequested = resolve; });
  await page.route('**/src/locales/fr.js', async route => {
    frenchRequested();
    await gate;
    await route.continue();
  });
  await page.evaluate(() => import('/src/i18n.js'));
  await page.evaluate(() => { window.earlierLanguage = window.setLanguage('fr'); });
  await requested;
  await page.locator('#settings-modal').evaluate(element => element.classList.remove('hidden'));
  await page.selectOption('#language-selector', 'nl');
  await expect.poll(() => page.evaluate(() => window.getCurrentLanguage())).toBe('nl');
  releaseFrench();
  expect(await page.evaluate(() => window.earlierLanguage)).toBe(false);
  expect(await page.evaluate(() => ({
    language: window.getCurrentLanguage(),
    document: document.documentElement.lang,
    selector: document.querySelector('#language-selector').value,
    manifest: document.querySelector('#pwa-manifest').getAttribute('href'),
    saved: localStorage.getItem('appLanguage')
  }))).toEqual({ language: 'nl', document: 'nl', selector: 'nl', manifest: expect.stringContaining('manifest.nl.json'), saved: 'nl' });
});

test('a failed latest language selection restores the committed language', async ({ page }) => {
  await setupPage(page);
  await page.evaluate(() => localStorage.setItem('appLanguage', 'en'));
  let releaseFrench;
  let frenchRequested;
  const gate = new Promise(resolve => { releaseFrench = resolve; });
  const requested = new Promise(resolve => { frenchRequested = resolve; });
  await page.route('**/src/locales/fr.js', async route => {
    frenchRequested();
    await gate;
    await route.continue();
  });
  await page.route('**/src/locales/nl.js', route => route.abort());
  await page.evaluate(() => import('/src/i18n.js'));
  await page.evaluate(() => { window.earlierLanguage = window.setLanguage('fr'); });
  await requested;
  await page.locator('#settings-modal').evaluate(element => element.classList.remove('hidden'));
  await page.selectOption('#language-selector', 'nl');
  await expect.poll(() => page.locator('#language-selector').inputValue()).toBe('en');
  releaseFrench();
  expect(await page.evaluate(() => window.earlierLanguage)).toBe(false);
  expect(await page.evaluate(() => ({
    language: window.getCurrentLanguage(),
    document: document.documentElement.lang,
    selector: document.querySelector('#language-selector').value,
    manifest: document.querySelector('#pwa-manifest').getAttribute('href'),
    saved: localStorage.getItem('appLanguage')
  }))).toEqual({ language: 'en', document: 'en', selector: 'en', manifest: expect.stringContaining('manifest.json'), saved: 'en' });
});

test('a failed initial locale load keeps the English fallback consistent', async ({ page }) => {
  await setupPage(page);
  await page.evaluate(() => localStorage.setItem('appLanguage', 'fr'));
  await page.route('**/src/locales/fr.js', route => route.abort());
  await page.evaluate(() => import('/src/i18n.js'));
  expect(await page.evaluate(() => ({
    language: window.getCurrentLanguage(),
    document: document.documentElement.lang,
    selector: document.querySelector('#language-selector').value,
    manifest: document.querySelector('#pwa-manifest').getAttribute('href'),
    saved: localStorage.getItem('appLanguage')
  }))).toEqual({ language: 'en', document: 'en', selector: 'en', manifest: expect.stringContaining('manifest.json'), saved: 'en' });
});

test('planet creation, texture fallbacks and time changes stay with their own solar system', async ({ page }) => {
  await setupPage(page);
  const result = await page.evaluate(async () => {
    const THREE = await import('three');
    const { SolarSystemModule } = await import('/src/modules/SolarSystemModule.js');
    const scene = new THREE.Scene();
    const solar = new SolarSystemModule(null);
    const other = new SolarSystemModule(null);
    const initialJD = other.simulatedJD;
    const createOrcus = () => solar.createPlanet(scene, {
      id: 'orcus', name: 'Orcus', radius: 1, distance: 25, color: 0xffffff
    });
    const body = solar.planets.orcus = createOrcus();
    solar.setScientificMode(true, { rebuildOrbits: false });
    solar.seekToJulianDate(2451545, { rebuildOrbits: false });
    const start = body.position.clone();
    solar.seekToJulianDate(2451645, { rebuildOrbits: false });
    const moved = body.position.distanceTo(start) > 0 && solar.simulatedHours === 2400;

    // Resolve a previous scene's texture only after a new planet uses the same key.
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    const receiver = await new Promise(resolve => {
      body.material.map = solar.loadPlanetTextureReal('orcus', [], function () {
        resolve(this === solar);
        return pending;
      });
    });
    solar.cleanup(scene);
    const replacement = solar.planets.orcus = createOrcus();
    let disposed = false;
    const oldMap = solar.createMarsBumpMap(8);
    oldMap.addEventListener('dispose', () => { disposed = true; });
    release(oldMap);
    await pending;
    const isolated = !other.scientificMode && other.simulatedJD === initialJD && other.objects.length === 0;
    const intact = replacement.material.map === null && scene.children.length === 1;
    solar.cleanup(scene);
    return { moved, receiver, disposed, isolated, intact };
  });
  expect(result).toEqual({ moved: true, receiver: true, disposed: true, isolated: true, intact: true });
});

test('planet haze follows the Sun and leaves the night side dark', async ({ page }) => {
  await setupPage(page);
  const result = await page.evaluate(async () => {
    const THREE = await import('three');
    const { applyAtmosphere } = await import('/src/modules/PlanetAtmosphere.js');
    const renderer = new THREE.WebGLRenderer();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    const target = new THREE.WebGLRenderTarget(96, 96);
    renderer.setRenderTarget(target);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshPhysicalMaterial());
    scene.add(globe);
    // Without lights only the scattering term contributes to the image.
    const sample = x => {
      globe.position.x = x;
      camera.position.set(x, 0, 3);
      renderer.render(scene, camera);
      const pixels = new Uint8Array(96 * 96 * 4);
      renderer.readRenderTargetPixels(target, 0, 0, 96, 96, pixels);
      const peak = [0, 0];
      for (let i = 0; i < pixels.length; i += 4) {
        const half = (i / 4) % 96 < 48 ? 0 : 1;
        peak[half] = Math.max(peak[half], pixels[i + 2]);
      }
      return peak;
    };
    applyAtmosphere(globe.material, 'earth');
    const right = sample(10);
    const left = sample(-10);
    const calls = renderer.info.render.calls;
    globe.material.dispose();
    globe.material = new THREE.MeshStandardMaterial();
    applyAtmosphere(globe.material, 'mercury');
    const bare = sample(10);
    globe.geometry.dispose();
    globe.material.dispose();
    target.dispose();
    renderer.dispose();
    return { right, left, bare, calls };
  });
  expect(result.calls).toBe(1);
  expect(result.bare).toEqual([0, 0]);
  expect(result.right[0]).toBeGreaterThan(30);
  expect(result.right[1]).toBeLessThan(3);
  expect(result.left[1]).toBeGreaterThan(30);
  expect(result.left[0]).toBeLessThan(3);
});

test('mission models load on selection, share Pioneer assets and restore procedural detail', async ({ page }) => {
  await setupPage(page);
  const result = await page.evaluate(async () => {
    const THREE = await import('three');
    const { SolarSystemModule } = await import('/src/modules/SolarSystemModule.js');
    const solar = new SolarSystemModule(null);
    solar.setSpacecraftModelMode('imported');
    solar.createSpacecraft(new THREE.Scene());
    const keys = ['jwst', 'juno', 'cassini', 'newHorizons', 'pioneer10', 'pioneer11'];
    const craft = keys.map(key => solar.spacecraft.find(item => item.userData.nameKey === key));
    const originals = craft.map(item => [...item.userData.lod.detail.children]);
    const initial = solar._spacecraftModelAssets.size;
    await Promise.all(craft.map(item => solar._loadSpacecraftModel(item)));
    const ready = craft.every(({ userData: { modelState, lod } }, i) => {
      if (modelState?.status !== 'ready' || modelState.model.parent !== lod.detail) return false;
      const bounds = new THREE.Box3().setFromObject(modelState.model);
      const sphere = bounds.getBoundingSphere(new THREE.Sphere());
      return Math.abs(sphere.radius - lod.radius) < 0.0001 && originals[i].every(child => !child.visible);
    });
    const [a, b] = craft.slice(-2).map(item => item.userData.modelState.model.getObjectByProperty('isMesh', true));
    const shared = a !== b && a.geometry === b.geometry && a.material === b.material;
    const loaded = solar._spacecraftModelAssets.size;
    solar.setSpacecraftModelMode('procedural');
    const restored = craft.every(({ userData: { modelState, lod } }, i) =>
      !modelState && originals[i].every(child => child.visible && child.parent === lod.detail));
    return { initial, ready, shared, loaded, restored, remaining: solar._spacecraftModelAssets.size };
  });
  expect(result).toEqual({ initial: 0, ready: true, shared: true, loaded: 5, restored: true, remaining: 0 });

  await page.route('**/jwst.glb', route => route.abort());
  expect(await page.evaluate(async () => {
    const THREE = await import('three');
    const { SolarSystemModule } = await import('/src/modules/SolarSystemModule.js');
    const solar = new SolarSystemModule(null);
    solar.setSpacecraftModelMode('imported');
    solar.createSpacecraft(new THREE.Scene());
    const webb = solar.spacecraft.find(item => item.userData.nameKey === 'jwst');
    await solar._loadSpacecraftModel(webb);
    return webb.userData.modelState.status === 'fallback' && webb.userData.lod.detail.children.every(child => child.visible);
  })).toBe(true);
});

test('switching targets or losing a shape download preserves small-body fallbacks', async ({ page }) => {
  await setupPage(page);
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/vesta.glb', async route => {
    await gate;
    await route.continue();
  });
  await page.route('**/eros.glb', route => route.abort());
  const pending = page.waitForRequest('**/vesta.glb');
  await page.evaluate(async () => {
    const THREE = await import('three');
    const { SmallBodyDetail } = await import('/src/modules/SmallBodies.js');
    const detail = new SmallBodyDetail();
    const bodies = ['vesta', 'eros'].map(id => {
      const body = new THREE.Mesh();
      body.userData = { id, radius: 1 };
      return body;
    });
    const originals = bodies.map(body => body.geometry);
    window.shapeTest = { detail, bodies, originals, first: detail.select(bodies[0]) };
  });
  await pending;
  await page.evaluate(() => window.shapeTest.detail.select(window.shapeTest.bodies[1]));
  release();
  expect(await page.evaluate(async () => {
    const { first, detail, bodies, originals } = window.shapeTest;
    await first;
    return !detail.current && bodies.every((body, i) => body.geometry === originals[i]);
  })).toBe(true);
});

test('Mars moon detail keeps a late Viking texture even when the normal map fails', async ({ page }) => {
  await setupPage(page);
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/phobos_viking.webp', async route => {
    await gate;
    await route.continue();
  });
  await page.route('**/phobos_normal.webp', route => route.abort());
  const loaded = await page.evaluate(async () => {
    const THREE = await import('three');
    const { SolarSystemModule } = await import('/src/modules/SolarSystemModule.js');
    const solar = new SolarSystemModule(null);
    const mars = new THREE.Group();
    mars.userData = { id: 'mars', name: 'Mars', moons: [] };
    solar.createMoon(mars, { id: 'phobos', name: 'Phobos', radius: 0.08, distance: 1.5, speed: 3 });
    const body = solar.moons.phobos;
    const { geometry, material } = body;
    window.moonTest = { solar, body, geometry, material };
    await solar.smallBodyDetail.select(body);
    return body.geometry !== geometry && body.material === material && !material.normalMap;
  });
  release();
  expect(loaded).toBe(true);
  await page.waitForFunction(() => window.moonTest.body.userData.remoteTextureLoaded);
  expect(await page.evaluate(() => {
    const { solar, body, geometry, material } = window.moonTest;
    const map = body.material.map;
    solar.smallBodyDetail.clear();
    return body.geometry === geometry && body.material === material && material.map === map && map.image.width === 1440;
  })).toBe(true);
});
