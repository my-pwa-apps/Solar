import { applyAtmosphere } from './PlanetAtmosphere.js';
import * as THREE from 'three';
import { CONFIG, DEBUG, MaterialFactory } from './utils.js';
import { SEMI_MAJOR_AXIS_AU } from './solarSystemData.js';

const t = (key) => (window.t || ((k) => k))(key);

export class PlanetFactory {
    constructor(system) {
        this.system = system;
        this.textures = system.textures;
    }

    async createInnerPlanets(scene) {
        // REALISTIC SIZES (Earth radius = 1.0 as base)
        // Mercury: 4,879 km / 12,742 km = 0.383
        if (this.system.uiManager) this.system.uiManager.updateLoadingProgress(7, t('creatingMercury'));
        await new Promise((resolve) => requestAnimationFrame(resolve));

        this.system.planets.mercury = this.createPlanet(scene, {
            id: 'mercury',
            name: t('mercury'),
            radius: 0.383,
            color: 0x8c7853,
            distance: 20,
            speed: 0.04,
            rotationSpeed: 0.004,
            tilt: 0.034,
            description: t('descMercury'),
            funFact: t('funFactMercury'),
            realSize: '4,879 km diameter',
            moons: 0
        }); // Venus: 12,104 km / 12,742 km = 0.950
        if (this.system.uiManager) this.system.uiManager.updateLoadingProgress(14, t('creatingVenus'));
        await new Promise((resolve) => requestAnimationFrame(resolve));

        this.system.planets.venus = this.createPlanet(scene, {
            id: 'venus',
            name: t('venus'),
            radius: 0.95,
            color: 0xffc649,
            distance: 37, // Educational scale (1.85x Mercury)
            speed: 0.015,
            rotationSpeed: -0.001,
            tilt: 177.4, // ASTRONOMICAL_DATA.venus.axialTilt (retrograde, nearly inverted)
            description: t('descVenus'),
            funFact: t('funFactVenus'),
            realSize: '12,104 km diameter',
            moons: 0,
            emissive: 0xffc649,
            emissiveIntensity: 0.3
        }); // Earth: BASE = 1.0 (12,742 km) - Most complex texture generation
        if (this.system.uiManager) this.system.uiManager.updateLoadingProgress(21, t('creatingEarth'));
        await new Promise((resolve) => requestAnimationFrame(resolve));

        this.system.planets.earth = this.createPlanet(scene, {
            id: 'earth',
            name: t('earth'),
            radius: 1.0,
            color: 0x2233ff,
            distance: 51, // Educational scale (2.56x Mercury)
            speed: 0.01,
            rotationSpeed: 0.02,
            tilt: 23.44,
            description: t('descEarth'),
            funFact: t('funFactEarth'),
            realSize: '12,742 km diameter',
            moons: 1
        }); // Moon: 3,474 km / 12,742 km = 0.273
        // Real distance: 384,400 km / Earth radius (6,371 km) = ~60 Earth radii
        // Real orbital period: 27.32 days vs Earth's 365.25 days = 13.37x faster
        this.createMoon(this.system.planets.earth, {
            id: 'moon',
            name: t('moon'),
            radius: 0.273,
            color: 0xaaaaaa,
            distance: 4, // Increased from 3 for better visibility
            speed: 0.1337, // 13.37x Earth's speed (0.01 * 13.37) - completes ~13 orbits per Earth year
            rotationSpeed: 0.004, // Moon rotates (tidally locked)
            description: t('descMoon'),
            funFact: t('funFactMoon'),
            realSize: '3,474 km diameter'
        }); // Mars: 6,779 km / 12,742 km = 0.532
        if (this.system.uiManager) this.system.uiManager.updateLoadingProgress(31, t('creatingMars'));
        await new Promise((resolve) => requestAnimationFrame(resolve));

        this.system.planets.mars = this.createPlanet(scene, {
            id: 'mars',
            name: t('mars'),
            radius: 0.532,
            color: 0xcd5c5c,
            distance: 78, // Educational scale (3.90x Mercury)
            speed: 0.008,
            rotationSpeed: 0.018,
            tilt: 25.19,
            description: t('descMars'),
            funFact: t('funFactMars'),
            realSize: '6,779 km diameter',
            moons: 2
        }); // Phobos: ~22 km / 12,742 km = 0.0017 (tiny in reality, scaled up for visibility)
        // Orbital period: 0.319 days (7.65 hours) vs Mars's 687 days = 2153x faster
        this.createMoon(this.system.planets.mars, {
            id: 'phobos',
            name: t('phobos'),
            radius: 0.08, // Scaled up for visibility (was 0.002)
            color: 0x666666,
            distance: 1.5,
            speed: 3.0, // Reduced from 17.22 for visual stability - still noticeably fast
            description: t('descPhobos')
        });
        // Deimos: ~12 km / 12,742 km = 0.0009 (tiny in reality, scaled up for visibility)
        // Orbital period: 1.263 days (30.3 hours) vs Mars's 687 days = 544x faster
        this.createMoon(this.system.planets.mars, {
            id: 'deimos',
            name: t('deimos'),
            radius: 0.06, // Scaled up for visibility (was 0.0015)
            color: 0x888888,
            distance: 2.5,
            speed: 0.75, // Slower than Phobos (30.3h vs 7.65h orbit) — ratio ~4:1
            description: t('descDeimos')
        });
    }

