// ===========================
// CONSTANTS & CONFIG
// ===========================
import * as THREE from 'three';

// Debug configuration - enable with URL parameters: ?debug=true&debug-vr=true&debug-textures=true
const _urlParams = new URLSearchParams(window.location.search);
export const PERFORMANCE_MODE = _urlParams.has('performance-mode');
export const DEBUG = {
 enabled: _urlParams.has('debug'),
 VR: _urlParams.has('debug-vr'),
 TEXTURES: _urlParams.has('debug-textures'),
 PERFORMANCE: _urlParams.has('debug-performance'),
 EMULATE_VR: _urlParams.has('emulate-vr') // Desktop VR camera emulation
};

// Mobile & Performance Detection
export const IS_MOBILE = /iPhone|iPad|iPod|Android|Quest\s?\d|OculusBrowser|Meta Quest/i.test(navigator.userAgent)
 || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
export const IS_LOW_POWER = navigator.hardwareConcurrency < 4;
export const QUALITY_PRESET = (IS_MOBILE || IS_LOW_POWER) ? 'low' : 'high';

// Motion preference. Continuous 3D motion plus camera fly-to animations can cause
// nausea for vestibular-sensitive users, so honour the OS setting. Read through a
// getter rather than a snapshot because the preference can change while the tab is open.
const _reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null;
export function prefersReducedMotion() {
 return _reducedMotionQuery ? _reducedMotionQuery.matches : false;
}

/** App version — single source of truth for SW and texture cache invalidation. */
export const APP_VERSION = '2.11.0';
export const MAX_SIMULATION_SPEED = 525960;

export const CONFIG = {
 RENDERER: {
 antialias: !IS_MOBILE, // Disable AA on mobile for performance
 alpha: true,
 powerPreference: 'high-performance',
 maxPixelRatio: IS_MOBILE ? 1.25 : (IS_LOW_POWER ? 1.5 : (PERFORMANCE_MODE ? 1.5 : 2)), // Lower on mobile/low-power/perf-mode devices
 // logarithmicDepthBuffer disabled on mobile/Quest: the EXT_frag_depth extension
 // fails inside the WebXR framebuffer on Quest browsers, rendering all objects black.
 // Desktop gets it for better depth precision; mobile/Quest does not need it.
 logarithmicDepthBuffer: !IS_MOBILE
 },
 CAMERA: {
 fov: 75,
 near: 0.1,
 far: 500000,
 // Start position adjusted for new proportional educational scale
 // Earth is at 51 units, so start at ~100 units for good overview
 startPos: { x: 0, y: 100, z: 200 }
 },
 CONTROLS: {
 dampingFactor: 0.05,
 minDistance: 0.001, // Changed from 5 to 0.001 - allows extreme close-up of ISS and small objects
 maxDistance: 200000,
 enablePan: true,
 zoomSpeed: 1.2
 },
 PERFORMANCE: {
 targetFPS: 60,
 frameTime: 1000 / 60,
 maxDeltaTime: 0.1,
 adaptivePixelRatio: true,
 adaptivePixelRatioMin: IS_LOW_POWER ? 0.9 : 1.0,
 adaptivePixelRatioMax: IS_MOBILE ? 1.25 : (IS_LOW_POWER ? 1.5 : (PERFORMANCE_MODE ? 1.5 : 2.0)),
 adaptivePixelRatioStepDown: 0.1,
 adaptivePixelRatioStepUp: 0.05,
 adaptivePixelRatioFpsDownThreshold: 45,
 adaptivePixelRatioFpsUpThreshold: 56,
 adaptivePixelRatioSampleMs: 1200
 },
 QUALITY: {
 // Adaptive quality based on device
 textureSize: (IS_MOBILE || IS_LOW_POWER) ? 1024 : (PERFORMANCE_MODE ? 2048 : 4096),
 sphereSegments: IS_MOBILE ? 32 : (IS_LOW_POWER ? 64 : (PERFORMANCE_MODE ? 96 : 128)),
 particleSize: 2,
 particleCount: IS_MOBILE ? 1000 : (IS_LOW_POWER ? 2500 : 5000),
 shadows: !(IS_MOBILE || IS_LOW_POWER), // Disable shadows on mobile/low-power
 shadowMapSize: IS_MOBILE ? 512 : 1024  // Adaptive shadow map resolution
 },
 CONSTELLATION: {
 // Constellation rendering constants
 DISTANCE: 10000, // Distance from origin for constellation stars
 STAR_BASE_SIZE: 15, // Base size multiplier for stars
 STAR_MAX_SIZE: 35, // Maximum star radius cap (prevents extremely bright stars from dominating)
 GLOW_MULTIPLIER: 2.5, // Glow size multiplier relative to star size
 STAR_OPACITY: 1.0, // Star core opacity (fully opaque)
 GLOW_OPACITY: 0.4, // Glow opacity (soft halo)
 LINE_COLOR: 0x6699FF, // Constellation line color (bright blue)
 LINE_OPACITY: 0.8, // Line opacity
 LINE_WIDTH: 3, // Line thickness
 STAR_SEGMENTS: IS_LOW_POWER ? 12 : 16, // Sphere segments for stars
 GLOW_SEGMENTS: IS_LOW_POWER ? 12 : 16 // Sphere segments for glow
 }
};

