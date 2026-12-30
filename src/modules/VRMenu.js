import { MAX_SIMULATION_SPEED } from './utils.js';

// Canvas renderer for the VR menu. SceneManager owns state and actions; this module only draws.

const W = 1400;
const HOVER = '#FF9A3D';
const RIM = 'rgba(132,178,255,0.34)';
const TEXT = '#F4F7FF';
const MUTED = 'rgba(178,196,228,0.78)';
const MAIN = { x: 312, y: 170, w: 1044, bottom: 750 };
const PLANETS = ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const PLANET_RADII = { sun: 46, mercury: 20, venus: 29, earth: 31, mars: 25, jupiter: 52, saturn: 36, uranus: 36, neptune: 35 };
const PAGE_SIZE = 16;

// Thumbnails reuse shipped, precached textures, so the menu also works offline.
const planetMap = name => `./textures/planets/${name}_1k.webp`;
const THUMBNAILS = {
    ...Object.fromEntries(PLANETS.map(name => [name, planetMap(name)])),
    ...Object.fromEntries(['moon', 'ganymede', 'io', 'mimas', 'iapetus', 'enceladus', 'rhea', 'triton', 'titania', 'miranda', 'ariel', 'umbriel', 'oberon']
        .map(name => [name, `./textures/moons/${name}_1k.webp`])),
    europa: './textures/moons/europa_2k.webp', callisto: './textures/moons/callisto_2k.webp',
    titan: './textures/moons/titan_2k.webp', charon: './textures/moons/charon_2k.webp',
    pluto: './textures/dwarf-planets/pluto_1k.webp', ceres: './textures/dwarf-planets/ceres_1k.webp',
    haumea: './textures/dwarf-planets/haumea_2k.webp', makemake: './textures/dwarf-planets/makemake_2k.webp',
    eris: './textures/dwarf-planets/eris_2k.webp'
};
const FLAT_THUMBNAILS = {
    'orion-nebula': './textures/nebulae/orion_nebula.webp', 'crab-nebula': './textures/nebulae/crab_nebula.webp',
    'ring-nebula': './textures/nebulae/ring_nebula.webp', 'eagle-nebula': './textures/nebulae/eagle_nebula.webp',
    'helix-nebula': './textures/nebulae/helix_nebula.webp', 'lagoon-nebula': './textures/nebulae/lagoon_nebula.webp',
    'butterfly-nebula': './textures/nebulae/butterfly_nebula.webp',
    'andromeda-galaxy': './textures/galaxies/andromeda_galaxy.webp', 'whirlpool-galaxy': './textures/galaxies/whirlpool_galaxy.webp',
    'sombrero-galaxy': './textures/galaxies/sombrero_galaxy.webp', 'triangulum-galaxy': './textures/galaxies/m33_triangulum_galaxy.webp',
    'pinwheel-galaxy': './textures/galaxies/m101_pinwheel_galaxy.webp', 'bodes-galaxy': './textures/galaxies/m81_bodes_galaxy.webp',
    'cigar-galaxy': './textures/galaxies/m82_cigar_galaxy.webp', 'sculptor-galaxy': './textures/galaxies/ngc253_sculptor_galaxy.webp',
    'centaurus-a': './textures/galaxies/ngc5128_centaurus_a.webp', 'milky-way': './textures/galaxies/milky_way_nasa.webp'
};

const CATEGORY_ICONS = {
    home: 'home', solar: 'planet', moons: 'moon', comets: 'comet',
    dwarf: 'dwarf', craft: 'craft', deepsky: 'galaxy', constellations: 'stars'
};

const images = new Map();

function thumbnail(sm, url) {
    let image = images.get(url);
    if (!image) {
        image = new Image();
        image.onload = () => sm.requestVRMenuRefresh();
        image.src = url;
        images.set(url, image);
    }
    return image.complete && image.naturalWidth ? image : null;
}

const stripEmoji = label => String(label).replace(/^[^\p{L}\p{N}]+/u, '');

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
}

