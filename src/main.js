// ===========================
// SPACE VOYAGE - MODULAR VERSION
// Main Application Entry Point
// ===========================
import * as THREE from 'three';
import './i18n.js?v=3.2.4';

// Import all modules
import { DEBUG, CONFIG, IS_MOBILE, APP_VERSION } from './modules/utils.js';
import { warmupTextureCache } from './modules/TextureCache.js';
import { SceneManager } from './modules/SceneManager.js';
import { UIManager } from './modules/UIManager.js';
import { SolarSystemModule } from './modules/SolarSystemModule.js';
import { audioManager } from './modules/AudioManager.js';
import { safeGetItem, safeSetItem, safeRemoveItem } from './modules/storage.js';
import { setupTimeline } from './modules/Timeline.js';
import { setupOnboarding } from './modules/AppFeatures.js';
import { showFatalError } from './modules/FatalError.js';
import { focusTrap } from './modules/FocusTrap.js';

// Make audio manager globally accessible
window.audioManager = audioManager;
window.APP_VERSION = APP_VERSION;

// i18n.js initializes before app boot; resolve window.t at call time for late-bound translations.
const t = (key) => (window.t || ((k) => k))(key);

// ===========================
// CONSTANTS
// ===========================

// UI Element IDs
const UI_ELEMENTS = {
 ORBITS_BUTTON: 'toggle-orbits',
 CONSTELLATIONS_BUTTON: 'toggle-constellations',
 LABELS_BUTTON: 'toggle-details',
 BLOOM_BUTTON: 'toggle-bloom',
 SCALE_BUTTON: 'toggle-scale',
 RESET_VIEW: 'reset-view',
 HELP_BUTTON: 'help-button',
 SETTINGS_BUTTON: 'settings-button',
 FPS_COUNTER: 'fps-counter',
 HOVER_LABEL: 'hover-label',
 DROPDOWN: 'object-dropdown',
 SPEED_SLIDER: 'time-speed'
};

// Utility: Julian Date → JavaScript Date
function jdToDate(jd) {
 return new Date((jd - 2440587.5) * 86400000);
}

function shiftUTCMonth(date, months) {
 const day = date.getUTCDate();
 date.setUTCDate(1);
 date.setUTCMonth(date.getUTCMonth() + months);
 const endOfMonth = new Date(date.getTime());
 endOfMonth.setUTCMonth(endOfMonth.getUTCMonth() + 1, 0);
 const lastDay = endOfMonth.getUTCDate();
 date.setUTCDate(Math.min(day, lastDay));
 return date;
}

// Form controls that own their keystrokes — app shortcuts must stay out of the way.
const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'OPTION']);

// LocalStorage Keys
const STORAGE_KEYS = {
 ORBITS: 'orbitsVisible',
 CONSTELLATIONS: 'constellationsVisible',
 LABELS: 'labelsVisible',
 SCALE: 'realisticScale',
 SCALE_MODE: 'scaleMode',
 SCIENTIFIC: 'scientificMode'
};

// ===========================
// MODULE-LEVEL STATIC DATA
// ===========================

// Pattern-based navigation lookups for array-stored objects.
// Pure static data — hoisted here so it is never reallocated per call.
const _NAV_SEARCH_PATTERNS = [
 { prefix: 'constellation-', array: 'constellations', exactMatch: 'exact', patterns: {
 'aries': ['aries'], 'taurus': ['taurus'], 'gemini': ['gemini'],
 'cancer': ['cancer'], 'leo': ['leo'], 'virgo': ['virgo'],
 'libra': ['libra'], 'scorpius': ['scorpius'], 'sagittarius': ['sagittarius'],
 'capricornus': ['capricornus'], 'aquarius': ['aquarius'], 'pisces': ['pisces'],
 'orion': ['orion'], 'orions-belt': ['orionsBelt'],
 'ursa-major': ['ursaMajor'], 'big-dipper': ['bigDipper'], 'little-dipper': ['littleDipper'],
 'southern-cross': ['southernCross'], 'cassiopeia': ['cassiopeia'],
 'cygnus': ['cygnus'], 'lyra': ['lyra'],
 'andromeda': ['andromedaConst'], // Distinct from "andromeda galaxy"
 'perseus': ['perseus'], 'canis-major': ['canisMajor'],
 'aquila': ['aquila'], 'pegasus': ['pegasus'],
 }},
 { prefix: '', array: 'satellites', patterns: {
 'iss': ['ISS', 'International Space Station'],
 'hubble': ['Hubble', 'Hubble Space Telescope'],
 'gps': ['GPS', 'NAVSTAR'],
 'gps-navstar': ['GPS', 'NAVSTAR'],
 'sputnik': ['Sputnik'],
 'sputnik-1': ['Sputnik 1'],
 }},
 { prefix: '', array: 'spacecraft', patterns: {
 'voyager-1': ['Voyager 1'], 'voyager-2': ['Voyager 2'], 'voyager': ['Voyager'],
 'new-horizons': ['New Horizons'],
 'jwst': ['James Webb'], 'james-webb': ['James Webb'],
 'juno': ['Juno'], 'cassini': ['Cassini'],
 'pioneer-10': ['Pioneer 10'], 'pioneer-11': ['Pioneer 11'], 'pioneer': ['Pioneer'],
 }},
 { prefix: '', array: 'nebulae', exactMatch: 'exact', patterns: {
 'orion-nebula':     ['orionNebula'],
 'crab-nebula':      ['crabNebula'],
 'ring-nebula':      ['ringNebula'],
 'eagle-nebula':     ['eagleNebula'],
 'helix-nebula':     ['helixNebula'],
 'lagoon-nebula':    ['lagoonNebula'],
 'butterfly-nebula': ['butterflyNebula'],
 }},
 { prefix: '', array: 'galaxies', exactMatch: 'exact', patterns: {
 'andromeda-galaxy':       ['andromedaGalaxy'],
 'triangulum-galaxy':      ['triangulumGalaxy'],
 'whirlpool-galaxy':       ['whirlpoolGalaxy'],
 'sombrero-galaxy':        ['sombreroGalaxy'],
 'pinwheel-galaxy':        ['pinwheelGalaxy'],
 'bodes-galaxy':           ['bodesGalaxy'],
 'cigar-galaxy':           ['cigarGalaxy'],
 'sculptor-galaxy':        ['sculptorGalaxy'],
 'centaurus-a':            ['centaurusAGalaxy'],
 'large-magellanic-cloud': ['largeMagellanicCloud'],
 'small-magellanic-cloud': ['smallMagellanicCloud'],
 }},
 { prefix: '', array: 'exoplanets', patterns: {
 'proxima-b':   ['Proxima Centauri b'],
 'kepler-452b': ['Kepler-452b'],
 'trappist-1e': ['TRAPPIST-1e'],
 'kepler-186f': ['Kepler-186f'],
 }},
 { prefix: '', array: 'nearbyStars', exactMatch: 'exact', patterns: {
 'alpha-centauri':   ['alphaCentauriA'],
 'alpha-centauri-b': ['alphaCentauriB'],
 'proxima-centauri': ['proximaCentauri'],
 'kepler-452-star':  ['kepler452Star'],
 'trappist-1-star':  ['trappist1Star'],
 'kepler-186-star':  ['kepler186Star'],
 }},
 { prefix: '', array: 'comets', patterns: {
 '67p': ['67P/Churyumov–Gerasimenko'],
 'halley':       ["Halley's Comet"],
 'hale-bopp':    ["Hale-Bopp", "Comet Hale-Bopp"],
 'hyakutake':    ["Hyakutake", "Comet Hyakutake"],
 'lovejoy':      ["Lovejoy", "Comet Lovejoy"],
 'encke':        ["Encke", "Comet Encke"],
 'swift-tuttle': ["Swift-Tuttle", "Comet Swift-Tuttle"],
 }},
];

// ===========================
// APP CLASS
// ===========================

class App {
 constructor() {
 this.sceneManager = null;
 this.uiManager = null;
 this.solarSystemModule = null;
 this.lastTime = 0;
 this.timeSpeed = 1; // Default to 1x real-time
 this.isTimeReversed = false; // Time Machine: reverse playback flag

 // Pre-allocate reusable objects for raycast hot path (avoid per-hover GC)
 this._mouseVec = new THREE.Vector2();
 this._objCentre = new THREE.Vector3();
 this._toObj = new THREE.Vector3();
 this._crossVec = new THREE.Vector3();

 // Hover / drag state (initialised here to avoid scattered lazy-init)
 this._hoverLabel = null;
 this._currentHoveredObject = null;
 this._lastHoverCheck = 0;
 this._isDragging = false;
 this._mouseDownPos = null;

 // Keyboard shortcut cycle indices
 this._voyagerIndex = -1;
 this._probeIndex = -1;

 // One-shot VR error log flags
 this._vrMoveErrLogged = false;
 this._vrLaserErrLogged = false;

 // Make this app instance globally accessible for VR and other modules
 window.app = this;

 this.setupGlobalErrorReporting();

 this.init();
 }

 /**
  * Last-resort visibility for failures that escape every local try/catch.
  *
  * Without this, an unhandled rejection in texture loading or WebXR setup
  * leaves the user on a frozen loading screen with nothing in the console
  * that points at the cause. These are always logged (not DEBUG-gated),
  * because by definition they are unexpected.
  */
 setupGlobalErrorReporting() {
 window.addEventListener('unhandledrejection', (event) => {
 console.error('[App] Unhandled promise rejection:', event.reason);
 });

 window.addEventListener('error', (event) => {
 // Resource load errors (img/script) surface here with no `error` object;
 // they are already handled by the texture fallback chain.
 if (!event.error) return;
 console.error('[App] Uncaught error:', event.error);
 });
 }