    async createOuterPlanets(scene) {
        // Jupiter: 139,820 km / 12,742 km = 10.97 (MASSIVE!)
        if (this.system.uiManager) this.system.uiManager.updateLoadingProgress(40, t('creatingJupiter'));
        await new Promise((resolve) => requestAnimationFrame(resolve));

        this.system.planets.jupiter = this.createPlanet(scene, {
            id: 'jupiter',
            name: t('jupiter'),
            radius: 10.97,
            color: 0xdaa520,
            distance: 266, // Educational scale (13.3x Mercury)
            speed: 0.002,
            rotationSpeed: 0.04,
            tilt: 3.13,
            description: t('descJupiter'),
            funFact: t('funFactJupiter'),
            realSize: '139,820 km diameter',
            moons: 4
        }); // Jupiter's Galilean moons (realistic sizes)
        // Io: 3,643 km / 12,742 km = 0.286
        // Orbital period: 1.769 days vs Jupiter's 4333 days = 2449x faster
        this.createMoon(this.system.planets.jupiter, {
            id: 'io',
            name: t('io'),
            radius: 0.286,
            color: 0xffff00,
            distance: 12, // Increased from 8 for better visibility
            speed: 4.898, // 2449x Jupiter's speed (0.002 * 2449)
            description: t('descIo')
        });
        // Europa: 3,122 km / 12,742 km = 0.245
        // Orbital period: 3.551 days vs Jupiter's 4333 days = 1220x faster
        this.createMoon(this.system.planets.jupiter, {
            id: 'europa',
            name: t('europa'),
            radius: 0.245,
            color: 0xccbb99,
            distance: 15, // Increased from 10
            speed: 2.44, // 1220x Jupiter's speed (0.002 * 1220)
            description: t('descEuropa')
        });
        // Ganymede: 5,268 km / 12,742 km = 0.413 (larger than Mercury!)
        // Orbital period: 7.155 days vs Jupiter's 4333 days = 606x faster
        this.createMoon(this.system.planets.jupiter, {
            id: 'ganymede',
            name: t('ganymede'),
            radius: 0.413,
            color: 0x996633,
            distance: 19, // Increased from 12
            speed: 1.212, // 606x Jupiter's speed (0.002 * 606)
            description: t('descGanymede')
        });
        // Callisto: 4,821 km / 12,742 km = 0.378
        // Orbital period: 16.689 days vs Jupiter's 4333 days = 260x faster
        this.createMoon(this.system.planets.jupiter, {
            id: 'callisto',
            name: t('callisto'),
            radius: 0.378,
            color: 0x777777,
            distance: 23, // Increased from 14
            speed: 0.52, // 260x Jupiter's speed (0.002 * 260)
            description: t('descCallisto')
        }); // Saturn: 116,460 km / 12,742 km = 9.14 (almost as big as Jupiter!)
        if (this.system.uiManager) this.system.uiManager.updateLoadingProgress(48, t('creatingSaturn'));
        await new Promise((resolve) => requestAnimationFrame(resolve));

        this.system.planets.saturn = this.createPlanet(scene, {
            id: 'saturn',
            name: t('saturn'),
            radius: 9.14,
            color: 0xfad5a5,
            distance: 490, // Educational scale (24.5x Mercury)
            speed: 0.0009,
            rotationSpeed: 0.038,
            tilt: 26.73,
            description: t('descSaturn'),
            funFact: t('funFactSaturn'),
            realSize: '116,460 km diameter',
            moons: 5,
            rings: true,
            prominentRings: true
        });
        // Enceladus: 504 km / 12,742 km = 0.040
        // Orbital period: 1.370 days vs Saturn's 10759 days = 7854x faster
        // Note: Reduced speed for visual stability (was 7.07, too fast causing visual artifacts)
        // Real orbit: 238,020 km = 3.95x Saturn's radius (60,268 km) = 36.1 scene units
        // Rings end at outerR = radius * 2.2 = 20.11 scene units — Enceladus orbits OUTSIDE rings
        this.createMoon(this.system.planets.saturn, {
            id: 'mimas',
            name: t('mimas'),
            radius: 0.031,
            color: 0xb8b8b8,
            distance: 28.2,
            speed: 2.5,
            description: t('descMimas')
        });
        this.createMoon(this.system.planets.saturn, {
            id: 'enceladus',
            name: t('enceladus'),
            radius: 0.04,
            color: 0xffffff,
            distance: 36.1,
            speed: 1.5, // Reduced from 7.07 for smoother visual orbit
            description: t('descEnceladus')
        });
        // Rhea: 1,527 km / 12,742 km = 0.120
        // Orbital period: 4.518 days vs Saturn's 10759 days = 2382x faster
        // Real orbit: 527,108 km = 8.75x Saturn's radius = 79.9 scene units
        this.createMoon(this.system.planets.saturn, {
            id: 'rhea',
            name: t('rhea'),
            radius: 0.12,
            color: 0xcccccc,
            distance: 79.9,
            speed: 2.144, // 2382x Saturn's speed (0.0009 * 2382)
            description: t('descRhea')
        });
        // Titan: 5,150 km / 12,742 km = 0.404 (bigger than Mercury!)
        // Orbital period: 15.945 days vs Saturn's 10759 days = 675x faster
        // Real orbit: 1,221,870 km = 20.3x Saturn's radius = 185 scene units
        this.createMoon(this.system.planets.saturn, {
            id: 'titan',
            name: t('titan'),
            radius: 0.404,
            color: 0xffaa33,
            distance: 185.5,
            speed: 0.608, // 675x Saturn's speed (0.0009 * 675)
            description: t('descTitan')
        });
        this.createMoon(this.system.planets.saturn, {
            id: 'iapetus',
            name: t('iapetus'),
            radius: 0.115,
            color: 0x887766,
            distance: 540,
            speed: 0.12,
            description: t('descIapetus')
        }); // Uranus: 50,724 km / 12,742 km = 3.98
        if (this.system.uiManager) this.system.uiManager.updateLoadingProgress(54, t('creatingUranus'));
        await new Promise((resolve) => requestAnimationFrame(resolve));

        this.system.planets.uranus = this.createPlanet(scene, {
            id: 'uranus',
            name: t('uranus'),
            radius: 3.98,
            color: 0x4fd0e7,
            distance: 984, // Educational scale (49.2x Mercury)
            speed: 0.0004,
            rotationSpeed: 0.03,
            tilt: 97.77,
            description: t('descUranus'),
            funFact: t('funFactUranus'),
            realSize: '50,724 km diameter',
            moons: 5,
            rings: true
        });
        // Distances are scaled from each moon's semimajor axis in Uranus radii.
        // Orbital period: 8.706 days vs Uranus's 30687 days = 3526x faster
        this.createMoon(this.system.planets.uranus, {
            id: 'titania',
            name: t('titania'),
            radius: 0.124,
            color: 0xaaaaaa,
            distance: 68.1,
            speed: 1.41, // 3526x Uranus's speed (0.0004 * 3526)
            description: t('descTitania')
        });
        this.createMoon(this.system.planets.uranus, {
            id: 'ariel',
            name: t('ariel'),
            radius: 0.091,
            color: 0xa8a8a8,
            distance: 29.7,
            speed: 1.1,
            description: t('descAriel')
        });
        this.createMoon(this.system.planets.uranus, {
            id: 'umbriel',
            name: t('umbriel'),
            radius: 0.092,
            color: 0x777777,
            distance: 41.4,
            speed: 0.7,
            description: t('descUmbriel')
        });
        this.createMoon(this.system.planets.uranus, {
            id: 'oberon',
            name: t('oberon'),
            radius: 0.119,
            color: 0x999999,
            distance: 90.7,
            speed: 0.4,
            description: t('descOberon')
        });
        // Miranda: 472 km / 12,742 km = 0.037
        // Orbital period: 1.413 days vs Uranus's 30687 days = 21722x faster
        this.createMoon(this.system.planets.uranus, {
            id: 'miranda',
            name: t('miranda'),
            radius: 0.037,
            color: 0x999999,
            distance: 20.2,
            speed: 2.0, // Reduced from 8.689 for visual stability
            description: t('descMiranda')
        }); // Neptune: 49,244 km / 12,742 km = 3.86
        if (this.system.uiManager) this.system.uiManager.updateLoadingProgress(58, t('creatingNeptune'));
        await new Promise((resolve) => requestAnimationFrame(resolve));

        this.system.planets.neptune = this.createPlanet(scene, {
            id: 'neptune',
            name: t('neptune'),
            radius: 3.86,
            color: 0x4169e1,
            distance: 1542, // Educational scale (77.1x Mercury)
            speed: 0.0001,
            rotationSpeed: 0.032,
            tilt: 28.32,
            description: t('descNeptune'),
            funFact: t('funFactNeptune'),
            realSize: '49,244 km diameter',
            moons: 1,
            rings: true
        }); // Triton: 2,707 km / 12,742 km = 0.212
        // Orbital period: 5.877 days (retrograde) vs Neptune's 60190 days = 10242x faster
        this.createMoon(this.system.planets.neptune, {
            id: 'triton',
            name: t('triton'),
            radius: 0.212,
            color: 0xffcccc,
            distance: 5,
            speed: -1.024, // Educational mode uses signed speed; scientific mode uses i > 90°.
            description: t('descTriton')
        }); // Pluto: 2,377 km / 12,742 km = 0.187
        this.system.planets.pluto = this.createPlanet(scene, {
            id: 'pluto',
            name: t('pluto'),
            radius: 0.187,
            color: 0xd4a373,
            distance: 2024, // Educational scale (101.2x Mercury)
            speed: 0.00004,
            rotationSpeed: 0.015,
            tilt: 122.53,
            description: t('descPluto'),
            funFact: t('funFactPluto'),
            realSize: '2,377 km diameter',
            moons: 1,
            dwarf: true
        });

        // Charon: 1,212 km / 12,742 km = 0.095 (half the size of Pluto!)
        // Orbital period: 6.387 days vs Pluto's 90560 days = 14178x faster
        this.createMoon(this.system.planets.pluto, {
            id: 'charon',
            name: t('charon'),
            radius: 0.095,
            color: 0xaaaaaa,
            distance: 1.2,
            speed: 0.567, // 14178x Pluto's speed (0.00004 * 14178)
            description: t('descCharon')
        });
    }

