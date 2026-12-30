import * as THREE from 'three';
import { DEBUG } from './utils.js';
import { PLANET_ELEMENTS_J2000 } from './solarSystemData.js';
import {
    toJulianDate as convertToJulianDate,
    sunRightAscension,
    solveKepler,
    meanToTrueAnomaly,
    keplerianPosition
} from './ephemeris.js';

export class SolarSimulation {
    constructor(system) {
        this.system = system;
    }

    setScientificMode(enabled, { rebuildOrbits = true } = {}) {
        this.system.scientificMode = !!enabled;
        // Redraw orbit lines to match the new motion model
        // (circles for educational mode, Keplerian ellipses for scientific mode)
        if (rebuildOrbits) {
            this.system.updateOrbitalPaths();
        }
    }

    _planetOrbitalElementsAtDays(planetKey, daysSinceJ2000, out = {}) {
        const base = this.system.SCIENTIFIC_ORBITAL_ELEMENTS[planetKey];
        if (!base) return null;
        const centuries = daysSinceJ2000 / 36525;
        const degreesToRadians = Math.PI / 180;
        out.eccentricity = base.eccentricity + (base.eccentricityRatePerCentury || 0) * centuries;
        out.inclination =
            (base.inclinationDeg + (base.inclinationRateDegPerCentury || 0) * centuries) * degreesToRadians;
        out.argumentOfPeriapsis =
            (base.periapsisDeg + (base.periapsisRateDegPerCentury || 0) * centuries) * degreesToRadians;
        out.ascendingNode =
            ((base.ascendingNodeDeg || 0) + (base.ascendingNodeRateDegPerCentury || 0) * centuries) *
            degreesToRadians;
        return out;
    }

    _setPlanetPosition(planet, daysSinceJ2000 = this.system.simulatedJD - 2451545) {
        const data = planet.userData;
        if (!this.system.scientificMode) {
            planet.position.set(
                data.distance * Math.cos(data.angle),
                0,
                data.distance * Math.sin(data.angle)
            );
            return;
        }
        const key = (data.id || data.name || '').toLowerCase();
        const orbital = this._planetOrbitalElementsAtDays(
            key,
            daysSinceJ2000,
            data._orbitalState || (data._orbitalState = {})
        );
        if (!orbital) return;
        data.orbitalEccentricity = orbital.eccentricity;
        data.orbitalInclination = orbital.inclination;
        data.orbitalPeriapsis = orbital.argumentOfPeriapsis;
        data.orbitalAscendingNode = orbital.ascendingNode;
        keplerianPosition(
            data.distance,
            orbital.eccentricity,
            data.angle,
            orbital.inclination,
            orbital.ascendingNode,
            orbital.argumentOfPeriapsis,
            planet.position
        );
    }

    _setCometPosition(comet) {
        const data = comet.userData;
        keplerianPosition(
            data.distance,
            data.eccentricity || 0,
            data.angle,
            ((data.inclination || 0) * Math.PI) / 180,
            data.ascendingNode || 0,
            data.periapsis || 0,
            comet.position
        );
    }

    captureEducationalOrbitalState() {
        const bodies = new Set([
            ...Object.values(this.system.planets || {}),
            ...Object.values(this.system.moons || {}),
            ...(this.system.asteroids || []),
            ...(this.system.comets || [])
        ]);
        const phases = [];
        for (const body of bodies) {
            const data = body?.userData;
            if (!data || (!Number.isFinite(data.angle) && !Number.isFinite(data.meanAnomaly))) continue;
            phases.push({
                body,
                angle: data.angle,
                meanAnomaly: data.meanAnomaly
            });
        }
        return { jd: this.system.simulatedJD, phases };
    }

    restoreEducationalOrbitalState(snapshot) {
        if (!snapshot?.phases || this.system.scientificMode) return false;
        for (const { body, angle, meanAnomaly } of snapshot.phases) {
            const data = body?.userData;
            if (!data) continue;
            if (Number.isFinite(angle)) data.angle = angle;
            if (Number.isFinite(meanAnomaly)) data.meanAnomaly = meanAnomaly;
            if (data.type === 'planet' || data.type === 'DwarfPlanet') {
                this._setPlanetPosition(body);
            } else if (data.type === 'moon') {
                this._updateMoonPosition(body);
            } else if (data.isComet || data.type === 'asteroid') {
                this._setCometPosition(body);
            } else if (data.type === 'exoplanet') {
                this.system.updateExoplanetPosition(body);
            }
        }
        return true;
    }

    _updateMoonPosition(moon) {
        const data = moon.userData;
        const e = this.system.scientificMode ? data.orbitalEccentricity || 0 : 0;
        const inclination = this.system.scientificMode ? data.orbitalInclination || 0 : 0;
        const parent = moon.parent;
        const parentData = parent?.userData || {};
        const argumentOfPeriapsis = this.system.scientificMode ? data.orbitalPeriapsis || 0 : 0;
        const ascendingNode = this.system.scientificMode ? data.orbitalAscendingNode || 0 : 0;
        keplerianPosition(
            data.distance,
            e,
            data.angle,
            inclination,
            ascendingNode,
            argumentOfPeriapsis,
            moon.position
        );

        // Moon elements are parent-equatorial. Map that frame through the parent's
        // axial tilt, but cancel its daily spin so the orbital plane stays inertial.
        this.system._moonParentInverse.copy(moon.parent.quaternion).invert();
        const tilt = this.system.scientificMode ? ((parentData.axialTilt || 0) * Math.PI) / 180 : 0;
        this.system._moonEquatorialTilt.setFromAxisAngle(this.system._moonTiltAxis, tilt);
        this.system._moonEquatorialFrame
            .copy(this.system._moonParentInverse)
            .multiply(this.system._moonEquatorialTilt);
        moon.position.applyQuaternion(this.system._moonEquatorialFrame);
        if (data.orbitLine) data.orbitLine.quaternion.copy(this.system._moonEquatorialFrame);
        if (data.tidallyLocked) {
            moon.rotation.set(-inclination, Math.PI / 2 - data.angle - argumentOfPeriapsis, 0, 'XYZ');
            moon.quaternion.premultiply(this.system._moonEquatorialFrame);
        }
    }

    // ─────────────────────────────────────────────────────────────────────────────
    // TIME MACHINE: date ↔ orbit position utilities
    // ─────────────────────────────────────────────────────────────────────────────

    /** Convert a JavaScript Date to a Julian Date number. */
    toJulianDate(date) {
        return convertToJulianDate(date);
    }

    /** Sun's right ascension in radians for a given days-since-J2000 value.
     * Uses low-precision solar coordinates (good to ~1°). */
    _sunRA(daysSinceJ2000) {
        return sunRightAscension(daysSinceJ2000);
    }