// Log configuration (only if debug enabled)
if (DEBUG.enabled) {
 console.log('[Space Voyage] Debug Mode Enabled');
 console.log('[Device]', IS_MOBILE ? 'Mobile' : 'Desktop');
 console.log('[Quality]', QUALITY_PRESET);
 console.log('[Textures]', CONFIG.QUALITY.textureSize);
 console.log('[Geometry]', CONFIG.QUALITY.sphereSegments + ' segments');
}

// ===========================
// TEXTURE GENERATION UTILITIES
// ===========================

/**
 * Reusable utilities for procedural texture generation
 * Eliminates duplicate code across 20+ texture creation functions
 */
export class TextureGeneratorUtils {
 /**
  * Create and setup a canvas for texture generation
  * @param {number} size - Canvas size (width = height)
  * @returns {Object} { canvas, ctx, imageData, data }
  */
 static createCanvas(size) {
 const canvas = document.createElement('canvas');
 canvas.width = size;
 canvas.height = size;
 const ctx = canvas.getContext('2d', { willReadFrequently: true });
 const imageData = ctx.createImageData(size, size);
 const data = imageData.data;
 
 return { canvas, ctx, imageData, data };
 }
 
 /**
  * Smooth value noise using bilinear interpolation with quintic smoothstep.
  * Much higher quality than old sin-hash: no visible grid artifacts at high zoom.
  * @param {number} x - X coordinate
  * @param {number} y - Y coordinate
  * @param {number} seed - Random seed (default: 0)
  * @returns {number} Noise value between 0 and 1
  */
 static noise(x, y, seed = 0) {
 const ix = Math.floor(x), iy = Math.floor(y);
 // Hash function for corner values
 const h = (a, b) => {
 const n = Math.sin(a * 127.1 + b * 311.7 + seed * 45.164) * 43758.5453;
 return n - Math.floor(n);
 };
 const a = h(ix, iy), b = h(ix + 1, iy);
 const c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
 return TextureGeneratorUtils._interpolateNoise(x - ix, y - iy, a, b, c, d);
 }

 // Sample the same seed-zero noise over [0, width) x [0, height).
 static createNoiseGrid(width, height) {
 const stride = width + 1;
 const grid = new Float64Array(stride * (height + 1));
 for (let y = 0; y <= height; y++) {
 for (let x = 0; x <= width; x++) {
 grid[y * stride + x] = TextureGeneratorUtils.noise(x, y);
 }
 }
 return (x, y) => {
 const ix = Math.floor(x), iy = Math.floor(y);
 const i = iy * stride + ix;
 return TextureGeneratorUtils._interpolateNoise(x - ix, y - iy,
 grid[i], grid[i + 1], grid[i + stride], grid[i + stride + 1]);
 };
 }

 static _interpolateNoise(fx, fy, a, b, c, d) {
 // Quintic smoothstep (Ken Perlin's improved C2-continuous)
 const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
 const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
 return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
 }