    async createDwarfPlanets(scene) {
        // Pluto already created; add others with texture loaders where available
        // Radii calculated as: diameter_km / 12742 (Earth's diameter in km)
        const catalog = [
            {
                name: 'Ceres',
                radius: 0.074,
                color: 0xc8c8b4,
                distance: 140,
                speed: 0.02,
                rotationSpeed: 0.02,
                tilt: 4,
                description: t('descCeres'),
                funFact: 'May host subsurface brines.',
                realSize: '939 km diameter',
                hasRemote: true
            },
            {
                name: 'Haumea',
                radius: 0.125,
                color: 0xe0d6c8,
                distance: 2139,
                speed: 0.00005,
                rotationSpeed: 0.08,
                tilt: 28,
                shapeScale: [1.46, 1.07, 0.64],
                minorRings: [{ inner: 2.82, outer: 2.91, opacity: 0.65 }],
                description: t('descHaumea'),
                funFact: 'Rotation period ~4 hours gives its triaxial ellipsoid shape.',
                realSize: '2322 × 1704 × 1026 km (triaxial diameters)'
            },
            {
                name: 'Makemake',
                radius: 0.112,
                color: 0xd4b48c,
                distance: 2279,
                speed: 0.000047,
                rotationSpeed: 0.01,
                tilt: 29,
                description: t('descMakemake'),
                funFact: 'Discovered near Easter, named after Rapa Nui deity.',
                realSize: '1430 km diameter'
            },
            {
                name: 'Eris',
                radius: 0.183,
                color: 0xd8d8d8,
                distance: 2483,
                speed: 0.00004,
                rotationSpeed: 0.01,
                tilt: 78,
                description: t('descEris'),
                funFact: 'Helped prompt Pluto reclassification.',
                realSize: '2326 km diameter'
            },
            {
                name: 'Orcus',
                radius: 0.071,
                color: 0xb0b0c0,
                distance: 2024,
                speed: 0.000052,
                rotationSpeed: 0.01,
                tilt: 20,
                description: t('descOrcus'),
                funFact: t('funFactOrcus'),
                realSize: '~910 km est.'
            },
            {
                name: 'Quaoar',
                radius: 0.087,
                color: 0xc8a088,
                distance: 2189,
                speed: 0.000051,
                rotationSpeed: 0.012,
                tilt: 15,
                minorRings: [
                    { inner: 4.55, outer: 4.72, opacity: 0.18 },
                    { inner: 7.35, outer: 7.6, opacity: 0.55 }
                ],
                description: t('descQuaoar'),
                funFact: t('funFactQuaoar'),
                realSize: '1,086 km diameter'
            },
            {
                name: 'Gonggong',
                radius: 0.097,
                color: 0xbb7766,
                distance: 3457,
                speed: 0.000039,
                rotationSpeed: 0.008,
                tilt: 30,
                description: t('descGonggong'),
                funFact: t('funFactGonggong'),
                realSize: '~1230 km est.'
            },
            {
                name: 'Sedna',
                radius: 0.078,
                color: 0xcc6644,
                distance: 4500,
                speed: 0.000003,
                rotationSpeed: 0.006,
                tilt: 12,
                description: t('descSedna'),
                funFact: 'Takes ~11,400 years to orbit! Its reddish color rivals Mars.',
                realSize: '~995 km diameter'
            },
            {
                name: 'Salacia',
                radius: 0.067,
                color: 0x996655,
                distance: 2234,
                speed: 0.000048,
                rotationSpeed: 0.01,
                tilt: 18,
                description: t('descSalacia'),
                funFact: t('funFactSalacia'),
                realSize: '~850 km est.'
            },
            {
                name: 'Varda',
                radius: 0.057,
                color: 0xaa8866,
                distance: 2328,
                speed: 0.000046,
                rotationSpeed: 0.01,
                tilt: 10,
                description: t('descVarda'),
                funFact: t('funFactVarda'),
                realSize: '~720 km est.'
            },
            {
                name: 'Varuna',
                radius: 0.052,
                color: 0xaa7755,
                distance: 2139,
                speed: 0.000053,
                rotationSpeed: 0.04,
                tilt: 22,
                description: t('descVaruna'),
                funFact: t('funFactVaruna'),
                realSize: '~668 km est.'
            }
        ];

        catalog.forEach((cfg) => {
            const key = cfg.name.toLowerCase();
            if (this.system.planets[key]) return;

            // Create planet and store in registry
            this.system.planets[key] = this.createPlanet(scene, {
                id: key,
                name: cfg.name,
                radius: cfg.radius,
                color: cfg.color,
                distance: cfg.distance,
                speed: cfg.speed,
                rotationSpeed: cfg.rotationSpeed,
                tilt: cfg.tilt,
                shapeScale: cfg.shapeScale,
                minorRings: cfg.minorRings,
                description: cfg.description,
                funFact: cfg.funFact,
                realSize: cfg.realSize,
                moons: 0,
                dwarf: true
            });
        });
    }