// Line icons drawn in a unit box of the given size, centred on (x, y).
function icon(ctx, name, x, y, size, color) {
    const s = size / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(2, size / 14);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const line = (...points) => {
        ctx.beginPath();
        ctx.moveTo(points[0] * s, points[1] * s);
        for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i] * s, points[i + 1] * s);
        ctx.stroke();
    };
    const circle = (cx, cy, r, fill = false) => {
        ctx.beginPath();
        ctx.arc(cx * s, cy * s, r * s, 0, Math.PI * 2);
        if (fill) ctx.fill(); else ctx.stroke();
    };
    const ellipse = (rx, ry, rotation) => {
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * s, ry * s, rotation, 0, Math.PI * 2);
        ctx.stroke();
    };
    switch (name) {
        case 'home': line(-0.9, -0.05, 0, -0.85, 0.9, -0.05); line(-0.65, -0.2, -0.65, 0.8, 0.65, 0.8, 0.65, -0.2); line(-0.18, 0.8, -0.18, 0.3, 0.18, 0.3, 0.18, 0.8); break;
        case 'planet': circle(0, 0, 0.55); ellipse(1, 0.3, -0.35); break;
        case 'moon': ctx.beginPath(); ctx.arc(0, 0, 0.8 * s, 0.35 * Math.PI, 1.65 * Math.PI); ctx.quadraticCurveTo(-0.1 * s, 0, 0.36 * s, 0.71 * s); ctx.stroke(); break;
        case 'comet': circle(0.45, -0.45, 0.3); line(0.2, -0.3, -0.85, 0.5); line(0.3, -0.18, -0.45, 0.85); line(0.12, -0.5, -0.7, 0.05); break;
        case 'dwarf': circle(0, 0, 0.35); ellipse(0.95, 0.55, 0.4); break;
        case 'craft': ctx.strokeRect(-0.22 * s, -0.22 * s, 0.44 * s, 0.44 * s); ctx.strokeRect(-0.95 * s, -0.18 * s, 0.5 * s, 0.36 * s); ctx.strokeRect(0.45 * s, -0.18 * s, 0.5 * s, 0.36 * s); line(-0.45, 0, -0.22, 0); line(0.22, 0, 0.45, 0); circle(0, -0.65, 0.16); line(0, -0.49, 0, -0.22); break;
        case 'galaxy': for (const start of [0, Math.PI]) { ctx.beginPath(); for (let i = 0; i <= 24; i++) { const a = start + i * 0.22, r = 0.1 + i * 0.036; ctx.lineTo(Math.cos(a) * r * s, Math.sin(a) * r * s * 0.75); } ctx.stroke(); } circle(0, 0, 0.14, true); break;
        case 'stars': line(-0.8, 0.6, -0.25, -0.1, 0.3, 0.25, 0.75, -0.7); [[-0.8, 0.6], [-0.25, -0.1], [0.3, 0.25], [0.75, -0.7]].forEach(([px, py]) => circle(px, py, 0.13, true)); break;
        case 'play': line(-0.45, -0.7, 0.7, 0, -0.45, 0.7, -0.45, -0.7); break;
        case 'pause': line(-0.35, -0.6, -0.35, 0.6); line(0.35, -0.6, 0.35, 0.6); break;
        case 'time': line(-0.75, -0.5, -0.05, 0, -0.75, 0.5, -0.75, -0.5); line(0.05, -0.5, 0.75, 0, 0.05, 0.5, 0.05, -0.5); break;
        case 'fastest': [-0.85, -0.3, 0.25].forEach(dx => line(dx, -0.45, dx + 0.55, 0, dx, 0.45)); break;
        case 'layers': line(0, -0.8, 0.85, -0.35, 0, 0.1, -0.85, -0.35, 0, -0.8); line(-0.85, 0.05, 0, 0.5, 0.85, 0.05); line(-0.85, 0.42, 0, 0.87, 0.85, 0.42); break;
        case 'pulse': line(-0.95, 0.1, -0.45, 0.1, -0.2, -0.65, 0.12, 0.65, 0.4, -0.15, 0.55, 0.1, 0.95, 0.1); break;
        case 'gear': circle(0, 0, 0.28); ctx.beginPath(); for (let i = 0; i <= 32; i++) { const a = i / 32 * Math.PI * 2, r = i % 4 < 2 ? 0.85 : 0.65; ctx.lineTo(Math.cos(a) * r * s, Math.sin(a) * r * s); } ctx.closePath(); ctx.stroke(); break;
        case 'help': ctx.beginPath(); ctx.arc(0, -0.28 * s, 0.38 * s, Math.PI, 2.4 * Math.PI); ctx.quadraticCurveTo(0, 0.1 * s, 0, 0.35 * s); ctx.stroke(); circle(0, 0.72, 0.09, true); break;
        case 'discover': circle(0, 0, 0.9); ctx.beginPath(); ctx.moveTo(0.45 * s, -0.45 * s); ctx.lineTo(0.12 * s, 0.12 * s); ctx.lineTo(-0.45 * s, 0.45 * s); ctx.lineTo(-0.12 * s, -0.12 * s); ctx.closePath(); ctx.fill(); break;
        case 'close': line(-0.55, -0.55, 0.55, 0.55); line(0.55, -0.55, -0.55, 0.55); break;
        case 'exit': line(0.1, -0.75, -0.7, -0.75, -0.7, 0.75, 0.1, 0.75); line(-0.2, 0, 0.8, 0); line(0.45, -0.35, 0.8, 0, 0.45, 0.35); break;
        case 'orbits': ellipse(0.95, 0.42, -0.35); circle(0, 0, 0.2, true); break;
        case 'labels': line(-0.8, -0.45, 0.35, -0.45, 0.85, 0, 0.35, 0.45, -0.8, 0.45, -0.8, -0.45); circle(0.3, 0, 0.09, true); break;
        case 'sound': line(-0.8, -0.3, -0.45, -0.3, 0, -0.7, 0, 0.7, -0.45, 0.3, -0.8, 0.3, -0.8, -0.3); ctx.beginPath(); ctx.arc(0.05 * s, 0, 0.45 * s, -0.8, 0.8); ctx.stroke(); ctx.beginPath(); ctx.arc(0.05 * s, 0, 0.8 * s, -0.8, 0.8); ctx.stroke(); break;
        case 'laser': circle(0.55, -0.55, 0.2); line(-0.85, 0.85, 0.4, -0.4); break;
        case 'turn': ctx.beginPath(); ctx.arc(0, 0, 0.65 * s, -0.3 * Math.PI, 1.4 * Math.PI); ctx.stroke(); line(0.1, -0.85, 0.42, -0.52, 0.02, -0.34); break;
        case 'reset': ctx.beginPath(); ctx.arc(0, 0, 0.65 * s, -0.8 * Math.PI, 0.75 * Math.PI); ctx.stroke(); line(-0.85, -0.55, -0.55, -0.38, -0.4, -0.72); break;
        default: circle(0, 0, 0.3, true);
    }
    ctx.restore();
}