 /**
  * Fractal Brownian Motion - multi-octave noise for natural patterns
  * @param {number} x - X coordinate
  * @param {number} y - Y coordinate
  * @param {number} octaves - Number of noise layers (default: 6)
  * @param {Function} noiseFunc - Noise function to use (default: TextureGeneratorUtils.noise)
  * @returns {number} FBM value between 0 and 1
  */
 static fbm(x, y, octaves = 6, noiseFunc = TextureGeneratorUtils.noise) {
 let value = 0;
 let amplitude = 1;
 let frequency = 1;
 let maxValue = 0;
 
 for (let i = 0; i < octaves; i++) {
 value += noiseFunc(x * frequency, y * frequency, i) * amplitude;
 maxValue += amplitude;
 amplitude *= 0.5;
 frequency *= 2;
 }
 
 return value / maxValue;
 }

 /**
  * Domain-warped FBM — warps input coordinates using FBM before sampling.
  * Produces more natural, flowing terrain shapes (ridges, river-like features)
  * compared to plain FBM. Use for planets that need organic-looking surfaces.
  * @param {number} x - X coordinate
  * @param {number} y - Y coordinate
  * @param {number} octaves - Number of noise layers (default: 6)
  * @returns {number} Warped FBM value between 0 and 1
  */
 static fbmWarped(x, y, octaves = 6) {
 const wx = x + TextureGeneratorUtils.fbm(x * 0.5, y * 0.5, 4);
 const wy = y + TextureGeneratorUtils.fbm(x * 0.5 + 3.2, y * 0.5 + 1.7, 4);
 return TextureGeneratorUtils.fbm(wx, wy, octaves);
 }

 /**
  * Finalize texture - convert canvas to THREE.CanvasTexture
  * @param {HTMLCanvasElement} canvas - Canvas element
  * @returns {THREE.CanvasTexture} Three.js texture
  */
 static finalizeTexture(canvas) {
 const texture = new THREE.CanvasTexture(canvas);
 return texture;
 }
 
 /**
  * Apply imageData to canvas context
  * @param {CanvasRenderingContext2D} ctx - Canvas context
  * @param {ImageData} imageData - Image data to apply
  */
 static applyImageData(ctx, imageData) {
 ctx.putImageData(imageData, 0, 0);
 }
}

// ===========================
// MATERIAL FACTORY
// ===========================

/**
 * Factory for creating THREE.js materials with common defaults
 * Eliminates duplicate material creation code across 40+ instances
 */
export class MaterialFactory {
 /**
  * Create a MeshStandardMaterial with common defaults
  * @param {Object} config - Material configuration
  * @param {THREE.Texture} config.map - Diffuse texture map
  * @param {THREE.Texture} config.bumpMap - Bump map texture
  * @param {number} config.bumpScale - Bump scale (default: 0.02)
  * @param {THREE.Texture} config.normalMap - Normal map texture
  * @param {number} config.roughness - Surface roughness (default: 0.5)
  * @param {number} config.metalness - Surface metalness (default: 0.0)
  * @param {number|string} config.emissive - Emissive color (default: 0x000000)
  * @param {number} config.emissiveIntensity - Emissive intensity (default: 0)
  * @param {number|string} config.color - Base color (optional, used if no map)
  * @param {number} config.opacity - Opacity (default: 1.0)
  * @param {boolean} config.transparent - Transparent flag (default: false)
  * @returns {THREE.MeshStandardMaterial}
  */
 static createStandardMaterial(config = {}) {
 const material = {
 roughness: config.roughness !== undefined ? config.roughness : 0.5,
 metalness: config.metalness !== undefined ? config.metalness : 0.0,
 emissive: config.emissive !== undefined ? config.emissive : 0x000000,
 emissiveIntensity: config.emissiveIntensity !== undefined ? config.emissiveIntensity : 0
 };
 
 // Add optional properties only if provided
 if (config.map) material.map = config.map;
 if (config.bumpMap) {
 material.bumpMap = config.bumpMap;
 material.bumpScale = config.bumpScale !== undefined ? config.bumpScale : 0.02;
 }
 if (config.normalMap) material.normalMap = config.normalMap;
 if (config.color !== undefined) material.color = typeof config.color === 'number' ? config.color : new THREE.Color(config.color);
 if (config.opacity !== undefined) material.opacity = config.opacity;
 if (config.transparent) material.transparent = config.transparent;
 if (config.side !== undefined) material.side = config.side;
 
 return new THREE.MeshStandardMaterial(material);
 }
 
