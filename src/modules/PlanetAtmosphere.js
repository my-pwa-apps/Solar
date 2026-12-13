import * as THREE from 'three';

// Illustrative limb scattering. Reuse the surface pass and its depth buffer,
// including in stereo. The Sun is at world origin in both scale modes.
const profiles = {
    earth: [0x67bcff, 0.56],
    venus: [0xffdb94, 0.46],
    mars: [0xff9767, 0.22],
    uranus: [0x89faff, 0.32],
    neptune: [0x679cff, 0.44]
};

export function applyAtmosphere(material, id) {
    if (!Object.hasOwn(profiles, id)) return;
    const [color, strength] = profiles[id];
    material.customProgramCacheKey = () => 'planet-atmosphere-v1';
    material.onBeforeCompile = (shader) => {
        shader.uniforms.airColor = { value: new THREE.Color(color) };
        shader.uniforms.airStrength = { value: strength };
        shader.fragmentShader =
            `
            uniform vec3 airColor;
            uniform float airStrength;
        ` +
            shader.fragmentShader.replace(
                '#include <opaque_fragment>',
                `
            // Geometric normal keeps terrain bump maps out of the sky gradient.
            vec3 airNormal = normalize(vNormal);
            vec3 toSun = normalize(viewMatrix[3].xyz + vViewPosition);
            float sunHeight = dot(airNormal, toSun);
            float daylight = smoothstep(-0.15, 0.32, sunHeight);
            float grazing = 1.0 - clamp(dot(airNormal, normalize(vViewPosition)), 0.0, 1.0);
            float haze = airStrength * daylight * pow(grazing, 2.4);
            outgoingLight = mix(outgoingLight, airColor, haze);
            #include <opaque_fragment>
        `
            );
    };
}