 async init() {
 const appStartTime = performance.now();
 
 try {
 // ALWAYS warm up cache from IndexedDB (loads cached textures into memory)
 const cacheReady = await new Promise((resolve) => {
 const timeout = setTimeout(() => {
 console.warn('[Cache] Warmup exceeded five seconds; continuing startup.');
 resolve(false);
 }, 5000);
 warmupTextureCache().then((ready) => {
 clearTimeout(timeout);
 resolve(ready);
 }, (error) => {
 clearTimeout(timeout);
 console.warn('[Cache] Warmup failed; continuing startup:', error);
 resolve(false);
 });
 });
 if (cacheReady && DEBUG && DEBUG.PERFORMANCE) {
 console.log('⚡ Fast start: All essential textures cached');
 }
 
 // Initialize managers
 this.sceneManager = new SceneManager();
 this.uiManager = new UIManager();
 
 this.uiManager.showLoading(t('initializing'));
 this.uiManager.updateLoadingProgress(0, t('settingUpScene'));
 
 // Start cycling fun facts immediately (before any loading work begins)
 this.setupSpaceFacts();
 
 // Setup global UI functions
 this.setupGlobalFunctions();
 this.uiManager.updateLoadingProgress(10, t('initializingControls'));
 
 // Setup help button
 this.setupHelpButton();
 this.uiManager.updateLoadingProgress(15, t('loadingSolarSystem'));

 // Load Solar System module
 this.solarSystemModule = new SolarSystemModule(this.uiManager);
 this.uiManager.updateLoadingProgress(20, t('creatingSun'));
 
 // Init handles async loading and calls startExperience() when done
 // Safety timeout: if loading stalls for 30s, force-start anyway
 this._loadingTimeout = setTimeout(() => {
 if (!this._experienceStarted) {
 if (DEBUG && DEBUG.enabled) console.warn('[App] Loading timeout — force-starting experience');
 this.solarSystemModule.initPositionsToDate(new Date());
 this.startExperience();
 }
 }, 30000);
 await this.solarSystemModule.init(this.sceneManager.scene);

 // Schedule verification of remote texture loads
 if (this.solarSystemModule?.verifyTextureLoads) {
	 this.solarSystemModule.verifyTextureLoads(5000);
 }
 
 if (DEBUG && DEBUG.PERFORMANCE) {
 console.log(`📦 Loaded in ${(performance.now() - appStartTime).toFixed(0)}ms`);
 }
 } catch (error) {
 // Always logged: a boot failure is never expected, and without it the only
 // symptom is a spinner that never stops.
 console.error('[App] Failed to initialize Space Voyage:', error);
 showFatalError(t('errorLoading') + '. ' + t('errorMessage'), error);
 }
 }
 
 startExperience() {
 if (this._experienceStarted) return; // Prevent double-start from timeout + normal flow
 this._experienceStarted = true;
 if (this._loadingTimeout) { clearTimeout(this._loadingTimeout); this._loadingTimeout = null; }
 // Called by SolarSystemModule after all assets are loaded
 // Setup UI for Solar System
 this.uiManager.setupSolarSystemUI();
 
 // Setup controls
 this.setupControls();
 
 // Restore saved toggle states now that solar system is fully initialized
 this.restoreSavedToggleStates();
 
 // Hide tooltip when camera controls are used
 if (this.sceneManager?.controls) {
 this.sceneManager.controls.addEventListener('start', () => {
 this.hideHoverLabel();
 });
 }
 
 // Hide loading screen
 this.uiManager.hideLoading();
 
 // Setup new UX features
 setupOnboarding(this.uiManager);
 this.setupRandomDiscovery();
 this.setupNavigationSearch();
 this.setupMobileGestureHints();
 this.setupSoundToggle();
 this.setupSpacecraftModelSetting();
 this.setupStarMapSetting();
 this.setupButtonSounds();
 this.syncLocalizedControlStates();

 window.addEventListener('app-language-changed', () => {
 this.syncLocalizedControlStates();
 this.updateSimulationDate(true);
 if (this.solarSystemModule?.refreshLocalizedAssets) {
 this.solarSystemModule.refreshLocalizedAssets();
 }
 const infoObject = this.uiManager?.infoObject;
 if (infoObject && !this.uiManager.elements.infoPanel?.classList.contains('hidden')) {
 const info = this.solarSystemModule.getObjectInfo(infoObject);
 this.uiManager.updateInfoPanel(info, infoObject, { preserveSpeedPanel: true });
 if (this.sceneManager?.vrLastObjectInfo) {
 this.sceneManager.vrLastObjectInfo = info;
 this.sceneManager.requestVRMenuRefresh();
 }
 }
 if (!this.uiManager?.elements?.helpModal?.classList.contains('hidden')) {
 this.uiManager.showHelp(t('helpContent'));
 }
 });

 // Apply PWA shortcut / URL target (?planet=...) or pre-select Earth on first load
 this.preSelectEarth();
 
 // Start animation loop
 this.sceneManager.animate(() => {
 // Initialize timing on first frame
 if (!this.lastTime) {
 this.lastTime = performance.now();
 return;
 }
 
 const currentTime = performance.now();
 const deltaTime = (currentTime - this.lastTime) / 1000;
 this.lastTime = currentTime;
 
 // Update XR controller movement and laser pointers
 // Each wrapped separately so one failure doesn't block the others
 try {
 this.sceneManager.updateXRMovement();
 } catch (e) {
 if (!this._vrMoveErrLogged) {
 console.error('[VR] updateXRMovement crashed:', e.message, e.stack);
 this._vrMoveErrLogged = true;
 }
 }
 try {
 this.sceneManager.updateLaserPointers();
 } catch (e) {
 if (!this._vrLaserErrLogged) {
 console.error('[VR] updateLaserPointers crashed:', e.message, e.stack);
 this._vrLaserErrLogged = true;
 }
 }
 
 // Update Solar System module every frame
 if (this.solarSystemModule) {
 const effectiveSpeed = this.isTimeReversed ? -this.timeSpeed : this.timeSpeed;
 this.solarSystemModule.update(deltaTime, effectiveSpeed,
 this.sceneManager.camera, this.sceneManager.controls);
 this.sceneManager.updateVRFocusTracking();
 this.updateSimulationDate();
 }

 // Update FPS counter (driven by main render loop, not a separate rAF)
 this.updateFPSCounter();
 });
 }

 updateSimulationDate(force = false) {
 const output = document.getElementById('simulation-date');
 if (!output || !this.solarSystemModule) return;
 output.closest('.simulation-date').hidden = !this.solarSystemModule.scientificMode;
 const day = Math.floor(this.solarSystemModule.simulatedJD + 0.5);
 if (!force && day === this._displayedSimulationDay) return;
 const date = jdToDate(this.solarSystemModule.simulatedJD);
 const rangeNotice = document.getElementById('ephemeris-range-notice');
 if (rangeNotice) rangeNotice.hidden = date.getUTCFullYear() >= 1800 && date.getUTCFullYear() <= 2050;
 if (!Number.isFinite(date.getTime())) {
 if (!this._dateRangeErrorLogged) console.error('Simulated date is outside the supported display range.');
 this._dateRangeErrorLogged = true;
 this._displayedSimulationDay = null;
 this.syncTimeline?.(date, this.solarSystemModule.scientificMode);
 output.textContent = t('dateUnavailable');
 output.removeAttribute('datetime');
 return;
 }
 this._dateRangeErrorLogged = false;
 this._displayedSimulationDay = day;
 const language = document.documentElement.lang;
 if (this._dateFormatterLanguage !== language) {
 this._dateFormatterLanguage = language;
 this._dateFormatter = new Intl.DateTimeFormat(language, {
 year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC'
 });
 }
 this.syncTimeline?.(date, this.solarSystemModule.scientificMode, this._dateFormatter);
 if (this.syncTimeline && this.solarSystemModule.scientificMode) return;
 output.textContent = this._dateFormatter.format(date);
 output.setAttribute('datetime', date.toISOString().split('T')[0]);
 }

 /**
  * Helper method to restore a single toggle state from localStorage
  * @private
  */
 _restoreToggleState(config) {
 const { storageKey, buttonId, toggleMethod, buttonClass = 'toggle-on', updateText } = config;
 const savedState = safeGetItem(storageKey);
 
 if (savedState !== null && this.solarSystemModule) {
 const value = savedState === 'true';
 
 // Call the toggle method
 toggleMethod.call(this.solarSystemModule, value);
 
 // Update button visual state
 const button = document.getElementById(buttonId);
 if (button) {
 button.classList.toggle(buttonClass, value);
 button.setAttribute('aria-pressed', value.toString());
 if (updateText) updateText(button, value);
 }
 }
 }

