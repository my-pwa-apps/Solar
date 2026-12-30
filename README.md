# Space Voyage - Interactive 3D Solar System

An immersive, educational Progressive Web App for exploring our Solar System in stunning 3D with VR/AR support.

![Space Voyage](https://img.shields.io/badge/PWA-Ready-success)
![Three.js](https://img.shields.io/badge/Three.js-v0.188.0-blue)
![WebXR](https://img.shields.io/badge/WebXR-Supported-purple)

## Features

### Comprehensive Solar System
- All 8 planets with self-hosted photographic, processed or illustrative textures; see [asset credits](ATTRIBUTION.md) for provenance limits
- Major moons (Moon, Io, Europa, Ganymede, Titan, and more)
- Select Phobos, Deimos, Vesta, Eros, Bennu, Ryugu, Itokawa or 67P in the object menu to inspect a detailed [shape model](ATTRIBUTION.md#small-body-models-in-32).
- Asteroid Belt and Kuiper Belt
- Comets with dynamic tails
- Distant stars, nebulae, and galaxies
- Constellations with accurate star positions
- Optional real night sky: NASA's Deep Star Maps 2020, toggled in Settings or the VR menu (up to 2.3 MB, cached for offline use after first load)

### Space Missions
- International Space Station (ISS)
- Hubble Space Telescope
- Voyager 1 & 2
- James Webb Space Telescope
- Juno (Jupiter)
- Cassini (Saturn)
- Pioneer 10 & 11
- New Horizons

### VR/AR Support
- Full WebXR implementation
- Realistic VR controller models
- Haptic feedback
- Intuitive movement controls
- Interactive VR menu
- Works with Meta Quest, HTC Vive, and more

### Educational Features
- Detailed information panels for each object
- Approximate orbital mechanics for exploration, not precision ephemerides
- Realistic day/night cycles
- Educational speed slider: 1× is illustrative motion (Earth year ~120 seconds, Moon orbit ~20 seconds, Earth spin ~30 seconds). Period differences are compressed so other bodies also visibly move; the slider runs from paused to 10×. Dates are hidden because this mode is not an ephemeris.
- Scientific speed slider: 1× is real time, with real orbital-period ratios and a maximum of one simulated year per minute. Switching to Scientific restores date-based orbital phases; switching modes selects 1× unless paused.
- Earth retains sunlight, terrain shading and its night side without a glossy ocean glare spot.
- Real astronomical data
- Educational scale mode with a compact solar corona that keeps Mercury clear of the glow
- Object info reports known mean orbital distances in AU, independent of the visualization scale
- Planet spin uses the same scene convention as orbital motion; axial tilts encode Venus/Uranus retrograde rotation once.
- Scientific dates outside the JPL Table 1 interval (1800-2050) show an extrapolation warning.
- Juno intentionally illustrates its 53.5-day primary-mission orbit (2016-2019), not current mission tracking.
- Major moons, Haumea's triaxial shape and ring, and Quaoar's two rings are represented
- On shadow-capable devices, eclipse shadows are rendered for the focused planet–moon system rather than the whole overview; shadows are disabled on mobile and low-power devices.

### Progressive Web App
- ✅ **Offline support** after a successful install and cache population; optional textures and icons are cached on a best-effort basis
- ✅ **Installable** on desktop and mobile devices
- ✅ **Native app experience** with standalone mode
- ✅ **Smart install prompt** with beautiful UI
- ✅ **Offline indicator** shows connection status
- ✅ **Settings offline status** checks the actual app/media cache, distinguishes partial downloads and offers retry
- ✅ **Update notifications** when new versions available
- ✅ **Fast loading** with cache-first strategy
- ✅ **App shortcuts** to Earth, Mars, and VR mode
- ✅ **Same-origin CSP**; GitHub Pages does not provide configurable HTTP security headers through HTML meta tags

### Asset and device budgets

The eight small-body meshes total 730 KiB and are cached for offline use. Only the selected shape is decoded, with up to 18,000 triangles and one draw call. Changing targets restores the lightweight mesh and releases the previous detail. Failed downloads leave the fallback visible.

Phobos and Deimos use [Viking mosaics and normal maps](ATTRIBUTION.md#mars-moon-surfaces-in-321) totaling 323 KiB. Both the lightweight and detailed meshes share the same color texture. The normal map loads on selection. A missing normal map leaves the textured shape intact.

![Three views of Phobos above three views of Deimos](docs/mars-moons.webp)

*Chromium renders under test lighting. Viking maps credited to NASA/JPL/Solar System Simulator.*

- Higher-quality devices select the existing Earth 2K map and upgraded Mars 2K map.
- NASA's updated Moon color map is available at 1K/2K. Io and Ganymede now have real 1K mobile and 2K higher-quality tiers instead of unconditional 4K images.
- Settings offers a saved **Automatic / Imported models / Procedural** choice for ISS, Hubble, Webb, Juno, Cassini, New Horizons, both Voyagers and both Pioneers. Automatic uses imported models in VR and on non-mobile, non-low-power devices; Imported models explicitly overrides that device policy.
- Imported models are decoded only on selection, normalized inside the existing pickable root/LOD, and fall back to procedural shapes if loading fails. The two Voyagers and the two Pioneers each share one asset per pair, including geometry, materials and textures. Choosing Procedural releases imported resources; switching during a download cannot replace that choice.
- The five models added in 3.1 total about 575 KiB. Each uses Draco geometry and at most six draw calls. Cassini and Pioneer each include one 1024px WebP atlas. See [model credits and adaptations](ATTRIBUTION.md) and the asset limits in `tests/pwa-findings.spec.js`.
- NASA ISS A adds about 40 KB with no textures (6,642 triangles, 6 draw calls). Voyager uses a self-contained 179,128-byte derivative with two 512px WebP images, about 2.7 MiB estimated RGBA8 full-mipmap texture storage (20,390 triangles, 4 draw calls). These are asset budgets, not verified phone/Quest frame rates. Optional model files are precached for offline use, independently of selection.
- Sputnik remains deliberately exaggerated for visibility, with its body and antennas reduced uniformly by 30%; its orbit and published physical dimensions are unchanged.
- Controller profiles/models are self-hosted (Quest 2, Quest 3/Touch Plus and a generic trigger fallback); no CDN allowance is needed.
- The models' shared local Draco decoder requires CSP `wasm-unsafe-eval` and a `blob:` worker; embedded image decoding also needs `blob:` in `connect-src`. This does not enable arbitrary JavaScript `unsafe-eval` or external connections.
- Bloom/composer allocation is disabled on mobile and low-power devices; the Earth no-glare and Quest depth-buffer policies are unchanged.
- Settings links to [credits, source terms, modifications and unresolved legacy provenance](ATTRIBUTION.md). Third-party notices are not an application license; a root application license/copyright declaration still needs maintainer confirmation.

### Isolated browser tests

```powershell
$env:PLAYWRIGHT_PORT = '4187'
npm test
```

Tests start their own server by default rather than silently reusing another
application on the default port. Set `PLAYWRIGHT_REUSE_SERVER=1` only when an
already-running server is known to serve this repository.

## Quick Start

### Option 1: Visit Live Demo

**https://my-pwa-apps.github.io/Solar/**

### Option 2: Run Locally

```bash
# Clone the repository
git clone https://github.com/my-pwa-apps/Solar.git
cd Solar

# Serve locally (requires Node.js)
npm install
npm run dev

# Open in browser
# Navigate to: http://localhost:8000
```

> **HTTPS is required** for service-worker registration, PWA install prompts and
> WebXR. `http://localhost` is treated as a secure origin by browsers, so local
> development works, but testing on a headset or phone needs a real HTTPS origin.

## Development Workflow

```bash
# Install dependencies once (uses the committed lockfile)
npm ci

# Static analysis
npm run lint

# Run the full regression suite after changes
npm test

# Lint + tests, the same gate CI runs
npm run verify

# Optional: debug tests in a visible browser
npm run test:headed
```

### Versioning is enforced

The service worker only invalidates its caches when `CACHE_VERSION` changes, and
that version is repeated in `package.json`, `sw.js`, `src/modules/utils.js`,
the entry imports in `src/main.js` and `src/bootstrap/startApp.js`, and the
`?v=` stamps in `index.html`.
Never edit them by hand:

```bash
npm run version:bump    # bump the patch version and stamp every file
npm run version:check   # fail if anything is out of sync (runs before npm test)
```

The app bootstrap initializes translations before loading the app entry, including
when an older service worker serves a cached version of the entry point.
Installed workers from before the cache-first shell policy can still serve a new
HTML shell with old modules until the user activates the update. A missing cache
entry or activating an update across multiple open tabs can also mix versions;
update and reload all tabs, and test upgrades from an existing installation.

The suite verifies version/cache consistency, service-worker cached file references, app boot, WebGL canvas creation, navigation dropdown behavior, core controls, keyboard shortcut scoping, modals, manifest loading, and service worker registration.

### Invariants the static and offline checks enforce

The regression suite fails the build — rather than shipping a subtly
broken offline experience — when any of these drift:

- **Version stamps** in `package.json`, `sw.js`, `src/modules/utils.js`,
  `src/main.js`, `src/bootstrap/startApp.js` and `index.html` disagree.
- **Precache manifest** entries in `sw.js` point at files that do not exist, or
  contain duplicates.
- **Three.js module graph:** imported addons and their dependencies must be
  self-hosted and precached; `index.html` and `sw.js` must agree on the pinned version.
- **Runtime import closure:** `tests/pwa-findings.spec.js` parses the application
  entry graph, including literal dynamic imports and transitive dependencies,
  and checks that required modules are precached.
- **Manifest parity:** all six `manifest*.json` files must declare the same
  top-level fields, so an installed app behaves identically in every language.
  `share_target` is explicitly rejected until a `./share` route actually exists.

### Accessibility

`prefers-reduced-motion` is honoured on both sides: `prefersReducedMotion()` in
`src/modules/utils.js` short-circuits the camera fly-to, and the matching
`@media` block in `src/styles/main.css` suppresses CSS animation. The simulation
itself keeps running. `tests/e2e/accessibility.spec.js` covers this, the skip
link and the `aria-hidden` state of decorative icons.

### Failure handling

A throw during boot renders the recovery dialog in `src/modules/FatalError.js`
instead of leaving the user on the loading spinner. It shows the app version,
user agent and stack under "technical details", and offers Reload plus
Clear-cache-and-reload (which removes app-owned service worker registration,
caches and texture database) — a possible fix for a half-written cache after
an interrupted update.

### Option 3: Install as PWA
1. Visit the deployed app (requires HTTPS)
2. Click the "Install" button in your browser
3. App installs like a native application

## Controls

### Desktop
- **Mouse Drag:** Rotate view
- **Scroll:** Zoom in/out
- **Right Click + Drag:** Pan camera
- **Click Objects:** Select and view information
- **Keyboard Shortcuts:**
  - `H` - Help
  - `O` - Toggle orbits
  - `C` - Toggle constellations
  - `D` - Toggle labels
  - `S` - Toggle scale mode
  - `R` - Reset view
  - `Space` - Pause/Play
  - `+/-` - Adjust time speed
  - `[` / `]` - Move the simulation date back / forward one month
  - `N` - Return to the current date

### VR Mode
- The headset controls the field of view. Fixed foveation is disabled to avoid a sharp central rectangle surrounded by lower-detail graphics on Quest; this can increase GPU load.
- Input uses VR controllers; hand tracking and hand-pinch gestures are not enabled.
- **Left Stick:** Move forward/back/strafe
- **Right Stick:** Turn left/right, move up/down
- **Trigger:** Sprint mode
- Movement and grip-panning slow automatically near planets, moons, and spacecraft for finer control.
- **X Button (left controller):** Toggle VR menu
- **Left Grip:** Grab and rotate the scene
- **Right Grip:** Drag the VR menu panel
- **Point + Trigger:** Select objects
- The curved menu panel has a category sidebar, a Home page with planet shortcuts and image cards, and a toolbar for Discover, Time, Scale, Telemetry, Settings, Help, Close and Exit VR. Pointing at a button highlights it; long object notes have Previous/Next buttons.

### Mobile
- **Touch Drag:** Rotate view
- **Pinch:** Zoom
- **Two-finger Drag:** Pan
- **Tap Objects:** Select

## PWA Setup

To deploy as a Progressive Web App and pass PWABuilder certification:

### 1. Generate Icons (Required)
Visit [PWABuilder Image Generator](https://www.pwabuilder.com/imageGenerator), upload a 512x512 PNG, and place the generated icons in the `/icons` folder.

### 2. Deploy to HTTPS (Required)
Deploy to any HTTPS-enabled host:
- GitHub Pages (free) ← **currently used**
- Azure Static Web Apps (free tier)

### 3. Validate
Test your PWA at [PWABuilder.com](https://www.pwabuilder.com/) with your deployed URL.

## Technology Stack

- **3D Graphics:** Three.js v0.188.0, self-hosted
- **VR/AR:** WebXR Device API
- **Offline Support:** Service Workers
- **UI Framework:** Custom CSS with Fluent Design
- **Module System:** ES6 Modules
- **No Build Tools:** Pure JavaScript (no bundler required)

## Project Structure

```
Solar/
├── index.html                  # Shell, CSP, importmap, all UI markup
├── manifest*.json              # PWA manifests (one per supported language)
├── sw.js                       # Service worker: precache + runtime caching
├── eslint.config.js            # Flat ESLint config
├── playwright.config.js        # Regression suite config
├── .github/workflows/ci.yml    # Lint + version check + Playwright on every push
├── scripts/
│   └── sync-version.mjs        # Single-source-of-truth version stamping
├── src/
│   ├── main.js                 # App entry point, controls, shortcuts, navigation
│   ├── i18n.js                 # Locale loader and DOM translation helpers
│   ├── locales/                # One ES module per supported language
│   ├── bootstrap/              # Pre-module-load setup (language, install prompt)
│   ├── modules/
│   │   ├── SceneManager.js     # Three.js scene, camera, renderer, all WebXR
│   │   ├── SolarSystemModule.js # Scene state, lifecycle and public API
│   │   ├── PlanetTextures.js   # Texture loading, procedural fallbacks and height maps
│   │   ├── PlanetAtmosphere.js # Sunlit limb shading for five planets
│   │   ├── Timeline.js         # Scientific mode UTC date controls
│   │   ├── PlanetFactory.js    # Planets, dwarf planets, moons and materials
│   │   ├── SolarSimulation.js  # Time controls, orbital positions and frame updates
│   │   ├── solarSystemData.js  # Physical constants and orbital element tables
│   │   ├── UIManager.js        # Panels, modals, loading, speed controls
│   │   ├── TextureCache.js     # IndexedDB + in-memory texture cache
│   │   ├── utils.js            # DEBUG/CONFIG flags, material & geometry factories
│   │   └── …                   # Audio, PWA, service worker, language, panels
│   └── styles/
│       ├── main.css            # Core styles
│       └── ui.css              # UI component styles
├── textures/                   # Self-hosted planet/moon/ring/deep-sky textures
├── icons/                      # PWA icons
├── tests/                      # Playwright specs
├── BACKLOG.md                  # Prioritised engineering backlog
└── README.md                   # This file
```

### Solar system lifecycle

Each `SolarSystemModule` owns its scene objects, geometry cache and simulation clock.
It creates one `PlanetTextures`, `PlanetFactory` and `SolarSimulation` instance.
The factory uses the texture loader for its materials. The simulation updates the
same objects that the factory registers. Existing callers can keep using
`SolarSystemModule` methods.

Scene cleanup replaces the planet and moon collections. Read them through
`this.system` in the three modules so a rebuilt scene uses the current objects.
For asynchronous texture loads, check the resource generation before applying
a result and dispose of textures from an earlier scene.

## Features in Detail

Earth, Venus, Mars, Uranus and Neptune have a sunlit atmospheric rim.
The surface shader approximates scattering based on the viewing angle and
the direction of the Sun. The colors and strengths are illustrative.

### Time Control
- In Scientific mode, expand the speed panel to explore the current UTC year. Drag the timeline to preview a date, release to update the orbits, or use the arrow keys to step one day at a time.
- The year buttons preserve UTC time and clamp February 29 to February 28 in common years. Now returns to the current instant and clears reverse playback. The speed setting stays unchanged.
- Continuous speed control from paused to one simulated year per minute
- Pause/play functionality
- The scientific speed panel shows the simulated UTC date, including when paused or collapsed.
- Planet and moon positions are simplified models. In particular, moon phases are not
  independently validated historical ephemerides; use an authoritative ephemeris for
  observations or precision work.
- The planetary elements use JPL's approximate 1800–2050 model; Pluto and other
  dwarf-planet positions remain approximate and have not been independently validated.
- Comet information shows an approximate orbital semimajor axis, not a current
  distance: the visual orbits are compressed and do not represent physical distances.
- Moon diameters and nebula extents are approximate; nebulae and Solar System
  belts have diffuse boundaries. See [NASA's moon data](https://www.nasa.gov/wp-content/uploads/2009/12/solar_system_moons_lithograph_h.pdf),
  [NASA's Eagle Nebula data](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-16/),
  and [ESA's small-body overview](https://www.esa.int/media/small-objects-in-the-solar-system).
- Perfect for observing:
  - Planetary rotations
  - Orbital mechanics
  - Moon phases
  - Seasonal changes

### Scale Modes
- **Educational Mode:** Compressed distances for easy navigation
- **Scientific Mode:** Relative distances based on astronomical values, with
  visualization-specific sizes and other approximations.

### Object Information
Click any object to view:
- Name and type
- Distance from Sun
- Size (radius/diameter)
- Scientific description
- Fun facts

### Navigation
- Quick navigation dropdown
- Search by object type (planets, moons, spacecraft, etc.)
- Camera auto-focus
- Smooth transitions

## Browser Support

- ✅ Chrome/Edge (Desktop & Mobile) - Full support
- ✅ Firefox (Desktop & Mobile) - Full support
- ✅ Safari (Desktop & Mobile) - Full support (limited VR)
- ✅ Samsung Internet - Full support

### VR/AR Requirements
- WebXR-capable browser (Chrome, Edge)
- VR headset (Meta Quest, HTC Vive, etc.)
- For AR: ARCore/ARKit compatible device

## Contributing

Contributions are welcome! Feel free to:
- Report bugs
- Suggest features
- Submit pull requests
- Improve documentation

## License

The application has historically been described here as MIT-licensed, but a root
license file and application copyright notice are missing. Those need maintainer
confirmation; this polish does not invent a copyright holder or change licensing
intent. Third-party asset terms are listed separately in [ATTRIBUTION.md](ATTRIBUTION.md).

## Acknowledgments

- **NASA:** Planetary textures and scientific data
- **Three.js:** Amazing 3D graphics library
- **PWABuilder:** Progressive Web App tools
- **WebXR Community:** VR/AR standards

## Support

- 📖 Documentation: See markdown files in root directory; dated engineering and
  scientific reviews are historical snapshots, not a statement of current behavior.
- 🐛 Issues: Use GitHub Issues
- 💬 Community: PWABuilder Discord

## Future Enhancements

- [ ] More exoplanets and star systems
- [ ] Planetary weather visualization
- [ ] Spacecraft trajectory visualization
- [ ] Multiplayer exploration mode
- [ ] AR marker mode for education
- [ ] Voice navigation
- [ ] Quiz mode
- [ ] Bookmark favorite views

## Project Stats

- **Objects:** 100+ celestial bodies and spacecraft
- **Lines of Code:** ~9,000+
- **Technologies:** 10+ web APIs
- **PWA Score:** 100/100 (once icons and HTTPS are set up)

---

Made with passion for space enthusiasts and educators worldwide.