 /**
  * Create a simple colored MeshStandardMaterial
  * @param {number|string} color - Color value
  * @param {Object} options - Additional options (roughness, metalness, etc.)
  * @returns {THREE.MeshStandardMaterial}
  */
 static createColoredMaterial(color, options = {}) {
 return MaterialFactory.createStandardMaterial({
 color,
 ...options
 });
 }
 
 static _spacecraftMaterialCache = new Map();
 static _constellationStarMaterials = new Map();
 static _constellationGlowMaterials = new Map();
 static _constellationLineMaterial = null;

 /**
  * Create or retrieve a cached spacecraft material from preset type.
  * Sharing materials across spacecraft parts eliminates redundant GPU state switches
  * and allows BufferGeometryUtils.mergeGeometries to batch static sub-meshes.
  * @param {string} type - Material type: 'gold', 'silver', 'dark', 'solarPanel', 'body', 'structure', 'white'
  * @returns {THREE.MeshStandardMaterial}
  */
 static createSpacecraftMaterial(type) {
 if (MaterialFactory._spacecraftMaterialCache.has(type)) {
 return MaterialFactory._spacecraftMaterialCache.get(type);
 }
 const presets = {
 // Gold foil/thermal blankets (common on JWST, Juno, Voyager)
 gold: {
 color: 0xD4AF37,
 roughness: 0.2,
 metalness: 0.9,
 emissive: 0x4A3000,
 emissiveIntensity: 0.1
 },
 // Bright gold (for JWST mirror)
 goldBright: {
 color: 0xFFD700,
 roughness: 0.1,
 metalness: 1.0,
 emissive: 0xFFAA00,
 emissiveIntensity: 0.2
 },
 // Silver/aluminum body (common on Hubble, spacecraft buses)
 silver: {
 color: 0xC0C0C0,
 roughness: 0.3,
 metalness: 0.9
 },
 // White painted surfaces (Hubble body)
 white: {
 color: 0xFFFFFF,
 roughness: 0.2,
 metalness: 0.9
 },
 // Dark instruments/cameras
 dark: {
 color: 0x1a1a1a,
 roughness: 0.1,
 metalness: 0.5
 },
 // Gray body (Juno, Voyager buses)
 body: {
 color: 0x2a2a2a,
 roughness: 0.4,
 metalness: 0.7
 },
 // Solar panels (blue tint with slight glow)
 solarPanel: {
 color: 0x0a1a3d,
 roughness: 0.2,
 metalness: 0.9,
 emissive: 0x051020,
 emissiveIntensity: 0.15
 },
 // Structural elements/trusses
 structure: {
 color: 0x444444,
 roughness: 0.6,
 metalness: 0.8
 },
 // White/light gray heat shield
 shield: {
 color: 0xE8E8E8,
 roughness: 0.2,
 metalness: 0.5,
 side: THREE.DoubleSide
 }
 };
 
 if (!presets[type]) {
 if (DEBUG && DEBUG.enabled) console.warn(`Unknown spacecraft material type: ${type}, using silver as fallback`);
 return MaterialFactory.createSpacecraftMaterial('silver');
 }
 
 const mat = MaterialFactory.createStandardMaterial(presets[type]);
 mat.userData.isSharedPreset = true;
 MaterialFactory._spacecraftMaterialCache.set(type, mat);
 return mat;
 }

 /**
  * Clear and dispose all shared material caches (called on full scene cleanup).
  */
 static clearCaches() {
 MaterialFactory._spacecraftMaterialCache.forEach(m => m.dispose());
 MaterialFactory._spacecraftMaterialCache.clear();
 MaterialFactory._constellationStarMaterials.forEach(m => m.dispose());
 MaterialFactory._constellationStarMaterials.clear();
 MaterialFactory._constellationGlowMaterials.forEach(m => m.dispose());
 MaterialFactory._constellationGlowMaterials.clear();
 if (MaterialFactory._constellationLineMaterial) {
 MaterialFactory._constellationLineMaterial.dispose();
 MaterialFactory._constellationLineMaterial = null;
 }
 }
}

// ===========================
// GEOMETRY FACTORY
// ===========================