    /** Solve Kepler's equation M = E - e·sin(E) via Newton-Raphson iteration. */
    _solveKepler(M_rad, e) {
        return solveKepler(M_rad, e);
    }

    /** Mean anomaly (radians) → true anomaly (radians).
     * Pass pre-cached sqrtPlus = sqrt(1+e) and sqrtMinus = sqrt(1-e) to skip recomputing them. */
    _meanToTrueAnomaly(M_rad, e, sqrtPlus, sqrtMinus) {
        return meanToTrueAnomaly(M_rad, e, sqrtPlus, sqrtMinus);
    }

    /**
     * Compute the scene-space position of a trajectory-based deep-space probe for a given JD.
     * Returns {x, y, z} in scene units (educational or realistic scale).
     * @param {object} traj - trajectory descriptor { refJD, refDistAU, speedKmps, eclLon, eclLat }
     * @param {number} jd   - target Julian Date
     * @returns {{x:number, y:number, z:number, distAU:number}}
     */
    _probePositionAtJD(traj, jd) {
        const AU_KM = 149597870.7;
        // Educational: 22.5 units/AU = heliopause 2700 / 120 AU, consistent with visual placement.
        // Realistic: 150 units/AU = heliopause 18000 / 120 AU.
        const scaleUnitsPerAU = this.system.realisticScale ? 150 : 22.5;
        const distAU = traj.refDistAU + (traj.speedKmps * (jd - traj.refJD) * 86400) / AU_KM;
        const dist = Math.max(0, distAU) * scaleUnitsPerAU;
        const lonRad = (traj.eclLon * Math.PI) / 180;
        const latRad = (traj.eclLat * Math.PI) / 180;
        const out = this.system._probePosOut;
        out.x = dist * Math.cos(latRad) * Math.cos(lonRad);
        out.y = dist * Math.sin(latRad);
        out.z = dist * Math.cos(latRad) * Math.sin(lonRad);
        out.distAU = distAU;
        return out;
    }

    /**
     * Update all trajectory-based spacecraft to their correct positions for the given JD.
     * Called from initPositionsToDate and during scale changes.
     * @param {number} jd - Julian Date
     */
    _initSpacecraftToDate(jd) {
        if (!this.system.spacecraft) return;
        this.system.spacecraft.forEach((craft) => {
            const ud = craft.userData;
            if (!ud || ud.orbitPlanet || !ud.trajectory) return;
            const pos = this._probePositionAtJD(ud.trajectory, jd);
            craft.position.set(pos.x, pos.y, pos.z);
            // Store for use by updateSpacecraftPositions (scale changes)
            ud.distanceAU = pos.distAU;
            ud.distance = Math.sqrt(pos.x * pos.x + pos.y * pos.y + pos.z * pos.z);
            if (DEBUG.enabled) {
                console.log(
                    ` [Trajectory] ${ud.name}: ${pos.distAU.toFixed(2)} AU → scene (${pos.x.toFixed(0)}, ${pos.y.toFixed(0)}, ${pos.z.toFixed(0)})`
                );
            }
        });
    }

    /**
     * Seek all planet positions to those matching the given JavaScript Date.
     * Works in both educational (circle) and scientific (Keplerian ellipse) modes.
     * Also seeds simulatedHours so planet self-rotations are consistent.
     * @param {Date} date
     */
    initPositionsToDate(date, options = {}) {
        this._initPositionsToJulianDate(this.toJulianDate(date), options);
    }

    seekToJulianDate(jd, options = {}) {
        if (!Number.isFinite(jd)) {
            if (DEBUG.enabled)
                console.warn('[TimeMachine] seekToJulianDate: ignored invalid Julian Date', jd);
            return;
        }
        this._initPositionsToJulianDate(jd, options);
    }

    _initPositionsToJulianDate(jd, { rebuildOrbits = true } = {}) {
        const daysSinceJ2000 = jd - 2451545.0;
        const TWO_PI = Math.PI * 2;
        const normalizeAngle = (angle) => ((angle % TWO_PI) + TWO_PI) % TWO_PI;
        this.system.simulatedJD = jd;
        // Seed rotation clock from the same epoch
        this.system.simulatedHours = daysSinceJ2000 * 24;

        Object.entries(this.system.planets).forEach(([key, planet]) => {
            if (!planet?.userData) return;
            const el = this.system.PLANET_ELEMENTS_J2000[key];
            if (!el) return;

            // Mean anomaly at target date
            const M_deg = (((el.M0 + el.n * daysSinceJ2000) % 360) + 360) % 360;
            const M_rad = (M_deg * Math.PI) / 180;
            const orbital = this._planetOrbitalElementsAtDays(key, daysSinceJ2000);
            const e = orbital?.eccentricity ?? planet.userData.orbitalEccentricity ?? 0;

            // True anomaly (= userData.angle the update loop uses as orbital phase)
            planet.userData.meanAnomaly = M_rad;
            planet.userData.angle = this._meanToTrueAnomaly(M_rad, e);

            // Also update planet.position immediately so focusOnObject / getWorldPosition
            // returns the correct epoch position without waiting for the next update() frame.
            this._setPlanetPosition(planet, daysSinceJ2000);
        });

        // Set Earth's self-rotation immediately so the correct face is visible
        // before the next animation frame (same formula as update loop).
        const earthPlanet = this.system.planets['earth'];
        if (earthPlanet) {
            const gmst =
                (((((280.46061837 + 360.98564736629 * daysSinceJ2000) % 360) + 360) % 360) * Math.PI) / 180;
            const sunRA = this._sunRA(daysSinceJ2000);
            const orbAngle = Math.atan2(earthPlanet.position.z, earthPlanet.position.x);
            earthPlanet.rotation.y = orbAngle + Math.PI + sunRA - gmst;
        }

        // This common epoch seed is deterministic for reproducible visualization,
        // not an observed reference phase; historical lunar accuracy remains unsupported.
        Object.values(this.system.moons).forEach((moon) => {
            if (!moon?.userData) return;

            const moonKey = (moon.userData.id || moon.userData.name || '').toLowerCase();
            const orbitalPeriodDays =
                this.system.SCIENTIFIC_MOON_ORBITAL_PERIODS[moonKey] ||
                this.system.ASTRONOMICAL_DATA[moonKey]?.orbitalPeriod;
            if (!orbitalPeriodDays || orbitalPeriodDays <= 0) return;

            const direction = this.system.scientificMode ? 1 : moon.userData.speed < 0 ? -1 : 1;
            const meanAnomaly = normalizeAngle(direction * (daysSinceJ2000 / orbitalPeriodDays) * TWO_PI);
            moon.userData.meanAnomaly = meanAnomaly;
            moon.userData.angle = this._meanToTrueAnomaly(
                meanAnomaly,
                moon.userData.orbitalEccentricity || 0
            );

            this._updateMoonPosition(moon);
        });

        // Seed both families of small bodies from their perihelion epochs.
        for (const bodies of [this.system.asteroids, this.system.comets]) {
            bodies?.forEach((comet) => {
                const userData = comet?.userData;
                if (!userData) return;

                const orbitalPeriodDays = userData.orbitalPeriod;
                if (!orbitalPeriodDays || orbitalPeriodDays <= 0) return;

                // Seed mean anomaly linearly from JD; derive true anomaly via Kepler solver
                let elapsedD = daysSinceJ2000;
                if (userData.perihelionJD) {
                    elapsedD = jd - userData.perihelionJD;
                }
                const meanAnomaly = normalizeAngle((elapsedD / orbitalPeriodDays) * TWO_PI);
                userData.meanAnomaly = meanAnomaly;
                const e = userData.eccentricity || 0;
                userData.angle = e > 1e-6 ? this._meanToTrueAnomaly(meanAnomaly, e) : meanAnomaly;

                this._setCometPosition(comet);
                if (userData.spin) comet.rotation.y = (daysSinceJ2000 * 24 / userData.spin % 1) * TWO_PI;
            });
        }

        if (this.system.exoplanets) {
            this.system.exoplanets.forEach((planet) => {
                const ud = planet.userData;
                ud.angle = normalizeAngle((daysSinceJ2000 / ud.orbitPeriodDays) * TWO_PI);
                this.system.updateExoplanetPosition(planet);
            });
        }

        // Update trajectory-based spacecraft positions (Voyagers, Pioneers, New Horizons)
        this._initSpacecraftToDate(jd);
        if (this.system.scientificMode && rebuildOrbits) this.system.updateOrbitalPaths();

        if (DEBUG.enabled)
            console.log(
                `[TimeMachine] Seeked to ${new Date((jd - 2440587.5) * 86400000).toUTCString().slice(0, 16)} (JD ${jd.toFixed(1)})`
            );
    }

