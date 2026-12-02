// ===========================
// SCENE MANAGER MODULE
// ===========================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { CONFIG, DEBUG, IS_MOBILE, IS_LOW_POWER, MAX_SIMULATION_SPEED } from './utils.js';
import { safeSetItem } from './storage.js';

// Properties that MeshBasicMaterial does NOT support as uniforms.
// If any are truthy on a MeshBasicMaterial, Three.js refreshUniformsCommon crashes.
const BASIC_MAT_BANNED_PROPS = ['emissive','emissiveMap','normalMap','bumpMap','displacementMap'];

const VR_TARGET_KEYS = {
 sun:'sun', mercury:'mercury', venus:'venus', earth:'earth', mars:'mars',
 jupiter:'jupiter', saturn:'saturn', uranus:'uranus', neptune:'neptune',
 moon:'moon', phobos:'phobos', deimos:'deimos', io:'io', europa:'europa',
 ganymede:'ganymede', callisto:'callisto', titan:'titan', enceladus:'enceladus',
 rhea:'rhea', titania:'titania', miranda:'miranda', triton:'triton', charon:'charon',
 pluto:'pluto', ceres:'ceres', haumea:'haumea', makemake:'makemake', eris:'eris',
 orcus:'orcus', quaoar:'quaoar', gonggong:'gonggong', sedna:'sedna',
 halley:'halley', 'hale-bopp':'haleBopp', hyakutake:'hyakutake', lovejoy:'lovejoy',
 encke:'encke', 'swift-tuttle':'swiftTuttle', iss:'iss', hubble:'hubble',
 jwst:'jwst', 'voyager-1':'voyager1', 'voyager-2':'voyager2',
 'new-horizons':'newHorizons', juno:'juno', cassini:'cassini',
 'pioneer-10':'pioneer10', 'pioneer-11':'pioneer11', 'gps-navstar':'gpsNavstar',
 'orion-nebula':'orionNebula', 'crab-nebula':'crabNebula', 'ring-nebula':'ringNebula',
 'andromeda-galaxy':'andromedaGalaxy', 'whirlpool-galaxy':'whirlpoolGalaxy',
 'sombrero-galaxy':'sombreroGalaxy', 'alpha-centauri':'alphaCentauri',
 'proxima-centauri':'proximaCentauri',
 'constellation-orion':'orion', 'constellation-orions-belt':'orionsBelt',
 'constellation-ursa-major':'ursaMajor', 'constellation-big-dipper':'bigDipper',
 'constellation-little-dipper':'littleDipper', 'constellation-southern-cross':'southernCross',
 'constellation-cassiopeia':'cassiopeia', 'constellation-cygnus':'cygnus',
 'constellation-lyra':'lyra', 'constellation-andromeda':'andromeda',
 'constellation-perseus':'perseus', 'constellation-canis-major':'canisMajor',
 'constellation-aquila':'aquila', 'constellation-pegasus':'pegasus',
 'constellation-aries':'aries', 'constellation-taurus':'taurus',
 'constellation-gemini':'gemini', 'constellation-cancer':'cancer',
 'constellation-leo':'leo', 'constellation-virgo':'virgo',
 'constellation-libra':'libra', 'constellation-scorpius':'scorpius',
 'constellation-sagittarius':'sagittarius', 'constellation-capricornus':'capricornus',
 'constellation-aquarius':'aquarius', 'constellation-pisces':'pisces'
};

export class SceneManager {
 constructor() {
 this.scene = new THREE.Scene();
 this.camera = new THREE.PerspectiveCamera(
 CONFIG.CAMERA.fov,
 window.innerWidth / window.innerHeight,
 CONFIG.CAMERA.near,
 CONFIG.CAMERA.far
 );
 this.renderer = null;
 this.controls = null;
 this.raycaster = new THREE.Raycaster();
 this.raycaster.layers.enable(1);
 this.lights = {};
 this.resizeTimeout = null;
 this.labelsVisible = false; // Initialize labels as hidden
 
 // Track previous button states for VR controllers to detect press (not hold)
 this.previousButtonStates = [{}, {}];
 
 // Grab-to-rotate state
 this.grabRotateState = {
 active: false,
 controllerIndex: -1,
 startPosition: new THREE.Vector3(),
 startDollyRotation: new THREE.Euler(),
 lastPosition: new THREE.Vector3()
 };
 this.panState = {
 active: false,
 controllerIndex: -1,
 lastPosition: new THREE.Vector3()
 };
 this._vrHandGestures = [0, 1].map((controllerIndex) => ({
 active: false,
 controllerIndex,
 moved: false,
 startPosition: new THREE.Vector3(),
 lastPosition: new THREE.Vector3(),
 startRotation: new THREE.Quaternion(),
 lastRotation: new THREE.Quaternion(),
 target: null
 }));
 this._vrTwoHandGesture = {
 active: false,
 lastMidpoint: new THREE.Vector3(),
 lastLine: new THREE.Vector3(),
 lastDistance: 0,
 target: null
 };
 this.handSpaces = [];
 this.handModels = [];
 this._vrHandJointGeometry = null;
 this._vrHandBoneGeometry = null;
 this._vrHandMaterial = null;
 
 // Pre-allocate reusable objects for VR hot paths (avoid per-frame allocations)
 this._vrRaycaster = new THREE.Raycaster();
 this._vrTempMatrix = new THREE.Matrix4();
 this._vrCameraForward = new THREE.Vector3();
 this._vrCameraRight = new THREE.Vector3();
 this._vrViewForward = new THREE.Vector3();
 this._vrViewRight = new THREE.Vector3();
 this._vrViewUp = new THREE.Vector3();
 this._vrViewQuaternion = new THREE.Quaternion();
 this._vrUpVector = new THREE.Vector3(0, 1, 0);
 this._vrTempPosition = new THREE.Vector3();
 this._vrGrabDelta = new THREE.Vector3(); // For grab-to-rotate delta calc
 this._vrPanWorldDelta = new THREE.Vector3();
 this._vrPitchAxis = new THREE.Vector3(1, 0, 0);
 this._vrPitchEuler = new THREE.Euler(0, 0, 0, 'YXZ');
 this._vrHandDelta = new THREE.Vector3();
 this._vrHandMidpoint = new THREE.Vector3();
 this._vrHandLine = new THREE.Vector3();
 this._vrHandLineWorld = new THREE.Vector3();
 this._vrHandRotationDelta = new THREE.Quaternion();
 this._vrHandInverseRotation = new THREE.Quaternion();
 this._vrHandEuler = new THREE.Euler(0, 0, 0, 'YXZ');
 this._vrHandRotationInput = { x: 0, y: 0 };
 this._vrHandBoneStart = new THREE.Vector3();
 this._vrHandBoneEnd = new THREE.Vector3();
 this._vrHandBoneDelta = new THREE.Vector3();
 this._vrHandBoneMidpoint = new THREE.Vector3();
 this._vrHandBoneAxis = new THREE.Vector3(0, 1, 0);
 this._vrHandPalmAcross = new THREE.Vector3();
 this._vrHandPalmAlong = new THREE.Vector3();
 this._vrHandPalmNormal = new THREE.Vector3();
 this._vrHandPalmBasis = new THREE.Matrix4();
 this._vrHandPalmPosition = new THREE.Vector3();
 this._vrHandPivotPosition = new THREE.Vector3();
 this._vrHandPivotOffset = new THREE.Vector3();
 this._vrMoveScratch = new THREE.Vector3(); // For zero-alloc movement additions
 this._vrTurnQuat = new THREE.Quaternion(); // For zero-alloc quaternion turning
 this._vrBillboardPos = new THREE.Vector3(); // For _billboardVRPanel (hot during panel drag)
 this._vrForwardScratch = new THREE.Vector3(); // For _positionMenuAtEyeLevel / _showVRInfoOverlay
 this._vrRightScratch = new THREE.Vector3(); // For _showVRInfoOverlay right-side offset
 this._vrTargetPos = new THREE.Vector3(); // For zoomToObject / teleportVRToObject
 this._vrDirScratch = new THREE.Vector3(); // For zoomToObject / teleportVRToObject
 this._vrPosScratch = new THREE.Vector3(); // For zoomToObject / teleportVRToObject
 this._vrTrackedObjectPosition = new THREE.Vector3();
 this._vrTrackedObjectLastPosition = new THREE.Vector3();
 this._vrTrackingDelta = new THREE.Vector3();
 this._vrTrackedObject = null;
 this._vrNearCheckPos = new THREE.Vector3(); // For dynamic VR near-plane adjustment
 this._vrLaserFrame = 0; // For throttling expensive laser raycasts
 this._vrIntersections = []; // Reused raycast results buffer (avoids per-frame array alloc)
 this._vrPickTargets = []; // Reused filtered raycast targets for large pick lists
 this._vrReticle = null; // Teleport aim reticle — created in setupVR, positioned in updateLaserPointers
 this._vrReticleCameraPosition = new THREE.Vector3();
 this._vrWarpEffect = null; // Warp streak LineSegments — created lazily on first warp activate
 this._vrWarpPositions = null; // Pre-allocated Float32Array for warp streaks
 this._vrWarpTravel = new THREE.Vector3(); // Net dolly translation this frame (world-space)
 this._vrWarpLocalDir = new THREE.Vector3(); // Travel direction converted into dolly-local space
 this._vrWarpQuat = new THREE.Quaternion(); // Reused orientation for warp effect alignment
 this._vrWarpInverseQuat = new THREE.Quaternion(); // Reused inverse dolly rotation for warp alignment
 this._vrBothTriggerFrames = 0; // Count consecutive frames both triggers are held (debounce warp)
 // Radial quick-nav wheel
 this._vrRadialCanvas = null; // 512×512 canvas for the wheel
 this._vrRadialCtx = null;
 this._vrRadialPanel = null; // THREE.Mesh — child of left controller
 this._vrRadialHot = -1; // Currently highlighted sector index (-1 = none)
 this._vrRadialPressFrames = 0; // How many frames left thumbstick has been held
 this._vrRadialVisible = false;
 this._vrRadialPressElapsed = 0; // Time-based hold duration
 this._vrMovementLastTime = null;

 // Post-processing composer (desktop only)
 this.composer = null;
 this.bloomPass = null;

 // Adaptive pixel ratio runtime state
 this._adaptivePixelRatio = Math.min(window.devicePixelRatio, CONFIG.RENDERER.maxPixelRatio);
 this._adaptiveFpsFrameCount = 0;
 this._adaptiveFpsSampleStart = performance.now();
 this._pendingDprChange = null; // DPR resize is applied at frame START, not frame END, to avoid blank-frame flash

 // Panel drag state — right grip moves the open menu panel
 this.vrPanelDrag = { active: false, controllerIndex: -1 };
 this._vrPanelDragOffset = new THREE.Vector3();

 // Saved desktop camera state for restore after XR session ends
 this._preVRCameraPosition = null;
 this._preVRCameraQuaternion = null;
 this._preVRControlsTarget = null;

 // VR menu dirty flag (replaces the old setTimeout debounce
 // to avoid closure/timer allocations on every rapid input event)
 this._vrMenuDirty = false;
 this._vrMenuLang = null;

 this.init();
 }

 init() {
 try {
 this.setupRenderer();
 this.setupCamera();
 this.setupControls();
 this.setupLighting();
 this.setupXR();
 this.setupEventListeners();
 this.setupPostProcessing();

 // Desktop VR emulation: apply VR camera position so you can see
 // exactly what the headset sees, without needing a headset.
 if (DEBUG.EMULATE_VR) {
 this.applyVREmulation();
 }
 } catch (error) {
 if (DEBUG && DEBUG.enabled) console.error('Error initializing scene:', error);
 this.showError('Failed to initialize 3D scene. Please refresh the page.');
 }
 }

 setupRenderer() {
 this.renderer = new THREE.WebGLRenderer(CONFIG.RENDERER);
 this.renderer.setSize(window.innerWidth, window.innerHeight);
 this.renderer.setPixelRatio(this._adaptivePixelRatio);
 this.renderer.xr.enabled = true;
 // Three.js defaults to maximum foveation, exposing a sharp central rectangle on Quest.
 this.renderer.xr.setFoveation(0);
 this.renderer.shadowMap.enabled = CONFIG.QUALITY.shadows;
 this.renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoftShadowMap deprecated in Three.js r167
 this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
 this.renderer.toneMappingExposure = 1.35; // Slightly higher to compensate for darker ambient lights
 // Suppress harmless WebGL shader VALIDATE_STATUS warnings via the official API.
 // Previously this was done via a console.warn monkey-patch which was a global side-effect.
 this.renderer.debug.checkShaderErrors = false;
 
 // Performance optimizations
 this.renderer.sortObjects = true; // Required for correct transparent blending
 this.renderer.outputColorSpace = THREE.SRGBColorSpace;
 
 // Add WebGL context loss/restore handlers
 this.renderer.domElement.addEventListener('webglcontextlost', (event) => {
 event.preventDefault();
 if (DEBUG && DEBUG.enabled) console.warn('[WebGL] Context lost - attempting recovery...');
 // Three.js setAnimationLoop handles this internally
 }, false);
 
 this.renderer.domElement.addEventListener('webglcontextrestored', () => {
 if (DEBUG && DEBUG.enabled) console.log('[WebGL] Context restored');
 // Three.js setAnimationLoop will automatically restart
 }, false);
 
 const container = document.getElementById('canvas-container');
 if (container) {
 // Ensure canvas has proper styling
 this.renderer.domElement.style.display = 'block';
 this.renderer.domElement.style.width = '100%';
 this.renderer.domElement.style.height = '100%';
 
 container.appendChild(this.renderer.domElement);
 if (DEBUG && DEBUG.enabled) {
 console.log(`[Scene] Canvas ${this.renderer.domElement.width}×${this.renderer.domElement.height} → #${container.id}, colorSpace=${this.renderer.outputColorSpace}`);
 }
 } else {
 throw new Error('Canvas container not found');
 }
 
 // VR UI state
 this.vrStatusMessage = ' Use Laser to Click Buttons';
 this.vrFlashAction = null;
 this.vrFlashTimeout = null;
 this.vrMenuTitle = ' Space Voyage VR';
 this.vrQuickNavMap = new Map();
 }

 setupCamera() {
 const { x, y, z } = CONFIG.CAMERA.startPos;
 this.camera.position.set(x, y, z);
 }

 setupControls() {
 this.controls = new OrbitControls(this.camera, this.renderer.domElement);
 this.controls.enableDamping = true;
 this.controls.dampingFactor = CONFIG.CONTROLS.dampingFactor;
 this.controls.minDistance = CONFIG.CONTROLS.minDistance;
 this.controls.maxDistance = CONFIG.CONTROLS.maxDistance;
 this.controls.enablePan = CONFIG.CONTROLS.enablePan;
 this.controls.zoomSpeed = CONFIG.CONTROLS.zoomSpeed;
 this.controls.rotateSpeed = 0.5;
 this.controls.update();
 
 // Track the last wheel timestamp so we can distinguish a zoom-only
 // interaction from a drag/pan — wheel zoom should keep auto-orbit running.
 this._lastWheelTime = 0;
 // Capture phase fires before OrbitControls' bubble-phase wheel handler, so
 // zoomSpeed is updated before OrbitControls reads it for the current tick.
 // Logarithmic adaptive factor: full speed at <=100 units, ~0.43x at 44000 units,
 // preventing the imprecise "too fast" feeling when zooming back from the Milky Way.
 this.renderer.domElement.addEventListener('wheel', () => {
 this._lastWheelTime = performance.now();
 const dist = this.camera.position.distanceTo(this.controls.target);
 const base = Math.max(dist, 100);
 const logFactor = Math.log10(100) / Math.log10(base);
 this.controls.zoomSpeed = CONFIG.CONTROLS.zoomSpeed * Math.max(0.2, logFactor);
 }, { capture: true, passive: true });

 // Add event listeners to detect user interaction with controls
 // Note: Do not toggle follow/co-rotate modes on controls input here.
 // SolarSystemModule owns tracking policy based on focused object type.
 this.controls.addEventListener('start', () => {
 const mod = window.app?.solarSystemModule;
 if (mod) {
 // If the OrbitControls 'start' fired within 50 ms of a wheel event it's
 // a scroll-zoom. Notify via onControlsZoom so auto-orbit is preserved.
 // Otherwise it's a drag or pan — let onControlsInteractionStart stop it.
 const isWheelZoom = (performance.now() - this._lastWheelTime) < 50;
 if (isWheelZoom) {
 if (typeof mod.onControlsZoom === 'function') mod.onControlsZoom();
 } else if (typeof mod.onControlsInteractionStart === 'function') {
 mod.onControlsInteractionStart();
 }
 }
 if (DEBUG && DEBUG.enabled) console.log('[Controls] User interaction started');
 });
 }

 setupEventListeners() {
 this._onWindowResize = () => {
 clearTimeout(this.resizeTimeout);
 this.resizeTimeout = setTimeout(() => this.onResize(), 150);
 };
 window.addEventListener('resize', this._onWindowResize, { passive: true });
 }

 setupLighting() {
 // Set scene background to dark space color
 this.scene.background = new THREE.Color(0x000011);
 
 // Ambient light - subtle fill so dark sides retain detail.
 // SolarSystemModule.createSun() adds its own ambient (0x202030, 0.08) on top.
 this.lights.ambient = new THREE.AmbientLight(0x111122, 0.12);
 this.scene.add(this.lights.ambient);

 // Hemisphere light - extremely subtle sky/ground tint
 this.lights.hemisphere = new THREE.HemisphereLight(0x223344, 0x080811, 0.04);
 this.scene.add(this.lights.hemisphere);

 // No camera-attached fill light — it creates a visible specular
 // hotspot on whatever surface the user is looking at directly.
 // The Sun PointLight + ambient provide sufficient illumination.
 this.scene.add(this.camera);
 
 if (DEBUG && DEBUG.enabled) {
 console.log('[Lighting] Scene lighting configured: low ambient fill + sun PointLight in SolarSystemModule');
 }
 }

 setupPostProcessing() {
 // Post-processing is desktop-only for performance.
 // During WebXR presentation, fall back to direct renderer.render() —
 // the XR compositor doesn't support EffectComposer render targets.
 this.bloomEnabled = true; // toggled via toggleBloom()
 if (IS_MOBILE || IS_LOW_POWER) return;

 try {
 this.composer = new EffectComposer(this.renderer);

 // Pass 1 — render scene normally
 this.composer.addPass(new RenderPass(this.scene, this.camera));

 // Pass 2 — UnrealBloom: glowing Sun corona + bright stars
 // High threshold (0.85) ensures only the sun and very bright elements bloom;
 // planets stay below the threshold and are unaffected.
 this._bloomStrength = 0.55; // stored so toggle can restore it
 this.bloomPass = new UnrealBloomPass(
 new THREE.Vector2(window.innerWidth, window.innerHeight),
 this._bloomStrength, // strength — noticeable but not over-the-top
 0.5, // radius — spread of the glow
 0.82 // threshold — only very bright pixels bloom
 );
 this.composer.addPass(this.bloomPass);

 // Pass 3 — SMAA: high-quality antialiasing (better than MSAA for transparencies)
 const smaaPass = new SMAAPass(
 window.innerWidth * this.renderer.getPixelRatio(),
 window.innerHeight * this.renderer.getPixelRatio()
 );
 this.composer.addPass(smaaPass);

 // Pass 4 — OutputPass: colour-space conversion + tone-mapping for final canvas output
 this.composer.addPass(new OutputPass());

 if (DEBUG && DEBUG.enabled) {
 console.log('[PostFX] EffectComposer initialised: Bloom (strength=0.55 thresh=0.82) + SMAA + OutputPass');
 }
 } catch (e) {
 // Always log — this failure silently disables the bloom button so it must be visible.
 console.error('[PostFX] Failed to initialise post-processing, falling back to direct render:', e);
 this.composer = null;
 }
 }

 /** Enable or disable bloom at runtime. */
 toggleBloom(enabled) {
 this.bloomEnabled = enabled;
 if (this.bloomPass) {
 this.bloomPass.enabled = enabled;
 }
 if (DEBUG.enabled) console.log(`[PostFX] Bloom ${enabled ? 'ON' : 'OFF'}`);
 }