/**
 * Factory for creating THREE.js geometries with caching support
 * Reduces memory usage by reusing identical geometries across multiple meshes
 */
export class GeometryFactory {
 /**
  * Create or retrieve a cached sphere geometry
  * @param {number} radius - Sphere radius
  * @param {number} widthSegments - Number of horizontal segments (default: 32)
  * @param {number} heightSegments - Number of vertical segments (default: widthSegments)
  * @param {Map} cache - Geometry cache (optional, recommended for memory efficiency)
  * @returns {THREE.SphereGeometry}
  */
 static createSphere(radius, widthSegments = 32, heightSegments = null, cache = null) {
 heightSegments = heightSegments || widthSegments;
 const key = `sphere_${radius.toFixed(3)}_${widthSegments}_${heightSegments}`;
 
 if (cache && cache.has(key)) {
 return cache.get(key);
 }
 
 const geometry = new THREE.SphereGeometry(radius, widthSegments, heightSegments);
 
 if (cache) {
 cache.set(key, geometry);
 }
 
 return geometry;
 }
 
 /**
  * Create or retrieve a cached cylinder geometry
  * @param {number} radiusTop - Radius at top
  * @param {number} radiusBottom - Radius at bottom
  * @param {number} height - Cylinder height
  * @param {number} radialSegments - Number of segments around circumference (default: 32)
  * @param {Map} cache - Geometry cache (optional)
  * @returns {THREE.CylinderGeometry}
  */
 static createCylinder(radiusTop, radiusBottom, height, radialSegments = 32, cache = null) {
 const key = `cylinder_${radiusTop.toFixed(3)}_${radiusBottom.toFixed(3)}_${height.toFixed(3)}_${radialSegments}`;
 
 if (cache && cache.has(key)) {
 return cache.get(key);
 }
 
 const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegments);
 
 if (cache) {
 cache.set(key, geometry);
 }
 
 return geometry;
 }
 
 /**
  * Create or retrieve a cached box geometry
  * @param {number} width - Width (x-axis)
  * @param {number} height - Height (y-axis)
  * @param {number} depth - Depth (z-axis)
  * @param {Map} cache - Geometry cache (optional)
  * @returns {THREE.BoxGeometry}
  */
 static createBox(width, height, depth, cache = null) {
 const key = `box_${width.toFixed(3)}_${height.toFixed(3)}_${depth.toFixed(3)}`;
 
 if (cache && cache.has(key)) {
 return cache.get(key);
 }
 
 const geometry = new THREE.BoxGeometry(width, height, depth);
 
 if (cache) {
 cache.set(key, geometry);
 }
 
 return geometry;
 }
 
 /**
  * Create or retrieve a cached cone geometry
  * @param {number} radius - Radius at base
  * @param {number} height - Cone height
  * @param {number} radialSegments - Number of segments (default: 32)
  * @param {Map} cache - Geometry cache (optional)
  * @returns {THREE.ConeGeometry}
  */
 static createCone(radius, height, radialSegments = 32, cache = null) {
 const key = `cone_${radius.toFixed(3)}_${height.toFixed(3)}_${radialSegments}`;
 
 if (cache && cache.has(key)) {
 return cache.get(key);
 }
 
 const geometry = new THREE.ConeGeometry(radius, height, radialSegments);
 
 if (cache) {
 cache.set(key, geometry);
 }
 
 return geometry;
 }
 
 /**
  * Create or retrieve a cached torus geometry
  * @param {number} radius - Torus radius
  * @param {number} tube - Tube radius
  * @param {number} radialSegments - Segments around the tube (default: 16)
  * @param {number} tubularSegments - Segments along the torus (default: 32)
  * @param {Map} cache - Geometry cache (optional)
  * @returns {THREE.TorusGeometry}
  */
 static createTorus(radius, tube, radialSegments = 16, tubularSegments = 32, cache = null) {
 const key = `torus_${radius.toFixed(3)}_${tube.toFixed(3)}_${radialSegments}_${tubularSegments}`;
 
 if (cache && cache.has(key)) {
 return cache.get(key);
 }
 
 const geometry = new THREE.TorusGeometry(radius, tube, radialSegments, tubularSegments);
 
 if (cache) {
 cache.set(key, geometry);
 }
 
 return geometry;
 }
}