    createPlanetMaterial(config) {
        // Create HYPERREALISTIC materials with advanced texturing
        // Use config.id (language-independent) instead of config.name (translated)
        const id = (config.id || config.name).toLowerCase();
        if (DEBUG && DEBUG.TEXTURES)
            console.log(`[MAT] Creating material for: "${id}" (name: "${config.name}")`);

        // Base material properties
        let materialProps = {
            roughness: 0.9,
            metalness: 0.0,
            emissive: config.emissive || 0x000000,
            emissiveIntensity: config.emissiveIntensity || 0
        };

        // Planet-specific hyperrealistic materials with high-quality textures
        switch (id) {
            case 'earth': {
                // Earth: ULTRA HYPER-REALISTIC with real NASA textures + procedural fallback
                // Use quality-aware texture size: 1024 on mobile, 4096 on desktop
                const earthTexSize = CONFIG.QUALITY.textureSize;
                if (DEBUG.enabled) console.time('Earth Material Creation');
                const earthTexture = this.textures._configureSphericalSurfaceTexture(
                    this.textures.createEarthTextureRealFixed(earthTexSize),
                    { colorSpace: THREE.SRGBColorSpace }
                );
                const earthBump = this.textures._configureSphericalSurfaceTexture(
                    this.textures.createEarthBumpMap(Math.min(earthTexSize, 1024))
                );
                if (DEBUG.enabled) console.timeEnd('Earth Material Creation');

                // Physical material allows disabling glare without removing diffuse sunlight or terrain shading.
                const earthMaterial = new THREE.MeshPhysicalMaterial({
                    map: earthTexture,

                    // Bump map for elevation (normalMap removed — procedural version had bad gradients)
                    bumpMap: earthBump,
                    bumpScale: 0.08,

                    roughness: 1,
                    specularIntensity: 0,

                    // Metalness (Earth's surface is not metallic)
                    metalness: 0.0,

                    emissive: 0x000000,
                    emissiveIntensity: 0,

                    // No scene.environment is assigned anywhere, so envMapIntensity is a no-op.
                    transparent: false,
                    side: THREE.FrontSide,
                    flatShading: false,
                    toneMapped: true
                });

                return earthMaterial;
            } // end case 'earth'

            case 'mars':
                // Mars: REAL NASA texture with rusty red surface with canyons, polar caps
                const marsTexture = this.textures.createMarsTextureReal(CONFIG.QUALITY.textureSize);
                const marsBump = this.textures.createMarsBumpMap(Math.min(CONFIG.QUALITY.textureSize, 1024));

                return new THREE.MeshStandardMaterial({
                    map: marsTexture,
                    bumpMap: marsBump,
                    bumpScale: 0.08,
                    roughness: 0.95,
                    metalness: 0.0,
                    emissive: 0x000000,
                    emissiveIntensity: 0
                });

            case 'venus':
                // Venus: REAL NASA texture with thick yellowish sulfuric acid clouds
                const venusTexture = this.textures.createVenusTextureReal(CONFIG.QUALITY.textureSize);
                return new THREE.MeshStandardMaterial({
                    map: venusTexture,
                    color: 0xe8c468,
                    roughness: 0.8,
                    metalness: 0.0,
                    emissive: 0x000000,
                    emissiveIntensity: 0
                });

            case 'mercury':
                // Mercury: REAL NASA texture heavily cratered surface
                const mercuryTexture = this.textures.createMercuryTextureReal(CONFIG.QUALITY.textureSize);
                const mercuryBump = this.textures.createMercuryBumpMap(
                    Math.min(CONFIG.QUALITY.textureSize, 1024)
                );

                return new THREE.MeshStandardMaterial({
                    map: mercuryTexture,
                    bumpMap: mercuryBump,
                    bumpScale: 0.1,
                    roughness: 0.95,
                    metalness: 0.02,
                    emissive: 0x000000,
                    emissiveIntensity: 0
                });

            case 'jupiter':
                // Jupiter: REAL NASA texture with hyperrealistic bands and Great Red Spot
                const jupiterTexture = this.textures.createJupiterTextureReal(CONFIG.QUALITY.textureSize);
                const jupiterBump = this.textures.createJupiterBumpMap(
                    Math.min(CONFIG.QUALITY.textureSize, 1024)
                );

                return new THREE.MeshStandardMaterial({
                    map: jupiterTexture,
                    bumpMap: jupiterBump,
                    bumpScale: 0.02,
                    roughness: 0.6,
                    metalness: 0.0,
                    emissive: 0x000000,
                    emissiveIntensity: 0
                });

            case 'saturn':
                // Saturn: REAL NASA texture with pale gold and detailed banding
                const saturnTexture = this.textures.createSaturnTextureReal(CONFIG.QUALITY.textureSize);
                const saturnBump = this.textures.createSaturnBumpMap(
                    Math.min(CONFIG.QUALITY.textureSize, 1024)
                );

                return new THREE.MeshStandardMaterial({
                    map: saturnTexture,
                    bumpMap: saturnBump,
                    bumpScale: 0.015,
                    roughness: 0.65,
                    metalness: 0.0,
                    emissive: 0x000000,
                    emissiveIntensity: 0
                });

            case 'uranus':
                // Uranus: REAL NASA texture with cyan atmosphere and methane
                const uranusTexture = this.textures.createUranusTextureReal(CONFIG.QUALITY.textureSize);
                return new THREE.MeshStandardMaterial({
                    map: uranusTexture,
                    roughness: 0.7,
                    metalness: 0.0,
                    emissive: 0x000000,
                    emissiveIntensity: 0
                });

            case 'neptune':
                // Neptune: REAL NASA texture with deep blue and Great Dark Spot
                const neptuneTexture = this.textures.createNeptuneTextureReal(CONFIG.QUALITY.textureSize);
                return new THREE.MeshStandardMaterial({
                    map: neptuneTexture,
                    roughness: 0.7,
                    metalness: 0.0,
                    emissive: 0x000000,
                    emissiveIntensity: 0
                });

            case 'pluto':
                // Pluto: Remote attempt (plugin) then procedural with Tombaugh Regio heart
                const plutoTexture = this.textures.createPlutoTextureReal(CONFIG.QUALITY.textureSize);
                return new THREE.MeshStandardMaterial({
                    map: plutoTexture,
                    roughness: 0.85,
                    metalness: 0.0,
                    emissive: 0x000000,
                    emissiveIntensity: 0
                });

            case 'ceres':
                // Ceres: Dawn mission texture (NASA)
                const ceresTexture = this.textures.createCeresTextureReal(CONFIG.QUALITY.textureSize);
                return new THREE.MeshStandardMaterial({
                    map: ceresTexture,
                    roughness: 0.9,
                    metalness: 0.05,
                    emissive: 0x000000,
                    emissiveIntensity: 0
                });

            case 'haumea':
                // Haumea: Fast-spinning elongated dwarf planet (CC BY 4.0 Solar System Scope)
                const haumeaTexture = this.textures.createHaumeaTextureReal(CONFIG.QUALITY.textureSize);
                return new THREE.MeshStandardMaterial({
                    map: haumeaTexture,
                    roughness: 0.85,
                    metalness: 0.05,
                    emissive: 0x000000,
                    emissiveIntensity: 0
                });

            case 'makemake':
                // Makemake: Bright Kuiper Belt dwarf planet (CC BY 4.0 Solar System Scope)
                const makemakeTexture = this.textures.createMakemakeTextureReal(CONFIG.QUALITY.textureSize);
                return new THREE.MeshStandardMaterial({
                    map: makemakeTexture,
                    roughness: 0.85,
                    metalness: 0.05,
                    emissive: 0x000000,
                    emissiveIntensity: 0
                });

            case 'eris':
                // Eris: Massive scattered disk dwarf planet (CC BY 4.0 Solar System Scope)
                const erisTexture = this.textures.createErisTextureReal(CONFIG.QUALITY.textureSize);
                return new THREE.MeshStandardMaterial({
                    map: erisTexture,
                    roughness: 0.8,
                    metalness: 0.1,
                    emissive: 0x000000,
                    emissiveIntensity: 0
                });

            default:
                // Default material (for dwarf planets and others without specific loaders)
                if (config.dwarf) {
                    // Dwarf planets: use Mercury-style cratered texture
                    const dwarfTexture = this.textures.createMercuryTexture(1024);
                    return new THREE.MeshStandardMaterial({
                        map: dwarfTexture,
                        color: config.color,
                        roughness: 0.9,
                        metalness: 0.05,
                        emissive: 0x000000,
                        emissiveIntensity: 0
                    });
                }
                if (DEBUG && DEBUG.enabled)
                    console.warn(
                        `[MAT] DEFAULT MATERIAL for "${id}" - color: 0x${config.color?.toString(16)}`
                    );
                return new THREE.MeshStandardMaterial({
                    color: config.color,
                    ...materialProps
                });
        }
    }