 restoreSavedToggleStates() {
 // Apply saved toggle states after solar system is fully initialized
 // This ensures toggleLabels(), toggleOrbits(), etc. can actually work
 
 // Restore orbit mode (supports legacy 'true'/'false' values and new mode strings)
 const savedOrbitMode = safeGetItem(STORAGE_KEYS.ORBITS);
 if (savedOrbitMode !== null && this.solarSystemModule) {
 this.applyOrbitMode(savedOrbitMode, { persist: false });
 } else {
 // Default on first load: orbits off for a cleaner initial view
 this.applyOrbitMode('none', { persist: false });
 }
 
 // Restore constellations visibility
 const savedConstellationsState = safeGetItem(STORAGE_KEYS.CONSTELLATIONS);
 if (savedConstellationsState !== null) {
 this._restoreToggleState({
 storageKey: STORAGE_KEYS.CONSTELLATIONS,
 buttonId: UI_ELEMENTS.CONSTELLATIONS_BUTTON,
 toggleMethod: this.solarSystemModule.toggleConstellations
 });
 } else {
 const defaultConstellationsVisible = this.solarSystemModule?.constellationsVisible ?? false;
 // Sync scene state (THREE.js objects default to visible=true)
 if (this.solarSystemModule) this.solarSystemModule.toggleConstellations(defaultConstellationsVisible);
 const constellationsButton = document.getElementById(UI_ELEMENTS.CONSTELLATIONS_BUTTON);
 if (constellationsButton) {
 constellationsButton.classList.toggle('toggle-on', defaultConstellationsVisible);
 constellationsButton.setAttribute('aria-pressed', defaultConstellationsVisible.toString());
 }
 }

 // Restore labels visibility (special case: needs sceneManager property update)
 const savedLabelsState = safeGetItem(STORAGE_KEYS.LABELS);
 if (savedLabelsState !== null && this.solarSystemModule && this.sceneManager) {
 const labelsVisible = savedLabelsState === 'true';
 this.sceneManager.labelsVisible = labelsVisible;
 this.solarSystemModule.toggleLabels(labelsVisible);
 const labelsButton = document.getElementById(UI_ELEMENTS.LABELS_BUTTON);
 if (labelsButton) {
 labelsButton.classList.toggle('toggle-on', labelsVisible);
 labelsButton.setAttribute('aria-pressed', labelsVisible.toString());
 const btnText = labelsButton.querySelector('.btn-text');
 if (btnText) {
 btnText.textContent = labelsVisible ? t('toggleLabelsOn') : t('toggleLabels');
 }
 }
 } else if (this.sceneManager) {
 const labelsVisible = this.sceneManager.labelsVisible;
 const labelsButton = document.getElementById(UI_ELEMENTS.LABELS_BUTTON);
 if (labelsButton) {
 labelsButton.classList.toggle('toggle-on', labelsVisible);
 labelsButton.setAttribute('aria-pressed', labelsVisible.toString());
 const btnText = labelsButton.querySelector('.btn-text');
 if (btnText) {
 btnText.textContent = labelsVisible ? t('toggleLabelsOn') : t('toggleLabels');
 }
 }
 }
 
 // Restore scale mode (special case: uses 'active' class and updates text)
 // One-time migration: convert legacy two-key storage to the unified 'scaleMode' key.
 let savedScaleMode = safeGetItem(STORAGE_KEYS.SCALE_MODE);
 if (!savedScaleMode) {
 const legacyScientific = safeGetItem(STORAGE_KEYS.SCIENTIFIC);
 const legacyScale = safeGetItem(STORAGE_KEYS.SCALE);
 if (legacyScientific === 'true' || legacyScale === 'true') {
 savedScaleMode = 'scientific';
 } else if (legacyScientific === 'false' || legacyScale === 'false') {
 savedScaleMode = 'educational';
 }
 if (savedScaleMode) {
 safeSetItem(STORAGE_KEYS.SCALE_MODE, savedScaleMode);
 }
 // Remove stale legacy keys regardless so this path is never traversed again.
 if (legacyScientific !== null) safeRemoveItem(STORAGE_KEYS.SCIENTIFIC);
 if (legacyScale !== null) safeRemoveItem(STORAGE_KEYS.SCALE);
 }

 if (savedScaleMode && this.solarSystemModule) {
 this.applyScaleMode(savedScaleMode, { persist: false });
 } else {
 const scaleMode = this.getCurrentScaleMode();
 const scientificMode = scaleMode === 'scientific';
 const scaleButton = document.getElementById(UI_ELEMENTS.SCALE_BUTTON);
 if (scaleButton) {
 scaleButton.classList.toggle('active', scientificMode);
 scaleButton.setAttribute('aria-pressed', scientificMode.toString());
 const btnText = scaleButton.querySelector('.btn-text');
 if (btnText) {
 btnText.textContent = this.getScaleModeLabel(scaleMode);
 }
 }
 }
 }

 getScaleModeLabel(mode) {
 if (mode === 'scientific') return t('toggleScaleScientific');
 return t('toggleScale');
 }

 getCurrentScaleMode() {
 if (!this.solarSystemModule) return 'educational';
 if (this.solarSystemModule.scientificMode) return 'scientific';
 return 'educational';
 }

 applyScaleMode(mode, { persist = true } = {}) {
 if (!this.solarSystemModule) return;

 const normalizedMode = mode === 'scientific' ? 'scientific' : 'educational';
 const realisticScale = normalizedMode === 'scientific';
 const scientificMode = normalizedMode === 'scientific';
 const enteringScientific = scientificMode && !this.solarSystemModule.scientificMode;
 const leavingScientific = !scientificMode && this.solarSystemModule.scientificMode;
 const scenePauseMode = this.sceneManager?.pauseMode;
 const isPaused = this.timeSpeed === 0 || scenePauseMode === 'all' || scenePauseMode === 'orbital';
 if (enteringScientific) {
  this._educationalOrbitalSnapshot = this.solarSystemModule.captureEducationalOrbitalState?.() || null;
 }

 this.solarSystemModule.realisticScale = realisticScale;
 if (typeof this.solarSystemModule.setScientificMode === 'function') {
 // updateScale() below rebuilds orbital paths once with the new planet distances;
 // skip rebuilding inside setScientificMode() so we don't allocate + dispose twice.
 this.solarSystemModule.setScientificMode(scientificMode, { rebuildOrbits: false });
 } else {
 this.solarSystemModule.scientificMode = scientificMode;
 }

 this.solarSystemModule.updateScale();
 if (enteringScientific) {
 this.solarSystemModule.seekToJulianDate(this.solarSystemModule.simulatedJD, { rebuildOrbits: false });
 } else if (leavingScientific) {
  const snapshot = this._educationalOrbitalSnapshot;
  const dateStayedPaused = snapshot && isPaused
   && Math.abs(this.solarSystemModule.simulatedJD - snapshot.jd) <= 1 / 86400;
  if (dateStayedPaused) this.solarSystemModule.restoreEducationalOrbitalState?.(snapshot);
  this._educationalOrbitalSnapshot = null;
 }
 this.uiManager.setSpeedMode(normalizedMode);
 this.updateSimulationDate(true);

 // Realistic mode milkyWay navigate target ≈ 366,667 units and the galaxy disc extends
 // to ~333k radius. With the camera at ~366k the far edge of the disc is >700k units from
 // the camera — beyond the default camera.far (500k) causing parts of the galaxy to be
 // clipped. Expand both the controls zoom limit and camera frustum far plane.
 if (this.sceneManager?.controls) {
 this.sceneManager.controls.maxDistance = realisticScale ? 800000 : CONFIG.CONTROLS.maxDistance;
 }
 if (this.sceneManager?.camera) {
 this.sceneManager.camera.far = realisticScale ? 2000000 : CONFIG.CAMERA.far;
 this.sceneManager.camera.updateProjectionMatrix();
 }

 const scaleButton = document.getElementById(UI_ELEMENTS.SCALE_BUTTON);
 if (scaleButton) {
 scaleButton.classList.toggle('active', realisticScale);
 scaleButton.setAttribute('aria-pressed', realisticScale.toString());
 const btnText = scaleButton.querySelector('.btn-text');
 if (btnText) {
 btnText.textContent = this.getScaleModeLabel(normalizedMode);
 }
 }

 if (persist) {
 safeSetItem(STORAGE_KEYS.SCALE_MODE, normalizedMode);
 safeSetItem(STORAGE_KEYS.SCALE, realisticScale.toString());
 safeSetItem(STORAGE_KEYS.SCIENTIFIC, scientificMode.toString());
 }
 }

 cycleScaleMode() {
 const currentMode = this.getCurrentScaleMode();
 const nextMode = currentMode === 'scientific' ? 'educational' : 'scientific';
 this.applyScaleMode(nextMode);
 }

 // Orbit mode cycling: 'all' → 'planets' → 'dwarfs' → 'moons' → 'comets' → 'none' → 'all'
 _orbitModeNext(current) {
 const cycle = { 'all': 'planets', 'planets': 'dwarfs', 'dwarfs': 'moons', 'moons': 'comets', 'comets': 'none', 'none': 'all' };
 return cycle[current] || 'all';
 }

 _orbitModeLabel(mode) {
 const labels = {
 'all': t('orbitModeAll') || 'All Orbits',
 'planets': t('orbitModePlanets') || 'Planets',
 'dwarfs': t('orbitModeDwarfs') || 'Dwarf Planets',
 'moons': t('orbitModeMoons') || 'Moons',
 'comets': t('orbitModeComets') || 'Comets',
 'none': t('orbitModeNone') || 'Orbits'
 };
 return labels[mode] || 'Orbits';
 }