// ===========================
// COORDINATE UTILITIES
// ===========================

/**
 * Utilities for coordinate system conversions
 */
export class CoordinateUtils {
 /**
  * Convert spherical celestial coordinates (RA/Dec) to Cartesian 3D coordinates
  * Used for positioning stars and constellations on the celestial sphere
  * @param {number} ra - Right Ascension in degrees (0-360°)
  * @param {number} dec - Declination in degrees (-90° to +90°)
  * @param {number} distance - Distance from origin
  * @returns {Object} {x, y, z} Cartesian coordinates
  */
 static sphericalToCartesian(ra, dec, distance) {
 // Convert RA and Dec to radians
 const raRad = (ra * Math.PI) / 180;
 const decRad = (dec * Math.PI) / 180;
 
 // Spherical to Cartesian coordinates
 // We view from INSIDE the celestial sphere (like from Earth)
 // So we INVERT the coordinates to see them correctly
 const x = -distance * Math.cos(decRad) * Math.cos(raRad);
 const y = distance * Math.sin(decRad);
 const z = -distance * Math.cos(decRad) * Math.sin(raRad);
 
 return { x, y, z };
 }
}

// ===========================
// CONSTELLATION FACTORY
// ===========================

/**
 * Factory for creating constellation visual elements
 * Eliminates duplicate code in constellation rendering
 */
export class ConstellationFactory {
 /**
  * Create a star mesh with proper size based on magnitude
  * @param {Object} star - Star data {name, ra, dec, mag, color}
  * @param {Object} position - 3D position {x, y, z}
  * @param {Object} geometryCache - Geometry cache for reuse (optional)
  * @returns {THREE.Mesh} Star mesh
  */
 static createStar(star, position, geometryCache = null) {
 // Gentler magnitude scaling (1.5 instead of 2.5) with a max cap
 const rawSize = CONFIG.CONSTELLATION.STAR_BASE_SIZE * Math.pow(1.5, -star.mag);
 const starSize = Math.min(rawSize, CONFIG.CONSTELLATION.STAR_MAX_SIZE);
 
 // Try to get cached geometry or create new one
 let starGeom;
 const cacheKey = `star_${starSize.toFixed(2)}`;
 if (geometryCache && geometryCache.has(cacheKey)) {
 starGeom = geometryCache.get(cacheKey);
 } else {
 starGeom = new THREE.SphereGeometry(
 starSize,
 CONFIG.CONSTELLATION.STAR_SEGMENTS,
 CONFIG.CONSTELLATION.STAR_SEGMENTS
 );
 if (geometryCache) geometryCache.set(cacheKey, starGeom);
 }
 
 let starMat = MaterialFactory._constellationStarMaterials.get(star.color);
 if (!starMat) {
 starMat = new THREE.MeshBasicMaterial({
 color: star.color,
 transparent: true,
 opacity: CONFIG.CONSTELLATION.STAR_OPACITY
 });
 starMat.userData = { originalOpacity: CONFIG.CONSTELLATION.STAR_OPACITY, isSharedConstellationMat: true };
 MaterialFactory._constellationStarMaterials.set(star.color, starMat);
 }
 
 const starMesh = new THREE.Mesh(starGeom, starMat);
 starMesh.position.set(position.x, position.y, position.z);
 
 return starMesh;
 }
 