    createPlanet(scene, config) {
        // Use cached geometry or create new
        const segments = config.dwarf
            ? Math.min(CONFIG.QUALITY.sphereSegments, 64)
            : CONFIG.QUALITY.sphereSegments;
        let geometry = this.system.getGeometry('sphere', config.radius, segments, segments);
        if (config.shapeScale) {
            geometry = geometry.clone();
            geometry.scale(...config.shapeScale);
        }

        // Create hyperrealistic material based on planet type
        const material = this.createPlanetMaterial(config);

        applyAtmosphere(material, (config.id || config.name).toLowerCase());
        const planet = new THREE.Mesh(geometry, material);
        planet.position.set(config.distance, 0, 0);
        planet.castShadow = false;
        planet.receiveShadow = true; // But can receive shadows from moons
        planet.rotation.order = 'ZYX';
        planet.rotation.z = ((config.tilt || 0) * Math.PI) / 180;

        // Get real astronomical data for this planet - USE ENGLISH KEY, NOT TRANSLATED NAME
        const planetKey = (config.id || config.name).toLowerCase();
        const astroData = this.system.ASTRONOMICAL_DATA[planetKey] || {};
        const orbitalPeriodDays =
            this.system.SCIENTIFIC_ORBITAL_PERIODS[planetKey] || astroData.orbitalPeriod;
        if (!(orbitalPeriodDays > 0)) throw new Error(`Missing orbital period for planet ${planetKey}`);
        const meanMotion = this.system.PLANET_ELEMENTS_J2000[planetKey]?.n;
        const initialAngle = Math.random() * Math.PI * 2;

        planet.userData = {
            id: config.id || config.name.toLowerCase(), // English key for lookups
            name: config.id || config.name, // English name for internal lookups; UI translates via t(name.toLowerCase())
            type: config.dwarf ? 'DwarfPlanet' : 'planet',
            distance: config.distance,
            radius: config.radius,
            angle: initialAngle,
            meanAnomaly: initialAngle,
            speed:
                meanMotion > 0
                    ? (meanMotion * Math.PI) / (180 * 86400)
                    : (2 * Math.PI) / (orbitalPeriodDays * 86400),
            rotationSpeed: config.rotationSpeed,
            description: config.description,
            funFact: config.funFact,
            realSize: config.realSize,
            semiMajorAxisAU: SEMI_MAJOR_AXIS_AU[planetKey],
            moonCount: config.moons || 0,
            moons: [],
            rings: [],

            // Real astronomical data for day/night cycle
            realRotationPeriod: astroData.rotationPeriod || 24, // hours
            axialTilt: astroData.axialTilt ?? config.tilt ?? 0, // degrees
            retrograde: astroData.retrograde || false, // rotation direction
            rotationPhase: Math.random() * Math.PI * 2 // starting rotation angle
        };

        const orbitalElements = this.system.SCIENTIFIC_ORBITAL_ELEMENTS[planetKey] || {
            eccentricity: 0,
            inclinationDeg: 0,
            periapsisDeg: 0,
            ascendingNodeDeg: 0
        };
        planet.userData.orbitalEccentricity = orbitalElements.eccentricity || 0;
        planet.userData.orbitalInclination = ((orbitalElements.inclinationDeg || 0) * Math.PI) / 180;
        planet.userData.orbitalPeriapsis = ((orbitalElements.periapsisDeg || 0) * Math.PI) / 180;
        planet.userData.orbitalAscendingNode = ((orbitalElements.ascendingNodeDeg || 0) * Math.PI) / 180;
        // Pre-cached square roots for low-allocation Kepler updates.
        planet.userData._sinOrbInc = Math.sin(planet.userData.orbitalInclination);
        planet.userData._cosOrbInc = Math.cos(planet.userData.orbitalInclination);
        const _pe = planet.userData.orbitalEccentricity;
        planet.userData._keplerSqrtPlus = Math.sqrt(1 + _pe);
        planet.userData._keplerSqrtMinus = _pe < 1 ? Math.sqrt(1 - _pe) : 0;

        // Cloud layer disabled — real NASA Earth texture already includes visible
        // cloud patterns; a separate cloud mesh caused a blue-tint artefact.

        // NOTE: Great Red Spot removed - now included in Jupiter's NASA texture!
        // The procedurally generated 3D spot was redundant and looked odd
        // compared to the real NASA imagery which already shows the Great Red Spot

        // Add rings for gas giants with realistic appearance
        if (config.rings) {
            // Ring radii vary by planet based on real proportions
            const isNeptune = config.id === 'neptune';
            let innerR = config.radius * 1.3;
            let outerR = config.radius * 2.2;
            if (config.id === 'uranus') {
                innerR = config.radius * 1.6;
                outerR = config.radius * 2.0;
            }
            const ringGeometry = isNeptune ? null : new THREE.RingGeometry(innerR, outerR, 128);

            // Three.js RingGeometry UVs are wrong for radial ring textures — remap them.
            // The ring texture (saturn_ring_alpha.webp) is a horizontal 1-D strip where
            // left edge = inner ring, right edge = outer ring. We need U to represent how
            // far a vertex is between inner and outer radius, and V to be the angle.
            if (ringGeometry) {
                const pos = ringGeometry.attributes.position;
                const uv = ringGeometry.attributes.uv;
                for (let i = 0; i < pos.count; i++) {
                    const x = pos.getX(i),
                        y = pos.getY(i);
                    const r = Math.sqrt(x * x + y * y);
                    uv.setXY(i, (r - innerR) / (outerR - innerR), 0.5);
                }
                uv.needsUpdate = true;
            }

            // Create realistic ring material with color variation
            let ringColor = 0x888888;
            let ringOpacity = 0.3;

            if (config.prominentRings) {
                // Saturn's rings: use real texture if available, otherwise procedural
                ringColor = 0xd4c5b0;
                ringOpacity = 0.85;
            } else if (config.id === 'jupiter') {
                ringColor = 0x997755;
                ringOpacity = 0.2;
            } else if (config.id === 'uranus') {
                // Uranus: 13 narrow dark rings — real but nearly invisible; dark charcoal colour
                ringColor = 0x444444;
                ringOpacity = 0.07;
            } else if (isNeptune) {
                ringColor = 0x59616a;
                ringOpacity = 0.1;
            }

            // For Saturn, try to load a real ring texture with transparency
            let ringMap = null;
            if (config.prominentRings) {
                const ringLoader = new THREE.TextureLoader();
                try {
                    ringMap = ringLoader.load('./textures/rings/saturn_ring_alpha.webp');
                } catch {
                    ringMap = null;
                }
            }
            // Provide a 1×1 fallback so the sampler2D uniform is always a valid texture
            // (avoids driver issues on GPUs that evaluate both GLSL ternary branches)
            if (!ringMap) {
                ringMap = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
                ringMap.needsUpdate = true;
            }

            // Saturn ring material: forward-scatter shader simulates light shining through
            // dusty ring particles from behind — the iconic "dark side" ring brightening.
            // The sun is always at world origin (0,0,0) in this solar system simulation.
            const ringForwardScatterVert = /* glsl */ `
 #include <common>
 #include <logdepthbuf_pars_vertex>
 varying vec2 vUv;
 varying vec3 vWorldPos;
 void main() {
 vUv = uv;
 vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
 gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
 #include <logdepthbuf_vertex>
 }
 `;
            const ringForwardScatterFrag = /* glsl */ `
 #include <logdepthbuf_pars_fragment>
 uniform sampler2D ringMap;
 uniform bool useTexture;
 uniform vec3 ringColor;
 uniform float ringOpacity;
 varying vec2 vUv;
 varying vec3 vWorldPos;
 void main() {
 #include <logdepthbuf_fragment>
 vec4 texSample = useTexture ? texture2D(ringMap, vUv) : vec4(ringColor, ringOpacity);
 if (texSample.a < 0.01) discard;
 // Forward-scatter: view looking toward the sun through the rings → brighten
 // Sun is at origin; dirToSun = normalize(-vWorldPos)
 vec3 dirToCamera = normalize(cameraPosition - vWorldPos);
 vec3 dirToSun = normalize(-vWorldPos);
 // Phase: 1.0 when camera behind rings looking at sun, 0.0 otherwise
 float phase = max(0.0, dot(dirToCamera, dirToSun));
 float scatter = 1.0 + pow(phase, 5.0) * 1.5;
 gl_FragColor = vec4(texSample.rgb * scatter, texSample.a);
 }
 `;

            const ringMaterial = new THREE.ShaderMaterial({
                uniforms: {
                    ringMap: { value: ringMap },
                    useTexture: { value: !!config.prominentRings },
                    ringColor: { value: new THREE.Color(ringColor) },
                    ringOpacity: { value: ringOpacity }
                },
                vertexShader: ringForwardScatterVert,
                fragmentShader: ringForwardScatterFrag,
                side: THREE.DoubleSide,
                transparent: true,
                depthWrite: false
            });
            if (isNeptune) {
                const neptuneRadiusKm = 24622;
                const neptuneRingData = [
                    { name: 'Galle', radiusKm: 42000, widthKm: 2000, opacity: 0.08 },
                    { name: 'Le Verrier', radiusKm: 53200, widthKm: 100, opacity: 0.12 },
                    { name: 'Lassell', radiusKm: 55200, widthKm: 4000, opacity: 0.045 },
                    { name: 'Arago', radiusKm: 57200, widthKm: 100, opacity: 0.1 },
                    { name: 'Adams', radiusKm: 62933, widthKm: 15, opacity: 0.14 }
                ];
                for (const ringData of neptuneRingData) {
                    const halfWidthRatio = ringData.widthKm / (2 * neptuneRadiusKm);
                    const radiusRatio = ringData.radiusKm / neptuneRadiusKm;
                    const geometry = new THREE.RingGeometry(
                        config.radius * (radiusRatio - halfWidthRatio),
                        config.radius * (radiusRatio + halfWidthRatio),
                        128
                    );
                    const material = planet.userData.rings.length === 0 ? ringMaterial : ringMaterial.clone();
                    material.uniforms.ringOpacity.value = ringData.opacity;
                    const ring = new THREE.Mesh(geometry, material);
                    ring.name = `${ringData.name} Ring`;
                    ring.rotation.x = Math.PI / 2;
                    ring.castShadow = false;
                    ring.receiveShadow = true;
                    planet.add(ring);
                    planet.userData.rings.push(ring);
                }
            } else {
                const rings = new THREE.Mesh(ringGeometry, ringMaterial);
                rings.rotation.x = Math.PI / 2;
                rings.castShadow = false; // Rings don't cast meaningful shadows at solar system scale
                rings.receiveShadow = true; // But can receive shadows from moons
                planet.add(rings);
                planet.userData.rings.push(rings);
            }
        }

        if (config.minorRings) {
            config.minorRings.forEach(({ inner, outer, opacity }) => {
                const ring = new THREE.Mesh(
                    new THREE.RingGeometry(config.radius * inner, config.radius * outer, 96),
                    new THREE.MeshBasicMaterial({
                        color: 0xb9aa98,
                        side: THREE.DoubleSide,
                        transparent: true,
                        opacity,
                        depthWrite: false
                    })
                );
                ring.rotation.x = Math.PI / 2;
                ring.renderOrder = 1;
                planet.add(ring);
                planet.userData.rings.push(ring);
            });
        }

        scene.add(planet);
        this.system.objects.push(planet);
        this.system.pickableObjects.push(planet);

        // Merge any pending remote texture metadata captured before planet object existed
        const meta = this.system._pendingTextureMeta?.[config.name.toLowerCase()];
        if (meta) {
            planet.userData.remoteTextureAttempted = meta.attempted;
            planet.userData.remoteTextureSources = meta.sources;
            planet.userData.remoteTextureLoaded = meta.success;
            planet.userData.remoteTextureURL = meta.finalURL || null;
            planet.userData.remoteTextureLoadMs = meta.durationMs || null;
        }

        return planet;
    }