 setupXR() {
 try {
 if (DEBUG.VR) console.log('[XR] Setting up WebXR');
 
 // Create dolly (VR locomotion rig) at the scene origin.
 // The camera lives INSIDE the dolly from app start - this is the correct
 // Three.js WebXR pattern. It avoids the race condition where XR renders
 // its first frame before sessionstart fires and caches camera.parent = scene,
 // which would permanently ignore the dolly offset.
 // In desktop mode: dolly stays at (0,0,0) so camera.world == camera.local.
 // In VR/AR mode: dolly is repositioned to VR start; XR adds the HMD offset.
 this.dolly = new THREE.Group();
 this.dolly.position.set(0, 0, 0);
 this.scene.add(this.dolly);

 // Move camera into the dolly immediately (removes it from scene automatically).
 // setupCamera() already set camera.position = CONFIG.CAMERA.startPos (0,100,200),
 // so with dolly at origin the camera world position is unchanged.
 this.dolly.add(this.camera);

 // Use 'local' reference space: origin at the viewer's starting position,
 // no floor-tracking calibration required. More reliable across headsets.
 this.renderer.xr.setReferenceSpaceType('local');

 // Controller models
 this.controllerModelFactory = new XRControllerModelFactory().setPath('./vendor/xr-input-profiles/dist/profiles');
 
 // Initialize XR controllers
 this.controllers = [];
 this.controllerGrips = [];
 this.handSpaces = [];
 this.handModels = [];
 this.lasersVisible = true; // Toggle for laser pointers
 this.vrStarshipMode = false; // Starship mode: 20× speed boost (activated by both triggers)
 this.vrSnapTurn = true; // Snap turn (default on) vs smooth turn — reduces VR sickness
 this._vrSnapCooldown = [false, false]; // Per-controller snap cooldown (prevent multiple snaps per hold)
 this._vrWarpToggleCooldown = 0; // Debounce: frames before warp can toggle again
 
 // Shared materials for controller visuals (same colour both sides → one material each)
 const laserMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.6 });
 const pointerMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.8 });
 const glowMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false });
 const coneMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });

 // Shared geometries (identical for both controllers)
 const laserGeo = new THREE.CylinderGeometry(0.001, 0.001, 10, 6);
 const pointerGeo = new THREE.SphereGeometry(0.01, 8, 8);
 const glowGeo = new THREE.SphereGeometry(0.015, 8, 8);
 const coneGeo = new THREE.ConeGeometry(0.02, 0.4, 8);

 // Setup two controllers
 for (let i = 0; i < 2; i++) {
 // Controller for pointing/selecting
 const controller = this.renderer.xr.getController(i);
 const handSpace = this.renderer.xr.getHand(i);
 this.dolly.add(handSpace);
 this.handSpaces.push(handSpace);
 controller.addEventListener('selectstart', () => this.onSelectStart(controller, i));
 controller.addEventListener('selectend', () => this.onSelectEnd(controller, i));
 controller.addEventListener('squeezestart', () => this.onSqueezeStart(controller, i));
 controller.addEventListener('squeezeend', () => this.onSqueezeEnd(controller, i));
 controller.addEventListener('connected', (event) => {
 controller.userData.handedness = event.data?.handedness || (i === 0 ? 'left' : 'right');
 controller.userData.isHandTracking = Boolean(event.data?.hand);
 if (controller.userData.isHandTracking) this._createVRHandModel(i);
 if (DEBUG.VR) console.log(`[XR] Controller ${i} connected: ${controller.userData.handedness}`);
 });
 controller.addEventListener('disconnected', () => {
 controller.userData.handedness = null;
 controller.userData.isHandTracking = false;
 if (this.panState.controllerIndex === i) this.panState.active = false;
 this._resetVRHandGesture(i);
 if (this.grabRotateState.controllerIndex === i) this.grabRotateState.active = false;
 if (DEBUG.VR) console.log(`[XR] Controller ${i} disconnected`);
 });
 controller.userData.index = i;
 this.dolly.add(controller);
 this.controllers.push(controller);

 // Controller grip for models
 const controllerGrip = this.renderer.xr.getControllerGrip(i);
 controllerGrip.add(this.controllerModelFactory.createControllerModel(controllerGrip));

 // Laser beam
 const laser = new THREE.Mesh(laserGeo, laserMat.clone()); // clone so each ctrl has own colour state
 laser.rotation.x = Math.PI / 2;
 laser.position.set(0, 0, -5);
 laser.name = 'laser';
 controller.add(laser);

 // Hit-point dot
 const pointer = new THREE.Mesh(pointerGeo, pointerMat.clone());
 pointer.position.set(0, 0, -10);
 pointer.name = 'pointer';
 controller.add(pointer);

 // Glow ring around dot
 const glow = new THREE.Mesh(glowGeo, glowMat);
 pointer.add(glow);

 // Direction cone at tip
 const cone = new THREE.Mesh(coneGeo, coneMat.clone());
 cone.rotation.x = Math.PI / 2;
 cone.position.set(0, 0, -0.2);
 cone.name = 'cone';
 controller.add(cone);

 // Cache refs so updateLaserPointers never needs getObjectByName per frame
 controller.userData.laserMesh = laser;
 controller.userData.pointerMesh = pointer;
 controller.userData.coneMesh = cone;

 this.dolly.add(controllerGrip);
 this.controllerGrips.push(controllerGrip);
 }
 
 // Setup VR UI Panel
 this.setupVRUI();

 // Teleport aim reticle — a flat ring shown at intersection point when controller aims at an object
 {
 const reticleGeo = new THREE.RingGeometry(0.08, 0.13, 32);
 const reticleMat = new THREE.MeshBasicMaterial({ color: 0x00ff88, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false });
 this._vrReticle = new THREE.Mesh(reticleGeo, reticleMat);
 this._vrReticle.visible = false;
 this._vrReticle.renderOrder = 10;
 this._vrReticle.frustumCulled = false;
 this.scene.add(this._vrReticle);
 }
 
 // Custom VR Button - Only show if VR is supported
 if (navigator.xr) {
 navigator.xr.isSessionSupported('immersive-vr').then((supported) => {
 if (supported) {
 const vrButton = document.createElement('button');
 vrButton.id = 'VRButton';
 vrButton.style.cssText = 'position: fixed; bottom: 80px; right: 20px; width: 50px; height: 50px; cursor: pointer; padding: 0; border: 2px solid #fff; border-radius: 50%; background: rgba(0,0,0,0.8); color: #fff; font-size: 24px; text-align: center; line-height: 50px; opacity: 0.9; outline: none; z-index: 999; transition: all 0.3s; font-weight: 600; font-size: 16px;';
 vrButton.textContent = 'VR';
 vrButton.dataset.i18nAriaLabel = 'enterVR';
 vrButton.setAttribute('aria-label', window.t?.('enterVR') || 'Enter VR');
 
 // Hover effect
 vrButton.onmouseenter = () => {
 vrButton.style.opacity = '1';
 vrButton.style.transform = 'scale(1.1)';
 };
 vrButton.onmouseleave = () => {
 vrButton.style.opacity = '0.9';
 vrButton.style.transform = 'scale(1)';
 };
 
 vrButton.onclick = async () => {
 try {
 // Hand tracking is optional so controller-only headsets keep working.
 const session = await navigator.xr.requestSession('immersive-vr', {
 optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking']
 });
 await this.renderer.xr.setSession(session);
 } catch (error) {
 if (DEBUG && DEBUG.enabled) console.error('[VR] Failed to start VR session:', error);
 console.warn('Could not enter VR mode: ' + error.message);
 }
 };
 
 const vrContainer = document.getElementById('vr-button');
 if (vrContainer) {
 vrContainer.appendChild(vrButton);
 vrContainer.classList.remove('hidden');
 }
 }
 }).catch((err) => {
 console.warn('[VR] XR support check failed:', err);
 });
 }

 // Custom AR Button - Only show if AR is supported
 if (navigator.xr) {
 navigator.xr.isSessionSupported('immersive-ar').then((supported) => {
 if (supported) {
 const arButton = document.createElement('button');
 arButton.id = 'ARButton';
 arButton.style.cssText = 'position: fixed; bottom: 80px; right: 80px; width: 50px; height: 50px; cursor: pointer; padding: 0; border: 2px solid #fff; border-radius: 50%; background: rgba(0,0,0,0.8); color: #fff; font-size: 24px; text-align: center; line-height: 50px; opacity: 0.9; outline: none; z-index: 999; transition: all 0.3s; font-weight: 600; font-size: 16px;';
 arButton.textContent = 'AR';
 arButton.dataset.i18nAriaLabel = 'enterAR';
 arButton.setAttribute('aria-label', window.t?.('enterAR') || 'Enter AR');
 
 // Hover effect
 arButton.onmouseenter = () => {
 arButton.style.opacity = '1';
 arButton.style.transform = 'scale(1.1)';
 };
 arButton.onmouseleave = () => {
 arButton.style.opacity = '0.9';
 arButton.style.transform = 'scale(1)';
 };
 
 arButton.onclick = async () => {
 try {
 const session = await navigator.xr.requestSession('immersive-ar', {
 optionalFeatures: ['local-floor', 'bounded-floor', 'dom-overlay', 'hit-test']
 });
 await this.renderer.xr.setSession(session);
 } catch (error) {
 if (DEBUG && DEBUG.enabled) console.error('[AR] Failed to start AR session:', error);
 console.warn('Could not enter AR mode: ' + error.message);
 }
 };
 
 const arContainer = document.getElementById('ar-button');
 if (arContainer) {
 arContainer.appendChild(arButton);
 arContainer.classList.remove('hidden');
 }
 }
 }).catch((error) => console.warn('[AR] XR support check failed:', error));
 }

 // Handle XR session start
 this.renderer.xr.addEventListener('sessionstart', () => {
 try {
 const session = this.renderer.xr.getSession();
 if (DEBUG.VR) console.log(`[XR] Session started: ${session.mode}`);
 document.body.classList.add('xr-active');
 
 // Save desktop camera state so we can restore it after the session ends.
 this._preVRCameraPosition = this.camera.position.clone();
 this._preVRCameraQuaternion = this.camera.quaternion.clone();
 this._preVRControlsTarget = this.controls.target.clone();

 // The camera is already parented to the dolly (done in setupXR).
 // Just move the dolly to the VR start position and reset the camera's
 // local transform so the HMD pose is the sole source of camera movement.
 this.dolly.position.set(0, 0, 200);
 this.dolly.rotation.set(0, 0, 0);
 this.camera.position.set(0, 0, 0);
 this.camera.quaternion.set(0, 0, 0, 1);
 this.dolly.updateMatrixWorld(true);

 // Without logarithmicDepthBuffer on mobile/Quest, widen the near plane
        // significantly to improve depth precision for the compressed educational scale.
        // This prevents Z-fighting on large distant geometries like Saturn's rings.
        this.camera.near = 0.1;

 if (DEBUG.enabled || DEBUG.VR) console.log(`[XR] Dolly at (${this.dolly.position.x}, ${this.dolly.position.y}, ${this.dolly.position.z}), camera near=${this.camera.near}, far=${this.camera.far}`);
 if (DEBUG.enabled || DEBUG.VR) console.log(`[XR] Scene children: ${this.scene.children.length}`);
 
 // Set background based on session type
 if (session.mode === 'immersive-ar' ||
 session.environmentBlendMode === 'additive' ||
 session.environmentBlendMode === 'alpha-blend') {
 this.scene.background = null; // Transparent for AR
 } else {
 // VR mode - keep starfield background
 this.scene.background = new THREE.Color(0x000011);
 }
 
 if (DEBUG.enabled || DEBUG.VR) console.log('[VR] Controls: LStick=move, RStick=turn/up/down, LGrip=rotate/tilt, RGrip=pan/zoom (or panel drag), one/two-hand pinch manipulation supported, X=menu, Trigger=select');

 // Re-init button-state map for however many input sources exist.
 // Done here (not per-frame) so the hot loop needs no guard.
 this.previousButtonStates = [];
 this._vrSnapCooldown = [false, false];
 this._vrTriggerPressed = { left: false, right: false };
 this._vrRadialPressElapsed = 0;
 this._vrRadialPressFrames = 0;
 this._vrMovementLastTime = performance.now();
 this.grabRotateState.active = false;
 this.grabRotateState.controllerIndex = -1;
 this.panState.active = false;
 this.panState.controllerIndex = -1;
 this._resetVRHandGesture();
 this.vrPanelDrag.active = false;
 this.vrPanelDrag.controllerIndex = -1;

 // Clear per-session error-suppression flags so a new session
 // produces fresh diagnostics in the console.

 // Hide VR UI panel initially — user opens it with X button
 if (this.vrUIPanel) {
 this.vrNavState.currentPage = 'controls';
 this.vrUIPanel.visible = true;
 this._positionMenuAtEyeLevel();
 this._setLasersVisible(true);
 }
 this._vrTrackedObject = null;
 this._vrLaserFrame = 0;

 } catch (error) {
 console.error('[XR] ERROR in sessionstart handler:', error, error.stack);
 }
 });

 // Handle XR session end
 this.renderer.xr.addEventListener('sessionend', () => {
 if (DEBUG.enabled || DEBUG.VR) console.log('[XR] Session ended');
 document.body.classList.remove('xr-active');
 
 // Return dolly to origin so desktop camera world == camera local
 this.dolly.position.set(0, 0, 0);
 this.dolly.rotation.set(0, 0, 0);

 // Restore the camera state that was saved when the session started
 if (this._preVRCameraPosition) {
 this.camera.position.copy(this._preVRCameraPosition);
 }
 if (this._preVRCameraQuaternion) {
 this.camera.quaternion.copy(this._preVRCameraQuaternion);
 }
 if (this._preVRControlsTarget) {
 this.controls.target.copy(this._preVRControlsTarget);
 this.controls.update();
 }

 // Restore desktop near value
 this.camera.near = CONFIG.CAMERA.near;
 this.camera.updateProjectionMatrix();
 this._vrTrackedObject = null;
 
 this.scene.background = new THREE.Color(0x000011); // Restore original space background
 // Hide VR UI panel
 if (this.vrUIPanel) this.vrUIPanel.visible = false;

 // Reset grab/drag state to prevent stale flags in next session
 if (this.grabRotateState) this.grabRotateState.active = false;
 if (this.vrPanelDrag) this.vrPanelDrag.active = false;
 if (this.panState) this.panState.active = false;
 this._resetVRHandGesture();
 this._vrSnapCooldown = [false, false];
 this._vrTriggerPressed = { left: false, right: false };
 this._vrRadialPressElapsed = 0;
 this._vrRadialPressFrames = 0;
 this._vrMovementLastTime = null;
 this._vrTrackedObject = null;
 });
 } catch (error) {
 if (DEBUG && DEBUG.enabled) console.warn('WebXR not supported:', error);
 }
 }

 /**
  * Desktop VR Emulation — ?emulate-vr in the URL
  * Applies the same camera setup that sessionstart does, so you can see
  * on a flat desktop screen exactly what the VR headset shows. Useful for
  * diagnosing black-screen issues without needing a headset.
  *
  * Also adds an on-screen HUD showing VR diagnostics.
  */
 applyVREmulation() {
 console.log('%c[VR-Emulate] Activating desktop VR emulation mode', 'color: #00ff88; font-weight: bold; font-size: 14px');

 // Replicate what sessionstart does
 document.body.classList.add('xr-active');
 this.dolly.position.set(0, 0, 200);
 this.dolly.rotation.set(0, 0, 0);
 this.camera.position.set(0, 0, 0);
 this.camera.quaternion.set(0, 0, 0, 1);
 this.dolly.updateMatrixWorld(true);

this.camera.near = 10.0;
 this.camera.updateProjectionMatrix();

 // Point camera towards origin (where the Sun/planets are)
 this.camera.lookAt(0, 0, 0);

 // Disable OrbitControls target reset — keep looking at origin
 this.controls.target.set(0, 0, 0);
 this.controls.update();

 // Log diagnostic info
 const worldPos = new THREE.Vector3();
 this.camera.getWorldPosition(worldPos);
 console.log(`[VR-Emulate] Camera world position: (${worldPos.x.toFixed(1)}, ${worldPos.y.toFixed(1)}, ${worldPos.z.toFixed(1)})`);
 console.log(`[VR-Emulate] Camera near=${this.camera.near}, far=${this.camera.far}`);
 console.log(`[VR-Emulate] Dolly position: (${this.dolly.position.x}, ${this.dolly.position.y}, ${this.dolly.position.z})`);
 console.log(`[VR-Emulate] Scene children: ${this.scene.children.length}`);

 // Add on-screen VR debug HUD
 this._createVRDebugHUD();
 }

 /** On-screen diagnostic overlay for VR emulation mode */
 _createVRDebugHUD() {
 const hud = document.createElement('div');
 hud.id = 'vr-debug-hud';
 hud.style.cssText = `
 position: fixed; top: 10px; left: 10px; z-index: 10000;
 background: rgba(0,0,0,0.85); color: #00ff88; padding: 12px 16px;
 font: 12px monospace; border: 1px solid #00ff88; border-radius: 6px;
 pointer-events: none; max-width: 400px; line-height: 1.6;
 `;
 document.body.appendChild(hud);

 // Update HUD every second
 const updateHUD = () => {
 if (!this.camera || !this.dolly) return;
 const wp = new THREE.Vector3();
 this.camera.getWorldPosition(wp);

 // Count visible meshes
 let meshCount = 0, visibleMeshes = 0;
 this.scene.traverse(obj => {
 if (obj.isMesh) {
 meshCount++;
 if (obj.visible) visibleMeshes++;
 }
 });

 const title = document.createElement('div');
 title.textContent = '🥽 VR EMULATION MODE';
 title.style.color = '#ffaa00';
 title.style.fontWeight = 'bold';
 title.style.marginBottom = '4px';

 const hint = document.createElement('div');
 hint.textContent = 'Use OrbitControls to look around from VR start pos';
 hint.style.marginTop = '6px';
 hint.style.color = '#888';

 const line = (text) => {
 const div = document.createElement('div');
 div.textContent = text;
 return div;
 };

 hud.replaceChildren(
 title,
 line(`Dolly: (${this.dolly.position.x.toFixed(1)}, ${this.dolly.position.y.toFixed(1)}, ${this.dolly.position.z.toFixed(1)})`),
 line(`Camera World: (${wp.x.toFixed(1)}, ${wp.y.toFixed(1)}, ${wp.z.toFixed(1)})`),
 line(`Near: ${this.camera.near} | Far: ${this.camera.far}`),
 line(`FOV: ${this.camera.fov.toFixed(0)}°`),
 line(`Meshes: ${visibleMeshes}/${meshCount} visible`),
 line(`Scene children: ${this.scene.children.length}`),
 hint
 );
 };

 updateHUD();
 this._vrDebugHUDInterval = setInterval(updateHUD, 1000);
 }

 setupVRUI() {
 if (!this.dolly) return;

 if (this.vrUIPanel && this.vrUIPanel.parent) {
 this.vrUIPanel.parent.remove(this.vrUIPanel);
 }

 const canvas = document.createElement('canvas');
 canvas.width = 1400;
 canvas.height = 1000;
 const ctx = canvas.getContext('2d', { willReadFrequently: true });

 this.vrUICanvas = canvas;
 this.vrUIContext = ctx;
 this.vrButtons = [];
 this.vrQuickNavMap = new Map();
 this.vrStatusMessage = this.vrStatusMessage || '✨ Use Laser to Click Buttons';
 this.vrMenuTitle = this.vrMenuTitle || '🌌 Space Voyage VR';
 
 // Navigation state for scrollable object list
 this.vrNavState = {
 currentPage: 'controls',   // 'controls' | 'navigate' | 'info'
 currentCategory: 'solar',
 scrollOffset: 0,
 itemsPerPage: 16
 };
 this.vrLastObjectInfo = null;

 const texture = new THREE.CanvasTexture(canvas);
 texture.needsUpdate = true;

 const aspect = canvas.width / canvas.height;
 const panelHeight = 2.4;
 const panelWidth = panelHeight * aspect;

 const geometry = new THREE.PlaneGeometry(panelWidth, panelHeight);
 const material = new THREE.MeshBasicMaterial({
 map: texture,
 transparent: true,
 side: THREE.DoubleSide
 });

 this.vrUIPanel = new THREE.Mesh(geometry, material);
 this.vrUIPanel.position.set(0, 1.6, -2.5);
 this.vrUIPanel.visible = false;
 this.dolly.add(this.vrUIPanel);

 if (DEBUG.enabled || DEBUG.VR) {
 console.log('[VR] UI Panel created (enhanced navigation)');
 }

 this.drawVRMenu();
 }

 requestVRMenuRefresh() {
 if (!this.vrUIContext) return;
 // Mark dirty; the animate loop flushes at most once per frame — zero allocations.
 this._vrMenuDirty = true;
 }

 _tVR(key, fallback) {
  if (typeof window.t === 'function') {
   const translated = window.t(key);
   if (translated && translated !== key) return translated;
  }
  return fallback;
 }

  _vrTargetLabel(id, fallback) {
  const key = VR_TARGET_KEYS[id];
  return key ? this._tVR(key, fallback) : fallback;
  }

 getVRMenuState() {
 const app = window.app || {};
 const module = app.solarSystemModule;
 const ns = this.vrNavState || {};
 return {
 timeSpeed: app.timeSpeed ?? 1,
 orbitsVisible: module ? module.orbitMode !== 'none' : true,
 labelsVisible: this.labelsVisible,
 realisticScale: module?.realisticScale ?? false,
 scientificMode: module?.scientificMode ?? false,
 constellationsVisible: module?.constellationsVisible ?? true,
 lasersVisible: this.lasersVisible,
 focusedObject: module?.focusedObject || null,
 statusMessage: this.vrStatusMessage,
 flashAction: this.vrFlashAction,
 currentPage: ns.currentPage || 'controls',
 currentCategory: ns.currentCategory || 'solar',
 scrollOffset: ns.scrollOffset || 0,
 audioEnabled: window.audioManager?.enabled ?? true,
 lastObjectInfo: this.vrLastObjectInfo || null,
 starshipMode: this.vrStarshipMode,
 snapTurn: this.vrSnapTurn
 };
 }

 getVRNavCatalog() {
 const catalog = [
 { id: 'solar', label: `☀️ ${this._tVR('vrSolar', 'Solar')}`, items: [
 { id: 'sun', label: `☀️ ${this._vrTargetLabel('sun','Sun')}` },
 { id: 'mercury', label: `☿ ${this._vrTargetLabel('mercury','Mercury')}` },
 { id: 'venus', label: `♀ ${this._vrTargetLabel('venus','Venus')}` },
 { id: 'earth', label: `🌍 ${this._vrTargetLabel('earth','Earth')}` },
 { id: 'mars', label: `♂ ${this._vrTargetLabel('mars','Mars')}` },
 { id: 'jupiter', label: `♃ ${this._vrTargetLabel('jupiter','Jupiter')}` },
 { id: 'saturn', label: `♄ ${this._vrTargetLabel('saturn','Saturn')}` },
 { id: 'uranus', label: `♅ ${this._vrTargetLabel('uranus','Uranus')}` },
 { id: 'neptune', label: `♆ ${this._vrTargetLabel('neptune','Neptune')}` }
 ]},
 { id: 'moons', label: `🌙 ${this._tVR('vrMoons', 'Moons')}`, items: [
 { id: 'moon', label: `🌙 ${this._vrTargetLabel('moon','Moon')}` },
 { id: 'phobos', label: this._vrTargetLabel('phobos','Phobos') },
 { id: 'deimos', label: this._vrTargetLabel('deimos','Deimos') },
 { id: 'io', label: this._vrTargetLabel('io','Io') },
 { id: 'europa', label: this._vrTargetLabel('europa','Europa') },
 { id: 'ganymede', label: this._vrTargetLabel('ganymede','Ganymede') },
 { id: 'callisto', label: this._vrTargetLabel('callisto','Callisto') },
 { id: 'titan', label: this._vrTargetLabel('titan','Titan') },
 { id: 'enceladus', label: this._vrTargetLabel('enceladus','Enceladus') },
 { id: 'rhea', label: this._vrTargetLabel('rhea','Rhea') },
 { id: 'titania', label: this._vrTargetLabel('titania','Titania') },
 { id: 'miranda', label: this._vrTargetLabel('miranda','Miranda') },
 { id: 'triton', label: this._vrTargetLabel('triton','Triton') },
 { id: 'charon', label: this._vrTargetLabel('charon','Charon') }
 ]},
 { id: 'dwarf', label: `🔭 ${this._tVR('vrDwarf', 'Dwarf')}`, items: [
 { id: 'pluto', label: this._vrTargetLabel('pluto','Pluto') },
 { id: 'ceres', label: this._vrTargetLabel('ceres','Ceres') },
 { id: 'haumea', label: this._vrTargetLabel('haumea','Haumea') },
 { id: 'makemake', label: this._vrTargetLabel('makemake','Makemake') },
 { id: 'eris', label: this._vrTargetLabel('eris','Eris') },
 { id: 'orcus', label: this._vrTargetLabel('orcus','Orcus') },
 { id: 'quaoar', label: this._vrTargetLabel('quaoar','Quaoar') },
 { id: 'gonggong', label: this._vrTargetLabel('gonggong','Gonggong') },
 { id: 'sedna', label: this._vrTargetLabel('sedna','Sedna') }
 ]},
 { id: 'comets', label: `☄️ ${this._tVR('vrComets', 'Comets')}`, items: [
 { id: 'halley', label: this._vrTargetLabel('halley',"Halley's") },
 { id: 'hale-bopp', label: this._vrTargetLabel('hale-bopp','Hale-Bopp') },
 { id: 'hyakutake', label: this._vrTargetLabel('hyakutake','Hyakutake') },
 { id: 'lovejoy', label: this._vrTargetLabel('lovejoy','Lovejoy') },
 { id: 'encke', label: this._vrTargetLabel('encke','Encke') },
 { id: 'swift-tuttle', label: this._vrTargetLabel('swift-tuttle','Swift-Tuttle') }
 ]},
 { id: 'craft', label: `🛰️ ${this._tVR('vrCraft', 'Craft')}`, items: [
 { id: 'iss', label: this._vrTargetLabel('iss','ISS') },
 { id: 'hubble', label: this._vrTargetLabel('hubble','Hubble') },
 { id: 'jwst', label: this._vrTargetLabel('jwst','JWST') },
 { id: 'voyager-1', label: this._vrTargetLabel('voyager-1','Voyager 1') },
 { id: 'voyager-2', label: this._vrTargetLabel('voyager-2','Voyager 2') },
 { id: 'new-horizons', label: this._vrTargetLabel('new-horizons','New Horizons') },
 { id: 'juno', label: this._vrTargetLabel('juno','Juno') },
 { id: 'cassini', label: this._vrTargetLabel('cassini','Cassini') },
 { id: 'pioneer-10', label: this._vrTargetLabel('pioneer-10','Pioneer 10') },
 { id: 'pioneer-11', label: this._vrTargetLabel('pioneer-11','Pioneer 11') },
 { id: 'gps-navstar', label: this._vrTargetLabel('gps-navstar','GPS Navstar') }
 ]},
 { id: 'deepsky', label: `🌌 ${this._tVR('vrDeepSky', 'Deep Sky')}`, items: [
 { id: 'orion-nebula', label: this._vrTargetLabel('orion-nebula','Orion Nebula') },
 { id: 'crab-nebula', label: this._vrTargetLabel('crab-nebula','Crab Nebula') },
 { id: 'ring-nebula', label: this._vrTargetLabel('ring-nebula','Ring Nebula') },
 { id: 'andromeda-galaxy', label: this._vrTargetLabel('andromeda-galaxy','Andromeda') },
 { id: 'whirlpool-galaxy', label: this._vrTargetLabel('whirlpool-galaxy','Whirlpool') },
 { id: 'sombrero-galaxy', label: this._vrTargetLabel('sombrero-galaxy','Sombrero') },
 { id: 'alpha-centauri', label: this._vrTargetLabel('alpha-centauri','Alpha Cen.') },
 { id: 'proxima-centauri', label: this._vrTargetLabel('proxima-centauri','Proxima Cen.') }
 ]},
 { id: 'constellations', label: `✨ ${this._tVR('vrStars', 'Stars')}`, items: [
 { id: 'constellation-orion', label: this._vrTargetLabel('constellation-orion','Orion') },
 { id: 'constellation-orions-belt', label: this._vrTargetLabel('constellation-orions-belt',"Orion's Belt") },
 { id: 'constellation-ursa-major', label: this._vrTargetLabel('constellation-ursa-major','Ursa Major') },
 { id: 'constellation-big-dipper', label: this._vrTargetLabel('constellation-big-dipper','Big Dipper') },
 { id: 'constellation-little-dipper', label: this._vrTargetLabel('constellation-little-dipper','Little Dipper') },
 { id: 'constellation-southern-cross', label: this._vrTargetLabel('constellation-southern-cross','Southern Cross') },
 { id: 'constellation-cassiopeia', label: this._vrTargetLabel('constellation-cassiopeia','Cassiopeia') },
 { id: 'constellation-cygnus', label: this._vrTargetLabel('constellation-cygnus','Cygnus') },
 { id: 'constellation-lyra', label: this._vrTargetLabel('constellation-lyra','Lyra') },
 { id: 'constellation-andromeda', label: this._vrTargetLabel('constellation-andromeda','Andromeda') },
 { id: 'constellation-perseus', label: this._vrTargetLabel('constellation-perseus','Perseus') },
 { id: 'constellation-canis-major', label: this._vrTargetLabel('constellation-canis-major','Canis Major') },
 { id: 'constellation-aquila', label: this._vrTargetLabel('constellation-aquila','Aquila') },
 { id: 'constellation-pegasus', label: this._vrTargetLabel('constellation-pegasus','Pegasus') },
 { id: 'constellation-aries', label: this._vrTargetLabel('constellation-aries','Aries') },
 { id: 'constellation-taurus', label: this._vrTargetLabel('constellation-taurus','Taurus') },
 { id: 'constellation-gemini', label: this._vrTargetLabel('constellation-gemini','Gemini') },
 { id: 'constellation-cancer', label: this._vrTargetLabel('constellation-cancer','Cancer') },
 { id: 'constellation-leo', label: this._vrTargetLabel('constellation-leo','Leo') },
 { id: 'constellation-virgo', label: this._vrTargetLabel('constellation-virgo','Virgo') },
 { id: 'constellation-libra', label: this._vrTargetLabel('constellation-libra','Libra') },
 { id: 'constellation-scorpius', label: this._vrTargetLabel('constellation-scorpius','Scorpius') },
 { id: 'constellation-sagittarius', label: this._vrTargetLabel('constellation-sagittarius','Sagittarius') },
 { id: 'constellation-capricornus', label: this._vrTargetLabel('constellation-capricornus','Capricornus') },
 { id: 'constellation-aquarius', label: this._vrTargetLabel('constellation-aquarius','Aquarius') },
 { id: 'constellation-pisces', label: this._vrTargetLabel('constellation-pisces','Pisces') }
 ]}
 ];

 const categoryByType = (object) => {
 const data = object?.userData || {};
 if (data.type === 'moon' || data.parentPlanet) return 'moons';
 if (data.type === 'DwarfPlanet') return 'dwarf';
 if (data.isComet || data.type === 'comet') return 'comets';
 if (data.isSpacecraft || ['satellite', 'probe', 'observatory', 'orbiter'].includes(data.type)) return 'craft';
 if (data.type === 'constellation' || data.isConstellationStar) return 'constellations';
 if (['nebula', 'galaxy', 'milkyWay'].includes(data.type)) return 'deepsky';
 return 'solar';
 };
 const knownTargets = new Set(catalog.flatMap(category => category.items.map(item => item.id)));
 const options = document.querySelectorAll('#object-dropdown option[value]');
 for (const option of options) {
 const id = option.value;
 if (!id || knownTargets.has(id)) continue;
 const object = window.app?.findObjectByNavigationValue?.(id);
 if (!object) continue;
 const category = catalog.find(item => item.id === categoryByType(object));
 category?.items.push({ id, label: this._vrTargetLabel(object.userData?.id || id, option.textContent.trim()) });
 knownTargets.add(id);
 }
 return catalog;
 }


 drawVRMenu() {
 if (!this.vrUIContext || !this.vrUICanvas) return;
 const ctx = this.vrUIContext;
 const W = this.vrUICanvas.width;
 const H = this.vrUICanvas.height;
 const state = this.getVRMenuState();
 const info = state.lastObjectInfo;

 const PAD = 28;
 const RAIL_W = 286;
 const GAP = 18;
 const SHELL_R = 28;
 const HEADER_H = 132;
 const STATUS_H = 58;
 const ACTION_H = 68;
 const MAIN_X = PAD + RAIL_W + GAP;
 const MAIN_Y = PAD;
 const MAIN_W = W - MAIN_X - PAD;
 const BODY_X = MAIN_X + 24;
 const BODY_Y = MAIN_Y + HEADER_H + 20;
 const BODY_W = MAIN_W - 48;
 const ACTION_Y = H - PAD - ACTION_H - 18;
 const BODY_BOTTOM = ACTION_Y - 18;

 const pagePalette = {
 controls: { accent: '#F97316', soft: 'rgba(249,115,22,0.18)', edge: 'rgba(249,115,22,0.45)' },
 navigate: { accent: '#38BDF8', soft: 'rgba(56,189,248,0.18)', edge: 'rgba(56,189,248,0.45)' },
 info: { accent: '#34D399', soft: 'rgba(52,211,153,0.18)', edge: 'rgba(52,211,153,0.45)' }
 };
 const currentPalette = pagePalette[state.currentPage] || pagePalette.controls;
 const pageMeta = {
 controls: {
 title: this._tVR('vrFlightControls', 'Flight Controls'),
 subtitle: this._tVR('vrFlightControlsSubtitle', 'Time flow, overlays, utilities, and comfort settings.')
 },
 navigate: {
 title: this._tVR('vrNavigationGrid', 'Navigation Grid'),
 subtitle: this._tVR('vrNavigationSubtitle', 'Jump directly to planets, moons, spacecraft, and deep-sky targets.')
 },
 info: {
 title: this._tVR('vrObjectIntel', 'Object Intel'),
 subtitle: info
  ? this._tVR('vrLiveTelemetry', 'Live telemetry for the currently selected target.')
  : this._tVR('vrSelectObject', 'Select an object to inspect it here.')
 }
 };

 this.vrButtons = [];

 const rr = (x, y, w, h, r = 18) => {
 ctx.beginPath();
 ctx.roundRect(x, y, w, h, r);
 };

 const panel = (x, y, w, h, opts = {}) => {
 const radius = opts.radius ?? 24;
 const top = opts.top || 'rgba(14,22,34,0.94)';
 const bottom = opts.bottom || 'rgba(7,11,20,0.98)';
 const border = opts.border || 'rgba(120,160,210,0.16)';
 ctx.save();
 const fill = ctx.createLinearGradient(x, y, x, y + h);
 fill.addColorStop(0, top);
 fill.addColorStop(1, bottom);
 ctx.fillStyle = fill;
 rr(x, y, w, h, radius);
 ctx.fill();
 if (opts.glow) {
 ctx.shadowColor = opts.glow;
 ctx.shadowBlur = opts.glowBlur ?? 20;
 rr(x, y, w, h, radius);
 ctx.strokeStyle = opts.glow;
 ctx.lineWidth = 1;
 ctx.stroke();
 }
 ctx.shadowBlur = 0;
 rr(x, y, w, h, radius);
 ctx.strokeStyle = border;
 ctx.lineWidth = opts.lineWidth ?? 1;
 ctx.stroke();
 if (opts.highlight) {
 const hi = ctx.createLinearGradient(x, y, x + w, y);
 hi.addColorStop(0, 'rgba(255,255,255,0)');
 hi.addColorStop(0.3, opts.highlight);
 hi.addColorStop(0.7, opts.highlight);
 hi.addColorStop(1, 'rgba(255,255,255,0)');
 ctx.fillStyle = hi;
 ctx.fillRect(x + 18, y + 1, w - 36, 2);
 }
 ctx.restore();
 };

 const sectionTitle = (text, x, y, w, accent = currentPalette.accent, subtext = '') => {
 ctx.save();
 ctx.fillStyle = accent;
 ctx.fillRect(x, y + 7, 4, 18);
 ctx.fillStyle = 'rgba(255,255,255,0.05)';
 ctx.fillRect(x + 12, y + 15, w - 12, 1);
 ctx.fillStyle = '#E8F4FF';
 ctx.font = 'bold 18px Arial';
 ctx.textAlign = 'left';
 ctx.textBaseline = 'top';
 ctx.fillText(text, x + 14, y);
 if (subtext) {
 ctx.fillStyle = 'rgba(137,173,207,0.72)';
 ctx.font = '15px Arial';
 ctx.fillText(subtext, x + 14, y + 26, w - 16);
 }
 ctx.restore();
 };

 const statusPill = (text, x, y, w, accent) => {
 panel(x, y, w, 34, {
 radius: 17,
 top: 'rgba(11,23,36,0.94)',
 bottom: 'rgba(8,13,24,0.98)',
 border: accent + '66',
 highlight: accent + 'AA'
 });
 ctx.save();
 ctx.fillStyle = accent;
 ctx.font = 'bold 15px Arial';
 ctx.textAlign = 'center';
 ctx.textBaseline = 'middle';
 ctx.fillText(text, x + w / 2, y + 17, w - 16);
 ctx.restore();
 };

 const chip = (text, x, y, w, accent, opts = {}) => {
 panel(x, y, w, 34, {
 radius: 17,
 top: opts.top || 'rgba(9,16,26,0.92)',
 bottom: opts.bottom || 'rgba(6,10,18,0.98)',
 border: opts.border || 'rgba(110,145,190,0.22)',
 highlight: accent + '99'
 });
 ctx.save();
 ctx.fillStyle = opts.text || '#D9EBFF';
 ctx.font = opts.font || 'bold 14px Arial';
 ctx.textAlign = 'center';
 ctx.textBaseline = 'middle';
 ctx.fillText(text, x + w / 2, y + 17, w - 12);
 ctx.restore();
 };

 const tile = (label, action, x, y, w, h, opts = {}) => {
 const active = opts.active ?? false;
 const danger = opts.danger ?? false;
 const flash = state.flashAction === action;
 const accent = opts.accent || currentPalette.accent;
 const top = danger
 ? '#311015'
 : active
 ? 'rgba(28,48,64,0.98)'
 : opts.top || 'rgba(13,22,34,0.96)';
 const bottom = danger
 ? '#1b070b'
 : active
 ? 'rgba(9,14,25,0.99)'
 : opts.bottom || 'rgba(7,11,20,0.99)';
 const border = danger
 ? 'rgba(239,68,68,0.58)'
 : active
 ? accent
 : opts.border || 'rgba(112,145,186,0.18)';

 panel(x, y, w, h, {
 radius: opts.radius ?? 18,
 top,
 bottom,
 border,
 glow: flash ? '#FFD966' : active ? accent + 'AA' : '',
 glowBlur: flash ? 18 : 14,
 highlight: flash ? '#FFD966' : active ? accent + 'CC' : 'rgba(255,255,255,0.08)'
 });

 if (opts.badge) {
 ctx.save();
 ctx.fillStyle = accent;
 ctx.font = 'bold 12px Arial';
 ctx.textAlign = 'left';
 ctx.textBaseline = 'top';
 ctx.fillText(opts.badge, x + 16, y + 12);
 ctx.restore();
 }

 ctx.save();
 ctx.fillStyle = danger ? '#FFD3D3' : active ? '#FFFFFF' : '#E5F0FF';
 ctx.textAlign = opts.align === 'left' ? 'left' : 'center';
 ctx.textBaseline = 'middle';
 ctx.font = opts.font || 'bold 22px Arial';
 const tx = opts.align === 'left' ? x + 18 : x + w / 2;
 const ty = opts.meta ? y + h * 0.42 : y + h * 0.5;
 ctx.fillText(label, tx, ty, opts.align === 'left' ? w - 36 : w - 18);
 if (opts.meta) {
 ctx.fillStyle = active ? 'rgba(255,255,255,0.76)' : 'rgba(142,175,205,0.78)';
 ctx.font = '15px Arial';
 ctx.fillText(opts.meta, tx, y + h * 0.72, opts.align === 'left' ? w - 36 : w - 18);
 }
 ctx.restore();

 if (action) this.vrButtons.push({ x, y, w, h, label, action });
 };

 const wrapText = (text, x, y, maxW, lineH, maxLines, color = '#9BC3E2', font = '20px Arial') => {
 ctx.save();
 ctx.fillStyle = color;
 ctx.font = font;
 ctx.textAlign = 'left';
 ctx.textBaseline = 'top';
 const words = String(text || '').split(' ');
 let line = '';
 let lineIndex = 0;
 for (let i = 0; i < words.length; i++) {
 const candidate = line ? line + ' ' + words[i] : words[i];
 if (ctx.measureText(candidate).width > maxW && line) {
 ctx.fillText(line, x, y + lineIndex * lineH, maxW);
 line = words[i];
 lineIndex++;
 if (lineIndex >= maxLines - 1) break;
 } else {
 line = candidate;
 }
 }
 if (line && lineIndex < maxLines) ctx.fillText(line, x, y + lineIndex * lineH, maxW);
 ctx.restore();
 };

 const typeStyle = (t) => {
 const tl = (t || '').toLowerCase();
 if (tl.includes('star')) return { icon: '⭐', accent: '#FACC15', badge: '#291f07' };
 if (tl.includes('gas')) return { icon: '🪐', accent: '#93C5FD', badge: '#111a2d' };
 if (tl.includes('moon')) return { icon: '🌙', accent: '#D4D4D8', badge: '#181822' };
 if (tl.includes('spacecraft') || tl.includes('station')) return { icon: '🛸', accent: '#7DD3FC', badge: '#0d1b29' };
 if (tl.includes('comet')) return { icon: '☄️', accent: '#A5F3FC', badge: '#0c1820' };
 if (tl.includes('galaxy')) return { icon: '🌀', accent: '#F9A8D4', badge: '#28111d' };
 if (tl.includes('nebula')) return { icon: '🌋', accent: '#C084FC', badge: '#20112a' };
 if (tl.includes('constellation')) return { icon: '✨', accent: '#FDBA74', badge: '#2a190b' };
 if (tl.includes('dwarf')) return { icon: '🔴', accent: '#FB923C', badge: '#291508' };
 if (tl.includes('planet') || tl.includes('exoplanet')) return { icon: '🌍', accent: '#4ADE80', badge: '#0d2113' };
 return { icon: '•', accent: '#7DD3FC', badge: '#0d1b29' };
 };

 const pageHeader = pageMeta[state.currentPage] || pageMeta.controls;

 const bg = ctx.createLinearGradient(0, 0, W, H);
 bg.addColorStop(0, '#02040a');
 bg.addColorStop(0.5, '#040914');
 bg.addColorStop(1, '#02050d');
 ctx.fillStyle = bg;
 ctx.fillRect(0, 0, W, H);

 const orbA = ctx.createRadialGradient(W * 0.14, H * 0.12, 0, W * 0.14, H * 0.12, 300);
 orbA.addColorStop(0, currentPalette.soft);
 orbA.addColorStop(1, 'rgba(0,0,0,0)');
 ctx.fillStyle = orbA;
 ctx.fillRect(0, 0, W, H);

 const orbB = ctx.createRadialGradient(W * 0.88, H * 0.82, 0, W * 0.88, H * 0.82, 360);
 orbB.addColorStop(0, 'rgba(168,85,247,0.12)');
 orbB.addColorStop(1, 'rgba(0,0,0,0)');
 ctx.fillStyle = orbB;
 ctx.fillRect(0, 0, W, H);

 let seed = 44021;
 const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 0xffffffff; };
 for (let i = 0; i < 64; i++) {
 const sx = rand() * W;
 const sy = rand() * H;
 const r = 0.5 + rand() * 1.2;
 ctx.fillStyle = `rgba(200,225,255,${(0.08 + rand() * 0.4).toFixed(2)})`;
 ctx.beginPath();
 ctx.arc(sx, sy, r, 0, Math.PI * 2);
 ctx.fill();
 }
 ctx.strokeStyle = 'rgba(120,160,210,0.06)';
 ctx.lineWidth = 1;
 for (let gx = 120; gx < W; gx += 120) {
 ctx.beginPath();
 ctx.moveTo(gx, 40);
 ctx.lineTo(gx - 70, H - 40);
 ctx.stroke();
 }

 panel(PAD, PAD, W - PAD * 2, H - PAD * 2, {
 radius: SHELL_R,
 top: 'rgba(7,12,22,0.92)',
 bottom: 'rgba(4,7,14,0.98)',
 border: 'rgba(123,164,213,0.12)',
 glow: currentPalette.edge,
 glowBlur: 26,
 highlight: currentPalette.edge
 });

 panel(PAD + 12, PAD + 12, RAIL_W - 24, H - PAD * 2 - 24, {
 radius: 24,
 top: 'rgba(11,17,28,0.95)',
 bottom: 'rgba(7,10,18,0.98)',
 border: 'rgba(109,142,184,0.14)',
 highlight: 'rgba(255,255,255,0.08)'
 });

 ctx.save();
 ctx.fillStyle = '#7C95B4';
 ctx.font = 'bold 14px Arial';
 ctx.textAlign = 'left';
 ctx.textBaseline = 'top';
 ctx.fillText(this._tVR('vrBrand', 'SPACE VOYAGE / VR'), PAD + 30, PAD + 26);
 ctx.fillStyle = '#F4F7FB';
 ctx.font = 'bold 36px Arial';
 ctx.fillText(this._tVR('vrCommandDeck', 'Command Deck'), PAD + 30, PAD + 52);
 ctx.fillStyle = 'rgba(157,183,212,0.76)';
 ctx.font = '18px Arial';
 ctx.fillText(this._tVR('vrCommandSubtitle', 'Fast control surfaces built for hand-held VR use.'), PAD + 30, PAD + 98, RAIL_W - 54);
 ctx.restore();

 const railChipW = Math.floor((RAIL_W - 84) / 2);
 chip(state.starshipMode ? this._tVR('vrWarpOn','WARP ON') : this._tVR('vrWarpReady','WARP READY'), PAD + 30, PAD + 136, railChipW, '#22D3EE', {
 text: state.starshipMode ? '#CFFAFE' : '#9AD4E5'
 });
 chip(state.lasersVisible ? this._tVR('vrLasersOn','LASERS ON') : this._tVR('vrLasersOff','LASERS OFF'), PAD + 30 + railChipW + 12, PAD + 136, railChipW, '#A78BFA', {
 text: state.lasersVisible ? '#E9DDFF' : '#BCAFE4'
 });

 let tabY = PAD + 192;
 const vrTabs = [
  { id: 'controls', label: `⚙️  ${this._tVR('controls', 'Controls')}` },
  { id: 'navigate', label: `🧭  ${this._tVR('quickNavigation', 'Navigate')}` },
  { id: 'info', label: `ℹ️  ${this._tVR('vrInfo', 'Info')}` }
 ];
 vrTabs.forEach((tab) => {
 const active = state.currentPage === tab.id;
 tile(tab.label, `page:${tab.id}`, PAD + 24, tabY, RAIL_W - 48, 74, {
 active,
 accent: pagePalette[tab.id]?.accent || currentPalette.accent,
 font: active ? 'bold 24px Arial' : 'bold 22px Arial',
 meta: active ? this._tVR('vrActivePage','ACTIVE PAGE') : ''
 });
 tabY += 88;
 });

 panel(PAD + 24, H - PAD - 238, RAIL_W - 48, 126, {
 radius: 20,
 top: 'rgba(12,18,30,0.96)',
 bottom: 'rgba(7,11,19,0.98)',
 border: 'rgba(109,142,184,0.12)',
 highlight: 'rgba(255,255,255,0.06)'
 });
 sectionTitle(this._tVR('vrQuickGestures', 'QUICK GESTURES'), PAD + 38, H - PAD - 222, RAIL_W - 76, currentPalette.accent);
 ctx.save();
 ctx.fillStyle = 'rgba(164,189,217,0.82)';
 ctx.font = '17px Arial';
 ctx.textAlign = 'left';
 ctx.textBaseline = 'top';
 ctx.fillText(this._tVR('vrGestureMenu', 'X  open / close menu'), PAD + 40, H - PAD - 180);
 ctx.fillText(this._tVR('vrGestureDrag', 'Right grip  drag panel'), PAD + 40, H - PAD - 152);
 ctx.fillText(this._tVR('vrGestureRadial', 'Left stick hold  radial quick-jump'), PAD + 40, H - PAD - 124);
 ctx.restore();

 tile(this._tVR('vrCloseMenu', 'Close Menu'), 'hide', PAD + 24, H - PAD - 94, RAIL_W - 48, 44, {
 accent: '#94A3B8',
 font: 'bold 18px Arial'
 });
 tile(this._tVR('vrExitVr', 'Exit VR'), 'exitvr', PAD + 24, H - PAD - 44, RAIL_W - 48, 44, {
 danger: true,
 font: 'bold 18px Arial'
 });

 panel(MAIN_X, MAIN_Y, MAIN_W, HEADER_H, {
 radius: 26,
 top: 'rgba(11,18,30,0.96)',
 bottom: 'rgba(7,11,19,0.98)',
 border: currentPalette.edge,
 highlight: currentPalette.edge,
 glow: currentPalette.soft,
 glowBlur: 20
 });

 ctx.save();
 ctx.fillStyle = 'rgba(127,152,182,0.76)';
 ctx.font = 'bold 14px Arial';
 ctx.textAlign = 'left';
 ctx.textBaseline = 'top';
 ctx.fillText(this._tVR('vrActiveWorkspace','ACTIVE WORKSPACE'), MAIN_X + 30, MAIN_Y + 24);
 ctx.fillStyle = '#F4F7FB';
 ctx.font = 'bold 40px Arial';
 ctx.fillText(pageHeader.title, MAIN_X + 30, MAIN_Y + 46, MAIN_W - 320);
 ctx.fillStyle = 'rgba(163,191,219,0.80)';
 ctx.font = '20px Arial';
 ctx.fillText(pageHeader.subtitle, MAIN_X + 30, MAIN_Y + 92, MAIN_W - 360);
 ctx.restore();

 const statusText = state.statusMessage || `✨ ${this._tVR('vrReady','Ready')}`;
 const statusColor = statusText.includes('⚠') ? '#F59E0B' : statusText.includes('✔') ? '#34D399' : currentPalette.accent;
 statusPill(statusText, MAIN_X + MAIN_W - 344, MAIN_Y + 24, 314, statusColor);
 chip('v' + (window.APP_VERSION || ''), MAIN_X + MAIN_W - 144, MAIN_Y + 74, 114, '#94A3B8', {
 font: 'bold 15px Arial',
 text: 'rgba(218,231,247,0.72)'
 });

 if (state.currentPage === 'controls') {
 const fullW = BODY_W;
 const halfGap = 16;
 const halfW = Math.floor((fullW - halfGap) / 2);
 const rowTop = BODY_Y;
 const timeH = 190;
 const midY = rowTop + timeH + 16;
 const midH = 214;
 const locoY = midY + midH + 16;
 const locoH = BODY_BOTTOM - locoY;

 panel(BODY_X, rowTop, fullW, timeH, {
 radius: 24,
 top: 'rgba(20,16,9,0.96)',
 bottom: 'rgba(11,8,6,0.99)',
 border: 'rgba(245,158,11,0.28)',
 highlight: 'rgba(245,158,11,0.62)'
 });
 sectionTitle(this._tVR('vrTimeFlow', 'TIME FLOW'), BODY_X + 22, rowTop + 18, fullW - 44, '#F59E0B', this._tVR('vrTimeFlowSubtitle', 'Pick a simulation pace instantly.'));
 const timeTileY = rowTop + 78;
 const timeTileW = Math.floor((fullW - 22 * 2 - 12 * 3) / 4);
 const educational = !state.scientificMode;
 const liveMeta = educational ? this._tVR('educationalMotion', 'Illustrative motion') : '1×';
 const fastMeta = educational ? '5×' : '10×';
 const maxMeta = educational ? '10×' : `${MAX_SIMULATION_SPEED.toLocaleString()}×`;
 const timeActions = [
 { label: `⏸ ${this._tVR('paused', 'Pause')}`, action: 'speed0', active: state.timeSpeed === 0, meta: '0×' },
 { label: educational ? `▶ ${this._tVR('vrIllustrative', 'Illustrative')}` : `▶ ${this._tVR('vrLive', 'Live')}`, action: 'speed1', active: Math.abs(state.timeSpeed - 1) < 1e-6, meta: liveMeta },
 { label: `⏩ ${this._tVR('vrFast', 'Fast')}`, action: 'speed10', active: educational ? Math.abs(state.timeSpeed - 5) < 1e-6 : Math.abs(state.timeSpeed - 10) < 1e-6, meta: fastMeta },
 { label: `⏩⏩ ${this._tVR('vrMax', 'Max')}`, action: 'speed100', active: educational ? Math.abs(state.timeSpeed - 10) < 1e-6 : state.timeSpeed >= MAX_SIMULATION_SPEED, meta: maxMeta }
 ];
 timeActions.forEach((item, idx) => {
 tile(item.label, item.action, BODY_X + 22 + idx * (timeTileW + 12), timeTileY, timeTileW, 88, {
 active: item.active,
 accent: '#F59E0B',
 meta: item.meta,
 font: 'bold 23px Arial'
 });
 });
 if (state.scientificMode) {
 ctx.save();
 ctx.fillStyle = 'rgba(245,158,11,0.88)';
 ctx.font = '15px Arial';
 ctx.textAlign = 'left';
 ctx.textBaseline = 'top';
 ctx.fillText(this._tVR('scientificMoonPhasesApproximate', 'Moon positions are illustrative, not date-accurate.'), BODY_X + 22, rowTop + 172, fullW - 44);
 ctx.restore();
 }

 panel(BODY_X, midY, halfW, midH, {
 radius: 24,
 top: 'rgba(9,16,29,0.96)',
 bottom: 'rgba(6,10,18,0.99)',
 border: 'rgba(59,130,246,0.26)',
 highlight: 'rgba(59,130,246,0.56)'
 });
 sectionTitle(this._tVR('vrVisualLayers','VISUAL LAYERS'), BODY_X + 22, midY + 18, halfW - 44, '#60A5FA', this._tVR('vrVisualLayersSubtitle','World overlays and scale modes.'));
 const visualGridY = midY + 74;
 const visualTileW = Math.floor((halfW - 22 * 2 - 12) / 2);
 const visualTileH = 56;
 const visualItems = [
 { label: `🛰 ${this._tVR('toggleOrbits','Orbits')}`, action: 'orbits', active: state.orbitsVisible },
 { label: `🏷 ${this._tVR('toggleLabels','Labels')}`, action: 'labels', active: state.labelsVisible },
 { label: `⭐ ${this._tVR('toggleConstellations','Stars')}`, action: 'constellations', active: state.constellationsVisible },
 { label: `📏 ${this._tVR('toggleScale','Scale')}`, action: 'scale', active: state.realisticScale }
 ];
 visualItems.forEach((item, idx) => {
 const col = idx % 2;
 const row = Math.floor(idx / 2);
 tile(item.label, item.action, BODY_X + 22 + col * (visualTileW + 12), visualGridY + row * (visualTileH + 12), visualTileW, visualTileH, {
 active: item.active,
 accent: '#3B82F6',
 font: 'bold 20px Arial'
 });
 });

 panel(BODY_X + halfW + halfGap, midY, halfW, midH, {
 radius: 24,
 top: 'rgba(23,11,31,0.96)',
 bottom: 'rgba(11,6,18,0.99)',
 border: 'rgba(168,85,247,0.26)',
 highlight: 'rgba(168,85,247,0.56)'
 });
 sectionTitle(this._tVR('vrShipTools','SHIP TOOLS'), BODY_X + halfW + halfGap + 22, midY + 18, halfW - 44, '#C084FC', this._tVR('vrShipToolsSubtitle','Reset, discover, sound, and laser pointer controls.'));
 const toolX = BODY_X + halfW + halfGap + 22;
 const toolTileW = Math.floor((halfW - 22 * 2 - 12) / 2);
 const toolItems = [
 { label: `🔄 ${this._tVR('resetView','Reset')}`, action: 'reset', active: false },
 { label: `🎲 ${this._tVR('randomDiscovery','Discover')}`, action: 'discover', active: false },
 { label: state.audioEnabled ? `🔊 ${this._tVR('vrSound','Sound')}` : `🔇 ${this._tVR('vrSound','Sound')}`, action: 'sound', active: state.audioEnabled },
 { label: `🎯 ${this._tVR('vrLasers','Lasers')}`, action: 'togglelasers', active: state.lasersVisible }
 ];
 toolItems.forEach((item, idx) => {
 const col = idx % 2;
 const row = Math.floor(idx / 2);
 tile(item.label, item.action, toolX + col * (toolTileW + 12), visualGridY + row * (visualTileH + 12), toolTileW, visualTileH, {
 active: item.active,
 accent: '#A855F7',
 font: 'bold 20px Arial'
 });
 });

 panel(BODY_X, locoY, fullW, locoH, {
 radius: 24,
 top: 'rgba(8,23,24,0.96)',
 bottom: 'rgba(4,13,16,0.99)',
 border: 'rgba(16,185,129,0.30)',
 highlight: 'rgba(16,185,129,0.56)'
 });
 sectionTitle(this._tVR('vrLocomotion','LOCOMOTION'), BODY_X + 22, locoY + 18, fullW - 44, '#10B981', this._tVR('vrLocomotionSubtitle','Warp is pressure-based: hold both triggers only while you want speed.'));
 const warpBoxX = BODY_X + 22;
 const warpBoxY = locoY + 68;
 const warpBoxW = fullW - 44;
 const warpBoxH = Math.max(76, locoH - 90);
 panel(warpBoxX, warpBoxY, warpBoxW, warpBoxH, {
 radius: 20,
 top: state.starshipMode ? 'rgba(8,44,54,0.98)' : 'rgba(8,18,24,0.96)',
 bottom: state.starshipMode ? 'rgba(3,22,28,0.99)' : 'rgba(5,12,17,0.99)',
 border: state.starshipMode ? 'rgba(34,211,238,0.42)' : 'rgba(41,96,110,0.24)',
 highlight: state.starshipMode ? 'rgba(34,211,238,0.74)' : 'rgba(255,255,255,0.06)',
 glow: state.starshipMode ? 'rgba(34,211,238,0.42)' : ''
 });
 if (state.starshipMode) {
 ctx.save();
 rr(warpBoxX, warpBoxY, warpBoxW, warpBoxH, 20);
 ctx.clip();
 let ws = 10811;
 const wr = () => { ws = (ws * 1103515245 + 12345) & 0x7fffffff; return ws / 0x7fffffff; };
 for (let i = 0; i < 24; i++) {
 const ly = warpBoxY + 10 + wr() * (warpBoxH - 20);
 const len = 30 + wr() * 180;
 const lx = warpBoxX + wr() * (warpBoxW - len - 20);
 ctx.strokeStyle = `rgba(103,232,249,${(0.08 + wr() * 0.28).toFixed(2)})`;
 ctx.lineWidth = 1 + wr() * 1.3;
 ctx.beginPath();
 ctx.moveTo(lx, ly);
 ctx.lineTo(lx + len, ly);
 ctx.stroke();
 }
 ctx.restore();
 }
 ctx.save();
 ctx.fillStyle = state.starshipMode ? '#CFFAFE' : '#DDF2F2';
 ctx.font = 'bold 28px Arial';
 ctx.textAlign = 'center';
 ctx.textBaseline = 'middle';
 ctx.fillText(state.starshipMode ? `🚀 ${this._tVR('vrWarpEngaged','Warp drive engaged')}` : `🚀 ${this._tVR('vrWarpStandby','Warp drive standby')}`, warpBoxX + warpBoxW / 2, warpBoxY + 28, warpBoxW - 32);
 ctx.fillStyle = state.starshipMode ? 'rgba(173,244,255,0.92)' : 'rgba(146,201,203,0.78)';
 ctx.font = '19px Arial';
 ctx.fillText(state.starshipMode ? this._tVR('vrWarpRelease','Release either trigger to drop back to normal speed.') : this._tVR('vrWarpHold','Press and hold both triggers together to accelerate to 20×.'), warpBoxX + warpBoxW / 2, warpBoxY + warpBoxH - 26, warpBoxW - 48);
 ctx.restore();
 const snapLabel = state.snapTurn
  ? this._tVR('vrSnapOn','ON (30°)')
  : this._tVR('vrSnapOff','OFF (smooth)');
 tile(`🔄 ${this._tVR('vrSnapTurn','Snap Turn')}  ${snapLabel}`, 'snapTurn', warpBoxX + 18, warpBoxY + warpBoxH / 2 - 18, warpBoxW - 36, 52, {
 active: state.snapTurn,
 accent: '#10B981',
 font: 'bold 21px Arial'
 });
 }
 else if (state.currentPage === 'navigate') {
 const catalog = this.getVRNavCatalog();
 const topCardH = 124;
 const gridY = BODY_Y + topCardH + 18;
 const footerY = BODY_BOTTOM - 74;
 const itemGap = 12;
 const cols = 4;
 const itemW = Math.floor((BODY_W - itemGap * (cols - 1)) / cols);
 const itemH = 74;
 const catGap = 10;
 const catW = Math.floor((BODY_W - catGap * (catalog.length - 1)) / catalog.length);

 panel(BODY_X, BODY_Y, BODY_W, topCardH, {
 radius: 24,
 top: 'rgba(8,18,32,0.96)',
 bottom: 'rgba(5,11,20,0.99)',
 border: 'rgba(56,189,248,0.28)',
 highlight: 'rgba(56,189,248,0.58)'
 });
 sectionTitle(this._tVR('vrDestinationClass','DESTINATION CLASS'), BODY_X + 22, BODY_Y + 16, BODY_W - 44, '#38BDF8', this._tVR('vrDestinationSubtitle','Choose a group, then tap a destination card.'));
 catalog.forEach((cat, idx) => {
 const active = state.currentCategory === cat.id;
 tile(cat.label, `cat:${cat.id}`, BODY_X + idx * (catW + catGap), BODY_Y + 58, catW, 44, {
 active,
 accent: '#38BDF8',
 radius: 22,
 font: active ? 'bold 18px Arial' : '17px Arial'
 });
 });

 const curCat = catalog.find(c => c.id === state.currentCategory) || catalog[0];
 const items = curCat?.items || [];
 const perPage = 16;
 const offset = state.scrollOffset || 0;
 const page = items.slice(offset, offset + perPage);
 const pageCount = Math.max(1, Math.ceil(items.length / perPage));
 const currentPage = Math.floor(offset / perPage) + 1;

 panel(BODY_X, gridY, BODY_W, footerY - gridY - 16, {
 radius: 24,
 top: 'rgba(10,17,29,0.96)',
 bottom: 'rgba(6,10,18,0.99)',
 border: 'rgba(86,160,210,0.18)',
 highlight: 'rgba(255,255,255,0.06)'
 });
 sectionTitle(this._tVR('vrTargetGrid','TARGET GRID'), BODY_X + 22, gridY + 16, BODY_W - 44, '#7DD3FC', `${items.length} ${this._tVR('vrDestinationsIn','destinations in')} ${curCat.label}.`);
 page.forEach((item, idx) => {
 const col = idx % cols;
 const row = Math.floor(idx / cols);
 tile(item.label, `navigate-to:${item.id}`, BODY_X + 22 + col * (itemW + itemGap), gridY + 58 + row * (itemH + itemGap), itemW - 22, itemH, {
 align: 'left',
 accent: '#38BDF8',
 font: 'bold 20px Arial',
 meta: this._tVR('vrJumpNow','Jump now')
 });
 });

 const navBtnW = 182;
 if (offset > 0) tile(`◀ ${this._tVR('vrPrevious','Previous')}`, 'scroll:prev', BODY_X, footerY, navBtnW, 56, {
 accent: '#60A5FA',
 font: 'bold 20px Arial'
 });
 chip(`${currentPage} / ${pageCount}`, BODY_X + Math.floor((BODY_W - 180) / 2), footerY + 11, 180, '#7DD3FC', {
 font: 'bold 18px Arial'
 });
 if (offset + perPage < items.length) tile(`${this._tVR('vrNext','Next')} ▶`, 'scroll:next', BODY_X + BODY_W - navBtnW, footerY, navBtnW, 56, {
 accent: '#60A5FA',
 font: 'bold 20px Arial'
 });
 tile(`🛰 ${this._tVR('vrResetOverview','Reset to solar-system overview')}`, 'reset', BODY_X, BODY_BOTTOM - 8, BODY_W, 52, {
 accent: '#38BDF8',
 font: 'bold 22px Arial'
 });
 }
 else if (state.currentPage === 'info') {
 if (info) {
 const ts = typeStyle(info.type);
 const heroH = 184;
 const descY = BODY_Y + heroH + 18;
 const descH = BODY_BOTTOM - descY - 8;
 panel(BODY_X, BODY_Y, BODY_W, heroH, {
 radius: 24,
 top: 'rgba(8,24,20,0.96)',
 bottom: 'rgba(6,13,15,0.99)',
 border: ts.accent + '44',
 highlight: ts.accent + '88',
 glow: ts.accent + '33',
 glowBlur: 18
 });
 ctx.save();
 const halo = ctx.createRadialGradient(BODY_X + BODY_W * 0.18, BODY_Y + 78, 0, BODY_X + BODY_W * 0.18, BODY_Y + 78, 140);
 halo.addColorStop(0, ts.accent + '33');
 halo.addColorStop(1, 'rgba(0,0,0,0)');
 ctx.fillStyle = halo;
 ctx.fillRect(BODY_X, BODY_Y, BODY_W, heroH);
 ctx.restore();
 ctx.save();
 ctx.fillStyle = '#D7E6F5';
 ctx.font = 'bold 16px Arial';
 ctx.textAlign = 'left';
 ctx.textBaseline = 'top';
 ctx.fillText(this._tVR('vrSelectedObject','SELECTED OBJECT'), BODY_X + 28, BODY_Y + 22);
 ctx.fillStyle = '#FFFFFF';
 ctx.font = 'bold 46px Arial';
 ctx.fillText(info.name || this._tVR('vrUnknownObject','Unknown Object'), BODY_X + 28, BODY_Y + 48, BODY_W - 280);
 ctx.restore();
 chip(`${ts.icon}  ${(info.type || 'Celestial Object').toUpperCase()}`, BODY_X + 28, BODY_Y + 110, 280, ts.accent, {
 top: ts.badge,
 bottom: ts.badge,
 border: ts.accent + '55',
 text: ts.accent,
 font: 'bold 16px Arial'
 });

 const orbitalPeriodDays = info.orbitalPeriodDays;
 const periodValue = orbitalPeriodDays != null
  ? orbitalPeriodDays >= 365.25
   ? `${(orbitalPeriodDays / 365.25).toFixed(orbitalPeriodDays >= 3652.5 ? 0 : 1)} ${this._tVR('years','years')}`
   : `${Number(orbitalPeriodDays.toFixed(orbitalPeriodDays < 10 ? 2 : 1))} ${this._tVR('days','days')}`
  : info.rotationPeriodHours != null
   ? `${Number(info.rotationPeriodHours.toFixed(1))} ${this._tVR('hours','hours')}`
   : '—';
 const stats = [
 { label: this._tVR('distance','Distance'), value: info.distance ?? '—' },
 { label: this._tVR('vrDiameter','Diameter'), value: info.size ?? '—' },
 { label: this._tVR('vrPeriod','Period'), value: periodValue }
 ];
 const statW = 188;
 stats.forEach((stat, idx) => {
 panel(BODY_X + BODY_W - 28 - statW * (3 - idx) - 12 * (2 - idx), BODY_Y + 32, statW, 108, {
 radius: 18,
 top: 'rgba(11,21,26,0.96)',
 bottom: 'rgba(6,10,16,0.99)',
 border: 'rgba(158,197,208,0.16)',
 highlight: 'rgba(255,255,255,0.07)'
 });
 ctx.save();
 const sx = BODY_X + BODY_W - 28 - statW * (3 - idx) - 12 * (2 - idx);
 ctx.fillStyle = 'rgba(134,171,186,0.78)';
 ctx.font = 'bold 14px Arial';
 ctx.textAlign = 'center';
 ctx.textBaseline = 'top';
 ctx.fillText(stat.label.toUpperCase(), sx + statW / 2, BODY_Y + 48, statW - 20);
 ctx.fillStyle = '#F4F7FB';
 ctx.font = 'bold 23px Arial';
 ctx.textBaseline = 'middle';
 ctx.fillText(stat.value, sx + statW / 2, BODY_Y + 102, statW - 18);
 ctx.restore();
 });

 panel(BODY_X, descY, BODY_W, descH, {
 radius: 24,
 top: 'rgba(9,18,25,0.96)',
 bottom: 'rgba(5,10,16,0.99)',
 border: 'rgba(103,152,171,0.18)',
 highlight: 'rgba(255,255,255,0.07)'
 });
 sectionTitle(this._tVR('vrFieldNotes','FIELD NOTES'), BODY_X + 22, descY + 16, BODY_W - 44, ts.accent, this._tVR('vrFieldNotesSubtitle','A concise description of the selected target.'));
 const fieldNotes = [info.description, info.funFact && `💡 ${info.funFact}`]
  .filter(Boolean)
  .join('\n\n') || this._tVR('vrNoDescription','No description available.');
 wrapText(fieldNotes, BODY_X + 24, descY + 62, BODY_W - 48, 28, Math.max(4, Math.floor((descH - 78) / 28)), 'rgba(169,205,222,0.86)', '21px Arial');
 }
 else {
 panel(BODY_X, BODY_Y, BODY_W, BODY_BOTTOM - BODY_Y, {
 radius: 24,
 top: 'rgba(8,22,20,0.96)',
 bottom: 'rgba(5,12,13,0.99)',
 border: 'rgba(52,211,153,0.22)',
 highlight: 'rgba(52,211,153,0.56)'
 });
 ctx.save();
 const cx = BODY_X + BODY_W / 2;
 const cy = BODY_Y + (BODY_BOTTOM - BODY_Y) / 2 - 24;
 const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 180);
 glow.addColorStop(0, 'rgba(52,211,153,0.18)');
 glow.addColorStop(1, 'rgba(0,0,0,0)');
 ctx.fillStyle = glow;
 ctx.fillRect(BODY_X, BODY_Y, BODY_W, BODY_BOTTOM - BODY_Y);
 ctx.fillStyle = '#8DE2C1';
 ctx.font = '64px Arial';
 ctx.textAlign = 'center';
 ctx.textBaseline = 'middle';
 ctx.fillText('◎', cx, cy - 54);
 ctx.fillStyle = '#F4F7FB';
 ctx.font = 'bold 34px Arial';
 ctx.fillText(this._tVR('vrPointInspect','Point at an object to inspect it'), cx, cy + 10, BODY_W - 80);
 ctx.fillStyle = 'rgba(160,206,192,0.82)';
 ctx.font = '22px Arial';
 ctx.fillText(this._tVR('vrTriggerInspect','Trigger selects the target and opens this page with stats and notes.'), cx, cy + 56, BODY_W - 120);
 ctx.restore();
 }
 }

 panel(MAIN_X, H - PAD - STATUS_H, MAIN_W, STATUS_H, {
 radius: 20,
 top: 'rgba(8,12,20,0.98)',
 bottom: 'rgba(5,8,14,0.99)',
 border: 'rgba(113,148,187,0.12)',
 highlight: 'rgba(255,255,255,0.06)'
 });
 ctx.save();
 ctx.fillStyle = statusColor;
 ctx.font = '20px Arial';
 ctx.textAlign = 'left';
 ctx.textBaseline = 'middle';
 ctx.fillText(statusText, MAIN_X + 24, H - PAD - STATUS_H / 2, MAIN_W - 210);
 ctx.fillStyle = 'rgba(202,218,236,0.34)';
 ctx.font = '15px Arial';
 ctx.textAlign = 'right';
 ctx.fillText('v' + (window.APP_VERSION || ''), MAIN_X + MAIN_W - 22, H - PAD - STATUS_H / 2);
 ctx.restore();

 if (this.vrUIPanel?.material?.map) {
 this.vrUIPanel.material.map.needsUpdate = true;
 }
 }


 focusVRTarget(targetId) {
 const app = window.app || this;
 const module = app.solarSystemModule;
 if (!module) return false;

 let target = this.vrQuickNavMap?.get(targetId);
 if (!target && typeof module.getQuickNavTargets === 'function') {
 const fallback = module.getQuickNavTargets().find(item => item.id === targetId);
 target = fallback?.object;
 }

 if (!target) {
 this.updateVRStatus(`⚠️ ${this._tVR('vrTargetUnavailable','Target not available')}: ${targetId}`);
 return false;
 }

 // Always call focusOnObject to set focusedObject, chase-cam, time speed etc.
 module.focusOnObject(target, this.camera, this.controls);

 // In VR the XR session owns camera.position — focusOnObject's camera moves
 // are ignored. Teleport the dolly instead so the user actually goes there.
 if (this.renderer.xr.isPresenting) {
 this.teleportVRToObject(target);
 // Dismiss nav menu; show compact info overlay to the side
 this._showVRInfoOverlay();
 } else {
 const info = typeof module.getObjectInfo === 'function' ? module.getObjectInfo(target) : null;
 if (info) {
 this.vrLastObjectInfo = info;
 window.app?.uiManager?.updateInfoPanel(info, target);
 if (this.vrNavState) this.vrNavState.currentPage = 'info';
 }
 }

 window.app?.uiManager?.setQuickNavValue?.(targetId);
 const name = target.userData?.id ? this._vrTargetLabel(target.userData.id, target.userData.name || this._tVR('vrObject','Object')) : (target.userData?.name || this._tVR('vrObject','Object'));
 this.updateVRStatus(`✔ → ${name}`);
 this.requestVRMenuRefresh();
 return true;
 }

 navigateVRTarget(value) {
 const app = window.app || this;
 if (!app || typeof app.findObjectByNavigationValue !== 'function') {
 // fallback: try focusVRTarget
 this.focusVRTarget(value);
 return;
 }
 const target = app.findObjectByNavigationValue(value);
 if (!target) {
 this.updateVRStatus(`⚠️ ${this._tVR('vrNotFound','Not found')}: ${value}`);
 return;
 }
 const module = app.solarSystemModule;

 // Always call focusOnObject to set focusedObject, chase-cam, time speed etc.
 if (module?.focusOnObject) module.focusOnObject(target, this.camera, this.controls);

 // In VR the XR session owns camera.position — focusOnObject's camera moves
 // are ignored. Teleport the dolly instead so the user actually goes there.
 if (this.renderer.xr.isPresenting) {
 this.teleportVRToObject(target);
 // Dismiss nav menu; show compact info overlay to the side
 this._showVRInfoOverlay();
 }

 const info = typeof module?.getObjectInfo === 'function' ? module.getObjectInfo(target) : null;
 if (info) {
 this.vrLastObjectInfo = info;
 app.uiManager?.updateInfoPanel(info, target);
 }
 if (this.vrNavState) this.vrNavState.currentPage = 'info';
 const name = target.userData?.id
  ? this._vrTargetLabel(target.userData.id, target.userData.name || value)
  : (target.userData?.name || value);
 this.updateVRStatus(`✔ → ${name}`);
 this.requestVRMenuRefresh();
 }


 onSelectStart(controller, index) {
 // Handle controller trigger press
 if (DEBUG.VR) console.log(`[VR] Controller ${index} trigger pressed`);
 controller.userData.selecting = true;

 const isHandTapRelease = controller.userData._processHandSelectOnRelease === true;
 controller.userData._processHandSelectOnRelease = false;
 if (controller.userData.isHandTracking && !isHandTapRelease && !this.vrUIPanel?.visible) {
 const gesture = this._vrHandGestures[index];
 if (!gesture) return;
 if (gesture.active) return;

 if (this.panState.controllerIndex === index) this.panState.active = false;
 if (this.grabRotateState.controllerIndex === index) this.grabRotateState.active = false;
 gesture.moved = false;
 for (const otherGesture of this._vrHandGestures) {
 if (otherGesture !== gesture && otherGesture.active) {
 otherGesture.moved = true;
 gesture.moved = true;
 }
 }
 gesture.active = true;
 const wrist = this._getVRHandWrist(index);
 const position = wrist?.position || controller.position;
 const rotation = wrist?.quaternion || controller.quaternion;
 gesture.startPosition.copy(position);
 gesture.lastPosition.copy(position);
 gesture.startRotation.copy(rotation);
 gesture.lastRotation.copy(rotation);
 gesture.target = this._findVRHandGrabTarget(controller);
 this.updateVRStatus(`🤚 ${this._tVR('vrHandManipulate','Pinch and move: pan/zoom; twist your wrist: rotate/tilt')}`);
 return;
 }
 
 // Check if grip button is also held for zoom
 const session = this.renderer.xr.getSession();
 let gripHeld = false;
 if (session) {
 const inputSources = session.inputSources;
 for (let i = 0; i < inputSources.length; i++) {
 const gamepad = inputSources[i].gamepad;
 if (gamepad && gamepad.buttons[1] && gamepad.buttons[1].pressed) {
 gripHeld = true;
 break;
 }
 }
 }
 
 // Setup raycaster for pointing (reuse pre-allocated objects)
 this._vrTempMatrix.identity().extractRotation(controller.matrixWorld);
 
 this._vrRaycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
 this._vrRaycaster.ray.direction.set(0, 0, -1).applyMatrix4(this._vrTempMatrix);
 this._vrRaycaster.camera = this.camera;
 
 // Use local reference for readability
 const raycaster = this._vrRaycaster;
 
 // First, check for VR UI interaction
 if (this.vrUIPanel && this.vrUIPanel.visible) {
 if (DEBUG.VR) console.log('[VR] Checking UI button clicks');
 const intersects = raycaster.intersectObject(this.vrUIPanel);
 
 if (intersects.length > 0) {
 const uv = intersects[0].uv;
 const canvasWidth = this.vrUICanvas?.width || 1024;
 const canvasHeight = this.vrUICanvas?.height || 640;
 const x = uv.x * canvasWidth;
 const y = (1 - uv.y) * canvasHeight;
 if (DEBUG.VR) console.log(`[VR] UI clicked at (${Math.round(x)}, ${Math.round(y)})`);
 
 // Check which button was clicked
 // IMP-10: Expand logical hit target to at least 80px height to compensate for controller jitter
 const MIN_HIT_H = 80;
 let buttonFound = false;
 for (const btn of this.vrButtons) {
 const hitExpand = Math.max(0, (MIN_HIT_H - btn.h) / 2);
 if (x >= btn.x && x <= btn.x + btn.w && 
 y >= btn.y - hitExpand && y <= btn.y + btn.h + hitExpand) {
 if (DEBUG.VR) console.log(`[VR] Button clicked: "${btn.label}" - Action: ${btn.action}`);
 this.handleVRAction(btn.action);
 this.flashVRButton(btn);
 this.triggerVRHaptic(index, 0.4, 60); // Light haptic click
 buttonFound = true;
 break;
 }
 }
 
 if (DEBUG.VR && !buttonFound) {
 console.log(`[VR] No button at (${Math.round(x)}, ${Math.round(y)})`);
 }
 return; // Don't check for object selection if we clicked UI
 }
 }
 
 // If UI wasn't clicked, check for object selection (planets, moons, spacecraft, etc.)
 const app = window.app || this;
 const module = app.solarSystemModule;
 const pickPool = module?.pickableObjects?.length ? module.pickableObjects : this.scene.children;
 const intersects = raycaster.intersectObjects(pickPool, true);
 
 if (intersects.length > 0 && module) {
 // Walk up the parent chain to find the named root object (planets, moons, and
 // multi-mesh spacecraft store their identifier on userData.name, not mesh.name).
 let hitObject = null;
 for (let i = 0; i < intersects.length; i++) {
 // Skip invisible descendants (such as hidden THREE.Sprite labels)
 let node = intersects[i].object;
 let visible = true;
 while (node && node !== this.scene) {
 if (node.visible === false) {
 visible = false;
 break;
 }
 node = node.parent;
 }
 if (!visible) continue;

 let candidate = intersects[i].object;
 let found = null;
 while (candidate && candidate !== this.scene) {
 if (candidate.userData?.name) {
 found = candidate;
 break;
 }
 candidate = candidate.parent;
 }
 if (found && found.visible !== false) {
 hitObject = found;
 break;
 }
 }

 if (hitObject && module.focusOnObject) {
 const objName = hitObject.userData?.name || hitObject.name || 'Object';
 if (DEBUG.VR) console.log('[VR] Selected:', objName);
 
 // Fetch object info for display
 const infoForPanel = typeof module.getObjectInfo === 'function' ? module.getObjectInfo(hitObject) : null;

 // If grip+trigger held, zoom VERY close for inspection
 if (gripHeld) {
 this.zoomToObject(hitObject, 'close');
 if (DEBUG.VR) console.log('[VR] Zooming to:', objName);
 if (infoForPanel) {
 this.vrLastObjectInfo = infoForPanel;
 app.uiManager?.updateInfoPanel(infoForPanel, hitObject);
 }
 this._showVRInfoOverlay();
 this.updateVRStatus(`🔍 ${this._tVR('vrInspecting','Inspecting')}: ${objName}`);
 this.requestVRMenuRefresh();
 this.triggerVRHaptic(index, 0.8, 100); // Stronger pulse for close zoom
 } else {
 // Normal focus – teleport dolly, show info overlay to the side
 module.focusOnObject(hitObject, this.camera, this.controls);
 if (this.renderer.xr.isPresenting) this.teleportVRToObject(hitObject);
 if (DEBUG.VR) console.log('[VR] Focused on:', objName);
 if (infoForPanel) {
 this.vrLastObjectInfo = infoForPanel;
 app.uiManager?.updateInfoPanel(infoForPanel, hitObject);
 }
 this._showVRInfoOverlay();
 this.updateVRStatus(`✔️ ${objName}`);
 this.requestVRMenuRefresh();
 this.triggerVRHaptic(index, 0.6, 80); // Medium pulse for selection
 }
 }
 }
 }
 
 onSelectEnd(controller, index) {
 // Handle controller trigger release
 controller.userData.selecting = false;

 const gesture = this._vrHandGestures[index];
 if (gesture?.active) {
 const shouldSelect = !gesture.moved;
 gesture.active = false;
 this._vrTwoHandGesture.active = false;
 gesture.target = null;
 if (shouldSelect) {
 controller.userData._processHandSelectOnRelease = true;
 this.onSelectStart(controller, index);
 controller.userData.selecting = false;
 }
 }
 }
 
 onSqueezeStart(controller, index) {
 if (controller.userData.isHandTracking && controller.userData.selecting) return;
 const handedness = controller.userData?.handedness ||
 (index === 0 ? 'left' : 'right');

 // RIGHT GRIP while menu is open: drag the panel to reposition it
 if (handedness === 'right' && this.vrUIPanel?.visible) {
 this.vrPanelDrag.active = true;
 this.vrPanelDrag.controllerIndex = index;
 // Both panel and controller are children of dolly — offset is dolly-local
 this._vrPanelDragOffset.subVectors(this.vrUIPanel.position, controller.position);
 this.triggerVRHaptic(index, 0.4, 50);
 if (DEBUG.VR) console.log('[VR] Panel drag START');
 this.updateVRStatus(`✋ ${this._tVR('vrMovePanel','Move panel — release grip to drop')}`);
 return; // Don’t start grab-to-rotate while dragging panel
 }

 // RIGHT GRIP with the menu closed: move sideways/up to pan and forward/back to zoom.
 if (handedness === 'right' && !this.panState.active) {
 this.panState.active = true;
 this.panState.controllerIndex = index;
 this.panState.lastPosition.copy(controller.position);
 this.triggerVRHaptic(index, 0.4, 50);
 this.updateVRStatus(`✋ ${this._tVR('vrPanZoom','Grip and move to pan and zoom')}`);
 return;
 }

 // LEFT GRIP: grab-to-rotate the scene
 if (handedness === 'left' && !this.grabRotateState.active) {
 // Start grab-to-rotate with left controller
 this.grabRotateState.active = true;
 this.grabRotateState.controllerIndex = index;
 
 // Store starting position and rotation
 this.grabRotateState.startPosition.copy(controller.position);
 this.grabRotateState.startDollyRotation.copy(this.dolly.rotation);
 this.grabRotateState.lastPosition.copy(this.grabRotateState.startPosition);
 
 this.triggerVRHaptic(index, 0.5, 80); // Confirm grab start
 if (DEBUG.VR) console.log('🤚 [VR] Grab-to-rotate STARTED (LEFT GRIP)');
 this.updateVRStatus(`🤚 ${this._tVR('vrGrabRotate','Grab & Move to Rotate View')}`);
 }
 }
 
 onSqueezeEnd(controller, index) {
 if (controller.userData.isHandTracking && controller.userData.selecting) return;
 // End panel drag (right grip)
 if (this.vrPanelDrag.active && this.vrPanelDrag.controllerIndex === index) {
 this.vrPanelDrag.active = false;
 this.vrPanelDrag.controllerIndex = -1;
 this._billboardVRPanel(); // face user wherever it landed
 this.triggerVRHaptic(index, 0.2, 30);
 if (DEBUG.VR) console.log('[VR] Panel drag END');
 this.updateVRStatus(`✨ ${this._tVR('vrReadyInteraction','Ready for interaction')}`);
 return;
 }
 // End right-grip pan/zoom
 if (this.panState.active && this.panState.controllerIndex === index) {
 this.panState.active = false;
 this.panState.controllerIndex = -1;
 this.updateVRStatus(`✨ ${this._tVR('vrReadyInteraction','Ready for interaction')}`);
 return;
 }
 // End grab-to-rotate (left grip)
 if (this.grabRotateState.active && this.grabRotateState.controllerIndex === index) {
 this.grabRotateState.active = false;
 this.grabRotateState.controllerIndex = -1;
 
 if (DEBUG.VR) console.log('✋ [VR] Grab-to-rotate ENDED');
 this.updateVRStatus(`✨ ${this._tVR('vrReadyInteraction','Ready for interaction')}`);
 }
 }
 
 zoomToObject(object, zoomLevel = 'normal') {
 // VR zoom function - moves dolly close to object
 if (!this.dolly || !object) return;
 
 const targetPosition = this._vrTargetPos;
 object.getWorldPosition(targetPosition);
 
 // Calculate distance based on object size and zoom level
 let objectRadius = 1;
 if (object.userData && object.userData.radius) {
 objectRadius = object.userData.radius;
 } else if (object.geometry) {
 object.geometry.computeBoundingSphere();
 if (object.geometry.boundingSphere) {
 objectRadius = object.geometry.boundingSphere.radius;
 }
 }
 
 // Distance multipliers
 let distanceMultiplier;
 switch(zoomLevel) {
 case 'close':
 distanceMultiplier = 2.5; // Very close for inspection
 break;
 case 'medium':
 distanceMultiplier = 5;
 break;
 case 'far':
 default:
 distanceMultiplier = 10;
 break;
 }
 
 const distance = objectRadius * distanceMultiplier;
 
 // Get camera direction
 const xrCamera = this.renderer.xr.getCamera();
 const cameraDirection = this._vrDirScratch;
 xrCamera.getWorldDirection(cameraDirection);
 
 // Move dolly to position behind object (from camera perspective)
 const newPosition = this._vrPosScratch.copy(targetPosition).sub(
 cameraDirection.multiplyScalar(distance)
 );
 
 // Smoothly move dolly
 this.dolly.position.copy(newPosition);
 if (DEBUG.VR) console.log(`[VR] Zoomed to ${object.userData?.name || 'object'} at distance ${distance.toFixed(2)}`);
 }

 /**
 * Teleport the VR dolly to a good viewing position for the given object.
 * This is the VR equivalent of focusOnObject() camera movement — in VR the
 * XR session owns camera.position so we must move the dolly instead.
 */
 teleportVRToObject(object) {
 if (!this.dolly || !object) return;

 const ud = object.userData || {};
 const targetPos = this._vrTargetPos;
 const isConstellation = ud.type === 'constellation' && ud.centerPosition;
 if (isConstellation) {
 targetPos.set(ud.centerPosition.x, ud.centerPosition.y, ud.centerPosition.z);
 } else {
 object.getWorldPosition(targetPos);
 }

 // Mirror the distance logic from SolarSystemModule.focusOnObject
 const radius = ud.radius || ud.actualSize || 1;
 let distance;
 if (ud.type === 'constellation') {
 distance = 0;
 } else if (ud.type === 'galaxy' || ud.type === 'nebula') {
 distance = (ud.radius || 500) * 3;
 } else if (ud.isSpacecraft && ud.orbitPlanet) {
 distance = Math.max(radius * 8, 0.5);
 } else if (ud.type === 'moon' || ud.parentPlanet) {
 distance = Math.max(radius * 3, 0.3);
 } else if (ud.type === 'DwarfPlanet') {
 distance = Math.max(radius * 2, 0.3);
 } else if (ud.isComet) {
 distance = 40;
 } else if (ud.isSpacecraft) {
 distance = Math.max(radius * 5, 1);
 } else if (ud.type === 'asteroidBelt' || ud.type === 'kuiperBelt') {
 distance = radius * 3;
 } else if (ud.type === 'oortCloud') {
 distance = radius * 0.6;
 } else if (ud.type === 'heliopause') {
 distance = radius * 0.5;
 } else {
 // Planets: allow close surface views (1.5x radius = just above surface)
 distance = Math.max(radius * 2.5, 2);
 }

 // Direction from origin → target (planets orbit sun at origin, so this
 // places the user "outside" the object with origin/sun behind them).
 // For objects near origin (sun) use a default approach vector.
 const approachDir = this._vrDirScratch;
 const flatDist = Math.sqrt(targetPos.x * targetPos.x + targetPos.z * targetPos.z);
 if (flatDist > 1) {
 approachDir.set(targetPos.x / flatDist, 0, targetPos.z / flatDist);
 } else {
 approachDir.set(0, 0, 1); // default: come from +Z for sun/origin
 }

 // Position dolly behind/slightly above the object
 const tangentX = -approachDir.z;
 const tangentZ = approachDir.x;
 const sideOffset = isConstellation ? 200 : distance * 0.55;
 const newDollyPos = this._vrPosScratch.set(
 isConstellation ? 0 : targetPos.x - approachDir.x * distance + tangentX * sideOffset,
 isConstellation ? 0 : targetPos.y + distance * 0.3,
 isConstellation ? Math.min(200, CONFIG.CAMERA.startPos.z) : targetPos.z - approachDir.z * distance + tangentZ * sideOffset
 );

 // Rotate dolly so the user faces the object.
 // dx/dz is the vector from dolly toward the target (i.e. -approachDir * distance).
 // We need atan2(-dx, -dz) = atan2(approachDir.x, approachDir.z) so the camera's
 // -Z axis points at the target (Three.js: dolly.rotation.y=θ → camera faces (-sinθ, 0, -cosθ)).
 const dx = targetPos.x - newDollyPos.x;
 const dz = targetPos.z - newDollyPos.z;
 const facing = Math.atan2(-dx, -dz); // ← was atan2(dx, dz) which faced AWAY from target

 this.dolly.position.copy(newDollyPos);
 this.dolly.rotation.set(0, facing, 0);
 this.dolly.updateMatrixWorld(true);

 // Adjust near clip plane for small objects in VR (prevents "donut" clipping)
 const nearForVR = Math.min(0.1, Math.max(radius * 0.02, 0.01));
 this.camera.near = nearForVR;
 this.camera.updateProjectionMatrix();
 this._vrTrackedObject = isConstellation || ud.type === 'galaxy' || ud.type === 'nebula'
  || ud.type === 'milkyWay' ? null : object;
 if (this._vrTrackedObject) {
 this._vrTrackedObjectLastPosition.copy(targetPos);
 }

 if (isConstellation) {
 const dx = targetPos.x - this.dolly.position.x;
 const dz = targetPos.z - this.dolly.position.z;
 const horizontal = Math.hypot(dx, dz);
 const pitch = Math.atan2(targetPos.y - this.dolly.position.y, horizontal);
 const yaw = Math.atan2(-dx, -dz);
 this.dolly.rotation.set(pitch, yaw, 0, 'YXZ');
 this.dolly.updateMatrixWorld(true);
 const module = window.app?.solarSystemModule;
 if (module && !module.constellationsVisible) module.toggleConstellations(true);
 module?.highlightConstellation(object);
 }

 const name = ud.name || object.name || 'object';
 if (DEBUG.VR) {
 console.log(`[VR] Teleported to "${name}" — dolly (${newDollyPos.x.toFixed(1)}, ${newDollyPos.y.toFixed(1)}, ${newDollyPos.z.toFixed(1)}), dist=${distance.toFixed(1)}, near=${nearForVR.toFixed(3)}, facing ${(facing * 180 / Math.PI).toFixed(1)}°`);
 }
 }

 updateVRFocusTracking() {
 if (!this.renderer.xr.isPresenting || !this._vrTrackedObject) return;
 this._vrTrackedObject.getWorldPosition(this._vrTrackedObjectPosition);
 this._vrTrackingDelta.subVectors(this._vrTrackedObjectPosition, this._vrTrackedObjectLastPosition);
 if (this._vrTrackingDelta.lengthSq() > 0) {
 this.dolly.position.add(this._vrTrackingDelta);
 this._vrTrackedObjectLastPosition.copy(this._vrTrackedObjectPosition);
 }
 }


 // ═══════════════════════════════════════════════════════════
 // RADIAL QUICK-NAV WHEEL (left thumbstick hold)
 // ═══════════════════════════════════════════════════════════

 _vrRadialItems() {
   return [
     { id:'sun', label:`☀️ ${this._vrTargetLabel('sun','Sun')}`, color:'#FFD700' },
     { id:'mercury', label:`☿ ${this._vrTargetLabel('mercury','Mercury')}`, color:'#A8A8A8' },
     { id:'venus', label:`♀ ${this._vrTargetLabel('venus','Venus')}`, color:'#E8C87A' },
     { id:'earth', label:`🌍 ${this._vrTargetLabel('earth','Earth')}`, color:'#4FC3F7' },
     { id:'mars', label:`♂ ${this._vrTargetLabel('mars','Mars')}`, color:'#EF5350' },
     { id:'jupiter', label:`♃ ${this._vrTargetLabel('jupiter','Jupiter')}`, color:'#FFA726' },
     { id:'saturn', label:`♄ ${this._vrTargetLabel('saturn','Saturn')}`, color:'#FFCC80' },
     { id:'neptune', label:`♆ ${this._vrTargetLabel('neptune','Neptune')}`, color:'#5C6BC0' }
   ];
  }

  _ensureVRRadialPanel() {
    if (this._vrRadialPanel) return;
    const SZ = 512;
    const canvas = document.createElement('canvas');
    canvas.width = SZ; canvas.height = SZ;
    this._vrRadialCanvas = canvas;
    this._vrRadialCtx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    const geo = new THREE.PlaneGeometry(0.52, 0.52);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    this._vrRadialPanel = new THREE.Mesh(geo, mat);
    this._vrRadialPanel.renderOrder = 20;
    this._vrRadialPanel.frustumCulled = false;
    const leftCtrl = this.controllers[0];
    if (leftCtrl) {
      this._vrRadialPanel.position.set(0, 0.06, -0.06);
      this._vrRadialPanel.rotation.x = -Math.PI / 5;
      leftCtrl.add(this._vrRadialPanel);
    } else { this.dolly.add(this._vrRadialPanel); }
    this._vrRadialPanel.visible = false;
  }

  _drawVRRadialWheel() {
    this._ensureVRRadialPanel();
    const ctx = this._vrRadialCtx; if (!ctx) return;
    const SZ = 512, CX = SZ / 2, CY = SZ / 2;
    const R_OUT = 230, R_IN = 68, R_LABEL = 160;
    const items = this._vrRadialItems();
    const SLICE = (Math.PI * 2) / items.length; const GAP = 0.04;
    ctx.clearRect(0, 0, SZ, SZ);
    const rimGlow = ctx.createRadialGradient(CX, CY, R_IN, CX, CY, R_OUT + 10);
    rimGlow.addColorStop(0, 'rgba(0,180,255,0.06)'); rimGlow.addColorStop(1, 'rgba(0,60,120,0.18)');
    ctx.fillStyle = rimGlow; ctx.beginPath(); ctx.arc(CX, CY, R_OUT + 10, 0, Math.PI * 2); ctx.fill();
    items.forEach((item, idx) => {
      const hot = this._vrRadialHot === idx;
      const startA = -Math.PI / 2 + idx * SLICE + GAP / 2, endA = startA + SLICE - GAP;
      ctx.save();
      ctx.beginPath(); ctx.moveTo(CX, CY); ctx.arc(CX, CY, R_OUT, startA, endA); ctx.closePath();
      const grad = ctx.createRadialGradient(CX, CY, R_IN, CX, CY, R_OUT);
      grad.addColorStop(0, hot ? item.color + 'CC' : 'rgba(10,20,40,0.92)');
      grad.addColorStop(1, hot ? item.color + '44' : 'rgba(6,12,28,0.88)');
      ctx.fillStyle = grad; ctx.fill();
      ctx.strokeStyle = hot ? item.color : 'rgba(60,120,180,0.45)';
      ctx.lineWidth = hot ? 2.5 : 1; ctx.stroke();
      if (hot) { ctx.save(); ctx.shadowColor = item.color; ctx.shadowBlur = 16; ctx.stroke(); ctx.restore(); }
      ctx.restore();
      const midA = startA + (SLICE - GAP) / 2;
      ctx.save();
      ctx.font = hot ? 'bold 26px Arial' : '22px Arial';
      ctx.fillStyle = hot ? item.color : 'rgba(180,220,255,0.8)';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (hot) { ctx.shadowColor = item.color; ctx.shadowBlur = 10; }
      ctx.fillText(item.label, CX + Math.cos(midA) * R_LABEL, CY + Math.sin(midA) * R_LABEL);
      ctx.restore();
    });
    const holeBg = ctx.createRadialGradient(CX, CY, 0, CX, CY, R_IN);
    holeBg.addColorStop(0, 'rgba(4,10,24,0.96)'); holeBg.addColorStop(1, 'rgba(8,16,36,0.90)');
    ctx.fillStyle = holeBg; ctx.beginPath(); ctx.arc(CX, CY, R_IN, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(60,130,200,0.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(CX, CY, R_IN, 0, Math.PI * 2); ctx.stroke();
    const hotItem = this._vrRadialHot >= 0 ? items[this._vrRadialHot] : null;
    ctx.fillStyle = hotItem ? hotItem.color : 'rgba(100,160,200,0.6)';
    ctx.font = hotItem ? 'bold 18px Arial' : '15px Arial';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(hotItem ? this._tVR('vrReleaseGo','Release \u2192 go') : this._tVR('vrTiltChoose','Tilt to choose'), CX, CY);
    if (this._vrRadialPanel?.material?.map) this._vrRadialPanel.material.map.needsUpdate = true;
  }

  _showVRRadialWheel() {
    this._ensureVRRadialPanel();
    this._vrRadialHot = -1; this._vrRadialVisible = true;
    this._drawVRRadialWheel();
    if (this._vrRadialPanel) this._vrRadialPanel.visible = true;
    this.triggerVRHaptic('left', 0.25, 60);
  }

  _hideVRRadialWheel() {
    this._vrRadialVisible = false;
    if (this._vrRadialPanel) this._vrRadialPanel.visible = false;
  }

  _confirmVRRadialSelection() {
    const hot = this._vrRadialHot;
    this._hideVRRadialWheel();
    if (hot >= 0) {
      const item = this._vrRadialItems()[hot];
      this.triggerVRHaptic('left', 0.5, 80); this.triggerVRHaptic('right', 0.3, 60);
      this.navigateVRTarget(item.id);
    }
  }

 /**
 * Place the menu panel directly in the user’s current line of sight at eye level.
 * Uses the HMD camera position + forward direction in dolly-local space.
 */
 _positionMenuAtEyeLevel() {
 if (!this.vrUIPanel) return;
 // camera.position is dolly-local and reflects actual HMD position in VR
 const eyeY = this.camera.position.y;
 // Horizontal forward direction in dolly space
 const forward = this._vrForwardScratch.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
 forward.y = 0;
 if (forward.lengthSq() < 0.01) forward.set(0, 0, -1);
 forward.normalize();
 const dist = 2.2;
 this.vrUIPanel.position.set(
 this.camera.position.x + forward.x * dist,
 eyeY, // exact eye height — no vertical offset
 this.camera.position.z + forward.z * dist
 );
 this._billboardVRPanel();
 }

 /**
 * Rotate the panel to face the user (yaw only — keeps panel vertical, no tilt).
 * lookAt() requires WORLD-space coords. camera.position is dolly-local, so we
 * must call getWorldPosition() — otherwise the billboard breaks after any dolly move.
 */
 _billboardVRPanel() {
 if (!this.vrUIPanel) return;
 const dx = this.camera.position.x - this.vrUIPanel.position.x;
 const dz = this.camera.position.z - this.vrUIPanel.position.z;
 this.vrUIPanel.rotation.set(0, Math.atan2(dx, dz), 0);
 }

 // ═══════════════════════════════════════════════════════════
 // WARP EFFECT — 3D star-streak tunnel attached to dolly
 // ═══════════════════════════════════════════════════════════

 /** Lazy-create and show the warp streak LineSegments effect. */
 _activateVRWarpEffect() {
 if (!this.dolly) return;
 if (!this._vrWarpEffect) {
 const COUNT = 220;
 const pos = new Float32Array(COUNT * 6); // 2 verts × 3 floats each
 // Spread streaks in a tube along -Z (forward in camera space = away from scene)
 for (let i = 0; i < COUNT; i++) {
 const theta = Math.random() * Math.PI * 2;
 const r = 0.4 + Math.random() * 9;
 const z = -(5 + Math.random() * 180);
 const len = 2 + Math.random() * 16;
 const x = Math.cos(theta) * r, y = Math.sin(theta) * r;
 const i6 = i * 6;
 pos[i6] = x; pos[i6 + 1] = y; pos[i6 + 2] = z;
 pos[i6 + 3] = x * 0.88; pos[i6 + 4] = y * 0.88; pos[i6 + 5] = z + len;
 }
 const geo = new THREE.BufferGeometry();
 geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
 const mat = new THREE.LineBasicMaterial({
 color: 0x00CCFF,
 transparent: true,
 opacity: 0.72,
 blending: THREE.AdditiveBlending,
 depthWrite: false,
 });
 this._vrWarpEffect = new THREE.LineSegments(geo, mat);
 this._vrWarpPositions = pos;
 this.dolly.add(this._vrWarpEffect);
 }
 this._vrWarpEffect.visible = true;
 this._vrWarpEffect.position.copy(this.camera.position); // track HMD in dolly space
 }

 /** Hide the warp streak effect. */
 _deactivateVRWarpEffect() {
 if (this._vrWarpEffect) this._vrWarpEffect.visible = false;
 }

 _alignVRWarpEffect(travelWorld) {
 if (!this._vrWarpEffect || !this.dolly) return;
 // The streak tunnel extends along its local -Z axis. Aligning it to the
 // camera's orientation (the user's gaze) means the streaks always project
 // forward from where the viewer is looking — turn your head and the tunnel
 // turns with you. We previously aligned to the travel vector, which left the
 // streaks behind / off-axis when the user looked anywhere other than the
 // direction of motion.
 // The warp effect is a child of dolly, and so is the camera, so the camera's
 // *local* quaternion already expresses the gaze direction in dolly space.
 this._vrWarpEffect.quaternion.copy(this.camera.quaternion);
 }

 /**
 * Per-frame update: scroll all streaks toward the camera, recycle ones that pass it.
 * Called only while warp is active. Uses pre-allocated Float32Array — zero heap alloc.
 */
 _updateVRWarpEffect() {
 const pos = this._vrWarpPositions;
 if (!pos) return;
 const COUNT = pos.length / 6;
 const speed = 2.8; // units per frame at 72 Hz — feels fast without being nauseating
 for (let i = 0; i < COUNT; i++) {
 const i6 = i * 6;
 pos[i6 + 2] += speed; // scroll start Z toward camera (+Z = toward)
 pos[i6 + 5] += speed; // scroll end Z
 // Recycle when the back end passes the camera (+2 units behind)
 if (pos[i6 + 5] > 2) {
 const theta = Math.random() * Math.PI * 2;
 const r = 0.4 + Math.random() * 9;
 const z = -(140 + Math.random() * 60);
 const len = 2 + Math.random() * 16;
 const x = Math.cos(theta) * r, y = Math.sin(theta) * r;
 pos[i6] = x; pos[i6 + 1] = y; pos[i6 + 2] = z;
 pos[i6 + 3] = x * 0.88; pos[i6 + 4] = y * 0.88; pos[i6 + 5] = z + len;
 }
 }
 this._vrWarpEffect.geometry.attributes.position.needsUpdate = true;
 }

 /**
 * After navigating to an object: switch the panel to the info page and
 * move it to the right side of the view so it doesn’t block the scene.
 */
 _showVRInfoOverlay() {
 if (!this.vrUIPanel) return;
 if (this.vrNavState) this.vrNavState.currentPage = 'info';
 // Place panel to the right of where the user is facing, slightly lower
 const forward = this._vrForwardScratch.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
 forward.y = 0;
 if (forward.lengthSq() < 0.01) forward.set(0, 0, -1);
 forward.normalize();
 const right = this._vrRightScratch.crossVectors(forward, this._vrUpVector).normalize();
 const dist = 2.0;
 this.vrUIPanel.position.set(
 this.camera.position.x + forward.x * dist + right.x * 1.2,
 this.camera.position.y - 0.1, // slightly below eye level for comfort
 this.camera.position.z + forward.z * dist + right.z * 1.2
 );
 this._billboardVRPanel();
 this.vrUIPanel.visible = true;
 this.requestVRMenuRefresh();
 }

 handleVRAction(action) {
 if (DEBUG.VR) console.log('[VR] Action: "' + action + '"');

 const app = window.app || this;
 if (!app || !action) return;

 const scheduleRefresh = (delay = 0) => {
 if (delay > 0) setTimeout(() => this.requestVRMenuRefresh(), delay);
 else this.requestVRMenuRefresh();
 };

 // ── page switching ────────────────────────────────────────
 if (action.startsWith('page:')) {
 const page = action.split(':')[1];
 if (this.vrNavState) this.vrNavState.currentPage = page;
 scheduleRefresh(); return;
 }

 // ── category switch ───────────────────────────────────────
 if (action.startsWith('cat:')) {
 const cat = action.split(':')[1];
 if (this.vrNavState) { this.vrNavState.currentCategory = cat; this.vrNavState.scrollOffset = 0; }
 scheduleRefresh(); return;
 }

 // ── direct navigation ─────────────────────────────────────
 if (action.startsWith('navigate-to:')) {
 this.navigateVRTarget(action.slice(12)); return;
 }

 // ── pagination ────────────────────────────────────────────
 if (action.startsWith('scroll:')) {
 const dir = action.split(':')[1];
 const ns  = this.vrNavState;
 if (ns) {
 const catalog = this.getVRNavCatalog();
 const curCat  = catalog.find(c => c.id === ns.currentCategory) || catalog[0];
 const total   = curCat?.items?.length || 0;
 const PER     = 16;
 if (dir === 'next') ns.scrollOffset = Math.min(ns.scrollOffset + PER, Math.max(0, total - 1));
 else                ns.scrollOffset = Math.max(0, ns.scrollOffset - PER);
 }
 scheduleRefresh(); return;
 }

 // ── legacy focus: prefix ──────────────────────────────────
 if (action.startsWith('focus:')) {
 const targetId = action.split(':')[1];
 if (targetId) this.focusVRTarget(targetId);
 return;
 }

 // ── legacy nav: prefix ────────────────────────────────────
 if (action.startsWith('nav:')) {
 const sub = action.split(':')[1];
 if (sub === 'back') {
 if (this.vrNavState) this.vrNavState.currentPage = 'navigate';
 } else {
 if (this.vrNavState) { this.vrNavState.currentPage = 'navigate'; this.vrNavState.currentCategory = sub; }
 }
 scheduleRefresh(); return;
 }

 switch (action) {
 case 'speed0':
 if (app.uiManager?.setSpeed) app.uiManager.setSpeed(0);
 else app.timeSpeed = 0;
 this.updateVRStatus(`⏸ ${this._tVR('paused', 'Paused')}`);
 scheduleRefresh(); break;

 case 'speed1':
 if (app.uiManager?.setSpeed) app.uiManager.setSpeed(1);
 else app.timeSpeed = 1;
 if (app.solarSystemModule?.scientificMode) this.updateVRStatus(`▶ ${this._tVR('vrRealTime', 'Real Time')} (1×)`);
 else this.updateVRStatus(`▶ ${this._tVR('educationalMotion', 'Illustrative motion')} (1×)`);
 scheduleRefresh(); break;

 case 'speed10':
 const requestedFast = app.solarSystemModule?.scientificMode ? 10 : 5;
 if (app.uiManager?.setSpeed) app.uiManager.setSpeed(requestedFast);
 else app.timeSpeed = requestedFast;
 this.updateVRStatus(app.solarSystemModule?.scientificMode
  ? `⏩ ${this._tVR('vrFast', 'Fast')} (10×)`
  : `⏩ ${this._tVR('vrFast', 'Fast')} (${Number(app.timeSpeed.toPrecision(10))}×, ${this._tVR('vrIllustrative', 'illustrative')})`);
 scheduleRefresh(); break;

 case 'speed100':
 const requestedMax = app.solarSystemModule?.scientificMode ? MAX_SIMULATION_SPEED : 10;
 if (app.uiManager?.setSpeed) app.uiManager.setSpeed(requestedMax);
 else app.timeSpeed = requestedMax;
 const appliedMax = Number(app.timeSpeed.toPrecision(10));
 this.updateVRStatus(app.solarSystemModule?.scientificMode
  ? `⏩⏩ ${this._tVR('vrMaxSpeed', 'Max Speed')} (${appliedMax}×)`
  : `⏩⏩ ${this._tVR('vrMaxSpeed', 'Max Speed')} (${appliedMax}×, ${this._tVR('vrIllustrative', 'illustrative')})`);
 scheduleRefresh(); break;

 case 'orbits':
 document.getElementById('toggle-orbits')?.click();
 this.updateVRStatus(`🪐 ${this._tVR('vrOrbitsToggled','Orbits toggled')}`);
 scheduleRefresh(120); break;

 case 'labels':
 document.getElementById('toggle-details')?.click();
 this.updateVRStatus(`🏷️ ${this._tVR('vrLabelsToggled','Labels toggled')}`);
 scheduleRefresh(120); break;

 case 'constellations':
 document.getElementById('toggle-constellations')?.click();
 this.updateVRStatus(`⭐ ${this._tVR('vrStarsToggled','Stars/Constellations toggled')}`);
 scheduleRefresh(120); break;

 case 'scale':
 document.getElementById('toggle-scale')?.click();
 if (window.app?.solarSystemModule?.scientificMode) {
 this.updateVRStatus(`🧪 ${this._tVR('vrScientificMode','Scientific mode enabled')}`);
 } else {
 this.updateVRStatus(`📚 ${this._tVR('vrEducationalMode','Educational mode enabled')}`);
 }
 scheduleRefresh(120); break;

 case 'sound': {
 const am = window.audioManager;
 if (am) {
 am.enabled = !am.enabled;
 safeSetItem('space_voyage_sound', am.enabled ? 'true' : 'false');
 const soundToggle = document.getElementById('sound-toggle');
 if (soundToggle) soundToggle.checked = am.enabled;
 app.syncLocalizedControlStates?.();
 this.updateVRStatus(am.enabled ? `🔊 ${this._tVR('vrSoundOn','Sound ON')}` : `🔇 ${this._tVR('vrSoundOff','Sound OFF')}`);
 } else {
 this.updateVRStatus(`⚠️ ${this._tVR('vrAudioUnavailable','Audio not available')}`);
 }
 scheduleRefresh(); break;
 }

 case 'discover': {
 const pool = ['sun','mercury','venus','earth','moon','mars','jupiter','saturn',
 'uranus','neptune','pluto','io','europa','titan','enceladus',
 'triton','ganymede','callisto','ceres','eris','haumea'];
 this.navigateVRTarget(pool[Math.floor(Math.random() * pool.length)]);
 break;
 }

 case 'togglelasers':
 this._setLasersVisible(!this.lasersVisible);
 this.updateVRStatus(`🎯 ${this._tVR('vrLasers','Lasers')} ${this.lasersVisible ? this._tVR('vrOn','ON') : this._tVR('vrOff','OFF')}`);
 scheduleRefresh(); break;

 case 'starship':
 this.vrStarshipMode = !this.vrStarshipMode;
 if (this.vrStarshipMode) {
 this.updateVRStatus(`🚀 ${this._tVR('vrStarshipEngaged','STARSHIP MODE ENGAGED')} • 20× ${this._tVR('vrSpeed','speed')}`);
 this.triggerVRHaptic('left', 0.9, 220);
 this.triggerVRHaptic('right', 0.9, 220);
 } else {
 this.updateVRStatus(`🛸 ${this._tVR('vrStarshipOff','Starship mode OFF')} • ${this._tVR('vrNormalSpeed','normal speed')}`);
 }
 scheduleRefresh(); break;

 case 'snapTurn':
 this.vrSnapTurn = !this.vrSnapTurn;
 this.updateVRStatus(`🔄 ${this._tVR('vrSnapTurn','Snap turn')} ${this.vrSnapTurn ? this._tVR('vrSnapOn','ON (30°)') : this._tVR('vrSnapOff','OFF (smooth)')}`);
 scheduleRefresh(); break;

 case 'reset':
 this._vrTrackedObject = null;
 if (this.renderer.xr.isPresenting) {
 // In VR camera.position is owned by the HMD — move the dolly back to
 // the VR spawn point instead
 this.dolly.position.set(0, 0, 200);
 this.dolly.rotation.set(0, 0, 0);
 this.dolly.updateMatrixWorld(true);
 } else {
 this.resetCamera();
 }
 if (app.solarSystemModule) app.solarSystemModule.resetCameraTracking();
 this.vrLastObjectInfo = null;
 this.updateVRStatus(`🔄 ${this._tVR('vrViewReset','View reset')}`);
 scheduleRefresh(); break;

 case 'earth':
 this.navigateVRTarget('earth'); break;

 case 'hide':
 if (this.vrUIPanel) this.vrUIPanel.visible = false;
 this.updateVRStatus(`🚪 ${this._tVR('vrMenuClosed','Menu closed')}`); break;

 case 'exitvr':
 if (this.renderer.xr.isPresenting) {
 const session = this.renderer.xr.getSession();
 session?.end().catch(err => { if (DEBUG && DEBUG.enabled) console.error('[VR] Error ending session:', err); });
 } break;

 default:
 if (DEBUG.VR) console.warn('[VR] Unknown action: "' + action + '"');
 break;
 }
 }


 flashVRButton(btn) {
 this.vrFlashAction = btn?.action || null;
 this.requestVRMenuRefresh();
 if (this.vrFlashTimeout) {
 clearTimeout(this.vrFlashTimeout);
 }
 this.vrFlashTimeout = setTimeout(() => {
 this.vrFlashAction = null;
 this.requestVRMenuRefresh();
 }, 180);
 }

 updateVRStatus(message) {
 this.vrStatusMessage = message || this._tVR('vrReady','Ready');
 this.requestVRMenuRefresh();
 }

 /** Show or hide laser visuals on all controllers using cached refs. */
 _setLasersVisible(visible) {
 this.lasersVisible = visible;
 if (!this.controllers) return;
 for (const ctrl of this.controllers) {
 const l = ctrl.userData.laserMesh;
 const p = ctrl.userData.pointerMesh;
 const c = ctrl.userData.coneMesh;
 if (l) l.visible = visible;
 if (p) p.visible = visible;
 if (c) c.visible = visible;
 }
 }

 /**
 * Trigger haptic vibration on the specified controller.
 * @param {number} controllerIndex - 0 or 1
 * @param {number} intensity - 0.0 (off) to 1.0 (max)
 * @param {number} durationMs - vibration time in milliseconds
 */
 triggerVRHaptic(controllerIndex, intensity = 0.5, durationMs = 60) {
 try {
 const session = this.renderer?.xr?.getSession();
 if (!session) return;
 const handedness = typeof controllerIndex === 'string'
 ? controllerIndex
 : this.controllers?.[controllerIndex]?.userData?.handedness || null;
 if (handedness !== 'left' && handedness !== 'right') return;
 for (const inputSource of session.inputSources) {
 if (!handedness || inputSource.handedness === handedness) {
 const actuators = inputSource.gamepad?.hapticActuators;
 if (actuators && actuators.length > 0) {
 actuators[0].pulse(intensity, durationMs);
 }
 break;
 }
 }
 } catch {
 // Haptics are optional; swallow errors silently
 }
 }

 updateLaserPointers() {
 // Skip entirely when lasers are hidden — avoids expensive per-frame raycasting
 if (!this.renderer.xr.isPresenting || !this.controllers || !this.lasersVisible) {
 if (this._vrReticle) this._vrReticle.visible = false;
 return;
 }

 const laserFrame = this._vrLaserFrame++;
 // Keep full-rate raycasts while VR panel is open for responsive UI interaction;
 // otherwise raycast every other frame to reduce CPU/GC pressure on Quest/mobile.
 const uiOpen = !!(this.vrUIPanel && this.vrUIPanel.visible);
 const shouldRaycastThisFrame = uiOpen || ((laserFrame & 1) === 0);

 // Detect sprint (trigger held on any controller)
 let sprintActive = false;
 const session = this.renderer.xr.getSession();
 if (session) {
 for (const src of session.inputSources) {
 if (src.gamepad?.buttons[0]?.pressed) { sprintActive = true; break; }
 }
 }

 const LASER_DEFAULT_LENGTH = 10;
 this._vrRaycaster.far = 2000; // limit to solar-system range

 for (const controller of this.controllers) {
 // Use cached refs — avoids getObjectByName graph traversal every frame
 const laser = controller.userData.laserMesh;
 const pointer = controller.userData.pointerMesh;
 const cone = controller.userData.coneMesh;

 if (!laser?.visible) continue;

 // Fallback state for frames where we intentionally skip raycasts
 if (controller.userData._laserVisualDist === undefined) {
 controller.userData._laserVisualDist = LASER_DEFAULT_LENGTH;
 controller.userData._laserHasHit = false;
 }

 // Aim raycaster along controller forward (reuse pre-allocated objects)
 this._vrTempMatrix.identity().extractRotation(controller.matrixWorld);
 this._vrRaycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
 this._vrRaycaster.ray.direction.set(0, 0, -1).applyMatrix4(this._vrTempMatrix);
 this._vrRaycaster.camera = this.camera;

 let hasHit = controller.userData._laserHasHit;
 let visualDist = controller.userData._laserVisualDist;
 if (shouldRaycastThisFrame) {
 this._vrIntersections.length = 0;
 // Use pickableObjects (planets/moons/comets/satellites/spacecraft/sun) — avoids testing
 // ~400 meshes including galaxies, belt particles, constellation lines, orbit rings, etc.
 const ssm = window.app?.solarSystemModule;
 const allPick = ssm?.pickableObjects || ssm?.objects || this.scene.children;
 // Further narrow by distance: objects farther than 3000 units can't be usefully selected in VR
 const dollyPos = this.dolly ? this.dolly.position : this.camera.position;
 const MAX_PICK_DSQ = 3000 * 3000;
 let pickTargets = allPick;
 if (allPick.length > 80) {
 this._vrPickTargets.length = 0;
 for (const object of allPick) {
 if (object.visible && object.position.distanceToSquared(dollyPos) < MAX_PICK_DSQ) {
 this._vrPickTargets.push(object);
 }
 }
 pickTargets = this._vrPickTargets;
 }
 this._vrRaycaster.intersectObjects(pickTargets, true, this._vrIntersections);
 hasHit = this._vrIntersections.length > 0;
 visualDist = hasHit ? Math.min(this._vrIntersections[0].distance, LASER_DEFAULT_LENGTH) : LASER_DEFAULT_LENGTH;
 controller.userData._laserHasHit = hasHit;
 controller.userData._laserVisualDist = visualDist;
 }

 // Colour: magenta=hyperwarp, bright-cyan=starship, orange=sprint, green=hit, cyan=idle
 const col = (this.vrStarshipMode && sprintActive) ? 0xff00ff
 : this.vrStarshipMode ? 0x00ccff
 : sprintActive ? 0xff6600
 : hasHit ? 0x00ff00 : 0x00ffff;
 laser.material.color.setHex(col);
 if (pointer) pointer.material.color.setHex(col);
 if (cone) cone.material.color.setHex(col);

 // Teleport reticle: show only on the first controller that intersects an object
 if (this._vrReticle) {
 if (hasHit && shouldRaycastThisFrame && this._vrIntersections.length > 0) {
 const hit = this._vrIntersections[0];
 this._vrReticle.position.copy(hit.point);
 // Orient ring to face the camera (billboard yaw-only)
 this.camera.getWorldPosition(this._vrReticleCameraPosition);
 this._vrReticle.lookAt(this._vrReticleCameraPosition);
 this._vrReticle.visible = true;
 } else if (!hasHit) {
 this._vrReticle.visible = false;
 }
 }

 // Stretch beam and move dot to hit point
 laser.scale.y = visualDist / LASER_DEFAULT_LENGTH;
 laser.position.z = -(visualDist / 2);
 if (pointer) pointer.position.z = -visualDist;
 }

 this._vrRaycaster.far = Infinity; // restore default
 }

 _applyVRPanDelta(delta) {
 if (!this.dolly || delta.lengthSq() < 1e-8) return;

 const worldDelta = this._vrPanWorldDelta.copy(delta).applyQuaternion(this.dolly.quaternion);
 const panRight = worldDelta.dot(this._vrViewRight);
 const panUp = worldDelta.dot(this._vrViewUp);
 const zoomForward = worldDelta.dot(this._vrViewForward);
 const sensitivity = 12;

 this._vrMoveScratch.copy(this._vrViewRight).multiplyScalar(-panRight * sensitivity);
 this._vrMoveScratch.addScaledVector(this._vrViewUp, -panUp * sensitivity);
 this._vrMoveScratch.addScaledVector(this._vrViewForward, zoomForward * sensitivity);
 this.dolly.position.add(this._vrMoveScratch);
 this._vrWarpTravel.add(this._vrMoveScratch);
 }

 _createVRHandModel(controllerIndex) {
 const hand = this.handSpaces[controllerIndex];
 if (!hand || this.handModels[controllerIndex] || !hand.joints?.wrist) return;

 this._vrHandJointGeometry ||= new THREE.SphereGeometry(1, 10, 8);
 this._vrHandBoneGeometry ||= new THREE.CylinderGeometry(1, 1, 1, 8);
 this._vrHandMaterial ||= new THREE.MeshStandardMaterial({
 color: 0xd7ae98,
 roughness: 0.8,
 metalness: 0,
 emissive: 0x170a06,
 emissiveIntensity: 0.12
 });

 const joints = hand.joints;
 const jointMarkers = {};
 for (const [name, joint] of Object.entries(joints)) {
 const marker = new THREE.Mesh(this._vrHandJointGeometry, this._vrHandMaterial);
 marker.name = `hand-joint-${name}`;
 joint.add(marker);
 jointMarkers[name] = marker;
 }

 const bonePairs = [
 ['wrist', 'index-finger-metacarpal'],
 ['wrist', 'middle-finger-metacarpal'],
 ['wrist', 'ring-finger-metacarpal'],
 ['wrist', 'pinky-finger-metacarpal'],
 ['thumb-metacarpal', 'thumb-phalanx-proximal'],
 ['thumb-phalanx-proximal', 'thumb-phalanx-distal'],
 ['thumb-phalanx-distal', 'thumb-tip']
 ];
 for (const finger of ['index', 'middle', 'ring', 'pinky']) {
 bonePairs.push(
 [`${finger}-finger-metacarpal`, `${finger}-finger-phalanx-proximal`],
 [`${finger}-finger-phalanx-proximal`, `${finger}-finger-phalanx-intermediate`],
 [`${finger}-finger-phalanx-intermediate`, `${finger}-finger-phalanx-distal`],
 [`${finger}-finger-phalanx-distal`, `${finger}-finger-tip`]
 );
 }

 const bones = [];
 for (const [startName, endName] of bonePairs) {
 if (!joints[startName] || !joints[endName]) continue;
 const mesh = new THREE.Mesh(this._vrHandBoneGeometry, this._vrHandMaterial);
 mesh.name = `hand-bone-${startName}`;
 hand.add(mesh);
 bones.push({ mesh, start: joints[startName], end: joints[endName] });
 }

 const palm = new THREE.Mesh(this._vrHandJointGeometry, this._vrHandMaterial);
 palm.name = 'hand-palm';
 hand.add(palm);
 this.handModels[controllerIndex] = { hand, jointMarkers, bones, palm };
 }

 _updateVRHandModels() {
 for (let controllerIndex = 0; controllerIndex < this.handSpaces.length; controllerIndex++) {
 if (!this.handModels[controllerIndex] && this.controllers[controllerIndex]?.userData.isHandTracking) {
 this._createVRHandModel(controllerIndex);
 }
 const model = this.handModels[controllerIndex];
 if (!model || !model.hand.visible) continue;

 for (const name in model.jointMarkers) {
 const marker = model.jointMarkers[name];
 const joint = model.hand.joints[name];
 marker.scale.setScalar(Math.max(joint.jointRadius || 0.006, 0.004));
 }

 for (const bone of model.bones) {
 if (!bone.start.visible || !bone.end.visible) {
 bone.mesh.visible = false;
 continue;
 }
 this._vrHandBoneDelta.subVectors(bone.end.position, bone.start.position);
 const length = this._vrHandBoneDelta.length();
 if (length < 0.001) {
 bone.mesh.visible = false;
 continue;
 }
 bone.mesh.visible = true;
 this._vrHandBoneMidpoint.copy(bone.start.position).add(bone.end.position).multiplyScalar(0.5);
 bone.mesh.position.copy(this._vrHandBoneMidpoint);
 bone.mesh.quaternion.setFromUnitVectors(this._vrHandBoneAxis, this._vrHandBoneDelta.multiplyScalar(1 / length));
 const radius = Math.max(Math.min(bone.start.jointRadius || 0.006, 0.009) * 0.65, 0.003);
 bone.mesh.scale.set(radius, length, radius);
 }

 const wrist = model.hand.joints.wrist;
 const index = model.hand.joints['index-finger-metacarpal'];
 const middle = model.hand.joints['middle-finger-metacarpal'];
 const pinky = model.hand.joints['pinky-finger-metacarpal'];
 if (!wrist?.visible || !index?.visible || !middle?.visible || !pinky?.visible) {
 model.palm.visible = false;
 continue;
 }

 model.palm.visible = true;
 this._vrHandPalmPosition.copy(wrist.position).add(index.position).add(pinky.position).multiplyScalar(1 / 3);
 model.palm.position.copy(this._vrHandPalmPosition);
 this._vrHandPalmAlong.subVectors(middle.position, wrist.position);
 this._vrHandPalmAcross.subVectors(pinky.position, index.position);
 const palmLength = this._vrHandPalmAlong.length();
 const palmWidth = this._vrHandPalmAcross.length();
 if (palmLength < 0.001 || palmWidth < 0.001) {
 model.palm.visible = false;
 continue;
 }
 this._vrHandPalmAlong.multiplyScalar(1 / palmLength);
 this._vrHandPalmAcross.multiplyScalar(1 / palmWidth);
 this._vrHandPalmNormal.crossVectors(this._vrHandPalmAlong, this._vrHandPalmAcross).normalize();
 this._vrHandPalmBasis.makeBasis(this._vrHandPalmAcross, this._vrHandPalmNormal, this._vrHandPalmAlong);
 model.palm.quaternion.setFromRotationMatrix(this._vrHandPalmBasis);
 model.palm.scale.set(palmWidth * 0.55, palmWidth * 0.2, palmLength * 0.62);
 }
 }

 _resetVRHandGesture(controllerIndex = -1) {
 for (const gesture of this._vrHandGestures) {
 if (controllerIndex !== -1 && gesture.controllerIndex !== controllerIndex) continue;
 gesture.active = false;
 gesture.moved = false;
 gesture.target = null;
 }
 this._vrTwoHandGesture.active = false;
 this._vrTwoHandGesture.target = null;
 }

 _getVRHandWrist(controllerIndex) {
 const wrist = this.handSpaces[controllerIndex]?.joints?.wrist;
 return wrist?.visible ? wrist : null;
 }

 _findVRHandGrabTarget(controller) {
 const app = window.app || this;
 const module = app.solarSystemModule;
 const pickPool = module?.pickableObjects?.length ? module.pickableObjects : this.scene.children;
 this._vrRaycaster.camera = this.camera;
 this._vrTempMatrix.identity().extractRotation(controller.matrixWorld);
 this._vrRaycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
 this._vrRaycaster.ray.direction.set(0, 0, -1).applyMatrix4(this._vrTempMatrix);
 const intersections = this._vrRaycaster.intersectObjects(pickPool, true);

 for (const intersection of intersections) {
 let node = intersection.object;
 while (node && node !== this.scene) {
 if (node.visible === false) break;
 if (node.userData?.name) return node;
 node = node.parent;
 }
 }
 return module?.focusedObject || null;
 }

 _applyDollyRotation(rotation, pivotTarget = null) {
 if (pivotTarget?.getWorldPosition) {
 pivotTarget.getWorldPosition(this._vrHandPivotPosition);
 this._vrHandPivotOffset.subVectors(this.dolly.position, this._vrHandPivotPosition).applyQuaternion(rotation);
 this.dolly.position.copy(this._vrHandPivotPosition).add(this._vrHandPivotOffset);
 }
 this.dolly.quaternion.premultiply(rotation);
 }

 _applyVRGrabRotation(delta, rotationSensitivity = 2.5, pivotTarget = null) {
 if (Math.abs(delta.x) > 1e-6) {
 this._vrTurnQuat.setFromAxisAngle(this._vrUpVector, -delta.x * rotationSensitivity);
 this._applyDollyRotation(this._vrTurnQuat, pivotTarget);
 }

 if (Math.abs(delta.y) > 1e-6) {
 const pitchLimit = Math.PI / 2 - 0.1;
 const currentPitch = this._vrPitchEuler.setFromQuaternion(this.dolly.quaternion, 'YXZ').x;
 const targetPitch = Math.max(
 -pitchLimit,
 Math.min(pitchLimit, currentPitch + delta.y * rotationSensitivity)
 );
 const pitchDelta = targetPitch - currentPitch;
 if (Math.abs(pitchDelta) > 1e-6) {
 this._vrPitchAxis.set(1, 0, 0).applyQuaternion(this.dolly.quaternion).normalize();
 this._vrTurnQuat.setFromAxisAngle(this._vrPitchAxis, pitchDelta);
 this._applyDollyRotation(this._vrTurnQuat, pivotTarget);
 }
 }
 }

 _updateVRHandGestures() {
 const first = this._vrHandGestures[0];
 const second = this._vrHandGestures[1];
 const activeCount = Number(first.active) + Number(second.active);
 const pair = this._vrTwoHandGesture;
 if (activeCount === 0) {
 pair.active = false;
 return;
 }

 if (activeCount === 1) {
 pair.active = false;
 const gesture = first.active ? first : second;
 const wrist = this._getVRHandWrist(gesture.controllerIndex);
 const controller = this.controllers[gesture.controllerIndex];
 const position = wrist?.position || controller?.position;
 const rotation = wrist?.quaternion || controller?.quaternion;
 if (!position || !rotation) return;

 if (!gesture.moved &&
 position.distanceToSquared(gesture.startPosition) <= 0.0009 &&
 Math.abs(rotation.dot(gesture.startRotation)) >= 0.997) {
 gesture.lastPosition.copy(position);
 gesture.lastRotation.copy(rotation);
 return;
 }
 gesture.moved = true;

 this._vrHandDelta.subVectors(position, gesture.lastPosition);
 this._applyVRPanDelta(this._vrHandDelta);
 this._vrHandRotationDelta.copy(rotation)
 .multiply(this._vrHandInverseRotation.copy(gesture.lastRotation).invert());
 this._vrHandEuler.setFromQuaternion(this._vrHandRotationDelta, 'YXZ');
 this._vrHandRotationInput.x = this._vrHandEuler.y;
 this._vrHandRotationInput.y = this._vrHandEuler.x;
 this._applyVRGrabRotation(this._vrHandRotationInput, 1, gesture.target);
 gesture.lastPosition.copy(position);
 gesture.lastRotation.copy(rotation);
 return;
 }

 const firstWrist = this._getVRHandWrist(first.controllerIndex);
 const secondWrist = this._getVRHandWrist(second.controllerIndex);
 const firstController = this.controllers[first.controllerIndex];
 const secondController = this.controllers[second.controllerIndex];
 const firstPosition = firstWrist?.position || firstController?.position;
 const secondPosition = secondWrist?.position || secondController?.position;
 if (!firstPosition || !secondPosition) return;

 this._vrHandMidpoint.addVectors(firstPosition, secondPosition).multiplyScalar(0.5);
 this._vrHandLine.subVectors(secondPosition, firstPosition);
 const distance = this._vrHandLine.length();
 this._vrHandLineWorld.copy(this._vrHandLine).applyQuaternion(this.dolly.quaternion);
 if (this._vrHandLineWorld.lengthSq() > 1e-8) this._vrHandLineWorld.normalize();

 if (!pair.active) {
 pair.active = true;
 pair.lastMidpoint.copy(this._vrHandMidpoint);
 pair.lastLine.copy(this._vrHandLineWorld);
 pair.lastDistance = distance;
 pair.target = first.target === second.target ? first.target : null;
 first.lastPosition.copy(firstPosition);
 second.lastPosition.copy(secondPosition);
 first.lastRotation.copy(firstWrist?.quaternion || firstController.quaternion);
 second.lastRotation.copy(secondWrist?.quaternion || secondController.quaternion);
 return;
 }

 this._vrHandDelta.subVectors(this._vrHandMidpoint, pair.lastMidpoint);
 this._applyVRPanDelta(this._vrHandDelta);
 const distanceDelta = distance - pair.lastDistance;
 this._vrMoveScratch.copy(this._vrViewForward).multiplyScalar(-distanceDelta * 12);
 this.dolly.position.add(this._vrMoveScratch);
 this._vrWarpTravel.add(this._vrMoveScratch);

 if (pair.lastLine.lengthSq() > 1e-8 && this._vrHandLineWorld.lengthSq() > 1e-8) {
 this._vrHandRotationDelta.setFromUnitVectors(pair.lastLine, this._vrHandLineWorld);
 this._vrHandEuler.setFromQuaternion(this._vrHandRotationDelta, 'YXZ');
 this._vrHandRotationInput.x = this._vrHandEuler.y;
 this._vrHandRotationInput.y = this._vrHandEuler.x;
 this._applyVRGrabRotation(this._vrHandRotationInput, 1, pair.target);
 }

 if (this._vrHandDelta.lengthSq() > 0.0009 || Math.abs(distanceDelta) > 0.03) {
 first.moved = true;
 second.moved = true;
 }
 for (let handIndex = 0; handIndex < 2; handIndex++) {
 const gesture = this._vrHandGestures[handIndex];
 const wrist = this._getVRHandWrist(gesture.controllerIndex);
 const controller = this.controllers[gesture.controllerIndex];
 const position = wrist?.position || controller?.position;
 const rotation = wrist?.quaternion || controller?.quaternion;
 if (!position || !rotation) continue;
 if (position.distanceToSquared(gesture.startPosition) > 0.0009 ||
 Math.abs(rotation.dot(gesture.startRotation)) < 0.997) {
 gesture.moved = true;
 }
 gesture.lastPosition.copy(position);
 gesture.lastRotation.copy(rotation);
 }
 pair.lastMidpoint.copy(this._vrHandMidpoint);
 pair.lastLine.copy(this._vrHandLineWorld);
 pair.lastDistance = distance;
 }

 _updateVRPanGesture(state) {
 const controller = this.controllers[state.controllerIndex];
 if (!controller?.position) return;

 const currentPosition = this._vrTempPosition.copy(controller.position);
 this._vrGrabDelta.subVectors(currentPosition, state.lastPosition);
 this._applyVRPanDelta(this._vrGrabDelta);
 state.lastPosition.copy(currentPosition);
 }

 _updateVRRotationGesture(state) {
 const controller = this.controllers[state.controllerIndex];
 if (!controller?.position) return;

 const currentPosition = this._vrTempPosition.copy(controller.position);
 this._vrGrabDelta.subVectors(currentPosition, state.lastPosition);
 this._applyVRGrabRotation(this._vrGrabDelta);
 state.lastPosition.copy(currentPosition);
 }
 
 updateXRMovement() {
 // Only update in VR/AR mode
 if (!this.renderer.xr.isPresenting) return;
 
 // Ensure dolly exists
 if (!this.dolly) {
 if (DEBUG && DEBUG.VR) console.warn('⚠️ Dolly not found!');
 return;
 }
 
 // Left grip rotates/tilts; right grip pans/zooms unless the menu is open.
 
 // Get controller inputs for movement
 const session = this.renderer.xr.getSession();
 if (!session) return;
 
 const inputSources = session.inputSources;
 this._vrWarpTravel.set(0, 0, 0);
 const now = performance.now();
 if (this._vrMovementLastTime === null) this._vrMovementLastTime = now;
 const deltaSeconds = Math.min(Math.max((now - this._vrMovementLastTime) / 1000, 0), 0.1);
 this._vrMovementLastTime = now;
 
 // Use this.camera.getWorldDirection() — in VR mode Three.js updates this camera's
 // world pose from the HMD each frame, so it reliably reflects where the user looks.
 // renderer.xr.getCamera() returns an ArrayCamera group whose getWorldDirection
 // is less reliable (it's the combined stereo rig, not a single-eye pose).
 const cameraForward = this._vrCameraForward;
 this.camera.getWorldDirection(cameraForward);
 cameraForward.y = 0; // Keep horizontal (no flying up/down when looking up/down)
 
 // Safety check: if looking straight up/down, use a default forward
 if (cameraForward.length() < 0.1) {
 cameraForward.set(0, 0, -1); // Default forward
 }
 cameraForward.normalize();
 
 // Get camera's right direction (perpendicular to forward) - reuse pre-allocated vectors
 const cameraRight = this._vrCameraRight;
 cameraRight.crossVectors(cameraForward, this._vrUpVector);
 
 // Safety check: if cross product is zero, use default right
 if (cameraRight.length() < 0.1) {
 cameraRight.set(1, 0, 0); // Default right
 }
 cameraRight.normalize();
 
 // Track if trigger is held for sprint
 let sprintMultiplier = 1.0;
 
 for (let i = 0; i < inputSources.length; i++) {
 const inputSource = inputSources[i];
 const gamepad = inputSource.gamepad;
 const handedness = inputSource.handedness;
 let controllerIndex = handedness === 'left' ? 0 : handedness === 'right' ? 1 : i;
 for (let ci = 0; ci < (this.controllers?.length || 0); ci++) {
  if (this.controllers[ci]?.userData?.handedness === handedness) {
   controllerIndex = ci;
   break;
  }
 }
 // Lazily expand the array if more sources appear after session start
 if (!this.previousButtonStates[controllerIndex]) this.previousButtonStates[controllerIndex] = {};

 if (!gamepad) continue;
 
 // ============================================
 // MENU TOGGLE (X on LEFT btn4, or A on RIGHT btn4)
 // Both buttons open/close the VR menu for reliability
 // ============================================
 const isMenuButton = (handedness === 'left' && gamepad.buttons[4]) ||
 (handedness === 'right' && gamepad.buttons[4]) ||
 (handedness === 'none' && gamepad.buttons[4]);
 if (isMenuButton) {
 const menuBtn = gamepad.buttons[4];
 if (menuBtn.pressed) {
 // Check if this is a new press (not held from previous frame)
 const prevState = this.previousButtonStates[controllerIndex][4] || false;
 if (!prevState) {
 // NEW PRESS - Toggle VR menu
 if (!this.vrUIPanel) {
 if (DEBUG && DEBUG.VR) console.warn('⚠️ VR UI Panel not initialized!');
 } else {
 this.vrUIPanel.visible = !this.vrUIPanel.visible;
 
 // Position panel in front of user when showing
 if (this.vrUIPanel.visible) {
 // Return to controls page so Starship Mode / time controls are always immediately accessible.
 // (Page is left on 'info' after every navigation action.)
 if (this.vrNavState && this.vrNavState.currentPage === 'info') {
 this.vrNavState.currentPage = 'controls';
 }
 this._positionMenuAtEyeLevel();

 // Always force lasers ON when menu opens
 this._setLasersVisible(true);

 if (DEBUG.VR) console.log('📋 [VR] Menu TOGGLED (X button)');
 this.updateVRStatus(`📋 ${this._tVR('vrMenuActive','VR Menu Active')}`);
 this.requestVRMenuRefresh();
 }
 }
 }
 this.previousButtonStates[controllerIndex][4] = true;
 } else {
 this.previousButtonStates[controllerIndex][4] = false;
 }
 }
 
 // ============================================
 // THUMBSTICK PRESS (Button 3)
 // LEFT : hold ≥8 frames → radial quick-nav wheel; short tap → pause
 // RIGHT: tap → pause toggle
 // ============================================
 const thumbstickButton = gamepad.buttons[3];
 if (thumbstickButton && thumbstickButton.pressed) {
 const prevState = this.previousButtonStates[controllerIndex][3] || false;
 if (handedness === 'left') {
 this._vrRadialPressFrames = (this._vrRadialPressFrames || 0) + 1;
 this._vrRadialPressElapsed = (this._vrRadialPressElapsed || 0) + deltaSeconds;
 if (this._vrRadialPressElapsed >= 0.35) {
 // Held long enough — show radial wheel
 this._showVRRadialWheel();
 }
 } else if (!prevState) {
 // Right thumbstick tap = pause toggle
 const app = window.app || this;
 const speed = app.timeSpeed === 0 ? 1 : 0;
 if (app.uiManager?.setSpeed) app.uiManager.setSpeed(speed);
 else app.timeSpeed = speed;
 this.updateVRStatus(speed ? `▶ ${this._tVR('vrPlaying','Playing')}` : `⏸ ${this._tVR('paused','Paused')}`);
 this.requestVRMenuRefresh();
 }
 this.previousButtonStates[controllerIndex][3] = true;
 } else {
 if (handedness === 'left') {
 const wasHeld = (this._vrRadialPressElapsed || 0) >= 0.35;
 if (wasHeld && this._vrRadialVisible) {
 // Released while wheel was showing — navigate to highlighted sector
 this._confirmVRRadialSelection();
 } else if ((this._vrRadialPressFrames || 0) > 0 && this._vrRadialPressElapsed < 0.35) {
 // Short tap — pause toggle
 const app = window.app || this;
 const speed = app.timeSpeed === 0 ? 1 : 0;
 if (app.uiManager?.setSpeed) app.uiManager.setSpeed(speed);
 else app.timeSpeed = speed;
 this.updateVRStatus(speed ? `▶ ${this._tVR('vrPlaying','Playing')}` : `⏸ ${this._tVR('paused','Paused')}`);
 this.requestVRMenuRefresh();
 }
 this._vrRadialPressFrames = 0;
 this._vrRadialPressElapsed = 0;
 }
 this.previousButtonStates[controllerIndex][3] = false;
 }
 
 // Check trigger (button 0 = trigger); track both-trigger for warp
 if (gamepad.buttons.length > 0 && gamepad.buttons[0].pressed) {
 sprintMultiplier = 3.0;
 }
 if (!this._vrTriggerPressed) this._vrTriggerPressed = {};
 this._vrTriggerPressed[handedness] = !!(gamepad.buttons[0]?.pressed);
 
 // Robustly read thumbstick axes — axis layout varies by Quest firmware / browser:
 // Some builds put thumbstick on axes[0,1]; others on axes[2,3].
 // When 4 axes are present, compare magnitudes and use whichever pair is active.
 let stickX = 0, stickY = 0;
 const ax = gamepad.axes;
 if (ax.length >= 4) {
 const mag01 = Math.abs(ax[0]) + Math.abs(ax[1]);
 const mag23 = Math.abs(ax[2]) + Math.abs(ax[3]);
 if (mag23 >= mag01) { stickX = ax[2]; stickY = ax[3]; }
 else { stickX = ax[0]; stickY = ax[1]; }
 } else if (ax.length >= 2) {
 stickX = ax[0]; stickY = ax[1];
 }
 
 const deadzone = 0.15;
 
 // ============================================
 // LEFT CONTROLLER: MOVEMENT (like FPS games)
 // ============================================
 if (handedness === 'left') {
 const starshipMult = this.vrStarshipMode ? 20.0 : 1.0;
 const baseSpeed = 28.8 * sprintMultiplier * starshipMult;

 // While radial wheel is open: use stick to select sector (no movement)
 if (this._vrRadialVisible) {
 const mag = Math.sqrt(stickX * stickX + stickY * stickY);
 const newHot = mag > 0.45
 ? Math.round((Math.atan2(stickX, -stickY) / (Math.PI * 2) + 1) * 8) % 8
 : -1;
 if (newHot !== this._vrRadialHot) {
 this._vrRadialHot = newHot;
 this._drawVRRadialWheel(); // Redraw highlight
 if (newHot >= 0)  this.triggerVRHaptic(controllerIndex, 0.08, 20); // Light tick
 }
 } else if (!this.grabRotateState.active &&
 (Math.abs(stickX) > deadzone || Math.abs(stickY) > deadzone)) {
 // Forward/back: negate stickY (forward stick = negative Y on Quest)
 this._vrMoveScratch.copy(cameraForward).multiplyScalar(-stickY * baseSpeed * deltaSeconds);
 this.dolly.position.add(this._vrMoveScratch);
 this._vrWarpTravel.add(this._vrMoveScratch);
 // Strafe: right = +X
 this._vrMoveScratch.copy(cameraRight).multiplyScalar(stickX * baseSpeed * deltaSeconds);
 this.dolly.position.add(this._vrMoveScratch);
 this._vrWarpTravel.add(this._vrMoveScratch);
 }
 
 // UP/DOWN with Y button (X button now used for menu)
 if (gamepad.buttons[5] && gamepad.buttons[5].pressed) {
 // Y button: Toggle between UP/DOWN based on thumbstick Y
 if (Math.abs(stickY) > deadzone) {
 // Use thumbstick Y to control up/down when Y is held
 this._vrMoveScratch.set(0, -stickY * baseSpeed * 0.8 * deltaSeconds, 0);
 this.dolly.position.add(this._vrMoveScratch);
 this._vrWarpTravel.add(this._vrMoveScratch);
 } else {
 // Default: Y button moves UP
 this._vrMoveScratch.set(0, baseSpeed * 0.8 * deltaSeconds, 0);
 this.dolly.position.add(this._vrMoveScratch);
 this._vrWarpTravel.add(this._vrMoveScratch);
 }
 }
 }
 
 // ============================================
 // RIGHT CONTROLLER: TURN & VERTICAL
 // ============================================
 if (handedness === 'right') {
 const starshipMult = this.vrStarshipMode ? 20.0 : 1.0;
 const vertSpeed = 18.0 * sprintMultiplier * starshipMult;
 
 // TURN LEFT/RIGHT (only if NOT grab-rotating)
 // vrSnapTurn (default on): 30° discrete snaps to prevent VR sickness.
 // Smooth turn available when vrSnapTurn=false.
 if (!this.grabRotateState.active && Math.abs(stickX) > deadzone) {
 if (this.vrSnapTurn) {
 const SNAP_ANGLE = Math.PI / 6; // 30°
 if (!this._vrSnapCooldown[controllerIndex] && Math.abs(stickX) > 0.7) {
 this._vrTurnQuat.setFromAxisAngle(this._vrUpVector, -Math.sign(stickX) * SNAP_ANGLE);
 this.dolly.quaternion.premultiply(this._vrTurnQuat);
  this._vrSnapCooldown[controllerIndex] = true;
  this.triggerVRHaptic(controllerIndex, 0.1, 30);
 }
 } else {
  const turnSpeed = 2.0; // radians/sec
  this._vrTurnQuat.setFromAxisAngle(this._vrUpVector, -stickX * turnSpeed * deltaSeconds);
 this.dolly.quaternion.premultiply(this._vrTurnQuat);
 }
 }
 if (Math.abs(stickX) < 0.25) this._vrSnapCooldown[controllerIndex] = false;
 
 // VERTICAL MOVEMENT (Up/Down in world space)
 if (Math.abs(stickY) > deadzone) {
 // Negative Y = up, Positive Y = down (inverted for intuitive)
 this._vrMoveScratch.set(0, -stickY * vertSpeed * deltaSeconds, 0);
 this.dolly.position.add(this._vrMoveScratch);
 this._vrWarpTravel.add(this._vrMoveScratch);
 }
 
 // UP/DOWN with B button (A button is now menu toggle)
 if (gamepad.buttons[5] && gamepad.buttons[5].pressed) {
 // B button: Move UP
 this._vrMoveScratch.set(0, 14.4 * sprintMultiplier * starshipMult * deltaSeconds, 0);
 this.dolly.position.add(this._vrMoveScratch);
 this._vrWarpTravel.add(this._vrMoveScratch);
 }
 }
 }
 
 // ============================================
 // GRAB / PINCH GESTURES
 // ============================================
 this.camera.getWorldQuaternion(this._vrViewQuaternion);
 this._vrViewRight.set(1, 0, 0).applyQuaternion(this._vrViewQuaternion).normalize();
 this._vrViewUp.set(0, 1, 0).applyQuaternion(this._vrViewQuaternion).normalize();
 this._vrViewForward.set(0, 0, -1).applyQuaternion(this._vrViewQuaternion).normalize();

 this._updateVRHandModels();
 if (this.panState.active) {
 this._updateVRPanGesture(this.panState);
 }
 this._updateVRHandGestures();
 if (this.grabRotateState.active) {
 this._updateVRRotationGesture(this.grabRotateState);
 }

 // ── Dynamic VR near-plane: prevent clipping when flying close to objects ──
 // Check distance to nearest planet/moon and lower near plane accordingly.
 // Throttled to every 10th frame to keep hot-path cheap.
 if ((this._vrLaserFrame & 0xF) === 0) { // every 16 frames
 const solarSystem = window.app?.solarSystemModule;
 if (solarSystem?.planets) {
 this.camera.getWorldPosition(this._vrNearCheckPos);
 let minDist = Infinity;
 // Check sun
 if (solarSystem.sun?.position) {
 solarSystem.sun.getWorldPosition(this._vrPosScratch);
 const d = this._vrNearCheckPos.distanceTo(this._vrPosScratch);
 const r = solarSystem.sun.userData?.radius || solarSystem.sun.geometry?.boundingSphere?.radius || 5;
 minDist = Math.max(d - r, 0.01);
 }
 // Check all planets and moons (use two separate passes to avoid allocating a wrapper array)
 if (solarSystem.planets) {
 for (const key in solarSystem.planets) {
 const mesh = solarSystem.planets[key];
 if (!mesh?.position) continue;
 mesh.getWorldPosition(this._vrPosScratch);
 const d = this._vrNearCheckPos.distanceTo(this._vrPosScratch);
 const r = mesh.userData?.radius || mesh.geometry?.boundingSphere?.radius || 1;
 const sd = Math.max(d - r, 0.01);
 if (sd < minDist) minDist = sd;
 }
 }
 if (solarSystem.moons) {
 for (const key in solarSystem.moons) {
 const mesh = solarSystem.moons[key];
 if (!mesh?.position) continue;
 mesh.getWorldPosition(this._vrPosScratch);
 const d = this._vrNearCheckPos.distanceTo(this._vrPosScratch);
 const r = mesh.userData?.radius || mesh.geometry?.boundingSphere?.radius || 1;
 const sd = Math.max(d - r, 0.01);
 if (sd < minDist) minDist = sd;
 }
 }
 // Near = 5% of surface distance, clamped 0.01–0.1.
 // Max MUST stay below the VR panel distance (2.2 m); 10.0 was clipping the
 // panel and any spacecraft right in front of the camera (e.g. Voyager 2).
 const newNear = Math.min(0.1, Math.max(0.01, minDist * 0.05));
 if (Math.abs(this.camera.near - newNear) > 0.005) {
 this.camera.near = newNear;
 this.camera.updateProjectionMatrix();
 }
 }
 }

 // ── Both-trigger warp: active while BOTH triggers held, off when released ─
 if (this.renderer.xr.isPresenting) {
 const bothTriggersHeld = !!(this._vrTriggerPressed?.left && this._vrTriggerPressed?.right);
 const wasWarp = this.vrStarshipMode;
 this.vrStarshipMode = bothTriggersHeld;
 if (bothTriggersHeld && !wasWarp) {
 // Just engaged — haptic + effect
 this.updateVRStatus(`🚀 ${this._tVR('vrWarpDriveEngaged','WARP DRIVE ENGAGED')} • 20× ${this._tVR('vrSpeed','speed')}`);
 this.triggerVRHaptic('left', 0.6, 120);
 this.triggerVRHaptic('right', 0.6, 120);
 this.requestVRMenuRefresh();
 } else if (!bothTriggersHeld && wasWarp) {
 // Just disengaged
 this.updateVRStatus(`🛸 ${this._tVR('vrWarpDisengaged','Warp disengaged')}`);
 this._deactivateVRWarpEffect();
 this.requestVRMenuRefresh();
 }
 }

 // ── Warp effect update ────────────────────────────────────────────────
 if (this.vrStarshipMode && this._vrWarpTravel.lengthSq() > 0.0001) {
 this._activateVRWarpEffect();
 // Keep streaks centred on the HMD in dolly-local space and aligned to travel
 this._vrWarpEffect.position.copy(this.camera.position);
 this._alignVRWarpEffect(this._vrWarpTravel);
 this._updateVRWarpEffect();
 } else if (this._vrWarpEffect?.visible) {
 this._deactivateVRWarpEffect();
 }

 // ── Panel drag update (right grip held) — independent of grab-rotate ──
 if (this.vrPanelDrag?.active && this.vrUIPanel?.visible) {
 const ctrl = this.controllers[this.vrPanelDrag.controllerIndex];
 if (ctrl) {
 // Both panel and controller are children of dolly — simple offset in dolly space
 this.vrUIPanel.position.copy(ctrl.position).add(this._vrPanelDragOffset);
 this._billboardVRPanel();
 }
 }
 }

 onResize() {
 this.camera.aspect = window.innerWidth / window.innerHeight;
 this.camera.updateProjectionMatrix();
 this.renderer.setPixelRatio(this._adaptivePixelRatio);
 this.renderer.setSize(window.innerWidth, window.innerHeight);
 if (this.composer) {
 this.composer.setSize(window.innerWidth, window.innerHeight);
 }
 }

 clear() {
 // Properly dispose of all objects to prevent memory leaks
 const objectsToRemove = [];
 const lightObjects = new Set(Object.values(this.lights));
 
 // Build a set of dolly descendants to protect VR rig resources
 const dollyDescendants = new Set();
 if (this.dolly) {
 this.dolly.traverse(child => dollyDescendants.add(child));
 }
 
 this.scene.traverse((object) => {
 // Skip scene root, camera, dolly + all its children, and lights
 if (object === this.scene || object === this.camera || 
 dollyDescendants.has(object) || lightObjects.has(object)) {
 return;
 }
 objectsToRemove.push(object);
 });

 objectsToRemove.forEach(object => {
 if (object.isInstancedMesh) object.dispose();
 if (object.geometry) object.geometry.dispose();
 if (object.material) {
 const materials = Array.isArray(object.material) ? object.material : [object.material];
 materials.forEach(mat => {
 // Dispose all texture maps to free GPU memory
 if (mat.map) mat.map.dispose();
 if (mat.normalMap) mat.normalMap.dispose();
 if (mat.bumpMap) mat.bumpMap.dispose();
 if (mat.emissiveMap) mat.emissiveMap.dispose();
 if (mat.specularMap) mat.specularMap.dispose();
 if (mat.roughnessMap) mat.roughnessMap.dispose();
 if (mat.metalnessMap) mat.metalnessMap.dispose();
 mat.dispose();
 });
 }
 this.scene.remove(object);
 });
 }

 resetCamera() {
 const { x, y, z } = CONFIG.CAMERA.startPos;
 this.camera.position.set(x, y, z);
 this.controls.target.set(0, 0, 0);
 // Restore default zoom limits (focusOnObject may have changed them)
 this.controls.minDistance = CONFIG.CONTROLS.minDistance;
 this.controls.maxDistance = CONFIG.CONTROLS.maxDistance;
 // Restore default near clip plane (focusOnObject may have reduced it for small objects)
 this.camera.near = CONFIG.CAMERA.near;
 this.camera.updateProjectionMatrix();
 this.controls.update();
 }

 animate(callback) {
 let frameCount = 0;
 let vrErrorCount = 0;
 const VR_ERROR_LOG_LIMIT = 10; // Don't spam console after N errors
 this.renderer.setAnimationLoop(() => {
 // ── 0. Apply pending DPR resize (scheduled by previous frame's FPS check) ───
 // Doing this HERE (before render) means: canvas is cleared and immediately
 // re-drawn in the same JS tick — the user never sees a blank frame.
 if (this._pendingDprChange !== null) {
 const pr = this._pendingDprChange;
 this._pendingDprChange = null;
 this._adaptivePixelRatio = pr;
 this.renderer.setPixelRatio(pr);
 this.renderer.setSize(window.innerWidth, window.innerHeight, false);
 if (this.composer) this.composer.setPixelRatio(pr);
 if (DEBUG.PERFORMANCE) console.log(`[Perf] Adaptive DPR applied -> ${pr.toFixed(2)}`);
 }
 // Run callback FIRST so updateCameraTracking() can set controls.target
 // to the planet's current world position BEFORE controls.update() reads it.
 // This ensures zoom/rotate always operate relative to the planet's
 // current orbital position, not last frame's position.
 try {
 callback();
 } catch (e) {
 // ALWAYS log VR errors to help diagnose black-screen issues
 if (this.renderer.xr.isPresenting || DEBUG.EMULATE_VR) {
 vrErrorCount++;
 if (vrErrorCount <= VR_ERROR_LOG_LIMIT) {
 console.error(`[VR] Frame error #${vrErrorCount}:`, e.message, e.stack);
 } else if (vrErrorCount === VR_ERROR_LOG_LIMIT + 1) {
 console.error(`[VR] Suppressing further errors (${VR_ERROR_LOG_LIMIT} logged)`);
 }
 } else if (DEBUG.enabled) {
 console.error('[Scene] Callback error:', e);
 }
 }

 // ── 2. Controls (after tracking so target is already at planet) ───────
 try {
 // Skip OrbitControls while XR is presenting - the XR session owns the
 // camera pose; running controls.update() would fight the headset tracking.
 // In emulate-vr mode, keep controls so user can look around from VR pos.
 if (!this.renderer.xr.isPresenting) {
 this.controls.update();
 }
 } catch (e) {
 if (DEBUG.enabled || DEBUG.VR) console.error('[Scene] controls.update error:', e);
 }

 // ── 2b. Material sanity check (frames 0 and 60 only) ────────────────
 // Two passes catches both synchronous-init and async-loaded objects
 // without burning 4 full traversals per session (was frameCount < 120 && % 30).
 if (frameCount === 0 || frameCount === 60) {
 this.scene.traverse((obj) => {
 if (!obj.isMesh && !obj.isSkinnedMesh) return;
 // Avoid allocating [mat] for single-material meshes (the common case)
 const matArr = obj.material;
 const mats = Array.isArray(matArr) ? matArr : null;
 const count = mats ? mats.length : 1;
 for (let mi = 0; mi < count; mi++) {
 const mat = mats ? mats[mi] : matArr;
 if (!mat || !mat.isMeshBasicMaterial) continue;
 for (let pi = 0; pi < BASIC_MAT_BANNED_PROPS.length; pi++) {
 const prop = BASIC_MAT_BANNED_PROPS[pi];
 if (mat[prop]) {
 if (DEBUG && DEBUG.enabled) console.warn(
 `[MaterialFix] Removed .${prop} from MeshBasicMaterial on ` +
 `"${obj.name || obj.userData?.name || '(unnamed)'}"`
 );
 delete mat[prop];
 mat.needsUpdate = true;
 }
 }
 }
 });
 }

 // ── 2c. VR menu redraw (dirty-flag driven, at most once per frame) ───
 const vrMenuLang = document.documentElement.lang || 'en';
 if (this._vrMenuLang !== vrMenuLang) {
 this._vrMenuLang = vrMenuLang;
 this._vrMenuDirty = true;
 }
 if (this._vrMenuDirty && this.vrUIContext) {
 this._vrMenuDirty = false;
 this.drawVRMenu();
 }

 // ── 3. RENDER (must ALWAYS run, even if callback threw) ─────
 try {
 // Use EffectComposer (bloom + SMAA) in desktop non-VR mode.
 // Fall back to direct render inside WebXR — the XR compositor
 // does not support EffectComposer render targets.
 if (this.composer && !this.renderer.xr.isPresenting) {
 this.composer.render();
 } else {
 this.renderer.render(this.scene, this.camera);
 }
 } catch (e) {
 console.error('[Scene] render() FAILED:', e);
 // One-shot diagnostic: find the material causing the crash
 if (!this._renderDiagRan) {
 this._renderDiagRan = true;
 // Properties that MeshBasicMaterial does NOT support as uniforms
 // are listed in module-level BASIC_MAT_BANNED_PROPS.
 const unsupported = BASIC_MAT_BANNED_PROPS;
 this.scene.traverse((obj) => {
 if (!obj.isMesh && !obj.isSkinnedMesh) return;
 const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
 mats.forEach((mat) => {
 if (!mat || !mat.isMeshBasicMaterial) return;
 unsupported.forEach((prop) => {
 if (mat[prop]) {
 if (DEBUG.enabled) console.warn(
 `[Diag] MeshBasicMaterial on "${obj.name || obj.userData?.name || '(unnamed)'}" ` +
 `has unsupported .${prop}=${mat[prop]} — removing to fix crash`
 );
 delete mat[prop];
 mat.needsUpdate = true;
 }
 });
 });
 });
 }
 }

 // Adaptive DPR (desktop): lower DPR when FPS drops, raise when stable.
 // Schedule the resize for the START of the next frame (not applied here)
 // to prevent a blank-frame flash from canvas.width reassignment mid-session.
 if (CONFIG.PERFORMANCE.adaptivePixelRatio && !this.renderer.xr.isPresenting) {
 this._adaptiveFpsFrameCount++;
 const now = performance.now();
 const sampleElapsed = now - this._adaptiveFpsSampleStart;

 if (sampleElapsed >= CONFIG.PERFORMANCE.adaptivePixelRatioSampleMs) {
 const fps = (this._adaptiveFpsFrameCount * 1000) / sampleElapsed;
 let nextRatio = this._adaptivePixelRatio;

 if (fps < CONFIG.PERFORMANCE.adaptivePixelRatioFpsDownThreshold) {
 nextRatio -= CONFIG.PERFORMANCE.adaptivePixelRatioStepDown;
 } else if (fps > CONFIG.PERFORMANCE.adaptivePixelRatioFpsUpThreshold) {
 nextRatio += CONFIG.PERFORMANCE.adaptivePixelRatioStepUp;
 }

 const minRatio = CONFIG.PERFORMANCE.adaptivePixelRatioMin;
 const maxRatio = Math.min(window.devicePixelRatio, CONFIG.PERFORMANCE.adaptivePixelRatioMax);
 nextRatio = Math.max(minRatio, Math.min(maxRatio, nextRatio));

 if (Math.abs(nextRatio - this._adaptivePixelRatio) >= 0.049) {
 // Schedule — applied at the TOP of the next frame before rendering
 this._pendingDprChange = nextRatio;
 if (DEBUG.PERFORMANCE) {
 console.log(`[Perf] Adaptive DPR scheduled -> ${nextRatio.toFixed(2)} (fps ${fps.toFixed(1)})`);
 }
 }

 this._adaptiveFpsFrameCount = 0;
 this._adaptiveFpsSampleStart = now;
 }
 }


 // Debug first frame
 if (frameCount === 0 && (DEBUG.enabled || DEBUG.VR || DEBUG.EMULATE_VR)) {
 console.log(`[Scene] First frame: ${this.scene.children.length} children, canvas ${this.renderer.domElement.width}×${this.renderer.domElement.height}`);
 if (DEBUG.EMULATE_VR) {
 console.log('[VR-Emulate] Desktop VR emulation active — camera at VR start position');
 }
 }
 frameCount++;
 });
 }

 updateBrightness(multiplier) {
 if (this.lights.ambient) {
 this.lights.ambient.intensity = 0.02 + (multiplier * 0.1); // max ~0.12 at full brightness
 }
 if (this.lights.hemisphere) {
 this.lights.hemisphere.intensity = 0.01 + (multiplier * 0.06); // max ~0.07 at full brightness
 }
 if (this.lights.camera) {
 this.lights.camera.intensity = 0; // Camera light removed
 }
 }

 showError(message) {
 // Delegates so there is exactly one terminal-failure surface. Imported lazily
 // to keep SceneManager's module graph free of a UI-only dependency at boot.
 import('./FatalError.js')
 .then(({ showFatalError }) => showFatalError(message))
 .catch(() => {
 const loading = document.getElementById('loading');
 if (loading) {
 loading.querySelector('h2').textContent = '⚠️ Error';
 loading.querySelector('#loading-text').textContent = message;
 loading.classList.remove('hidden');
 }
 });
 }

 dispose() {
 this._disposed = true;
 window.removeEventListener('resize', this._onWindowResize);
 for (const pass of this.composer?.passes || []) pass.dispose?.();
 this.composer?.dispose();
 
 // Clean up resources
 this.clear();
 
 // Clear any pending timers
 if (this.vrFlashTimeout) {
 clearTimeout(this.vrFlashTimeout);
 this.vrFlashTimeout = null;
 }
 if (this._vrMenuRefreshTimer) {
 clearTimeout(this._vrMenuRefreshTimer);
 this._vrMenuRefreshTimer = null;
 }
 if (this._vrDebugHUDInterval) {
 clearInterval(this._vrDebugHUDInterval);
 this._vrDebugHUDInterval = null;
 }
 
 // End active XR session
 if (this.renderer?.xr?.isPresenting) {
 this.renderer.xr.getSession()?.end().catch((err) => {
 if (DEBUG && DEBUG.enabled) console.warn('[Dispose] XR session end error:', err);
 });
 }
 document.body.classList.remove('xr-active');
 
 if (this.renderer) {
 this.renderer.dispose();
 if (this.renderer.domElement?.parentNode) {
 this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
 }
 }
 if (this.controls) {
 this.controls.dispose();
 }
 
 // Clear resize timeout
 if (this.resizeTimeout) {
 clearTimeout(this.resizeTimeout);
 }
 }
}
