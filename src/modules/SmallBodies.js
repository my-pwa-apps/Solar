import * as THREE from 'three';
import { keplerianPosition } from './ephemeris.js';

// JPL SBDB osculating elements. Units: AU, degrees, Julian days, days and hours.
// Visual radii are exaggerated independently of the physical dimensions.
const ASTEROIDS = [
    // name, size, radius, a, e, i, node, periapsis, perihelion JD, period, spin, color
    ['Vesta', '525 km diameter', 0.18, 2.361366, 0.090204, 7.143926, 103.701293, 151.468648, 2460901.58738, 1325.389043, 5.342, 0xbeb9b4],
    ['Eros', '34 × 11 × 11 km', 0.12, 1.458244, 0.222878, 10.828544, 304.267971, 178.918132, 2461088.813494, 643.196389, 5.27, 0xb6947a],
    ['Bennu', '492 m diameter', 0.075, 1.126391, 0.203745, 6.034944, 2.060866, 66.223061, 2455439.141941, 436.648728, -4.296, 0x75797c],
    ['Ryugu', '900 m diameter', 0.085, 1.190919, 0.191073, 5.866442, 251.289712, 211.608994, 2461118.296422, 474.702727, -7.633, 0x797470],
    ['Itokawa', '535 × 294 × 209 m', 0.075, 1.324052, 0.280178, 1.620941, 69.074497, 162.840902, 2460936.702994, 556.488417, -12.132, 0xa39d97]
];

const shapes = new Set(['phobos', 'deimos', '67p', ...ASTEROIDS.map(([name]) => name.toLowerCase())]);
const radians = Math.PI / 180;

export function createAsteroids(system, scene) {
    for (const [name, realSize, radius, semiMajorAxisAU, eccentricity, inclination, node, periapsis,
        perihelionJD, orbitalPeriod, spin, color] of ASTEROIDS) {
        const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 2),
            new THREE.MeshStandardMaterial({ color, roughness: 1, emissive: 0x242120 }));
        mesh.userData = {
            name, id: name.toLowerCase(), type: 'asteroid', radius, realSize, semiMajorAxisAU,
            eccentricity, inclination, ascendingNode: node * radians, periapsis: periapsis * radians,
            perihelionJD, orbitalPeriod, rotationPeriod: Math.abs(spin), spin,
            speed: 2 * Math.PI / (orbitalPeriod * 86400), angle: 0, meanAnomaly: 0
        };
        scene.add(mesh);
        system.asteroids.push(mesh);
        system.objects.push(mesh);
        system.pickableObjects.push(mesh);
    }
    scaleAsteroids(system);
}

export function scaleAsteroids(system) {
    for (const body of system.asteroids) {
        const d = body.userData;
        d.distance = d.semiMajorAxisAU * (system.realisticScale ? 150 : 51);
        keplerianPosition(d.distance, d.eccentricity, d.angle, d.inclination * radians,
            d.ascendingNode, d.periapsis, body.position);
    }
}

// One active mesh swap at a time. Keep the pickable root, transforms and labels intact.
// All bundled GLBs contain a single centered mesh of unit radius with either UVs or baked vertex colors.
export class SmallBodyDetail {
    clear() {
        const state = this.current;
        this.current = null;
        if (!state?.original) return;
        const { target, original } = state;
        target.geometry.dispose();
        if (target.material === original.material) {
            // Mars moons keep their live color texture, including late arrivals.
            target.material.normalMap?.dispose();
            target.material.normalMap = null;
            target.material.needsUpdate = true;
        } else {
            target.material.dispose();
        }
        Object.assign(target, original);
    }

    select(body) {
        if (this.current?.body === body) return this.current.promise;
        this.clear();
        const { id, isComet, radius, actualSize } = body.userData;
        if (!shapes.has(id)) return;
        const target = isComet ? body.getObjectByName('nucleus') : body;
        const state = { body, target };
        this.current = state;
        state.promise = this.load(state, id, actualSize || radius);
        return state.promise;
    }

    async loadNormalMap(state, id) {
        try {
            const normal = await new THREE.TextureLoader().loadAsync('./textures/moons/' + id + '_normal.webp');
            if (state !== this.current) {
                normal.dispose();
                return;
            }
            normal.wrapS = THREE.RepeatWrapping;
            normal.anisotropy = 4;
            state.target.material.normalMap = normal;
            state.target.material.needsUpdate = true;
        } catch (error) {
            if (state === this.current) console.warn('[Models] Using mesh normals for ' + id, error);
        }
    }

    async load(state, id, radius) {
        let decoder;
        try {
            const [{ GLTFLoader }, { DRACOLoader, DRACO_GLTF_CONFIG }] = await Promise.all([
                import('three/addons/loaders/GLTFLoader.js'),
                import('three/addons/loaders/DRACOLoader.js')
            ]);
            if (state !== this.current) return;
            decoder = new DRACOLoader().setDecoderPath(DRACO_GLTF_CONFIG).setWorkerLimit(1);
            const loader = new GLTFLoader().setDRACOLoader(decoder);
            const { scene } = await loader.loadAsync('./models/small-bodies/' + id + '.glb');
            const { geometry, material } = scene.getObjectByProperty('isMesh', true);
            if (state !== this.current) {
                geometry.dispose();
                material.dispose();
                return;
            }
            geometry.scale(radius, radius, radius);
            const { target } = state;
            state.original = { geometry: target.geometry, material: target.material };
            if (id === 'phobos' || id === 'deimos') {
                material.dispose();
                target.geometry = geometry;
                await this.loadNormalMap(state, id);
                return;
            }
            material.roughness = 1;
            material.emissive.setHex(0x282624);
            Object.assign(target, { geometry, material });
        } catch (error) {
            if (state === this.current) {
                this.current = null;
                console.warn('[Models] Retaining fallback for ' + id, error);
            }
        } finally {
            decoder?.dispose();
        }
    }
}