    /**
     * Public shorthand: seek to a Date object or ISO-8601 string.
     * Silently ignores invalid date inputs to prevent orbital solver corruption.
     * @param {Date|string} input
     */
    seekToDate(input, options = {}) {
        const date = input instanceof Date ? input : new Date(input);
        if (isNaN(date.getTime())) {
            if (DEBUG.enabled) console.warn('[TimeMachine] seekToDate: ignored invalid date input', input);
            return;
        }
        this.initPositionsToDate(date, options);
    }

    _motionRate(realRate, kind = 'orbit') {
        if (this.system.scientificMode || realRate === 0) return realRate;
        const referenceRate =
            kind === 'moon'
                ? (2 * Math.PI) / (27.321661 * 86400)
                : kind === 'rotation'
                  ? (2 * Math.PI) / (23.93 * 3600)
                  : (PLANET_ELEMENTS_J2000.earth.n * Math.PI) / (180 * 86400);
        const period = kind === 'moon' ? 20 : kind === 'rotation' ? 30 : 120;
        // Compress period differences while retaining their ordering and direction.
        return (
            (Math.sign(realRate) * 2 * Math.PI) /
            (period * Math.pow(referenceRate / Math.abs(realRate), 0.15))
        );
    }

    update(deltaTime, timeSpeed, camera, controls) {
        // Safety check for deltaTime
        if (!Number.isFinite(deltaTime) || deltaTime <= 0) {
            if (DEBUG.enabled) console.warn(' Invalid deltaTime:', deltaTime, '- skipping frame');
            return;
        }
        this.system._starTwinkleFrame += 1;

        // Get pause mode from sceneManager
        const app = window.app || {};
        const sceneManager = app.sceneManager || {};
        const pauseMode = sceneManager.pauseMode || 'none';

        // Calculate effective time speeds based on pause mode
        let orbitalSpeed = timeSpeed;
        let rotationSpeed = timeSpeed;
        let moonSpeed = timeSpeed;

        if (pauseMode === 'all') {
            // Pause everything
            orbitalSpeed = 0;
            rotationSpeed = 0;
            moonSpeed = 0;
        } else if (pauseMode === 'orbital') {
            // Pause only solar orbits, keep rotations and moon orbits
            orbitalSpeed = 0;
            rotationSpeed = timeSpeed;
            moonSpeed = timeSpeed;
        }
        // else 'none' - everything moves normally

        // Advance simulated time. Allow negative speeds so rewinding works correctly.
        this.system.simulatedHours += (deltaTime / 3600) * rotationSpeed;

        // Advance Julian Date for seekToDate() and orbital phase calculations
        this.system.simulatedJD += (deltaTime * orbitalSpeed) / 86400;
        const now = performance.now();
        const elapsedHours = this.system.simulatedHours;

        // Update all planets (use cached array to avoid Object.values() allocation each frame)
        if (!this.system._planetArray || this.system._planetArrayDirty) {
            this.system._planetArray = Object.values(this.system.planets);
            this.system._planetArrayDirty = false;
        }
        this.system._planetArray.forEach((planet) => {
            if (planet && planet.userData) {
                // Calculate angle increment based on speed
                const angleIncrement = this._motionRate(planet.userData.speed) * orbitalSpeed * deltaTime;

                // Safety check for angle increment
                if (isNaN(angleIncrement) || !isFinite(angleIncrement)) {
                    if (DEBUG && DEBUG.enabled)
                        console.error(
                            ' Invalid angleIncrement for',
                            planet.userData.name,
                            ':',
                            angleIncrement
                        );
                    return;
                }

                // Solar orbit (affected by orbital pause)
                planet.userData.meanAnomaly = (planet.userData.meanAnomaly || 0) + angleIncrement;
                const orbital = this.system.scientificMode
                    ? this._planetOrbitalElementsAtDays(
                          planet.userData.id || planet.userData.name,
                          this.system.simulatedJD - 2451545,
                          planet.userData._orbitalState || (planet.userData._orbitalState = {})
                      )
                    : null;
                const e = orbital?.eccentricity ?? planet.userData.orbitalEccentricity ?? 0;
                planet.userData.angle =
                    e > 1e-6
                        ? this._meanToTrueAnomaly(planet.userData.meanAnomaly, e)
                        : planet.userData.meanAnomaly;

                // Safety check for angle
                if (isNaN(planet.userData.angle) || !isFinite(planet.userData.angle)) {
                    if (DEBUG && DEBUG.enabled)
                        console.error(' Invalid angle for', planet.userData.name, '- resetting to 0');
                    planet.userData.angle = 0;
                }

                this._setPlanetPosition(planet);

                // REALISTIC PLANET ROTATION based on real astronomical data
                if (planet.userData.realRotationPeriod && rotationSpeed !== 0) {
                    let rotationAngle;
                    if (!this.system.scientificMode) {
                        // Orbits advance around -Y; tilts above 90 degrees already encode retrograde spin.
                        const rate = this._motionRate(
                            (-2 * Math.PI) / (planet.userData.realRotationPeriod * 3600),
                            'rotation'
                        );
                        rotationAngle = planet.rotation.y + rate * rotationSpeed * deltaTime;
                    } else if (planet.userData.id === 'earth') {
                        // Compute Earth's rotation so the correct subsolar longitude faces the Sun.
                        // Formula: rotation.y = orbital_angle + PI + SunRA - GMST
                        // where orbital_angle = atan2(earth.z, earth.x) in the scene.
                        const d =
                            pauseMode === 'orbital' ? elapsedHours / 24 : this.system.simulatedJD - 2451545.0;
                        const gmst =
                            (((((280.46061837 + 360.98564736629 * d) % 360) + 360) % 360) * Math.PI) / 180;
                        const sunRA = this._sunRA(d);
                        const orbAngle = Math.atan2(planet.position.z, planet.position.x);
                        rotationAngle = orbAngle + Math.PI + sunRA - gmst;
                    } else {
                        const rotationsComplete = elapsedHours / planet.userData.realRotationPeriod;
                        rotationAngle = -(rotationsComplete * Math.PI * 2) + planet.userData.rotationPhase;
                    }

                    planet.rotation.y = rotationAngle;
                    planet.rotation.z = ((planet.userData.axialTilt || 0) * Math.PI) / 180;
                }

                // Rotate clouds slightly faster than planet for Earth
                if (planet.userData.clouds && rotationSpeed !== 0) {
                    planet.userData.clouds.rotation.y = planet.rotation.y * 1.05; // 5% faster
                }

                // Update moons - orbit around their parent planet
                if (planet.userData.moons && planet.userData.moons.length > 0) {
                    planet.userData.moons.forEach((moon) => {
                        if (moon.userData) {
                            // Calculate moon angle increment
                            const moonRate = this.system.scientificMode
                                ? Math.abs(moon.userData.speed)
                                : moon.userData.speed;
                            const moonAngleIncrement =
                                this._motionRate(moonRate, 'moon') * moonSpeed * deltaTime;

                            // Moons orbit their planet
                            moon.userData.meanAnomaly = (moon.userData.meanAnomaly || 0) + moonAngleIncrement;
                            const e = moon.userData.orbitalEccentricity || 0;
                            moon.userData.angle =
                                e > 1e-6
                                    ? this._meanToTrueAnomaly(
                                          moon.userData.meanAnomaly,
                                          e,
                                          moon.userData._keplerSqrtPlus,
                                          moon.userData._keplerSqrtMinus
                                      )
                                    : moon.userData.meanAnomaly;

                            this._updateMoonPosition(moon);

                            if (
                                !moon.userData.tidallyLocked &&
                                moon.userData.realRotationPeriod &&
                                rotationSpeed !== 0
                            ) {
                                // Non-tidally-locked: use real rotation period from astronomical data
                                const rotationsComplete = elapsedHours / moon.userData.realRotationPeriod;
                                const rotationAngle = this.system.scientificMode
                                    ? rotationsComplete * Math.PI * 2 + moon.userData.rotationPhase
                                    : moon.rotation.y +
                                      this._motionRate(
                                          (2 * Math.PI) / (moon.userData.realRotationPeriod * 3600),
                                          'rotation'
                                      ) *
                                          rotationSpeed *
                                          deltaTime;

                                // Apply rotation (retrograde is naturally handled by axial tilts > 90)
                                moon.rotation.y = rotationAngle;
                                moon.rotation.z = ((moon.userData.axialTilt || 0) * Math.PI) / 180;
                            }

                            // Debug: Log moon position occasionally (Moon and Io)
                            if (DEBUG.enabled && Math.random() < 0.001) {
                                if (
                                    moon.userData.name.includes('Moon') ||
                                    moon.userData.name.includes('Io')
                                ) {
                                    moon.getWorldPosition(this.system._trackTargetPos);
                                    console.log(
                                        ` ${moon.userData.name} orbiting ${planet.userData.name}: angle=${moon.userData.angle.toFixed(2)}, local=(${moon.position.x.toFixed(1)}, ${moon.position.y.toFixed(1)}, ${moon.position.z.toFixed(1)}), world=(${this.system._trackTargetPos.x.toFixed(1)}, ${this.system._trackTargetPos.y.toFixed(1)}, ${this.system._trackTargetPos.z.toFixed(1)}), planet at=(${planet.position.x.toFixed(1)}, ${planet.position.y.toFixed(1)}, ${planet.position.z.toFixed(1)})`
                                    );
                                }
                            }
                        }
                    });
                }
            }
        });

        this.system.updateJWSTPosition();

        if (camera) camera.getWorldPosition(this.system._cameraWorldPosition);
        this.system._updateFocusedShadows();

        // Approximate rotation using representative belt orbital periods.
        if (this.system.asteroidBelt) {
            const rotationIncrement =
                this._motionRate((2 * Math.PI) / (4.6 * 365.25 * 86400)) * rotationSpeed * deltaTime;
            if (!isNaN(rotationIncrement) && isFinite(rotationIncrement)) {
                this.system.asteroidBelt.rotation.y += rotationIncrement;
            }
        }
        if (this.system.kuiperBelt) {
            const rotationIncrement =
                this._motionRate((2 * Math.PI) / (300 * 365.25 * 86400)) * rotationSpeed * deltaTime;
            if (!isNaN(rotationIncrement) && isFinite(rotationIncrement)) {
                this.system.kuiperBelt.rotation.y += rotationIncrement;
            }
        }

        // Rotate sun and animate surface activity
        if (this.system.sun) {
            const rotationIncrement =
                this._motionRate((2 * Math.PI) / (25.38 * 86400), 'rotation') * rotationSpeed * deltaTime;
            if (!isNaN(rotationIncrement) && isFinite(rotationIncrement)) {
                this.system.sun.rotation.y += rotationIncrement;
            }
            if (this.system.sun.userData.flares && this.system._sunFlareFrame % 2 === 0) {
                const sizes = this.system.sun.userData.flares.geometry.attributes.size.array;
                const time = now * 0.001;
                for (let i = 0; i < sizes.length; i++) {
                    sizes[i] = Math.max(0.1, 1 + Math.sin(time + i * 0.5) * 1.5 + (i % 3) * 0.2);
                }
                this.system.sun.userData.flares.geometry.attributes.size.needsUpdate = true;
            }
            this.system._sunFlareFrame++;
        }

        // Twinkle stars slightly (optimized - only every 5 frames)
        if (this.system.starfield && this.system._starTwinkleFrame % 5 === 0 && Math.random() < 0.3) {
            const sizes = this.system.starfield.geometry.attributes.size.array;
            const tbl = this.system._starTwinkleRatios;
            const szTbl = this.system._starTwinkleSizes;
            const tblLen = tbl ? tbl.length : 0;
            for (let i = 0; i < 30 && tblLen > 0; i++) {
                const ptr = (this.system._starTwinklePtr + i) % tblLen;
                const idx = Math.floor(tbl[ptr] * sizes.length);
                sizes[idx] = szTbl[ptr];
            }
            if (tblLen > 0) this.system._starTwinklePtr = (this.system._starTwinklePtr + 30) % tblLen;
            this.system.starfield.geometry.attributes.size.needsUpdate = true;
        }

        // Cull label sprites by distance to camera — run every 3 frames to avoid per-frame overhead.
        // Planets visible up to 5000 units; moons/craft up to 600; everything else up to 1200.
        if (
            this.system.labelsVisible &&
            this.system.labels &&
            camera &&
            this.system._starTwinkleFrame % 3 === 0
        ) {
            const camX = this.system._cameraWorldPosition.x,
                camY = this.system._cameraWorldPosition.y,
                camZ = this.system._cameraWorldPosition.z;
            for (let _li = 0; _li < this.system.labels.length; _li++) {
                const lbl = this.system.labels[_li];
                if (!lbl || !lbl.parent) continue;
                const p = lbl.parent;
                // Use world position via parent's matrixWorld translation column
                const wx = p.matrixWorld.elements[12];
                const wy = p.matrixWorld.elements[13];
                const wz = p.matrixWorld.elements[14];
                const dSq = (wx - camX) ** 2 + (wy - camY) ** 2 + (wz - camZ) ** 2;
                const type = p.userData?.type;
                const maxDSq =
                    type === 'planet' || type === 'dwarf-planet'
                        ? 5000 * 5000
                        : type === 'moon' || type === 'satellite' || type === 'spacecraft'
                          ? 600 * 600
                          : 1200 * 1200;
                lbl.visible = dSq < maxDSq;
            }
        }

        this.system.asteroids?.forEach(body => {
            const data = body.userData;
            data.meanAnomaly += this._motionRate(data.speed) * orbitalSpeed * deltaTime;
            data.angle = this._meanToTrueAnomaly(data.meanAnomaly, data.eccentricity);
            this._setCometPosition(body);
            body.rotation.y += this._motionRate(2 * Math.PI / (3600 * data.spin), 'rotation') * rotationSpeed * deltaTime;
        });

        // Update comets with elliptical orbits — Kepler's 2nd law
        if (this.system.comets) {
            this.system.comets.forEach((comet) => {
                const userData = comet.userData;
                const meanAnomalyIncrement = this._motionRate(userData.speed) * orbitalSpeed * deltaTime;
                if (!isNaN(meanAnomalyIncrement) && isFinite(meanAnomalyIncrement)) {
                    userData.meanAnomaly = (userData.meanAnomaly || 0) + meanAnomalyIncrement;
                }

                // Convert mean anomaly → true anomaly via Kepler solver
                // This ensures comets spend more time near aphelion and whip through perihelion (Kepler's 2nd law)
                const e = userData.eccentricity;
                const M = userData.meanAnomaly || 0;
                userData.angle =
                    e > 1e-6
                        ? this._meanToTrueAnomaly(M, e, userData._keplerSqrtPlus, userData._keplerSqrtMinus)
                        : M;

                const angle = userData.angle;

                // Pre-calculate trig values (avoid redundant calculations)
                const cosAngle = Math.cos(angle);
                const sinAngle = Math.sin(angle);

                this._setCometPosition(comet);

                if (userData.orbitLine) {
                    userData.orbitLine.visible = this.system.cometOrbitsVisible;
                }

                // Show/hide comet tails based on toggle
                if (userData.dustTail) {
                    userData.dustTail.visible = this.system.cometTailsVisible;
                }
                if (userData.ionTail) {
                    userData.ionTail.visible = this.system.cometTailsVisible;
                }

                // Only update tails if they're visible
                if (!this.system.cometTailsVisible) {
                    userData.frameCount = (userData.frameCount || 0) + 1;
                    return;
                }

                // Cache direction vectors (reuse pre-allocated objects to avoid GC)
                userData._sunDir.set(comet.position.x, comet.position.y, comet.position.z).normalize();
                // Velocity direction = tangent to the inclined ellipse at true anomaly `angle`.
                // d/df [r·cos f, r·sin f·sin i, r·sin f·cos i] ≈ [-sin f, cos f·sin i, cos f·cos i]
                // cos(i) is negative for retrograde orbits (i > 90°), which naturally reverses
                // the XZ component — no separate retrograde flag needed.
                userData._velDir
                    .set(-sinAngle, cosAngle * userData._sinIncl, cosAngle * userData._cosIncl)
                    .normalize();

                // Dynamic tail transparency scaling: tails get invisible far from the sun but very bright close to perihelion
                const distanceToSun = Math.sqrt(
                    comet.position.x ** 2 + comet.position.y ** 2 + comet.position.z ** 2
                );
                const sunProximityScale = Math.max(0.12, Math.min(1.0, 500 / distanceToSun)); // Keep tails dim when far from the sun

                // Update dust tail (only every 3 frames for performance)
                // Skip GPU buffer upload when comet is deep in aphelion (nearly invisible anyway)
                const tailsDim = sunProximityScale <= 0.14; // matches the Math.max(0.12,...) floor
                if (userData.dustTail && userData.frameCount % 3 === 0) {
                    // Dynamically set material opacity based on sun distance
                    if (userData.dustTail.material) {
                        userData.dustTail.material.opacity = 0.14 * sunProximityScale;
                    }

                    if (!tailsDim) {
                        const dustPositions = userData.dustTail.geometry.attributes.position.array;
                        const dustSizes = userData.dustTail.geometry.attributes.size.array;

                        const curveFactor = 0.3;
                        const vr = userData.visualRadius || 2.0; // Scale tail proportional to visible coma size
                        const dustTailLen = vr * 8; // Dust tail: 8× coma radius
                        const dustParticleCount = userData.dustParticles || dustPositions.length / 3;
                        // Flowing animation: offset parametric position so particles appear to stream outward
                        const dustFlow = (now * 0.00025) % 1.0;
                        for (let i = 0; i < dustParticleCount; i++) {
                            const tBase = i / dustParticleCount;
                            const t = (tBase + dustFlow) % 1.0; // flowing position along tail
                            const length = dustTailLen * t;

                            // Dust tail curves BACKWARD (retrograde): dust shed at earlier positions
                            // has different orbital velocity and lags behind the comet. Subtracting
                            // _velDir (prograde direction) gives the correct rearward sweep.
                            const dirX = userData._sunDir.x - userData._velDir.x * curveFactor * t;
                            const dirY = userData._sunDir.y - userData._velDir.y * curveFactor * t;
                            const dirZ = userData._sunDir.z - userData._velDir.z * curveFactor * t;
                            const normFactor = 1 / Math.sqrt(dirX * dirX + dirY * dirY + dirZ * dirZ);

                            const jitterA = userData.dustJitterA
                                ? userData.dustJitterA[i]
                                : Math.random() - 0.5;
                            const jitterB = userData.dustJitterB
                                ? userData.dustJitterB[i]
                                : Math.random() - 0.5;
                            const spread = jitterA * vr * 1.0 * t;
                            const spreadPerpendicular = jitterB * vr * 0.5 * t;

                            dustPositions[i * 3] = dirX * normFactor * length + spread;
                            dustPositions[i * 3 + 1] = dirY * normFactor * length + spreadPerpendicular;
                            dustPositions[i * 3 + 2] = dirZ * normFactor * length + spread;
                            dustSizes[i] = vr * 0.1 * (1 - tBase * 0.7) * (0.9 + (i % 5) * 0.05);
                        }
                        userData.dustTail.geometry.attributes.position.needsUpdate = true;
                        userData.dustTail.geometry.attributes.size.needsUpdate = true;
                    }
                }

                // Update ion tail (only every 2 frames for performance)
                if (userData.ionTail && userData.frameCount % 2 === 0) {
                    // Dynamically set material opacity based on sun distance
                    if (userData.ionTail.material) {
                        userData.ionTail.material.opacity = 0.18 * sunProximityScale;
                    }

                    if (!tailsDim) {
                        const ionPositions = userData.ionTail.geometry.attributes.position.array;
                        const sunDirX = userData._sunDir.x;
                        const sunDirY = userData._sunDir.y;
                        const sunDirZ = userData._sunDir.z;
                        const vrIon = userData.visualRadius || 2.0;
                        const ionTailLen = vrIon * 12; // Ion tail: 12× coma radius, longer than dust
                        const ionParticleCount = userData.ionParticles || ionPositions.length / 3;
                        // Faster flow for plasma stream effect
                        const ionFlow = (now * 0.00075) % 1.0;

                        for (let i = 0; i < ionParticleCount; i++) {
                            const tBase = i / ionParticleCount;
                            const t = (tBase + ionFlow) % 1.0;
                            const length = ionTailLen * t;
                            const ionJitterVal = userData.ionJitter
                                ? userData.ionJitter[i]
                                : Math.random() - 0.5;
                            const spreadIon = ionJitterVal * vrIon * 0.9 * t; // Wider fan so it looks like a stream, not a line
                            const spreadIon2 =
                                (userData.ionJitter
                                    ? userData.ionJitter[(i + 1) % ionParticleCount]
                                    : Math.random() - 0.5) *
                                vrIon *
                                0.5 *
                                t;

                            ionPositions[i * 3] = sunDirX * length + spreadIon;
                            ionPositions[i * 3 + 1] = sunDirY * length + spreadIon2;
                            ionPositions[i * 3 + 2] = sunDirZ * length + spreadIon;
                        }
                        userData.ionTail.geometry.attributes.position.needsUpdate = true;
                    }
                }

                userData.frameCount = (userData.frameCount || 0) + 1;
            });
        }

        // Update satellites orbiting Earth
        if (this.system.satellites) {
            this.system.satellites.forEach((satellite) => {
                const userData = satellite.userData;
                if (userData.planet) {
                    const angleIncrement =
                        this._motionRate((userData.speed * 2 * Math.PI) / 86400, 'moon') *
                        orbitalSpeed *
                        deltaTime;
                    if (!isNaN(angleIncrement) && isFinite(angleIncrement)) {
                        userData.angle += angleIncrement;
                    }

                    // Get Earth's current world position (reuse pre-allocated scratch vector)
                    userData.planet.getWorldPosition(this.system._satEarthPos);

                    // Cache inclination trig once (inclination is static per satellite)
                    if (userData._sinIncl === undefined || userData._cosIncl === undefined) {
                        userData._cosIncl = Math.cos(userData.inclination);
                        userData._sinIncl = Math.sin(userData.inclination);
                    }

                    // Calculate satellite position relative to Earth with inclination
                    const cosAngle = Math.cos(userData.angle);
                    const sinAngle = Math.sin(userData.angle);
                    const cosIncl = userData._cosIncl;
                    const sinIncl = userData._sinIncl;

                    satellite.position.x = this.system._satEarthPos.x + userData.distance * cosAngle;
                    satellite.position.y =
                        this.system._satEarthPos.y + userData.distance * sinAngle * sinIncl;
                    satellite.position.z =
                        this.system._satEarthPos.z + userData.distance * sinAngle * cosIncl;

                    // Calculate and store orbital velocity vector for camera co-rotation
                    // Tangent to circular orbit (perpendicular to radial direction)
                    const velocityX = -userData.distance * sinAngle;
                    const velocityY = userData.distance * cosAngle * sinIncl;
                    const velocityZ = userData.distance * cosAngle * cosIncl;

                    if (!userData.orbitalVelocity) {
                        userData.orbitalVelocity = new THREE.Vector3();
                    }
                    userData.orbitalVelocity.set(velocityX, velocityY, velocityZ).normalize();

                    // Debug: Log satellite positions (especially ISS)
                    if (DEBUG.enabled && Math.random() < 0.001) {
                        if (userData.name.includes('ISS')) {
                            console.log(
                                ` ISS: Earth at (${this.system._satEarthPos.x.toFixed(1)}, ${this.system._satEarthPos.y.toFixed(1)}, ${this.system._satEarthPos.z.toFixed(1)}), ISS at (${satellite.position.x.toFixed(1)}, ${satellite.position.y.toFixed(1)}, ${satellite.position.z.toFixed(1)}), distance=${userData.distance}, visible=${satellite.visible}, children=${satellite.children.length}`
                            );
                        }
                    }

                    // ISS: Maintain stable orientation (no rotation)
                    // All satellites should be tidally locked to Earth (always facing Earth)
                    // This is realistic - ISS maintains nadir-pointing orientation
                    satellite.lookAt(this.system._satEarthPos);
                }
            });
        }

        // Update spacecraft (Voyagers, probes, orbiters)
        if (this.system.spacecraft) {
            this.system.spacecraft.forEach((craft) => {
                const userData = craft.userData;

                // Trajectory-based probes: position derived from running simulatedJD
                if (!userData.orbitPlanet && userData.trajectory) {
                    const pos = this._probePositionAtJD(userData.trajectory, this.system.simulatedJD);
                    craft.position.set(pos.x, pos.y, pos.z);
                    userData.distanceAU = pos.distAU;
                    userData.distance = Math.sqrt(pos.x * pos.x + pos.y * pos.y + pos.z * pos.z);
                }

                // Legacy angle-based probes (non-trajectory, e.g. JWST): keep simple orbit
                if (
                    !userData.orbitPlanet &&
                    !userData.trajectory &&
                    userData.speed &&
                    craft !== this.system.jwst
                ) {
                    const angleIncrement =
                        this._motionRate(userData.speed * 0.001) * orbitalSpeed * deltaTime;
                    if (!isNaN(angleIncrement) && isFinite(angleIncrement)) {
                        userData.angle += angleIncrement;
                        craft.position.x = userData.distance * Math.cos(userData.angle);
                        craft.position.z = userData.distance * Math.sin(userData.angle);
                    }
                }

                // Orbiters around planets (Juno, Cassini legacy, etc)
                if (userData.orbitPlanet && userData.orbitalPeriodDays && userData.type === 'orbiter') {
                    const angleIncrement =
                        this._motionRate((2 * Math.PI) / (userData.orbitalPeriodDays * 86400), 'moon') *
                        orbitalSpeed *
                        deltaTime;
                    if (!isNaN(angleIncrement) && isFinite(angleIncrement)) {
                        userData.angle += angleIncrement;
                    }
                }

                if (userData.orbitPlanet && craft.parent) {
                    const radius = userData.distance;
                    craft.position.set(
                        radius * Math.cos(userData.angle),
                        userData.type === 'orbiter' ? Math.sin(userData.angle * 2) * radius * 0.1 : 0,
                        radius * Math.sin(userData.angle)
                    );
                    this.system._moonParentInverse.copy(craft.parent.quaternion).invert();
                    craft.position.applyQuaternion(this.system._moonParentInverse);
                    craft.quaternion.copy(this.system._moonParentInverse);
                }
            });
        }

        // Orbit exoplanets around their host stars
        if (this.system.exoplanets) {
            this.system.exoplanets.forEach((planet) => {
                const ud = planet.userData;
                if (!ud.orbitSpeed || !ud.hostStarPos) return;
                ud.angle += this._motionRate(ud.orbitSpeed) * orbitalSpeed * deltaTime;
                this.system.updateExoplanetPosition(planet);
            });
        }

        // Follow after every moving object's position has been updated.
        this.system.updateCameraTracking(camera, controls);
        if (camera) camera.getWorldPosition(this.system._cameraWorldPosition);
        if (this.system.starfield && camera)
            this.system.starfield.position.copy(this.system._cameraWorldPosition);
        if (this.system.milkyWay && camera)
            this.system.milkyWay.position.copy(this.system._cameraWorldPosition);
        this.system._updateSpacecraftLOD(camera);

        // Milky Way galaxy disc fade: show when camera is far from origin
        // As we transition to intergalactic view, fade out everything that's
        // INSIDE the galaxy (stars, constellations, nebulae, starfield) and
        // fade in the galaxy disc. Only other galaxies remain visible.
        if (this.system.milkyWayDisc && camera) {
            const camDist = this.system._cameraWorldPosition.length();
            // Phase 1: Fade out all solar system/galactic objects — thresholds scale with mode.
            // Educational: heliopause=2700, Oort outer=9000 → fade starts at 14k (1.56× Oort)
            // Realistic: heliopause=18000, Oort outer=60000 → fade starts at 70k (1.17× Oort)
            // The milkyWayDisc is scaled 6.667× in realistic mode, so it fills the same
            // apparent angular size at the new (proportionally shorter) transition distances.
            const realisticScale = this.system.realisticScale;
            const solarFadeStart = realisticScale ? 70000 : 14000;
            const solarFadeEnd = realisticScale ? 95000 : 22000;
            const galaxyFadeStart = realisticScale ? 95000 : 22000; // Disc appears only after everything is dark
            const galaxyFadeFull = realisticScale ? 140000 : 42000;

            // Calculate fade factors
            const solarFadeT =
                camDist < solarFadeStart
                    ? 0
                    : Math.min((camDist - solarFadeStart) / (solarFadeEnd - solarFadeStart), 1);
            const solarFadeOut = 1 - solarFadeT;
            this.system.starMap?.update(solarFadeOut);
            // AR clears the background, which hides the map; keep the random stars there.
            if (this.system.starMap?.mesh) this.system._setRandomStarsVisible(this.system._scene.background === null);
            const galaxyT =
                camDist < galaxyFadeStart
                    ? 0
                    : Math.min((camDist - galaxyFadeStart) / (galaxyFadeFull - galaxyFadeStart), 1);

            // Show/hide the galaxy disc
            if (galaxyT <= 0) {
                this.system.milkyWayDisc.material.opacity = 0;
                this.system.milkyWayDisc.visible = false;
                if (this.system.milkyWaySolarLocator) this.system.milkyWaySolarLocator.visible = false;
            } else {
                this.system.milkyWayDisc.visible = true;
                this.system.milkyWayDisc.material.opacity = galaxyT * 0.85;
                if (this.system.milkyWaySolarLocator) {
                    this.system.milkyWaySolarLocator.visible = true;
                    const pulse = 0.8 + Math.sin(now * 0.004) * 0.2;
                    const locatorOpacity = galaxyT * pulse;
                    const { ring, beaconLine, glowSprite, labelSprite } =
                        this.system.milkyWaySolarLocator.userData;
                    if (ring?.material) ring.material.opacity = 0.45 * locatorOpacity;
                    if (beaconLine?.material) beaconLine.material.opacity = 0.55 * locatorOpacity;
                    if (glowSprite?.material) glowSprite.material.opacity = 0.8 * locatorOpacity;
                    if (labelSprite?.material) labelSprite.material.opacity = 0.9 * galaxyT;
                    const ringScale = 1 + Math.sin(now * 0.0025) * 0.08;
                    if (ring) ring.scale.set(ringScale, ringScale, 1);
                    const glowScale = 1 + Math.sin(now * 0.0035) * 0.12;
                    if (glowSprite) glowSprite.scale.set(1600 * glowScale, 1600 * glowScale, 1);
                }
            }

            if (camDist < solarFadeStart) {
                if (this.system._galaxyFadeActive) {
                    this.system._galaxyFadeActive = false;
                    // Restore ALL solar system objects when returning from intergalactic view
                    if (this.system.sun) this.system.sun.visible = true;
                    this.system._planetArray.forEach((p) => {
                        if (p) p.visible = true;
                    });
                    if (this.system.comets)
                        this.system.comets.forEach((c) => {
                            c.visible = true;
                        });
                    if (this.system.spacecraft)
                        this.system.spacecraft.forEach((s) => {
                            s.visible = true;
                        });
                    if (this.system.satellites)
                        this.system.satellites.forEach((s) => {
                            s.visible = true;
                        });
                    if (this.system.nearbyStars)
                        this.system.nearbyStars.forEach((s) => {
                            s.visible = true;
                        });
                    if (this.system.exoplanets)
                        this.system.exoplanets.forEach((p) => {
                            p.visible = true;
                        });
                    //Restore opacities that were faded to 0
                    if (this.system.milkyWay) this.system.milkyWay.material.opacity = 0.65;
                    if (this.system.starfield) this.system.starfield.material.uniforms.opacityFade.value = 1;
                    if (this.system._constellationMaterials)
                        this.system._constellationMaterials.forEach((material) => {
                            material.opacity = material.userData?.originalOpacity ?? 1;
                        });
                    if (this.system.nebulae)
                        this.system.nebulae.forEach((n) => {
                            n.traverse((child) => {
                                if (child.material) child.material.opacity = 0.95;
                            });
                        });
                    if (this.system.oortCloud)
                        this.system.oortCloud.traverse((child) => {
                            if (child.material) child.material.opacity = 0.7;
                        });
                    if (this.system.orbits)
                        this.system.orbits.forEach((o) => {
                            if (o.material) o.material.opacity = 1;
                        });
                    if (this.system.cometOrbits)
                        this.system.cometOrbits.forEach((o) => {
                            if (o.material) o.material.opacity = 1;
                        });
                    if (this.system.asteroidBelt)
                        this.system.asteroidBelt.traverse((child) => {
                            if (child.material) child.material.opacity = 1;
                        });
                    if (this.system.kuiperBelt)
                        this.system.kuiperBelt.traverse((child) => {
                            if (child.material) child.material.opacity = 1;
                        });
                    if (this.system.heliopause)
                        this.system.heliopause.traverse((child) => {
                            if (child.material) child.material.opacity = 0.03;
                        });
                }
            } else {
                this.system._galaxyFadeActive = true;
                // Use solarFadeOut for all objects inside the galaxy (phase 1: 12k-20k)
                // The galaxy disc is handled separately above (phase 2: 20k-35k)

                // Milky Way particle band
                if (this.system.milkyWay) {
                    this.system.milkyWay.material.opacity = 0.65 * solarFadeOut;
                }
                // Starfield (background stars)
                if (this.system.starfield) {
                    this.system.starfield.material.uniforms.opacityFade.value = solarFadeOut;
                }
                // Constellation lines and stars
                if (this.system._constellationMaterials) {
                    this.system._constellationMaterials.forEach((material) => {
                        const baseOpacity = material.userData?.originalOpacity ?? 1;
                        material.opacity = baseOpacity * solarFadeOut;
                    });
                }
                // Nebulae: fade out as the galaxy fades in (opposite of galaxyT).
                // They are inside-our-galaxy objects and must disappear in intergalactic view.
                // Using (1 - galaxyT) means they're fully visible inside the solar system,
                // start fading when the galaxy disc starts appearing, and are gone by galaxyFadeFull.
                if (this.system.nebulae) {
                    const nebulaAlpha = Math.max(0, 1 - galaxyT);
                    this.system.nebulae.forEach((n) => {
                        n.traverse((child) => {
                            if (child.material) child.material.opacity = 0.95 * nebulaAlpha;
                        });
                    });
                }
                // Oort Cloud
                if (this.system.oortCloud) {
                    this.system.oortCloud.traverse((child) => {
                        if (child.material) child.material.opacity = 0.7 * solarFadeOut;
                    });
                }
                // Orbital paths (planet orbits, comet orbits)
                if (this.system.orbits) {
                    this.system.orbits.forEach((orbit) => {
                        if (orbit.material) orbit.material.opacity = solarFadeOut;
                    });
                }
                if (this.system.cometOrbits) {
                    this.system.cometOrbits.forEach((orbit) => {
                        if (orbit.material) orbit.material.opacity = solarFadeOut;
                    });
                }
                // Asteroid Belt
                if (this.system.asteroidBelt) {
                    this.system.asteroidBelt.traverse((child) => {
                        if (child.material) child.material.opacity = solarFadeOut;
                    });
                }
                // Kuiper Belt
                if (this.system.kuiperBelt) {
                    this.system.kuiperBelt.traverse((child) => {
                        if (child.material) child.material.opacity = solarFadeOut;
                    });
                }
                // Heliopause
                if (this.system.heliopause) {
                    this.system.heliopause.traverse((child) => {
                        if (child.material) child.material.opacity = 0.03 * solarFadeOut;
                    });
                }
                // Sun and planets (entire solar system)
                if (this.system.sun) this.system.sun.visible = solarFadeOut > 0.01;
                this.system._planetArray.forEach((planet) => {
                    if (planet) planet.visible = solarFadeOut > 0.01;
                });
                // Comets
                if (this.system.comets) {
                    this.system.comets.forEach((comet) => {
                        comet.visible = solarFadeOut > 0.01;
                    });
                }
                // Spacecraft
                if (this.system.spacecraft) {
                    this.system.spacecraft.forEach((craft) => {
                        craft.visible = solarFadeOut > 0.01;
                    });
                }
                if (this.system.satellites) {
                    this.system.satellites.forEach((sat) => {
                        sat.visible = solarFadeOut > 0.01;
                    });
                }
                // Nearby stars (exoplanet host stars: Alpha Centauri, TRAPPIST-1, etc.)
                if (this.system.nearbyStars) {
                    this.system.nearbyStars.forEach((star) => {
                        star.visible = solarFadeOut > 0.01;
                    });
                }
                // Exoplanets
                if (this.system.exoplanets) {
                    this.system.exoplanets.forEach((planet) => {
                        planet.visible = solarFadeOut > 0.01;
                    });
                }
            }
        }
    }
}