 _updateOrbitButton(mode) {
 const orbitsButton = document.getElementById(UI_ELEMENTS.ORBITS_BUTTON);
 if (!orbitsButton) return;
 const active = (mode !== 'none');
 orbitsButton.classList.toggle('toggle-on', active);
 orbitsButton.setAttribute('aria-pressed', active.toString());
 const btnText = orbitsButton.querySelector('.btn-text');
 const modeLabel = this._orbitModeLabel(mode);
 if (btnText) btnText.textContent = modeLabel;
 const orbitTooltip = `${t('tooltipOrbits')}: ${modeLabel}`;
 orbitsButton.setAttribute('aria-label', orbitTooltip);
 orbitsButton.setAttribute('data-tooltip', orbitTooltip);
 }

 applyOrbitMode(mode, { persist = true } = {}) {
 if (!this.solarSystemModule) return;
 // Map legacy boolean strings to mode names
 if (mode === 'true') mode = 'all';
 if (mode === 'false') mode = 'none';
 const validModes = ['all', 'planets', 'dwarfs', 'moons', 'comets', 'none'];
 if (!validModes.includes(mode)) mode = 'all';
 this.solarSystemModule.setOrbitMode(mode);
 this._updateOrbitButton(mode);
 if (persist) safeSetItem(STORAGE_KEYS.ORBITS, mode);
 }

 cycleOrbitMode() {
 const current = this.solarSystemModule?.orbitMode || 'all';
 this.applyOrbitMode(this._orbitModeNext(current));
 }

 setupGlobalFunctions() {
 // NOTE: window.closeInfoPanel / closeHelpModal / closeSettingsModal used to be
 // published here for inline onclick handlers. Those handlers no longer exist,
 // so the globals were removed — every close path is a real event listener below.

 // Wire up help close button (replaces inline onclick)
 const helpCloseBtn = document.getElementById('help-close-btn');
 if (helpCloseBtn) {
 helpCloseBtn.addEventListener('click', () => this.uiManager.closeHelpModal());
 }

 const settingsCloseBtn = document.getElementById('settings-close-btn');
 if (settingsCloseBtn) {
 settingsCloseBtn.addEventListener('click', () => this.uiManager.closeSettingsModal());
 }
 
 // Setup info panel close button with proper event listener
 this.setupInfoPanelCloseButton();
 }
 
 setupInfoPanelCloseButton() {
 const infoPanel = document.getElementById('info-panel');
 if (!infoPanel) return;
 
 const closeBtn = infoPanel.querySelector('.close-btn');
 if (!closeBtn) return;
 
 // stopPropagation keeps the click from reaching the canvas picker underneath.
 closeBtn.addEventListener('click', (e) => {
 e.stopPropagation();
 this.uiManager.closeInfoPanel();
 });
 
 // Touch: preventDefault() suppresses the synthetic click that would otherwise
 // follow, so this does not double-fire with the listener above.
 closeBtn.addEventListener('touchend', (e) => {
 e.preventDefault();
 e.stopPropagation();
 this.uiManager.closeInfoPanel();
 }, { passive: false });
 }

 setupHelpButton() {
 const helpButton = document.getElementById('help-button');
 if (helpButton) {
 helpButton.addEventListener('click', () => {
 this.uiManager.showHelp(t('helpContent'));
 }, { passive: true });
 }

 const settingsButton = document.getElementById(UI_ELEMENTS.SETTINGS_BUTTON);
 if (settingsButton) {
 settingsButton.addEventListener('click', () => {
 this.uiManager.showSettings();
 }, { passive: true });
 }
 
 // Setup keyboard shortcuts
 this.setupKeyboardShortcuts();
 
 // Setup FPS counter
 this.setupFPSCounter();
 }
 
 jumpToNow() {
 if (!this.solarSystemModule) return;
 this.isTimeReversed = false;
 this.solarSystemModule.seekToDate(new Date());
 this.updateSimulationDate(true);
 audioManager.playSpeedTick();
 }

 setupControls() {
 this.syncTimeline = setupTimeline({
     currentDate: () => jdToDate(this.solarSystemModule.simulatedJD),
     seek: date => {
         if (!this.solarSystemModule.scientificMode) return;
         this.solarSystemModule.seekToDate(date);
         this.updateSimulationDate(true);
     },
     now: () => this.jumpToNow()
 });
 this.updateSimulationDate(true);
 // Time speed control is handled by UIManager
 // App.timeSpeed is updated by UIManager's updateSpeed function via window.app
 
 // Orbit mode cycle button: planets+moons → comets → all → none → ...
 const orbitsButton = document.getElementById(UI_ELEMENTS.ORBITS_BUTTON);
 if (orbitsButton) {
 orbitsButton.addEventListener('click', () => {
 if (this.solarSystemModule) this.cycleOrbitMode();
 });
 }
 
 // Constellation toggle button
 // Note: Initial state is restored in restoreSavedToggleStates() after solar system is ready
 const constellationsButton = document.getElementById(UI_ELEMENTS.CONSTELLATIONS_BUTTON);
 if (constellationsButton) {
 constellationsButton.addEventListener('click', () => {
 if (this.solarSystemModule) {
 const visible = !this.solarSystemModule.constellationsVisible;
 this.solarSystemModule.toggleConstellations(visible);
 constellationsButton.classList.toggle('toggle-on', visible);
 constellationsButton.setAttribute('aria-pressed', visible.toString());
 safeSetItem(STORAGE_KEYS.CONSTELLATIONS, visible.toString());
 }
 });
 }

 // Bloom toggle button — desktop only (mobile hides it; on desktop always show
 // regardless of whether EffectComposer initialized, so the button is never
 // silently absent due to a post-processing init failure).
 const bloomButton = document.getElementById(UI_ELEMENTS.BLOOM_BUTTON);
 if (bloomButton) {
 if (IS_MOBILE) {
 bloomButton.classList.add('hidden');
 } else {
 // Restore bloom state from localStorage (default: off)
 const savedBloom = safeGetItem('bloomEnabled');
 const bloomOn = savedBloom === 'true';
 if (!bloomOn && this.sceneManager.composer) {
 this.sceneManager.toggleBloom(false);
 }
 bloomButton.classList.toggle('toggle-on', bloomOn);
 bloomButton.setAttribute('aria-pressed', bloomOn.toString());

 bloomButton.addEventListener('click', () => {
 if (!this.sceneManager.composer) return; // post-processing not available
 const enabled = bloomButton.getAttribute('aria-pressed') !== 'true';
 this.sceneManager.toggleBloom(enabled);
 bloomButton.setAttribute('aria-pressed', enabled.toString());
 bloomButton.classList.toggle('toggle-on', enabled);
 safeSetItem('bloomEnabled', enabled.toString());
 });
 }
 }

 // Scale toggle button
 // Note: Initial state is restored in restoreSavedToggleStates() after solar system is ready
 const scaleButton = document.getElementById(UI_ELEMENTS.SCALE_BUTTON);
 if (scaleButton) {
 scaleButton.addEventListener('click', () => {
 this.cycleScaleMode();
 });
 }
 
 // Labels toggle button
 // Note: Initial state is restored in restoreSavedToggleStates() after solar system is ready
 const labelsButton = document.getElementById(UI_ELEMENTS.LABELS_BUTTON);
 if (labelsButton) {
 labelsButton.addEventListener('click', () => {
 if (this.solarSystemModule && this.solarSystemModule.toggleLabels) {
 if (this.sceneManager) {
 this.sceneManager.labelsVisible = !this.sceneManager.labelsVisible;
 this.solarSystemModule.toggleLabels(this.sceneManager.labelsVisible);
 labelsButton.classList.toggle('toggle-on', this.sceneManager.labelsVisible);
 labelsButton.setAttribute('aria-pressed', this.sceneManager.labelsVisible.toString());
 const btnText = labelsButton.querySelector('.btn-text');
 if (btnText) {
 btnText.textContent = this.sceneManager.labelsVisible ? 
 t('toggleLabelsOn') : t('toggleLabels');
 }
 safeSetItem(STORAGE_KEYS.LABELS, this.sceneManager.labelsVisible.toString());
 }
 }
 });
 }
 
 // Reset view button
 const resetButton = document.getElementById(UI_ELEMENTS.RESET_VIEW);
 if (resetButton) {
 resetButton.addEventListener('click', () => {
 if (this.solarSystemModule) {
 this.solarSystemModule.resetCameraTracking();
 this.solarSystemModule.resetConstellationHighlight();
 }
 this.sceneManager.resetCamera();
 // Keep the scale-appropriate limits after reset
 if (this.solarSystemModule?.realisticScale) {
 if (this.sceneManager?.controls) this.sceneManager.controls.maxDistance = 800000;
 if (this.sceneManager?.camera) {
 this.sceneManager.camera.far = 2000000;
 this.sceneManager.camera.updateProjectionMatrix();
 }
 }
 });
 }
 // Canvas click for object selection
 this.sceneManager.renderer.domElement.addEventListener('click', (e) => {
 this.handleCanvasClick(e);
 });

 // Canvas hover + drag detection (single listener for efficiency)
 this.sceneManager.renderer.domElement.addEventListener('mousemove', (e) => {
 // Drag detection
 if (this._mouseDownPos) {
 const dx = e.clientX - this._mouseDownPos.x;
 const dy = e.clientY - this._mouseDownPos.y;
 if (dx * dx + dy * dy > 16) { // 4px threshold squared
 this._isDragging = true;
 this.hideHoverLabel();
 return;
 }
 }
 // Hover (skip during drag — handleCanvasHover has its own guard too)
 if (!this._isDragging) {
 this.handleCanvasHover(e);
 }
 }, { passive: true });

 // Hide tooltip when mouse leaves canvas
 this.sceneManager.renderer.domElement.addEventListener('mouseleave', () => {
 this.hideHoverLabel();
 this._mouseDownPos = null;
 this._isDragging = false;
 });

 // Track drag vs click
 this.sceneManager.renderer.domElement.addEventListener('mousedown', (e) => {
 this._mouseDownPos = { x: e.clientX, y: e.clientY };
 this._isDragging = false;
 });
 this.sceneManager.renderer.domElement.addEventListener('mouseup', () => {
 this._mouseDownPos = null;
 });
 
 // Navigation dropdown
 const dropdown = document.getElementById(UI_ELEMENTS.DROPDOWN);
 if (dropdown) {
 dropdown.addEventListener('change', (e) => {
 const value = e.target.value;
 if (!value) return; // Ignore the placeholder option
 
 // Reset dropdown to placeholder
 dropdown.value = '';
 
 // Find and focus on the selected object
 if (this.solarSystemModule) {
 const targetObject = this.findObjectByNavigationValue(value);
 
 if (targetObject) {
 const info = this.solarSystemModule.getObjectInfo(targetObject);
 this.uiManager.updateInfoPanel(info, targetObject);
 this.solarSystemModule.focusOnObject(targetObject, this.sceneManager.camera, this.sceneManager.controls);
 }
 }
 });
 }
 }
 