 /**
  * Create a glow effect mesh for a star
  * @param {Object} star - Star data {color}
  * @param {number} starSize - Size of the parent star
  * @param {Object} geometryCache - Geometry cache for reuse (optional)
  * @returns {THREE.Mesh} Glow mesh
  */
 static createGlow(star, starSize, geometryCache = null) {
 const glowSize = starSize * CONFIG.CONSTELLATION.GLOW_MULTIPLIER;
 
 // Try to get cached geometry or create new one
 let glowGeom;
 const cacheKey = `glow_${glowSize.toFixed(2)}`;
 if (geometryCache && geometryCache.has(cacheKey)) {
 glowGeom = geometryCache.get(cacheKey);
 } else {
 glowGeom = new THREE.SphereGeometry(
 glowSize,
 CONFIG.CONSTELLATION.GLOW_SEGMENTS,
 CONFIG.CONSTELLATION.GLOW_SEGMENTS
 );
 if (geometryCache) geometryCache.set(cacheKey, glowGeom);
 }
 
 let glowMat = MaterialFactory._constellationGlowMaterials.get(star.color);
 if (!glowMat) {
 glowMat = new THREE.MeshBasicMaterial({
 color: star.color,
 transparent: true,
 opacity: CONFIG.CONSTELLATION.GLOW_OPACITY,
 blending: THREE.AdditiveBlending,
 depthWrite: false // Don't block objects behind the glow
 });
 glowMat.userData = { originalOpacity: CONFIG.CONSTELLATION.GLOW_OPACITY, isSharedConstellationMat: true };
 MaterialFactory._constellationGlowMaterials.set(star.color, glowMat);
 }
 
 return new THREE.Mesh(glowGeom, glowMat);
 }
 
 /**
  * Create constellation line connecting two stars
  * @param {THREE.Vector3} pos1 - First star position
  * @param {THREE.Vector3} pos2 - Second star position
  * @returns {THREE.Line} Line mesh
  */
 static createLine(pos1, pos2) {
 const points = [pos1, pos2];
 const lineGeom = new THREE.BufferGeometry().setFromPoints(points);
 if (!MaterialFactory._constellationLineMaterial) {
 MaterialFactory._constellationLineMaterial = new THREE.LineBasicMaterial({
 color: CONFIG.CONSTELLATION.LINE_COLOR,
 transparent: true,
 opacity: CONFIG.CONSTELLATION.LINE_OPACITY,
 linewidth: CONFIG.CONSTELLATION.LINE_WIDTH
 });
 MaterialFactory._constellationLineMaterial.userData = {
 originalOpacity: CONFIG.CONSTELLATION.LINE_OPACITY,
 isSharedConstellationMat: true
 };
 }
 
 return new THREE.Line(lineGeom, MaterialFactory._constellationLineMaterial);
 }

 /**
  * Create a single batched LineSegments mesh for all line connections in a constellation.
  * Reduces N individual THREE.Line draw calls per constellation down to 1 draw call.
  * @param {Array<Array<number>>} lines - Pairs of star indices [[i, j], ...]
  * @param {Array<THREE.Mesh>} starMeshes - Star meshes in the constellation
  * @returns {THREE.LineSegments}
  */
 static createLineSegments(lines, starMeshes) {
 const points = [];
 for (let i = 0; i < lines.length; i++) {
 const [a, b] = lines[i];
 if (starMeshes[a] && starMeshes[b]) {
 points.push(starMeshes[a].position, starMeshes[b].position);
 }
 }
 const lineGeom = new THREE.BufferGeometry().setFromPoints(points);
 if (!MaterialFactory._constellationLineMaterial) {
 MaterialFactory._constellationLineMaterial = new THREE.LineBasicMaterial({
 color: CONFIG.CONSTELLATION.LINE_COLOR,
 transparent: true,
 opacity: CONFIG.CONSTELLATION.LINE_OPACITY,
 linewidth: CONFIG.CONSTELLATION.LINE_WIDTH
 });
 MaterialFactory._constellationLineMaterial.userData = {
 originalOpacity: CONFIG.CONSTELLATION.LINE_OPACITY,
 isSharedConstellationMat: true
 };
 }
 return new THREE.LineSegments(lineGeom, MaterialFactory._constellationLineMaterial);
 }
 
 /**
  * Calculate constellation center and bounding radius
  * @param {Array<THREE.Mesh>} starMeshes - Array of star meshes
  * @returns {Object} {center: THREE.Vector3, radius: number}
  */
 static calculateCenter(starMeshes) {
 let centerX = 0, centerY = 0, centerZ = 0;
 let maxDist = 0;
 
 starMeshes.forEach(star => {
 centerX += star.position.x;
 centerY += star.position.y;
 centerZ += star.position.z;
 });
 
 const count = starMeshes.length;
 const center = new THREE.Vector3(centerX / count, centerY / count, centerZ / count);
 
 starMeshes.forEach(star => {
 const dist = star.position.distanceTo(center);
 if (dist > maxDist) maxDist = dist;
 });
 
 return { center, radius: maxDist };
 }
}