// A lit sphere from an equirectangular map, so thumbnails read as planets.
function globe(sm, ctx, id, cx, cy, r, { lit = true } = {}) {
    const image = THUMBNAILS[id] && thumbnail(sm, THUMBNAILS[id]);
    ctx.save();
    if (id === 'saturn') ring(ctx, cx, cy, r, Math.PI, 2 * Math.PI);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    if (image) {
        const sw = image.naturalWidth / 2;
        if (id === 'earth') ctx.filter = 'brightness(1.6) saturate(1.2)';
        ctx.drawImage(image, sw * 0.45, 0, sw, image.naturalHeight, cx - r, cy - r, r * 2, r * 2);
        ctx.filter = 'none';
    } else {
        ctx.fillStyle = '#34486b';
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    if (lit && id !== 'sun') {
        const shade = ctx.createRadialGradient(cx - r * 0.45, cy - r * 0.45, r * 0.2, cx, cy, r * 1.15);
        shade.addColorStop(0, 'rgba(0,0,0,0)');
        shade.addColorStop(0.6, 'rgba(0,0,0,0.12)');
        shade.addColorStop(1, 'rgba(0,4,16,0.82)');
        ctx.fillStyle = shade;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    ctx.restore();
    if (id === 'sun') {
        ctx.save();
        ctx.shadowColor = 'rgba(255,150,40,0.9)';
        ctx.shadowBlur = r * 0.7;
        ctx.strokeStyle = 'rgba(255,170,60,0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
    if (id === 'saturn') ring(ctx, cx, cy, r, 0, Math.PI);
}

function ring(ctx, cx, cy, r, start, end) {
    ctx.save();
    ctx.strokeStyle = 'rgba(222,204,170,0.85)';
    ctx.lineWidth = r * 0.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.65, r * 0.42, -0.28, start, end);
    ctx.stroke();
    ctx.restore();
}

export function renderVRMenu(sm, ctx, width, height, state) {
    const t = (key, fallback) => sm._tVR(key, fallback);
    const info = state.lastObjectInfo;
    const page = state.currentPage;
    // Hover is matched by position too, so duplicate actions don't light up together.
    const hovered = (action, x, y) => sm.vrHover?.action === action && sm.vrHover.x === x && sm.vrHover.y === y;
    sm.vrButtons = [];
    ctx.clearRect(0, 0, width, height);
    ctx.letterSpacing = '0px';

    const fitted = (text, x, y, maxWidth, { size = 22, min = 13, lines = 1, weight = '', color = TEXT, align = 'center' } = {}) => {
        ctx.fillStyle = color;
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        let fontSize = size;
        let wrapped;
        do {
            ctx.font = `${weight} ${fontSize}px Arial`;
            wrapped = sm._wrapVRText(ctx, text, maxWidth);
            // Shrink before splitting a single word across lines.
            const longestWordFits = String(text).split(/\s+/).every(word => ctx.measureText(word).width <= maxWidth);
            if (wrapped.length <= lines && longestWordFits) break;
            fontSize--;
        } while (fontSize >= min);
        fontSize = Math.max(fontSize, min);
        ctx.font = `${weight} ${fontSize}px Arial`;
        if (wrapped.length > lines) {
            wrapped = wrapped.slice(0, lines);
            let last = wrapped[lines - 1];
            while (last && ctx.measureText(`${last}…`).width > maxWidth) last = Array.from(last).slice(0, -1).join('');
            wrapped[lines - 1] = `${last}…`;
        }
        const lineHeight = fontSize * 1.16;
        wrapped.forEach((line, index) => ctx.fillText(line, x, y + (index - (wrapped.length - 1) / 2) * lineHeight));
    };

    // Translucent slab with a cool rim and a bright lower edge.
    const glass = (x, y, w, h, r = 22, { fill = ['rgba(20,30,56,0.84)', 'rgba(7,11,24,0.90)'], rim = RIM, edge = true } = {}) => {
        ctx.save();
        const gradient = ctx.createLinearGradient(x, y, x, y + h);
        gradient.addColorStop(0, fill[0]);
        gradient.addColorStop(1, fill[1]);
        ctx.fillStyle = gradient;
        roundRect(ctx, x, y, w, h, r);
        ctx.fill();
        ctx.strokeStyle = rim;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (edge) {
            const glow = ctx.createLinearGradient(x, 0, x + w, 0);
            glow.addColorStop(0, 'rgba(90,160,255,0)');
            glow.addColorStop(0.5, 'rgba(140,200,255,0.75)');
            glow.addColorStop(1, 'rgba(90,160,255,0)');
            ctx.fillStyle = glow;
            ctx.fillRect(x + r, y + h - 2, w - 2 * r, 2);
        }
        ctx.restore();
    };

    // A clickable surface; hovering or activating it lights an orange frame.
    const button = (action, label, x, y, w, h, { active = false, radius = 18, plain = false, danger = false } = {}) => {
        const flash = state.flashAction === action;
        const lit = flash || hovered(action, x, y);
        if (!plain) {
            glass(x, y, w, h, radius, {
                edge: false,
                fill: danger ? ['rgba(78,22,30,0.88)', 'rgba(40,10,16,0.92)']
                    : active ? ['rgba(92,52,20,0.86)', 'rgba(40,22,12,0.92)']
                        : ['rgba(32,44,76,0.80)', 'rgba(14,20,40,0.88)'],
                rim: danger ? 'rgba(255,110,110,0.6)' : active ? HOVER : RIM
            });
        }
        if (lit) {
            ctx.save();
            ctx.shadowColor = flash ? '#FFE08A' : HOVER;
            ctx.shadowBlur = 24;
            ctx.strokeStyle = flash ? '#FFE08A' : '#FFB467';
            ctx.lineWidth = 3;
            roundRect(ctx, x + 1.5, y + 1.5, w - 3, h - 3, radius);
            ctx.stroke();
            ctx.restore();
        }
        sm.vrButtons.push({ x, y, w, h, label, action });
    };

    // ---------- Header ----------
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(W / 2, 92, 66, Math.PI * 1.22, Math.PI * 1.78);
    ctx.stroke();
    ctx.letterSpacing = '16px';
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 8;
    fitted('SPACE VOYAGE', W / 2, 72, 700, { size: 48, min: 30 });
    ctx.letterSpacing = '5px';
    fitted(t('vrTagline', 'EXPLORE • LEARN • DISCOVER'), W / 2, 122, 700, { size: 18, color: MUTED });
    ctx.restore();

    glass(1128, 30, 168, 64, 18);
    icon(ctx, 'craft', 1166, 62, 34, TEXT);
    fitted('VR', 1228, 62, 50, { size: 24, weight: 'bold' });
    ctx.fillStyle = '#3DDC84';
    ctx.beginPath();
    ctx.arc(1266, 62, 6, 0, Math.PI * 2);
    ctx.fill();
    button('page:controls', t('settingsTitle', 'Settings'), 1308, 30, 68, 68, { radius: 20 });
    icon(ctx, 'gear', 1342, 64, 38, TEXT);

    // ---------- Sidebar ----------
    glass(20, 150, 252, 750, 26);
    const catalog = sm.getVRNavCatalog();
    const sidebar = [{ id: 'home', label: t('vrHome', 'Home') }, ...catalog];
    sidebar.forEach((entry, index) => {
        const y = 154 + index * 92;
        const action = entry.id === 'home' ? 'page:home' : `cat:${entry.id}`;
        const active = entry.id === 'home' ? page === 'home' : page === 'navigate' && state.currentCategory === entry.id;
        button(action, entry.label, 28, y, 236, 84, { active, plain: !active, radius: 16 });
        if (active) {
            ctx.fillStyle = HOVER;
            ctx.fillRect(28, y + 17, 4, 50);
        }
        icon(ctx, CATEGORY_ICONS[entry.id], 66, y + 42, 40, active ? '#FFD2A6' : TEXT);
        fitted(stripEmoji(entry.label), 102, y + 42, 150, { size: 23, min: 14, lines: 2, align: 'left', weight: active ? 'bold' : '', color: active ? TEXT : MUTED });
    });

    // ---------- Main area ----------
    glass(288, 150, 1092, 620, 28);
    const title = (text, subtitle) => {
        fitted(text, MAIN.x, MAIN.y + 24, 600, { size: 34, weight: 'bold', align: 'left' });
        if (subtitle) fitted(subtitle, MAIN.x + MAIN.w, MAIN.y + 26, 420, { size: 18, align: 'right', color: MUTED });
    };

    if (page === 'navigate') drawNavigate();
    else if (page === 'info') drawInfo();
    else if (page === 'time') drawTime();
    else if (page === 'controls') drawSettings();
    else if (page === 'help') drawHelp();
    else drawHome();

    // ---------- Toolbar ----------
    glass(288, 784, 1092, 132, 28);
    const toolbar = [
        ['discover', 'discover', t('randomDiscovery', 'Discover')],
        ['page:time', 'time', t('vrTime', 'Time'), page === 'time'],
        ['scale', 'layers', t('vrScale', 'Scale'), state.realisticScale],
        ['page:info', 'pulse', t('vrTelemetry', 'Telemetry'), page === 'info'],
        ['page:controls', 'gear', t('settingsTitle', 'Settings'), page === 'controls'],
        ['page:help', 'help', t('help', 'Help'), page === 'help'],
        ['hide', 'close', t('vrCloseMenu', 'Close Menu')],
        ['exitvr', 'exit', t('vrExitVr', 'Exit VR')]
    ];
    toolbar.forEach(([action, glyph, label, active], index) => {
        const x = 298 + index * 134;
        button(action, label, x, 790, 128, 120, { plain: true, radius: 20 });
        const danger = action === 'exitvr';
        ctx.save();
        ctx.fillStyle = active ? 'rgba(255,154,61,0.22)' : danger ? 'rgba(255,90,90,0.16)' : 'rgba(140,180,255,0.10)';
        ctx.strokeStyle = active ? HOVER : danger ? 'rgba(255,120,120,0.8)' : RIM;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x + 64, 832, 32, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        icon(ctx, glyph, x + 64, 832, 34, active ? '#FFD2A6' : danger ? '#FFB3B3' : TEXT);
        fitted(label, x + 64, 888, 120, { size: 18, min: 13, lines: 2, color: active ? TEXT : MUTED });
    });

    // ---------- Status line ----------
    glass(20, 928, 1360, 58, 20, { edge: false });
    const status = state.statusMessage || `✨ ${t('vrReady', 'Ready')}`;
    fitted(status, 44, 957, 860, { size: 21, min: 14, align: 'left', color: status.includes('⚠') ? '#FBBF24' : TEXT });
    const flags = [
        state.starshipMode ? t('vrWarpOn', 'WARP ON') : t('vrWarpReady', 'WARP READY'),
        state.lasersVisible ? t('vrLasersOn', 'LASERS ON') : t('vrLasersOff', 'LASERS OFF'),
        `v${window.APP_VERSION || ''}`
    ].join('  ·  ');
    fitted(flags, 1356, 957, 430, { size: 16, align: 'right', color: MUTED });

    function drawHome() {
        ctx.save();
        ctx.strokeStyle = 'rgba(130,170,255,0.20)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.ellipse(MAIN.x - 120, 80 - i * 14, 1180, 190 + i * 24, 0, 0.12 * Math.PI, 0.46 * Math.PI);
            ctx.stroke();
        }
        ctx.restore();
        const catalogLabels = new Map(catalog.flatMap(category => category.items.map(item => [item.id, stripEmoji(item.label)])));
        PLANETS.forEach((id, index) => {
            const x = MAIN.x + index * 116;
            button(`navigate-to:${id}`, catalogLabels.get(id), x, 172, 112, 146, { plain: true, radius: 18 });
            globe(sm, ctx, id, x + 56, 232, PLANET_RADII[id]);
            fitted(catalogLabels.get(id) || id, x + 56, 300, 106, { size: 18, min: 12, color: MUTED });
        });

        const cards = [
            ['cat:solar', 'play', t('vrExplore', 'Explore Solar System'), drawEarthArt],
            ['cat:craft', 'craft', t('vrMissions', 'Missions'), drawMissionArt],
            ['cat:deepsky', 'galaxy', t('vrDeepSky', 'Deep Sky'), drawNebulaArt],
            ['discover', 'discover', t('randomDiscovery', 'Discover'), drawSunArt]
        ];
        const w = 249;
        cards.forEach(([action, glyph, label, art], index) => {
            const x = MAIN.x + index * (w + 16);
            const y = 336;
            const h = 414;
            button(action, label, x, y, w, h, { radius: 22 });
            ctx.save();
            roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 20);
            ctx.clip();
            art(x, y, w, h);
            const fade = ctx.createLinearGradient(0, y + h - 170, 0, y + h);
            fade.addColorStop(0, 'rgba(6,9,20,0)');
            fade.addColorStop(1, 'rgba(6,9,20,0.95)');
            ctx.fillStyle = fade;
            ctx.fillRect(x, y + h - 170, w, 170);
            ctx.restore();
            if (hovered(action, x, y)) {
                ctx.save();
                ctx.shadowColor = HOVER;
                ctx.shadowBlur = 26;
                ctx.strokeStyle = '#FFB467';
                ctx.lineWidth = 3;
                roundRect(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 22);
                ctx.stroke();
                ctx.restore();
            }
            icon(ctx, glyph, x + 40, y + h - 46, 42, TEXT);
            fitted(label, x + 76, y + h - 46, w - 92, { size: 26, min: 16, lines: 2, weight: 'bold', align: 'left' });
        });
    }

    function drawEarthArt(x, y, w, h) {
        ctx.fillStyle = '#05081a';
        ctx.fillRect(x, y, w, h);
        globe(sm, ctx, 'earth', x + w * 0.72, y + h * 0.56, h * 0.44);
    }

    function drawMissionArt(x, y, w, h) {
        ctx.fillStyle = '#07102a';
        ctx.fillRect(x, y, w, h);
        globe(sm, ctx, 'saturn', x + w * 0.22, y + h * 0.18, 44);
        ctx.save();
        ctx.translate(x + w * 0.58, y + h * 0.42);
        ctx.rotate(-0.5);
        ctx.strokeStyle = '#E7C27A';
        ctx.fillStyle = 'rgba(231,194,122,0.25)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, -34, 74, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeRect(-24, -4, 48, 40);
        ctx.beginPath();
        ctx.moveTo(0, -34);
        ctx.lineTo(0, -92);
        ctx.moveTo(-24, 30);
        ctx.lineTo(-92, 96);
        ctx.moveTo(24, 20);
        ctx.lineTo(104, 40);
        ctx.stroke();
        ctx.restore();
    }

    function drawNebulaArt(x, y, w, h) {
        ctx.fillStyle = '#0a0618';
        ctx.fillRect(x, y, w, h);
        const image = thumbnail(sm, FLAT_THUMBNAILS['orion-nebula']);
        if (image) ctx.drawImage(image, x - (h - w) / 2, y, h, h);
    }

    function drawSunArt(x, y, w, h) {
        ctx.fillStyle = '#1a0804';
        ctx.fillRect(x, y, w, h);
        globe(sm, ctx, 'sun', x + w * 0.62, y + h * 0.34, h * 0.34);
    }

    function drawNavigate() {
        const category = catalog.find(entry => entry.id === state.currentCategory) || catalog[0];
        const items = category.items;
        const offset = state.scrollOffset || 0;
        const pageCount = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
        title(stripEmoji(category.label), `${items.length} ${t('vrDestinationsShort', 'destinations')}`);
        const w = 252;
        items.slice(offset, offset + PAGE_SIZE).forEach((item, index) => {
            const x = MAIN.x + (index % 4) * (w + 12);
            const y = 232 + Math.floor(index / 4) * 112;
            const action = `navigate-to:${item.id}`;
            button(action, item.label, x, y, w, 104, { radius: 18 });
            const flat = FLAT_THUMBNAILS[item.id] && thumbnail(sm, FLAT_THUMBNAILS[item.id]);
            if (THUMBNAILS[item.id]) {
                globe(sm, ctx, item.id, x + 48, y + 52, item.id === 'saturn' ? 24 : 34);
            } else if (flat) {
                ctx.save();
                ctx.beginPath();
                ctx.arc(x + 48, y + 52, 34, 0, Math.PI * 2);
                ctx.clip();
                ctx.drawImage(flat, x + 14, y + 18, 68, 68);
                ctx.restore();
            } else {
                icon(ctx, CATEGORY_ICONS[category.id], x + 48, y + 52, 46, '#9CC4FF');
            }
            fitted(stripEmoji(item.label), x + 96, y + 52, w - 108, { size: 22, min: 14, lines: 2, align: 'left' });
        });
        const footerY = 692;
        if (offset > 0) {
            button('scroll:prev', t('vrPrevious', 'Previous'), MAIN.x, footerY, 220, 58);
            fitted(`◀  ${t('vrPrevious', 'Previous')}`, MAIN.x + 110, footerY + 29, 200, { size: 22 });
        }
        fitted(`${Math.floor(offset / PAGE_SIZE) + 1} / ${pageCount}`, MAIN.x + MAIN.w / 2, footerY + 29, 160, { size: 22, color: MUTED });
        if (offset + PAGE_SIZE < items.length) {
            const x = MAIN.x + MAIN.w - 220;
            button('scroll:next', t('vrNext', 'Next'), x, footerY, 220, 58);
            fitted(`${t('vrNext', 'Next')}  ▶`, x + 110, footerY + 29, 200, { size: 22 });
        }
    }

    function drawInfo() {
        if (!info) {
            icon(ctx, 'pulse', MAIN.x + MAIN.w / 2, 380, 110, '#9CC4FF');
            fitted(t('vrPointInspect', 'Point at an object to inspect it'), MAIN.x + MAIN.w / 2, 490, 900, { size: 34, min: 22, lines: 2, weight: 'bold' });
            fitted(t('vrTriggerInspect', 'Trigger selects the target and opens this page with stats and notes.'), MAIN.x + MAIN.w / 2, 560, 860, { size: 22, lines: 2, color: MUTED });
            return;
        }
        const target = sm.vrLastTarget;
        const thumbnailId = target && Object.keys(THUMBNAILS)
            .find(id => window.app?.findObjectByNavigationValue?.(id) === target);
        if (thumbnailId) globe(sm, ctx, thumbnailId, MAIN.x + 66, 232, thumbnailId === 'saturn' ? 34 : 56);
        else icon(ctx, 'planet', MAIN.x + 66, 232, 90, '#9CC4FF');
        fitted(info.name || t('vrUnknownObject', 'Unknown Object'), MAIN.x + 150, 214, 860, { size: 40, min: 24, weight: 'bold', align: 'left' });
        fitted(String(info.type || '').toUpperCase(), MAIN.x + 150, 262, 500, { size: 20, align: 'left', color: '#FFB467' });

        const days = info.orbitalPeriodDays;
        const period = days != null
            ? days >= 365.25 ? `${(days / 365.25).toFixed(days >= 3652.5 ? 0 : 1)} ${t('years', 'years')}`
                : `${Number(days.toFixed(days < 10 ? 2 : 1))} ${t('days', 'days')}`
            : info.rotationPeriodHours != null ? `${Number(info.rotationPeriodHours.toFixed(1))} ${t('hours', 'hours')}` : '—';
        [[t('distance', 'Distance'), info.distance ?? '—'], [t('size', 'Size'), info.size ?? '—'], [t('vrPeriod', 'Period'), period]]
            .forEach(([label, value], index) => {
                const x = MAIN.x + index * 352;
                glass(x, 304, 340, 104, 18, { edge: false });
                fitted(label.toUpperCase(), x + 170, 326, 310, { size: 15, weight: 'bold', color: MUTED });
                fitted(String(value), x + 170, 372, 316, { size: 21, min: 13, lines: 3, weight: 'bold' });
            });

        glass(MAIN.x, 422, MAIN.w, 328, 20, { edge: false });
        const notes = [info.description, info.funFact && `💡 ${info.funFact}`].filter(Boolean).join('\n\n')
            || t('vrNoDescription', 'No description available.');
        if (sm._vrNotesInfo !== info) {
            sm._vrNotesInfo = info;
            sm.vrNavState.notesPage = 0;
        }
        sm._vrNotesOrigin = { x: MAIN.x + 24, y: 438 };
        ctx.font = ' 22px Arial';
        const lines = sm._wrapVRText(ctx, notes, MAIN.w - 48);
        const perPage = 8;
        const pageCount = Math.max(1, Math.ceil(lines.length / perPage));
        sm._vrNotesPageCount = pageCount;
        const notesPage = Math.min(sm.vrNavState.notesPage || 0, pageCount - 1);
        sm.vrNavState.notesPage = notesPage;
        ctx.fillStyle = '#D6E4FF';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        lines.slice(notesPage * perPage, (notesPage + 1) * perPage)
            .forEach((line, index) => ctx.fillText(line, sm._vrNotesOrigin.x, sm._vrNotesOrigin.y + index * 30));
        if (pageCount > 1) {
            const y = 690;
            if (notesPage > 0) {
                button('notes:prev', t('vrPrevious', 'Previous'), MAIN.x + 16, y, 180, 48);
                fitted(`◀  ${t('vrPrevious', 'Previous')}`, MAIN.x + 106, y + 24, 164, { size: 19 });
            }
            fitted(`${notesPage + 1} / ${pageCount}`, MAIN.x + MAIN.w / 2, y + 24, 120, { size: 19, color: MUTED });
            if (notesPage + 1 < pageCount) {
                button('notes:next', t('vrNext', 'Next'), MAIN.x + MAIN.w - 196, y, 180, 48);
                fitted(`${t('vrNext', 'Next')}  ▶`, MAIN.x + MAIN.w - 106, y + 24, 164, { size: 19 });
            }
        }
    }

    function drawTime() {
        title(t('vrTimeFlow', 'TIME FLOW'), state.scientificMode ? t('scientificMoonPhasesApproximate', 'Moon positions are illustrative, not date-accurate.') : t('vrTimeFlowSubtitle', 'Pick a simulation pace instantly.'));
        const scientific = state.scientificMode;
        const cards = [
            ['speed0', 'pause', t('paused', 'Pause'), '0×', state.timeSpeed === 0],
            ['speed1', 'play', scientific ? t('vrLive', 'Live') : t('vrIllustrative', 'Illustrative'), scientific ? '1×' : t('educationalMotion', 'Illustrative motion'), Math.abs(state.timeSpeed - 1) < 1e-6],
            ['speed10', 'time', t('vrFast', 'Fast'), scientific ? '10×' : '5×', Math.abs(state.timeSpeed - (scientific ? 10 : 5)) < 1e-6],
            ['speed100', 'fastest', t('vrMax', 'Max'), scientific ? `${MAX_SIMULATION_SPEED.toLocaleString()}×` : '10×', scientific ? state.timeSpeed >= MAX_SIMULATION_SPEED : Math.abs(state.timeSpeed - 10) < 1e-6]
        ];
        cards.forEach(([action, glyph, label, meta, active], index) => {
            const x = MAIN.x + index * 264;
            button(action, label, x, 240, 252, 250, { active, radius: 24 });
            icon(ctx, glyph, x + 126, 322, 80, active ? '#FFD2A6' : TEXT);
            fitted(label, x + 126, 412, 232, { size: 28, min: 18, lines: 2, weight: 'bold' });
            fitted(meta, x + 126, 462, 232, { size: 17, min: 12, lines: 2, color: MUTED });
        });
        glass(MAIN.x, 510, MAIN.w, 112, 20, { edge: false, rim: state.starshipMode ? '#22D3EE' : RIM });
        icon(ctx, 'fastest', MAIN.x + 58, 566, 56, state.starshipMode ? '#67E8F9' : TEXT);
        fitted(state.starshipMode ? t('vrWarpEngaged', 'Warp drive engaged') : t('vrWarpStandby', 'Warp drive standby'), MAIN.x + 110, 548, 900, { size: 26, weight: 'bold', align: 'left' });
        fitted(state.starshipMode ? t('vrWarpRelease', 'Release either trigger to drop back to normal speed.') : t('vrWarpHold', 'Press and hold both triggers together to accelerate to 20×.'), MAIN.x + 110, 590, 900, { size: 18, align: 'left', color: MUTED });
        toggle('snapTurn', 'turn', t('vrSnapTurn', 'Snap Turn'), state.snapTurn, MAIN.x, 638, MAIN.w, 104);
    }

    function toggle(action, glyph, label, on, x, y, w, h) {
        button(action, label, x, y, w, h, { active: on, radius: 20 });
        icon(ctx, glyph, x + 48, y + h / 2, 48, on ? '#FFD2A6' : TEXT);
        fitted(label, x + 90, y + h / 2, w - 190, { size: 24, min: 15, lines: 2, align: 'left' });
        const sx = x + w - 86;
        const sy = y + h / 2 - 17;
        ctx.save();
        ctx.fillStyle = on ? HOVER : 'rgba(150,170,210,0.35)';
        roundRect(ctx, sx, sy, 64, 34, 17);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(on ? sx + 47 : sx + 17, sy + 17, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    function drawSettings() {
        title(t('settingsTitle', 'Settings'), t('vrVisualLayersSubtitle', 'World overlays and scale modes.'));
        const items = [
            ['orbits', 'orbits', t('toggleOrbits', 'Orbits'), state.orbitsVisible],
            ['labels', 'labels', t('vrLabels', 'Labels'), state.labelsVisible],
            ['constellations', 'stars', t('toggleConstellations', 'Constellations'), state.constellationsVisible],
            ['scale', 'layers', t('vrScientificScale', 'Scientific scale'), state.realisticScale],
            ['starmap', 'galaxy', t('starMapToggle', 'Real star map'), state.starMapEnabled],
            ['sound', 'sound', t('vrSound', 'Sound'), state.audioEnabled],
            ['togglelasers', 'laser', t('vrLasers', 'Lasers'), state.lasersVisible],
            ['snapTurn', 'turn', t('vrSnapTurn', 'Snap Turn'), state.snapTurn]
        ];
        items.forEach(([action, glyph, label, on], index) => {
            toggle(action, glyph, label, on, MAIN.x + (index % 3) * 352, 232 + Math.floor(index / 3) * 160, 340, 144);
        });
        const x = MAIN.x + 2 * 352;
        button('reset', t('resetView', 'Reset'), x, 552, 340, 144, { radius: 20 });
        icon(ctx, 'reset', x + 48, 624, 48, TEXT);
        fitted(t('resetView', 'Reset'), x + 90, 624, 230, { size: 24, min: 15, lines: 2, align: 'left' });
    }

    function drawHelp() {
        title(t('help', 'Help'), t('vrQuickGestures', 'QUICK GESTURES'));
        const rows = [
            t('vrGestureMenu', 'X  open / close menu'),
            t('vrGestureSelect', 'Trigger  select an object'),
            t('vrGestureInspect', 'Grip + trigger  inspect up close'),
            t('vrGestureDrag', 'Right grip  drag panel'),
            t('vrGestureRadial', 'Left stick hold  radial quick-jump'),
            t('vrGestureSticks', 'Sticks  move and turn'),
            t('vrGestureWarp', 'Both triggers  warp speed')
        ];
        rows.forEach((row, index) => {
            const [key, ...rest] = row.split(/\s{2,}/);
            const x = MAIN.x + (index % 2) * 528;
            const y = 232 + Math.floor(index / 2) * 128;
            glass(x, y, 516, 112, 18, { edge: false });
            glass(x + 16, y + 26, 170, 60, 14, { edge: false, rim: HOVER });
            fitted(key, x + 101, y + 56, 154, { size: 19, min: 13, lines: 2, weight: 'bold' });
            fitted(rest.join(' '), x + 204, y + 56, 296, { size: 21, min: 14, lines: 3, align: 'left' });
        });
    }
}