 findObjectByNavigationValue(value) {
 if (!this.solarSystemModule) return null;

 // Build navigationMap once per App instance (lambdas close over solarSystemModule).
 if (!this._navigationMap) {
 const ssm = this.solarSystemModule;
 this._navigationMap = {
 'sun': () => ssm.sun,
 'mercury': () => ssm.planets.mercury,
 'venus': () => ssm.planets.venus,
 'earth': () => ssm.planets.earth,
 'mars': () => ssm.planets.mars,
 'jupiter': () => ssm.planets.jupiter,
 'saturn': () => ssm.planets.saturn,
 'uranus': () => ssm.planets.uranus,
 'neptune': () => ssm.planets.neptune,
 'pluto': () => ssm.planets.pluto,
 // Earth's Moon - always stored under fixed key 'moon' regardless of language
 'moon': () => ssm.moons['moon'],
 // Moons (direct moon registry access)
 'phobos': () => ssm.moons.phobos,
 'deimos': () => ssm.moons.deimos,
 'io': () => ssm.moons.io,
 'europa': () => ssm.moons.europa,
 'ganymede': () => ssm.moons.ganymede,
 'callisto': () => ssm.moons.callisto,
 'titan': () => ssm.moons.titan,
 'mimas': () => ssm.moons.mimas,
 'enceladus': () => ssm.moons.enceladus,
 'rhea': () => ssm.moons.rhea,
 'iapetus': () => ssm.moons.iapetus,
 'titania': () => ssm.moons.titania,
 'ariel': () => ssm.moons.ariel,
 'umbriel': () => ssm.moons.umbriel,
 'oberon': () => ssm.moons.oberon,
 'miranda': () => ssm.moons.miranda,
 'triton': () => ssm.moons.triton,
 'charon': () => ssm.moons.charon,
 // Belts
 'asteroid-belt': () => ssm.asteroidBelt,
 'kuiper-belt': () => ssm.kuiperBelt,
 // Oort Cloud
 'oort-cloud': () => ssm.oortCloud,
 // Heliopause
 'heliopause': () => ssm.heliopause,
 // Milky Way Galaxy
 'milky-way': () => ssm.milkyWayDisc,
 // Dwarf Planets (stored in planets registry)
 'ceres': () => ssm.planets.ceres,
 'haumea': () => ssm.planets.haumea,
 'makemake': () => ssm.planets.makemake,
 'eris': () => ssm.planets.eris,
 'orcus': () => ssm.planets.orcus,
 'quaoar': () => ssm.planets.quaoar,
 'gonggong': () => ssm.planets.gonggong,
 'sedna': () => ssm.planets.sedna,
 'salacia': () => ssm.planets.salacia,
 'varda': () => ssm.planets.varda,
 'varuna': () => ssm.planets.varuna,
 };
 }

 // Check direct mapping first
 if (this._navigationMap[value]) {
 return this._navigationMap[value]();
 }

 const asteroid = this.solarSystemModule.asteroids?.find(body => body.userData.id === value);
 if (asteroid) return asteroid;

 // Pattern-based lookups use the module-level _NAV_SEARCH_PATTERNS constant.
 for (const category of _NAV_SEARCH_PATTERNS) {
 const searchKey = category.prefix ? value.replace(category.prefix, '') : value;
 const patterns = category.patterns[searchKey];
 
 if (patterns && this.solarSystemModule[category.array]) {
 // Use exact equality for constellation/nebula/galaxy IDs, includes for display names
 const matchFn = category.exactMatch === 'exact'
 ? (name, pattern) => name === pattern
 : (name, pattern) => name.includes(pattern);
 const found = this.solarSystemModule[category.array].find(obj => 
 patterns.some(pattern => matchFn(obj.userData.name, pattern)));
 
 if (found) return found;
 }
 }
 
 return null;
 }

 // ===========================
 // HELPER METHODS
 // ===========================

 /**
  * Calculate normalized mouse coordinates from a click/hover event
  * @param {MouseEvent} event - The mouse event
  * @returns {{x: number, y: number}} Normalized coordinates (-1 to 1)
  */
 _getMouseCoordinates(event) {
 const rect = this.sceneManager.renderer.domElement.getBoundingClientRect();
 return {
 x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
 y: -((event.clientY - rect.top) / rect.height) * 2 + 1
 };
 }

 /**
  * Find the first named object in the parent chain
  * @param {THREE.Object3D} object - Starting object
  * @returns {THREE.Object3D|null} The first object with userData.name
  */
 _findNamedParent(object) {
 let current = object;
 while (current && current !== this.sceneManager.scene) {
 if (current.userData && current.userData.name) {
 return current;
 }
 current = current.parent;
 }
 return null;
 }

 /**
  * Check if an object and all its ancestors are visible.
  * Three.js raycaster does NOT check visibility, so we must filter manually.
  */
 _isVisibleInHierarchy(object) {
 let current = object;
 while (current) {
 if (current.visible === false) return false;
 current = current.parent;
 }
 return true;
 }

 /**
  * Perform raycasting and find the closest named object
  * @param {MouseEvent} event - The mouse event
  * @param {boolean} recursiveFirst - Whether to check recursively first
  * @returns {THREE.Object3D|null} The intersected named object
  */
 _raycastNamedObject(event, recursiveFirst = false) {
 if (!this.solarSystemModule) return null;

 const mouse = this._getMouseCoordinates(event);
 this._mouseVec.set(mouse.x, mouse.y);
 
 this.sceneManager.raycaster.setFromCamera(this._mouseVec, this.sceneManager.camera);
 
 // World matrices are already updated by renderer.render() each frame — no need to force update
 
 let intersects;
 if (recursiveFirst) {
 const candidates = [];
 const visited = new Set();
 const visit = object => {
 if (!object.visible || visited.has(object)) return;
 visited.add(object);
 candidates.push(object);
 for (const child of object.children) visit(child);
 };
 for (const object of this.solarSystemModule.objects) {
 if (this._isVisibleInHierarchy(object)) visit(object);
 }
 intersects = this.sceneManager.raycaster.intersectObjects(candidates, false);
 } else {
 // Try non-recursive first for better performance
 intersects = this.sceneManager.raycaster.intersectObjects(this.solarSystemModule.objects, false);
 if (intersects.length === 0) {
 intersects = this.sceneManager.raycaster.intersectObjects(this.solarSystemModule.objects, true);
 }
 }
 
 // Collect all named objects from intersections (scan more for moon detection)
 const namedObjects = [];
 for (let i = 0; i < Math.min(intersects.length, 30); i++) {
 const candidate = intersects[i].object;

 // Skip objects that are invisible or belong to a hidden parent group
 // (Three.js raycaster does NOT check visibility — only the renderer does)
 if (!this._isVisibleInHierarchy(candidate)) continue;
 
 if (candidate.userData && candidate.userData.name) {
 if (!namedObjects.some(n => n.object === candidate)) {
 namedObjects.push({ object: candidate, distance: intersects[i].distance });
 }
 } else {
 // Traverse up to find the named parent
 const named = this._findNamedParent(candidate);
 if (named && !namedObjects.some(n => n.object === named)) {
 namedObjects.push({ object: named, distance: intersects[i].distance });
 }
 }
 }
 
 if (namedObjects.length === 0) return null;
 if (namedObjects.length === 1) return namedObjects[0].object;

 // Sort all hits by ray-hit distance (closest first)
 namedObjects.sort((a, b) => a.distance - b.distance);

 // Build a deduplicated list of candidates, preferring objects whose bounding
 // sphere centre is angularly closest to the ray (avoids orbit-ring / glow
 // sphere stealing the hit from the actual body).
 const ray = this.sceneManager.raycaster.ray;
 const scored = namedObjects.map(({ object, distance }) => {
 // Angular distance from ray to object world-space centre
 object.getWorldPosition(this._objCentre);
 this._toObj.copy(this._objCentre).sub(ray.origin).normalize();
 this._crossVec.crossVectors(ray.direction, this._toObj);
 const angularDist = this._crossVec.length(); // sin(angle) ≈ angle for small values

 // Type weights — comets score below all other named objects because their
 // large coma/tail meshes can clip the ray even when hovering over a different
 // object. We detect comets via the explicit isComet flag or the hardcoded
 // English type string 'Comet' (never translated). All other named objects
 // (planets, moons, stars, dwarf planets, exoplanets, etc.) get priority 0
 // regardless of what translated string their `type` field contains — the
 // previous isSolidBody check used hardcoded English names which broke in
 // Dutch ('Planeet'), French ('Planète'), etc., causing comets to win over
 // planets in non-English UIs.
 const isComet = object.userData?.isComet === true || object.userData?.type === 'comet';
 const typeWeight = isComet ? 0.5 : 0;

 return { object, distance, angularDist, typeWeight };
 });

 // Sort: body-type first, then closest angular distance
 scored.sort((a, b) => {
 if (a.typeWeight !== b.typeWeight) return a.typeWeight - b.typeWeight;
 return a.angularDist - b.angularDist;
 });

 // Among body-type candidates that are very close angularly, prefer Moon over
 // its own parent planet (the user deliberately hovered the small body).
 const bodies = scored.filter(s => s.typeWeight === 0);
 if (bodies.length >= 2) {
 const first = bodies[0];
 const second = bodies[1];
 const angularDiff = second.angularDist - first.angularDist;
 // If two bodies are within 0.05 rad (~3°) of each other and one is a moon
 // of the other, prefer the moon.
 if (angularDiff < 0.05) {
 // Moon type is hardcoded 'Moon'; use parentPlanet presence as fallback
 const moonCandidate = [first, second].find(
 s => s.object.userData?.type === 'moon' || s.object.userData?.parentPlanet
 );
 // Planet candidate is the non-moon that the moon orbits
 const planetCandidate = [first, second].find(
 s => s !== moonCandidate && !s.object.userData?.parentPlanet
 );
 if (moonCandidate && planetCandidate &&
 moonCandidate.object.userData?.parentPlanet === planetCandidate.object.userData?.name) {
 return moonCandidate.object;
 }
 }
 }

 return scored[0].object;
 }
 