    createMoon(planet, config) {
        const geometry = new THREE.SphereGeometry(config.radius, 32, 32);

        // Enhanced moon materials based on specific moons
        // Use id (language-independent) for moon identification
        let moonMaterial;
        const moonId = (config.id || config.name).toLowerCase();

        if (moonId.includes('moon') && !moonId.includes('ganymede') && !moonId.includes('callisto')) {
            // Earth's Moon: REAL NASA LRO texture — no procedural normal/bump maps needed
            const moonTexture = this.textures.createMoonTextureReal(
                Math.min(CONFIG.QUALITY.textureSize, 2048)
            );

            moonMaterial = new THREE.MeshStandardMaterial({
                map: moonTexture,
                roughness: 0.98, // Extremely rough - lunar regolith scatters light
                metalness: 0.0, // Zero metal - pure rock and dust
                // Critical for realistic moon phases - no ambient/emissive light
                emissive: 0x000000,
                emissiveIntensity: 0.0,
                envMapIntensity: 0.1
            });
        } else if (moonId.includes('phobos')) {
            // Phobos: Dark reddish-gray with Stickney crater
            const phobosTexture = this.textures.createPhobosTextureReal(1024);
            moonMaterial = new THREE.MeshStandardMaterial({
                map: phobosTexture,
                roughness: 0.95,
                metalness: 0.05
            });
            if (DEBUG && DEBUG.enabled) console.log(`[Moon Texture] Created Phobos texture (1024x1024)`);
        } else if (moonId.includes('deimos')) {
            // Deimos: Lighter gray, smoother surface
            const deimosTexture = this.textures.createDeimosTextureReal(1024);
            moonMaterial = new THREE.MeshStandardMaterial({
                map: deimosTexture,
                roughness: 0.92,
                metalness: 0.05
            });
            if (DEBUG && DEBUG.enabled) console.log(`[Moon Texture] Created Deimos texture (1024x1024)`);
        } else if (moonId.includes('io')) {
            // Io: NASA Galileo photorealistic volcanic surface - most volcanically active body
            const ioTexture = this.textures.createIoTextureReal(Math.min(CONFIG.QUALITY.textureSize, 2048));
            moonMaterial = MaterialFactory.createStandardMaterial({
                map: ioTexture,
                roughness: 0.75,
                metalness: 0.0,
                emissive: 0xff4400, // Subtle volcanic glow
                emissiveIntensity: 0.12 // Active volcanoes!
            });
            if (DEBUG && DEBUG.enabled)
                console.log(`[Moon Texture] Loading Io photorealistic texture (2048)`);
        } else if (moonId.includes('europa')) {
            // Europa: NASA Galileo icy surface - smooth ice with reddish-brown cracks
            const europaTexture = this.textures.createEuropaTextureReal(2048);
            moonMaterial = MaterialFactory.createStandardMaterial({
                map: europaTexture,
                roughness: 0.65, // Icy but cracked surface, not mirror-smooth
                metalness: 0.0, // Ice is not metallic
                emissive: 0xccddff,
                emissiveIntensity: 0.02
            });
            if (DEBUG && DEBUG.enabled)
                console.log(`[Moon Texture] Loading Europa photorealistic texture (2048)`);
        } else if (moonId.includes('ganymede')) {
            // Ganymede: Largest moon in solar system, mix of old dark terrain and bright grooved terrain
            const ganymedeTexture = this.textures.createGanymedeTextureReal(
                Math.min(CONFIG.QUALITY.textureSize, 2048)
            );
            moonMaterial = MaterialFactory.createStandardMaterial({
                map: ganymedeTexture,
                roughness: 0.85,
                metalness: 0.05
            });
            if (DEBUG && DEBUG.enabled)
                console.log(`[Moon Texture] Loading Ganymede photorealistic texture (2048)`);
        } else if (moonId.includes('callisto')) {
            // Callisto: Ancient, heavily cratered surface - oldest terrain in solar system
            const callistoTexture = this.textures.createCallistoTextureReal(2048);
            moonMaterial = MaterialFactory.createStandardMaterial({
                map: callistoTexture,
                roughness: 0.92,
                metalness: 0.02
            });
            if (DEBUG && DEBUG.enabled)
                console.log(`[Moon Texture] Loading Callisto photorealistic texture (2048)`);
        } else if (moonId.includes('titan')) {
            // Titan: Saturn's largest moon with thick orange atmosphere (Cassini-Huygens)
            const titanTexture = this.textures.createTitanTextureReal(2048);
            moonMaterial = MaterialFactory.createStandardMaterial({
                map: titanTexture,
                roughness: 0.95, // Thick hazy atmosphere
                metalness: 0.0,
                emissive: 0xff8844,
                emissiveIntensity: 0.08 // Subtle atmospheric glow
            });
            if (DEBUG && DEBUG.enabled)
                console.log(`[Moon Texture] Loading Titan photorealistic texture (2048)`);
        } else if (moonId.includes('enceladus')) {
            // Enceladus: Bright icy moon with active geysers at south pole
            const enceladusTexture = this.textures.createEnceladusTextureReal(2048);
            moonMaterial = MaterialFactory.createStandardMaterial({
                map: enceladusTexture,
                roughness: 0.7, // Icy but not mirror-smooth
                metalness: 0.0, // Ice is not metallic
                emissive: 0xeeffff,
                emissiveIntensity: 0.03 // Slight brightness for icy albedo
            });
            if (DEBUG && DEBUG.enabled)
                console.log(`[Moon Texture] Loading Enceladus photorealistic texture (2048)`);
        } else if (moonId.includes('rhea')) {
            // Rhea: Saturn's second-largest moon - heavily cratered icy surface (NASA Cassini)
            const rheaTexture = this.textures.createRheaTextureReal(2048);
            moonMaterial = MaterialFactory.createStandardMaterial({
                map: rheaTexture,
                roughness: 0.85,
                metalness: 0.05,
                emissive: 0xddddee,
                emissiveIntensity: 0.02
            });
            if (DEBUG && DEBUG.enabled)
                console.log(`[Moon Texture] Loading Rhea photorealistic texture (2048)`);
        } else if (moonId.includes('triton')) {
            // Triton: Neptune's captured moon - pinkish nitrogen ice, cryovolcanism (NASA Voyager)
            const tritonTexture = this.textures.createTritonTextureReal(2048);
            moonMaterial = MaterialFactory.createStandardMaterial({
                map: tritonTexture,
                roughness: 0.35,
                metalness: 0.1,
                emissive: 0xffdddd,
                emissiveIntensity: 0.02
            });
            if (DEBUG && DEBUG.enabled)
                console.log(`[Moon Texture] Loading Triton photorealistic texture (2048)`);
        } else if (moonId.includes('titania')) {
            // Titania: Uranus's largest moon - cratered surface with canyons (NASA Voyager)
            const titaniaTexture = this.textures.createTitaniaTextureReal(2048);
            moonMaterial = MaterialFactory.createStandardMaterial({
                map: titaniaTexture,
                roughness: 0.88,
                metalness: 0.05
            });
            if (DEBUG && DEBUG.enabled)
                console.log(`[Moon Texture] Loading Titania photorealistic texture (2048)`);
        } else if (moonId.includes('miranda')) {
            // Miranda: Uranus's smallest major moon - dramatic geological features (NASA Voyager)
            const mirandaTexture = this.textures.createMirandaTextureReal(2048);
            moonMaterial = MaterialFactory.createStandardMaterial({
                map: mirandaTexture,
                roughness: 0.9,
                metalness: 0.05
            });
            if (DEBUG && DEBUG.enabled)
                console.log(`[Moon Texture] Loading Miranda photorealistic texture (2048)`);
        } else if (moonId.includes('charon')) {
            // Charon: Pluto's largest moon - dark reddish north pole (NASA New Horizons)
            const charonTexture = this.textures.createCharonTextureReal(2048);
            moonMaterial = MaterialFactory.createStandardMaterial({
                map: charonTexture,
                roughness: 0.9,
                metalness: 0.02
            });
            if (DEBUG && DEBUG.enabled)
                console.log(`[Moon Texture] Loading Charon photorealistic texture (2048)`);
        } else {
            // Default moon material
            moonMaterial = MaterialFactory.createColoredMaterial(config.color, {
                roughness: 0.9,
                metalness: 0.1
            });
        }

        const moon = new THREE.Mesh(geometry, moonMaterial);
        moon.castShadow = false;
        moon.receiveShadow = true;

        // Verify texture is applied
        if (DEBUG.enabled) {
            console.log(
                `[Moon Material] "${config.name}" has texture map: ${moonMaterial.map?.isTexture ? 'YES' : 'NO'}`
            );
        }

        // Get real astronomical data for this moon (use id if available, otherwise name)
        const astroDataKey = (config.id || config.name).toLowerCase();
        const astroData = this.system.ASTRONOMICAL_DATA[astroDataKey] || {};

        // Real astronomical data for day/night cycle
        // Most moons are tidally locked — rotation period ≈ orbital period
        const moonOrbitalPeriodDays =
            this.system.SCIENTIFIC_MOON_ORBITAL_PERIODS[astroDataKey] || astroData.orbitalPeriod;
        if (!(moonOrbitalPeriodDays > 0)) throw new Error(`Missing orbital period for moon ${astroDataKey}`);
        const moonOrbitalPeriodHours = moonOrbitalPeriodDays * 24;

        moon.userData = {
            id: config.id || config.name.toLowerCase(), // English key for lookups
            name: config.id || config.name, // English name for internal lookups; UI translates via t(name.toLowerCase())
            type: 'moon',
            distance: config.distance,
            radius: config.radius,
            angle: 0,
            speed: ((config.speed < 0 ? -1 : 1) * 2 * Math.PI) / (moonOrbitalPeriodDays * 86400),
            rotationSpeed: config.rotationSpeed || 0.001, // Add rotation
            description: config.description,
            realSize: config.realSize,

            // Tidally locked default: use orbital period; fallback to Earth Moon's 655.7h
            realRotationPeriod: astroData.rotationPeriod || moonOrbitalPeriodHours || 655.7, // hours
            axialTilt: astroData.axialTilt || 0,
            retrograde: astroData.retrograde || false,
            rotationPhase: Math.random() * Math.PI * 2,
            // Tidal locking: defaults to true because every moon currently in the catalog
            // (Earth's Moon, Phobos/Deimos, the Galilean moons, Titan/Enceladus/Rhea,
            // Titania/Miranda, Triton, Charon) is genuinely tidally locked. Add
            // `tidallyLocked: false` to the createMoon config for any irregular or
            // chaotic moons (e.g., Hyperion, Phoebe, Nereid) added later.
            tidallyLocked: config.tidallyLocked !== undefined ? !!config.tidallyLocked : true
        };

        moon.userData.parentPlanet = planet.userData?.id || planet.userData?.name || null;
        const moonKey = (config.id || config.name).toLowerCase();
        const moonElements = this.system.SCIENTIFIC_MOON_ORBITAL_ELEMENTS[moonKey] || {
            eccentricity: 0,
            inclinationDeg: 0,
            periapsisDeg: 0,
            ascendingNodeDeg: 0
        };
        moon.userData.orbitalEccentricity = moonElements.eccentricity || 0;
        moon.userData.orbitalInclination = ((moonElements.inclinationDeg || 0) * Math.PI) / 180;
        moon.userData.orbitalPeriapsis = ((moonElements.periapsisDeg || 0) * Math.PI) / 180;
        moon.userData.orbitalAscendingNode = ((moonElements.ascendingNodeDeg || 0) * Math.PI) / 180;
        // Pre-cached trig — constant for each moon
        moon.userData._sinOrbInc = Math.sin(moon.userData.orbitalInclination);
        moon.userData._cosOrbInc = Math.cos(moon.userData.orbitalInclination);
        const _me = moon.userData.orbitalEccentricity;
        moon.userData._keplerSqrtPlus = Math.sqrt(1 + _me);
        moon.userData._keplerSqrtMinus = _me < 1 ? Math.sqrt(1 - _me) : 0;

        // Store moon reference using id (language-independent)
        const moonStorageKey = (config.id || config.name).trim().toLowerCase();
        this.system.moons[moonStorageKey] = moon;
        planet.userData.moons.push(moon);
        this.system.objects.push(moon);
        this.system.pickableObjects.push(moon);

        // Set initial position based on angle (IMPORTANT: must be done before adding to planet)
        moon.position.x = config.distance * Math.cos(moon.userData.angle);
        moon.position.z = config.distance * Math.sin(moon.userData.angle);
        moon.position.y = 0; // Keep in planet's equatorial plane

        planet.add(moon);

        if (DEBUG.enabled)
            console.log(
                `[Moon] Created "${config.name}" for ${planet.userData.name} at distance ${config.distance}, initial position (${moon.position.x.toFixed(2)}, ${moon.position.y.toFixed(2)}, ${moon.position.z.toFixed(2)})`
            );
    }
}
