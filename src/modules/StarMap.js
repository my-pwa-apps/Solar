// NASA/Goddard SVS Deep Star Maps 2020 (Gaia DR2: ESA/Gaia/DPAC), ICRF/J2000 equirectangular.
import * as THREE from 'three';
import { CONFIG, IS_LOW_POWER } from './utils.js';

export function starMapURL() {
    const large = !IS_LOW_POWER && (CONFIG.QUALITY.textureSize > 1024 || /OculusBrowser/.test(navigator.userAgent));
    return `./textures/stars/starmap_${large ? '4k' : '2k'}.webp`;
}

// Inverse of CoordinateUtils.sphericalToCartesian, so stars sit under the constellation lines.
const vertexShader = /* glsl */`
varying vec3 vDirection;
void main() {
    vDirection = position;
    gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 10.0, 1.0);
}`;

const fragmentShader = /* glsl */`
uniform sampler2D map;
uniform float intensity;
varying vec3 vDirection;
void main() {
    vec3 d = normalize(vDirection);
    float ra = atan(d.z, -d.x);
    vec2 uv = vec2(fract(0.5 - ra / 6.283185307), asin(clamp(d.y, -1.0, 1.0)) / 3.141592654 + 0.5);
    gl_FragColor = vec4(texture2D(map, uv).rgb * intensity, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;

// ACES tone mapping darkens faint detail, so the sky is lifted to keep the Milky Way visible.
const BASE_INTENSITY = 1.6;

export class StarMap {
    constructor(scene) {
        this.scene = scene;
        this.mesh = null;
        this.disposed = false;
    }

    async load(url = starMapURL()) {
        const texture = await new THREE.TextureLoader().loadAsync(url);
        if (this.disposed) {
            texture.dispose();
            return false;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = THREE.RepeatWrapping;
        // Mipmaps would dim point-like stars.
        texture.generateMipmaps = false;
        texture.minFilter = THREE.LinearFilter;
        const material = new THREE.ShaderMaterial({
            uniforms: { map: { value: texture }, intensity: { value: BASE_INTENSITY } },
            vertexShader, fragmentShader,
            side: THREE.BackSide,
            depthTest: false,
            depthWrite: false
        });
        this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), material);
        this.mesh.name = 'starMap';
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = -1000;
        this.scene.add(this.mesh);
        this._cacheForOffline(url);
        return true;
    }

    // fade follows the galaxy view transition; AR sessions clear scene.background for passthrough.
    update(fade) {
        if (!this.mesh) return;
        this.mesh.visible = fade > 0 && this.scene.background !== null;
        this.mesh.material.uniforms.intensity.value = BASE_INTENSITY * fade;
    }

    dispose() {
        this.disposed = true;
        if (!this.mesh) return;
        this.mesh.removeFromParent();
        this.mesh.material.uniforms.map.value.dispose();
        this.mesh.material.dispose();
        this.mesh.geometry.dispose();
        this.mesh = null;
    }

    _cacheForOffline(url) {
        navigator.serviceWorker?.ready
            .then(registration => registration.active?.postMessage({ type: 'CACHE_SKY', file: url }))
            .catch(() => {});
    }
}