 // ===========================
 // EVENT HANDLERS
 // ===========================
 
 handleCanvasClick(event) {
 // Ignore clicks that were actually drags (orbit/pan gestures)
 if (this._isDragging) {
 this._isDragging = false;
 return;
 }
 const target = this._raycastNamedObject(event, true);
 
 if (target) {
 // Play selection sound
 audioManager.playSelect();

 const info = this.solarSystemModule.getObjectInfo(target);
 this.uiManager.updateInfoPanel(info, target);
 this.solarSystemModule.focusOnObject(target, this.sceneManager.camera, this.sceneManager.controls);
 }
 }

 hideHoverLabel() {
 if (this._hoverLabel) {
 this._hoverLabel.classList.remove('visible');
 }
 if (this.sceneManager?.renderer?.domElement) {
 this.sceneManager.renderer.domElement.style.cursor = 'default';
 }
 this._currentHoveredObject = null;
 }

 handleCanvasHover(event) {
 if (!this.solarSystemModule) return;
 if (this._isDragging) return;

 // Throttle hover checks to avoid performance issues
 const now = Date.now();
 if (now - this._lastHoverCheck < 50) return; // Check max every 50ms (20fps)
 this._lastHoverCheck = now;

 // Cache hover label element
 if (!this._hoverLabel) {
 this._hoverLabel = document.getElementById(UI_ELEMENTS.HOVER_LABEL);
 }
 if (!this._hoverLabel) return;

 // Use recursive=true for hover to properly detect child objects (moons, orbits, etc.)
 const target = this._raycastNamedObject(event, true);
 
 if (target) {
 // Store current hovered object
 this._currentHoveredObject = target;

 // Translate object name (star meshes and constellation groups both have userData.name)
 const nameKey = target.userData.nameKey || target.userData.name?.replace(/\s+/g, '');
 const displayName = (nameKey && window.t && window.t(nameKey) !== nameKey)
 ? t(nameKey)
 : target.userData.name;

 // Show hover label
 this._hoverLabel.textContent = displayName;
 // Clamp tooltip to viewport so it never clips off the right or bottom edge
 const labelW = this._hoverLabel.offsetWidth || 180;
 const labelH = this._hoverLabel.offsetHeight || 36;
 const tx = Math.min(event.clientX + 15, window.innerWidth  - labelW - 8);
 const ty = Math.min(event.clientY + 15, window.innerHeight - labelH - 8);
 // Use transform:translate (GPU-composited, no layout) instead of left/top
 this._hoverLabel.style.transform = `translate(${tx}px, ${ty}px)`;
 this._hoverLabel.classList.add('visible');
 this.sceneManager.renderer.domElement.style.cursor = 'pointer';
 } else {
 // Hide label if no object hovered
 this.hideHoverLabel();
 }
 }
 
 /**
  * True when a keystroke must NOT be interpreted as an app shortcut:
  * the user is typing into a form control, editing rich text, or holding a
  * browser/OS modifier (Ctrl+R, Cmd+S, Alt+D … must keep their native meaning).
  */
 _shouldIgnoreShortcut(e) {
 if (focusTrap.topContainer?.getAttribute('role') === 'alertdialog') return true;
 if (e.ctrlKey || e.metaKey || e.altKey) return true;
 const el = e.target;
 if (!el) return false;
 if (el.isContentEditable || el.closest?.('#timeline')) return true;
 // SELECT is included deliberately: native type-ahead search inside the
 // navigation dropdown would otherwise also toggle scale/orbits/labels.
 return EDITABLE_TAGS.has(el.tagName);
 }

 /**
  * Close only the frontmost open dialog, in reverse stacking order.
  * @returns {boolean} true when something was closed.
  */
 _closeTopmostOverlay() {
 const ui = this.uiManager;
 const top = focusTrap.topContainer;
 if (top) {
 if (top === ui?.elements?.settingsModal) { ui.closeSettingsModal(); return true; }
 if (top === ui?.elements?.helpModal) { ui.closeHelpModal(); return true; }
 return false;
 }
 const isOpen = (el) => el && !el.classList.contains('hidden');
 if (isOpen(ui?.elements?.settingsModal)) { ui.closeSettingsModal(); return true; }
 if (isOpen(ui?.elements?.helpModal)) { ui.closeHelpModal(); return true; }
 if (isOpen(ui?.elements?.infoPanel)) { ui.closeInfoPanel(); return true; }
 return false;
 }

 _focusShortcutObject(object) {
 const info = this.solarSystemModule.getObjectInfo(object);
 this.uiManager.updateInfoPanel(info, object);
 this.solarSystemModule.focusOnObject(object, this.sceneManager.camera, this.sceneManager.controls);
 if (this.sceneManager.renderer.xr.isPresenting) {
 this.sceneManager.teleportVRToObject(object);
 this.sceneManager.vrLastObjectInfo = info;
 this.sceneManager._showVRInfoOverlay();
 this.sceneManager.requestVRMenuRefresh();
 }
 }

 setupKeyboardShortcuts() {
 document.addEventListener('keydown', (e) => {
 if (e.key === 'Escape' && focusTrap.topContainer && !e.ctrlKey && !e.metaKey && !e.altKey) {
 if (this._closeTopmostOverlay()) e.preventDefault();
 return;
 }
 if (this._shouldIgnoreShortcut(e)) return;
 
 switch(e.key.toLowerCase()) {
 case 'h':
 document.getElementById(UI_ELEMENTS.HELP_BUTTON)?.click();
 break;
 case 'n':
 this.jumpToNow();
 break;
 case 'r':
 document.getElementById(UI_ELEMENTS.RESET_VIEW)?.click();
 break;
 case 'o':
 document.getElementById(UI_ELEMENTS.ORBITS_BUTTON)?.click();
 break;
 case 'c':
 document.getElementById(UI_ELEMENTS.CONSTELLATIONS_BUTTON)?.click();
 break;
 case 'd':
 document.getElementById(UI_ELEMENTS.LABELS_BUTTON)?.click();
 break;
 case 'b':
 document.getElementById(UI_ELEMENTS.BLOOM_BUTTON)?.click();
 break;
 case 's':
 document.getElementById(UI_ELEMENTS.SCALE_BUTTON)?.click();
 break;
 case 'f': {
 const fpsCounter = document.getElementById(UI_ELEMENTS.FPS_COUNTER);
 if (fpsCounter) fpsCounter.classList.toggle('hidden');
 break;
 }
 case 'l':
 // Toggle VR laser pointers via the dedicated helper (no getObjectByName in hot path)
 if (this.sceneManager?.renderer?.xr?.isPresenting) {
 this.sceneManager._setLasersVisible(!this.sceneManager.lasersVisible);
 }
 break;
 case '+':
 case '=': {
 // Increase speed (slider 0-100)
 const speedSliderUp = document.getElementById(UI_ELEMENTS.SPEED_SLIDER);
 if (speedSliderUp) {
 speedSliderUp.value = Math.min(100, parseFloat(speedSliderUp.value) + 5);
 speedSliderUp.dispatchEvent(new Event('input'));
 audioManager.playSpeedTick();
 }
 break;
 }
 case '-':
 case '_': {
 // Decrease speed (slider 0-100)
 const speedSliderDown = document.getElementById(UI_ELEMENTS.SPEED_SLIDER);
 if (speedSliderDown) {
 speedSliderDown.value = Math.max(0, parseFloat(speedSliderDown.value) - 5);
 speedSliderDown.dispatchEvent(new Event('input'));
 audioManager.playSpeedTick();
 }
 break;
 }
 case '[': {
 // Step Time Machine back 1 month
 const ssmBack = this.solarSystemModule;
 if (ssmBack) {
 const d = jdToDate(ssmBack.simulatedJD);
 shiftUTCMonth(d, -1);
 ssmBack.seekToDate(d);
 this.updateSimulationDate(true);
 audioManager.playSpeedTick();
 }
 break;
 }
 case ']': {
 // Step Time Machine forward 1 month
 const ssmFwd = this.solarSystemModule;
 if (ssmFwd) {
 const d = jdToDate(ssmFwd.simulatedJD);
 shiftUTCMonth(d, 1);
 ssmFwd.seekToDate(d);
 this.updateSimulationDate(true);
 audioManager.playSpeedTick();
 }
 break;
 }
 case 'escape':
 this._closeTopmostOverlay();
 break;
 case ',':
 // Comma = open Settings (matches tooltip hint)
 document.getElementById(UI_ELEMENTS.SETTINGS_BUTTON)?.click();
 break;
 case ' ': {
 // SPACE = Toggle between paused and the current mode's midpoint speed.
 e.preventDefault();
 const spaceSpeedSlider = document.getElementById(UI_ELEMENTS.SPEED_SLIDER);
 if (spaceSpeedSlider) {
 spaceSpeedSlider.value = this.timeSpeed === 0 ? '50' : '0';
 spaceSpeedSlider.dispatchEvent(new Event('input'));
 audioManager.playClick();
 }
 break;
 }
 case 'i':
 // Find and focus on ISS
 if (this.solarSystemModule?.satellites) {
 const iss = this.solarSystemModule.satellites.find(s => 
 s.userData.name && s.userData.name.includes('ISS'));
 if (iss) {
 this._focusShortcutObject(iss);
 }
 }
 break;
 case 'v':
 // Cycle through Voyager probes
 if (this.solarSystemModule?.spacecraft) {
 const voyagers = this.solarSystemModule.spacecraft.filter(s =>
 s.userData.name && s.userData.name.includes('Voyager'));
 if (voyagers.length > 0) {
 this._voyagerIndex = (this._voyagerIndex + 1) % voyagers.length;
 this._focusShortcutObject(voyagers[this._voyagerIndex]);
 }
 }
 break;
 case 'p':
 // Cycle through deep space probes
 if (this.solarSystemModule?.spacecraft) {
 const probes = this.solarSystemModule.spacecraft.filter(s => s.userData.type === 'probe');
 if (probes.length > 0) {
 this._probeIndex = (this._probeIndex + 1) % probes.length;
 this._focusShortcutObject(probes[this._probeIndex]);
 }
 }
 break;
 }
 });
 }
 
 setupFPSCounter() {
 this._fpsFrameCount = 0;
 this._fpsLastTime = performance.now();
 this._fpsValueEl = document.getElementById('fps-value');
 this._fpsCounterEl = document.getElementById('fps-counter');
 if (DEBUG.PERFORMANCE && this._fpsCounterEl) {
 this._fpsCounterEl.classList.remove('hidden');
 }
 }

 updateFPSCounter() {
 this._fpsFrameCount++;
 const currentTime = performance.now();

 if (currentTime >= this._fpsLastTime + 1000) {
 const fps = Math.round((this._fpsFrameCount * 1000) / (currentTime - this._fpsLastTime));
 if (this._fpsValueEl) {
 this._fpsValueEl.textContent = fps;
 }

 // Update color based on FPS
 if (this._fpsCounterEl) {
 this._fpsCounterEl.classList.remove('good', 'warning', 'bad');
 if (fps >= 55) {
 this._fpsCounterEl.classList.add('good');
 } else if (fps >= 30) {
 this._fpsCounterEl.classList.add('warning');
 } else {
 this._fpsCounterEl.classList.add('bad');
 }
 }

 this._fpsFrameCount = 0;
 this._fpsLastTime = currentTime;
 }
 }
 
 // ===========================
 // UX IMPROVEMENTS v2.3
 // ===========================
 
 preSelectEarth() {
 // Honour explicit PWA shortcut / URL query target (?planet=mars, ?planet=earth, etc.)
 const urlPlanet = new URLSearchParams(window.location.search).get('planet');
 const requestedTargetKey = (window.startupPlanet || urlPlanet || '').trim().toLowerCase();
 if (requestedTargetKey && this.solarSystemModule) {
 const targetObject = this.findObjectByNavigationValue(requestedTargetKey);
 if (targetObject) {
 const info = this.solarSystemModule.getObjectInfo(targetObject);
 this.uiManager.updateInfoPanel(info, targetObject);
 this.solarSystemModule.focusOnObject(targetObject, this.sceneManager.camera, this.sceneManager.controls);
 safeSetItem('space_voyage_visited', 'true');
 return;
 }
 }

 // Pre-select Earth on first visit to show users what to expect
 const isFirstVisit = !safeGetItem('space_voyage_visited');
 
 if (isFirstVisit && this.solarSystemModule?.planets?.earth) {
 // Small delay to ensure everything is rendered
 setTimeout(() => {
 // Skip if user already interacted with something
 if (this.solarSystemModule.focusedObject) return;
 const earth = this.solarSystemModule.planets.earth;
 const info = this.solarSystemModule.getObjectInfo(earth);
 this.uiManager.updateInfoPanel(info, earth);
 this.solarSystemModule.focusOnObject(earth, this.sceneManager.camera, this.sceneManager.controls);
 safeSetItem('space_voyage_visited', 'true');
 }, 500);
 }
 }
 
 setupRandomDiscovery() {
 const randomBtn = document.getElementById('random-discovery');
 if (!randomBtn || !this.solarSystemModule) return;
 
 // Curated list of interesting objects for discovery
 const discoveryObjects = [
 'sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn',
 'uranus', 'neptune', 'pluto', 'io', 'europa', 'titan', 'enceladus',
 'mimas', 'rhea', 'iapetus', 'triton', 'titania', 'miranda', 'ariel',
 'umbriel', 'oberon', 'ganymede', 'callisto', 'ceres', 'eris', 'haumea',
 'halley', 'orion-nebula', 'andromeda-galaxy', 'proxima-b', 'jwst', 'iss',
 'constellation-orion'
 ];
 
 randomBtn.addEventListener('click', () => {
 // Play whoosh sound for discovery
 audioManager.playWhoosh();

 // Pick a random object
 const randomValue = discoveryObjects[Math.floor(Math.random() * discoveryObjects.length)];
 const targetObject = this.findObjectByNavigationValue(randomValue);
 
 if (targetObject) {
 // Add a fun spin animation before focusing
 randomBtn.classList.add('spinning');
 setTimeout(() => randomBtn.classList.remove('spinning'), 500);
 
 const info = this.solarSystemModule.getObjectInfo(targetObject);
 this.uiManager.updateInfoPanel(info, targetObject);
 this.solarSystemModule.focusOnObject(targetObject, this.sceneManager.camera, this.sceneManager.controls);

 // Play discovery fanfare after a slight delay
 setTimeout(() => audioManager.playDiscovery(), 300);
 }
 });
 }

 setupNavigationSearch() {
 const searchInput = document.getElementById('nav-search');
 const dropdown = document.getElementById('object-dropdown');
 
 if (!searchInput || !dropdown) return;
 
 // Preserve original nodes for restoring the complete grouped dropdown.
 const originalNodes = Array.from(dropdown.children).map((child) => child.cloneNode(true));

 // Translated option data — built lazily on the first keystroke so that
 // window.applyTranslations() has already run by then. Invalidated on restore.
 let _cachedOptions = null;
 const getOptions = () => {
 if (!_cachedOptions) {
 _cachedOptions = Array.from(dropdown.querySelectorAll('option'))
 .filter(o => o.value)
 .map(o => ({ value: o.value, text: o.textContent }));
 }
 return _cachedOptions;
 };

 const restoreDropdown = () => {
 dropdown.replaceChildren(...originalNodes.map((child) => child.cloneNode(true)));
 dropdown.querySelectorAll('[data-i18n]').forEach((element) => {
 const key = element.getAttribute('data-i18n');
 const translation = t(key);
 if (element.tagName === 'OPTGROUP') {
 element.setAttribute('label', translation);
 } else {
 element.textContent = translation;
 }
 });
 _cachedOptions = null; // invalidate so next filter re-reads translated text
 };

 // The main navigation change listener resets dropdown.value to the placeholder.
 // Capture the selected value first so the search cleanup listener can still
 // restore the full grouped dropdown after filtered navigation.
 dropdown.addEventListener('change', () => {
 dropdown.dataset.pendingSearchValue = dropdown.value;
 }, true);

 searchInput.addEventListener('keydown', (e) => {
 if (e.key === 'Escape' && searchInput.value) {
 e.preventDefault();
 e.stopPropagation();
 searchInput.value = '';
 restoreDropdown();
 return;
 }

 if (e.key === 'Enter' && searchInput.value) {
 const firstResult = Array.from(dropdown.options).find(option => option.value);
 e.preventDefault();
 if (firstResult) {
 dropdown.value = firstResult.value;
 dropdown.dispatchEvent(new Event('change', { bubbles: true }));
 }
 }
 });
 
 searchInput.addEventListener('input', (e) => {
 const query = e.target.value.toLowerCase().trim();

 if (!query) {
 restoreDropdown();
 return;
 }

 // Filter against cached translated text — no full DOM rebuild per keystroke.
 const matches = getOptions().filter(o =>
 o.text.toLowerCase().includes(query) ||
 o.value.toLowerCase().includes(query)
 );
 
 // Rebuild dropdown with matches (no optgroups during search).
 const placeholder = document.createElement('option');
 placeholder.value = '';
 placeholder.textContent = matches.length > 0
 ? (matches.length === 1 ? t('searchResults') : t('searchResultsPlural')).replace('{n}', matches.length)
 : t('searchNoResults');
 dropdown.replaceChildren(placeholder);
 
 matches.forEach(({ value, text }) => {
 const opt = document.createElement('option');
 opt.value = value;
 opt.textContent = text;
 dropdown.appendChild(opt);
 });

 });
 
 // Clear search when dropdown is used
 dropdown.addEventListener('change', () => {
 const selectedValue = dropdown.value || dropdown.dataset.pendingSearchValue;
 delete dropdown.dataset.pendingSearchValue;
 if (selectedValue && searchInput.value) {
 searchInput.value = '';
 restoreDropdown();
 }
 });
 }
 
 setupMobileGestureHints() {
 // Only show on touch devices
 const isTouchDevice = navigator.maxTouchPoints > 0;
 const hasSeenHints = safeGetItem('space_voyage_gesture_hints_seen');
 
 if (!isTouchDevice || hasSeenHints) return;

 // Showing them behind the tutorial would mark them seen before anyone reads them.
 if (document.documentElement.dataset.onboarding === 'pending') {
  window.addEventListener('onboarding-closed', () => this.setupMobileGestureHints(), { once: true });
  return;
 }
 
 const hints = document.getElementById('gesture-hints');
 if (!hints) return;
 
 // Show hints after a delay
 const showTimer = setTimeout(() => {
 hints.classList.remove('hidden');
 
 // Auto-hide after 5 seconds
 setTimeout(() => {
 hints.classList.add('hidden');
 safeSetItem('space_voyage_gesture_hints_seen', 'true');
 }, 5000);
 }, 2000);

 // Hide immediately on any touch
 document.addEventListener('touchstart', () => {
 clearTimeout(showTimer);
 hints.classList.add('hidden');
 safeSetItem('space_voyage_gesture_hints_seen', 'true');
 }, { once: true, passive: true });
 }
 
 setupSpaceFacts() {
 const factText = document.getElementById('fact-text');
 if (!factText) return;

 // t() late-binds to the fully-initialised translation function so facts match the active language
 const spaceFacts = [
 t('funFactSun'),
 t('funFactMercury'),
 t('funFactVenus'),
 t('funFactEarth'),
 t('funFactMoon'),
 t('funFactMars'),
 t('funFactJupiter'),
 t('funFactSaturn'),
 t('funFactUranus'),
 t('funFactNeptune'),
 t('funFactPluto'),
 t('funFactVoyager1'),
 t('funFactCassini'),
 t('funFactJWST'),
 t('funFactISS')
 ];
 
 let factIndex = Math.floor(Math.random() * spaceFacts.length);
 // Set first fact immediately (don't wait 4s for first cycle)
 factText.textContent = spaceFacts[factIndex];

 // Rotate facts every 4 seconds during loading, picking randomly
 const factInterval = setInterval(() => {
 let nextIndex;
 do { nextIndex = Math.floor(Math.random() * spaceFacts.length); }
 while (nextIndex === factIndex && spaceFacts.length > 1);
 factIndex = nextIndex;
 factText.style.opacity = '0';
 setTimeout(() => {
 factText.textContent = spaceFacts[factIndex];
 factText.style.opacity = '1';
 }, 200);
 }, 4000);
 
 // Stop rotating when loading is done
 const loadingElement = document.getElementById('loading');
 if (loadingElement) {
 const observer = new MutationObserver((mutations) => {
 mutations.forEach((mutation) => {
 if (mutation.target.classList.contains('hidden')) {
 clearInterval(factInterval);
 observer.disconnect();
 }
 });
 });
 observer.observe(loadingElement, { attributes: true, attributeFilter: ['class'] });
 }
 }

 setupSpacecraftModelSetting() {
 const selector = document.getElementById('spacecraft-model-mode');
 if (!selector) return;
 selector.value = this.solarSystemModule.spacecraftModelMode;
 selector.addEventListener('change', () => {
 this.solarSystemModule.setSpacecraftModelMode(selector.value);
 });
 }

 setupStarMapSetting() {
 const toggle = document.getElementById('star-map-toggle');
 if (!toggle) return;
 toggle.checked = this.solarSystemModule.starMapEnabled;
 toggle.addEventListener('change', () => this.setStarMap(toggle.checked));
 // Report a failed startup load the same way as an interactive one.
 if (toggle.checked) this.setStarMap(true);
 }

 // Shared by the settings dialog and the VR menu.
 async setStarMap(enabled) {
 const toggle = document.getElementById('star-map-toggle');
 const status = document.getElementById('star-map-status');
 const showStatus = key => {
 if (!status) return;
 if (key) status.dataset.i18n = key;
 else delete status.dataset.i18n;
 status.textContent = key ? t(key) : '';
 };
 if (toggle) toggle.checked = enabled;
 showStatus(enabled ? 'starMapLoading' : null);
 const result = await this.solarSystemModule.setStarMapEnabled(enabled);
 if (result === 'failed') {
 await this.solarSystemModule.setStarMapEnabled(false);
 if (toggle) toggle.checked = false;
 showStatus('starMapFailed');
 } else {
 showStatus(null);
 }
 this.sceneManager?.requestVRMenuRefresh();
 return result;
 }

 setupSoundToggle() {
 const soundToggle = document.getElementById('sound-toggle');
 if (!soundToggle) return;

 // Load saved preference
 const soundEnabled = safeGetItem('space_voyage_sound') !== 'false';
 audioManager.enabled = soundEnabled;
 soundToggle.checked = soundEnabled;

 const updateLabel = () => {
 const label = soundToggle.closest('.settings-toggle')?.querySelector('.settings-toggle-label');
 if (label) label.textContent = audioManager.enabled ? t('toggleSoundOn') : t('toggleSoundOff');
 };
 updateLabel();

 soundToggle.addEventListener('change', () => {
 audioManager.enabled = soundToggle.checked;
 safeSetItem('space_voyage_sound', audioManager.enabled);
 updateLabel();
 if (audioManager.enabled) audioManager.playClick();
 });
 }

 syncLocalizedControlStates() {
 this._updateOrbitButton(this.solarSystemModule?.orbitMode || 'all');
 const speedLabel = document.getElementById('time-speed-label');
 const speedSlider = document.getElementById('time-speed');
 if (speedLabel && this.uiManager) {
 const label = this.uiManager.formatSpeed(this.timeSpeed);
 speedLabel.textContent = label;
 speedSlider?.setAttribute('aria-valuetext', label);
 }

 const labelsButton = document.getElementById(UI_ELEMENTS.LABELS_BUTTON);
 if (labelsButton && this.sceneManager) {
 const labelsVisible = this.sceneManager.labelsVisible;
 labelsButton.classList.toggle('toggle-on', labelsVisible);
 labelsButton.setAttribute('aria-pressed', labelsVisible.toString());
 const btnText = labelsButton.querySelector('.btn-text');
 if (btnText) {
 btnText.textContent = labelsVisible ? t('toggleLabelsOn') : t('toggleLabels');
 }
 }

 const scaleMode = this.getCurrentScaleMode();
 const scaleButton = document.getElementById(UI_ELEMENTS.SCALE_BUTTON);
 if (scaleButton) {
 const scientificMode = scaleMode === 'scientific';
 scaleButton.classList.toggle('active', scientificMode);
 scaleButton.setAttribute('aria-pressed', scientificMode.toString());
 const btnText = scaleButton.querySelector('.btn-text');
 if (btnText) {
 btnText.textContent = this.getScaleModeLabel(scaleMode);
 }
 }

 const soundToggle = document.getElementById('sound-toggle');
 if (soundToggle) {
 const label = soundToggle.closest('.settings-toggle')?.querySelector('.settings-toggle-label');
 if (label) label.textContent = audioManager.enabled ? t('toggleSoundOn') : t('toggleSoundOff');
 }
 }

 /**
  * Add click sounds to footer buttons
  */
 setupButtonSounds() {
 // Add click sounds to all footer buttons (except random-discovery which has its own)
 const footerButtons = document.querySelectorAll('#main-footer button:not(#random-discovery)');

 footerButtons.forEach(btn => {
 btn.addEventListener('click', () => {
 audioManager.playClick();
 });
 });

 // Add sound to navigation dropdown
 const dropdown = document.getElementById('object-dropdown');
 if (dropdown) {
 dropdown.addEventListener('change', () => {
 if (dropdown.value) {
 audioManager.playSelect();
 }
 });
 }

 // Initialize audio context on first user interaction (covers mouse, touch and keyboard)
 document.addEventListener('pointerdown', () => audioManager.init(), { once: true });
 document.addEventListener('keydown', () => audioManager.init(), { once: true });
 }
}

// Start the application when DOM is ready
if (document.readyState === 'loading') {
 document.addEventListener('DOMContentLoaded', () => new App());
} else {
 new App();
}

