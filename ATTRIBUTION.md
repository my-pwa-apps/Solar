# Asset credits and licenses

Space Voyage is an educational approximation. Image maps may contain enhanced
colors, reconstructed areas or artistic content; they are not measurement data.
All runtime assets are self-hosted. No endorsement by NASA, its partners, or
controller manufacturers is implied. Credits are also linked from Settings.

## Models and vendor assets

| Shipped files | Source and credit | Terms and modifications |
| --- | --- | --- |
| `models/spacecraft/hubble.glb` | [NASA 3D Resources: Hubble Space Telescope (A)](https://science.nasa.gov/3d-resources/hubble-space-telescope-a/), NASA. Catalog published March 28, 2025. | [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Original GLB, unchanged; centered and uniformly normalized at runtime. 7,672 triangles, 5 materials, embedded images. A visual representation, not an engineering model. |
| `models/spacecraft/iss.glb` | [NASA 3D Resources: International Space Station (ISS) (A)](https://science.nasa.gov/3d-resources/international-space-station-iss-a/), NASA/Ames Research Center. Catalog published April 7, 2025. | [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Original 39,708-byte GLB, unchanged; centered and uniformly normalized at runtime. 6,642 triangles, 6 materials, no image textures. Simplified configuration, not a current engineering reference. |
| `models/spacecraft/voyager.glb` | [NASA 3D Resources: Voyager Probe (B)](https://science.nasa.gov/3d-resources/voyager-probe-b/), NASA. Catalog published April 18, 2025. | [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Derived from `Voyager Probe (B).glb`: removed redundant embedded PNG fallbacks, resized both 1024px images to 512px, re-encoded as WebP quality 90. WebP support required. Geometry unchanged (20,390 triangles); centered/normalized at runtime. Shared by Voyager 1 and 2 as an illustrative representation, not a per-mission engineering model. |
| `models/spacecraft/jwst.glb` | [NASA 3D Resources: James Webb Space Telescope (B)](https://science.nasa.gov/3d-resources/james-webb-space-telescope-b/), NASA/Christopher R. Meaney. | [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Simplified mesh, six materials and reconstructed gold mirror segments. |
| `models/spacecraft/juno.glb` | [NASA 3D Resources: Juno (B)](https://science.nasa.gov/3d-resources/juno-b/), NASA. | [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Reduced geometry and four simplified materials. |
| `models/spacecraft/cassini.glb` | [NASA 3D Resources: Cassini-Huygens (A)](https://science.nasa.gov/3d-resources/cassini-huygens-a/), NASA/Brian E. Kumanchik. | [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Merged geometry and packed surface textures into a WebP atlas. |
| `models/spacecraft/new-horizons.glb` | [NASA 3D Resources: New Horizons](https://science.nasa.gov/3d-resources/new-horizons/), NASA. | [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Assembled the antenna, body and RTG from the printable STL set, simplified and colorized. |
| `models/spacecraft/pioneer.glb` | [NASA 3D Resources: Pioneer 10](https://github.com/nasa/NASA-3D-Resources/tree/master/3D%20Models/Pioneer%2010), NASA. | [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Merged geometry and packed textures into a WebP atlas. Also represents Pioneer 11. |
| `vendor/xr-input-profiles/` | [WebXR Input Profiles assets](https://github.com/immersive-web/webxr-input-profiles), `@webxr-input-profiles/assets` **1.0.20**, copyright 2019 Amazon. | [MIT license](vendor/xr-input-profiles/LICENSE.md), upstream [notes and trademark restrictions](vendor/xr-input-profiles/README.md). Selected `generic-trigger`, `oculus-touch-v2`, `oculus-touch-v3`, `meta-quest-touch-plus`; generated profile index trimmed to those assets. Controller trademarks are not licensed for endorsement or alternate skins. |
| `vendor/three@0.188.0/examples/jsm/libs/draco/` | [Google Draco](https://github.com/google/draco), distributed with Three.js 0.188.0. | [Apache 2.0](vendor/three@0.188.0/examples/jsm/libs/draco/LICENSE). Unmodified glTF WASM decoder and wrapper, matching upstream [distribution notes](vendor/three@0.188.0/examples/jsm/libs/draco/README.md). |

NASA media is not covered by a blanket "everything is public domain" promise.
Individual third-party credits, protected identifiers, no-endorsement conditions,
and promotional/commercial restrictions still apply. Recheck the linked source
and usage terms for a new use or redistribution context.

The five models added in 3.1 were adapted in Blender 4.3 and compressed with
glTF Transform and Draco. Materials include a small emissive contribution
to keep shadowed features visible. Colors and lighting are illustrative.

## Small-body models in 3.2

The eight GLBs in `models/small-bodies/` use the following shape data.
NASA NAIF hosts the SPICE digital shape kernels (DSKs). The underlying data
are credited to the individual missions and authors below.

| Model | Shape source and credit |
| --- | --- |
| Phobos | K. Willner, X. Shi and J. Oberst (2014), DLR, [PHOBOS_K275_DLR_V02.BDS](https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/dsk/PHOBOS_K275_DLR_V02.BDS) |
| Deimos | P. Thomas, Viking Orbiter imagery, [DEIMOS_K005_THO_V01.BDS](https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/dsk/DEIMOS_K005_THO_V01.BDS) |
| Vesta | Dawn Gravity Team, [dawn_vesta_grv_icq0128_v1.bds](https://naif.jpl.nasa.gov/pub/naif/DAWN/kernels/dsk/dawn_vesta_grv_icq0128_v1.bds) |
| Eros | R. W. Gaskell (2008), NASA PDS NEAR-A-MSI-5-EROSSHAPE-V1.0, [64q DSK](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/asteroids/eros/near-a-msi-5-erosshape-v1_0_64q.bds) |
| Bennu | NASA 3D Resources, [Asteroid 101955 Bennu printable STL](https://github.com/nasa/NASA-3D-Resources/tree/master/3D%20Printing/Asteroid%20101955%20Bennu) |
| Ryugu | S. Watanabe et al. (2019), JAXA Hayabusa2, [DARTS 49k SfM model](https://data.darts.isas.jaxa.jp/pub/hayabusa2/paper/Watanabe_2019/SHAPE_SFM_49k_v20180804.obj) |
| Itokawa | R. Gaskell et al. (2008), Hayabusa, NASA PDS HAY-A-AMICA-5-ITOKAWASHAPE-V1.0, [64q DSK](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/dsk/asteroids/itokawa/hay_a_amica_5_itokawashape_v1_0_64q.bds) |
| 67P | Rosetta OSIRIS, T. Barnes and T. Farnham (eds.), NASA PDS and ESA PSA RO-C-OSINAC/OSIWAC-5-67P-SHAPE-V1.0, [ROS_CG_K024_OMSDLAM_N_V1.BDS](https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/dsk/ROS_CG_K024_OMSDLAM_N_V1.BDS) |

The DSK meshes were extracted with SpiceyPy. Blender 4.3 centered, normalized
and simplified the geometry. The six non-moon meshes use illustrative vertex colors. glTF Transform
applied Draco compression. The app exaggerates sizes for legibility. Surface
colors, spin axes and illumination are illustrative. Orbital elements for the
new targets come from [JPL SBDB](https://ssd-api.jpl.nasa.gov/doc/sbdb.html).
The simulation uses fixed Keplerian elements and the existing simplified comet
orbit orientation. Positions are educational approximations.

### Mars moon surfaces in 3.2.1

The color textures and the rendered views in the README use Viking imagery
processed by the USGS from the JPL/Caltech planetary map database.
Credit NASA/JPL/Solar System Simulator.
See the [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/).

| File under `textures/moons/` | Source |
| --- | --- |
| `phobos_viking.webp` | [NASA Mars – Phobos](https://science.nasa.gov/3d-resources/mars-phobos/) ([JPEG](https://github.com/nasa/NASA-3D-Resources/blob/master/Images%20and%20Textures/Mars%20-%20Phobos/Mars%20-%20Phobos.jpg)) |
| `deimos_viking.webp` | [NASA Mars – Deimos](https://science.nasa.gov/3d-resources/mars-deimos/) ([JPEG](https://github.com/nasa/NASA-3D-Resources/blob/master/Images%20and%20Textures/Mars%20-%20Deimos/Mars%20-%20Deimos.jpg)) |
| `phobos_normal.webp`, `deimos_normal.webp` | Derived from the Willner and Thomas DSKs credited above. |

The 1440 × 720 grayscale mosaics have reduced broad illumination gradients
and a corrected wrap edge. A material tint approximates surface color.
Source shadows, varying resolution and gaps remain, especially on Deimos.
The images are not calibrated albedo measurements. Longitude increases eastward
from the central meridian. The north pole maps to the top of each image.
Blender projected the original mesh normals into the simplified surface's
tangent frame at each sampled longitude and latitude. These normal maps
preserve relief within the resolution of the original shape data.

## Texture provenance

Every shipped image under `textures/` is listed below. "Observed" means a map or
photograph made from instrument data. It can still have enhanced or false
colour, filled gaps or a mosaic seam, and is not calibrated measurement data.
"Artwork" means invented or artistic content. Paths are relative to `textures/`.

Licence keys:

- **CC BY 4.0**: <https://creativecommons.org/licenses/by/4.0/>
- **CC BY 2.0**: <https://creativecommons.org/licenses/by/2.0/>
- **NASA**: [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/).
  Credits that name partners (for example ESA, DLR, MPS or CSIRO) must be kept
  in full. Partner rights are not replaced by the NASA guidelines.

The `_1k` files are 1024 x 512 Lanczos derivatives for mobile devices.

### Planets and rings

| File | Source | Credit | Licence | Modifications | Type |
| --- | --- | --- | --- | --- | --- |
| `planets/sun.webp`, `sun_1k.webp` | [2k_sun.jpg](https://www.solarsystemscope.com/textures/download/2k_sun.jpg) | Solar System Scope / INOVE | CC BY 4.0 | WebP quality 85, 2048 x 1024; 1K resize | Observed, processed |
| `planets/mercury.webp`, `mercury_1k.webp` | [2k_mercury.jpg](https://www.solarsystemscope.com/textures/download/2k_mercury.jpg) | Solar System Scope / INOVE | CC BY 4.0 | As above | Observed, processed |
| `planets/venus.webp`, `venus_1k.webp` | [2k_venus_atmosphere.jpg](https://www.solarsystemscope.com/textures/download/2k_venus_atmosphere.jpg) | Solar System Scope / INOVE | CC BY 4.0 | As above | Observed, processed cloud tops |
| `planets/jupiter.webp`, `jupiter_1k.webp` | [2k_jupiter.jpg](https://www.solarsystemscope.com/textures/download/2k_jupiter.jpg) | Solar System Scope / INOVE | CC BY 4.0 | As above | Observed, processed |
| `planets/saturn.webp`, `saturn_1k.webp` | [2k_saturn.jpg](https://www.solarsystemscope.com/textures/download/2k_saturn.jpg) | Solar System Scope / INOVE | CC BY 4.0 | As above | Observed, processed |
| `planets/uranus.webp`, `uranus_1k.webp` | [2k_uranus.jpg](https://www.solarsystemscope.com/textures/download/2k_uranus.jpg) | Solar System Scope / INOVE | CC BY 4.0 | As above | Observed, processed |
| `planets/neptune.webp`, `neptune_1k.webp` | [2k_neptune.jpg](https://www.solarsystemscope.com/textures/download/2k_neptune.jpg) | Solar System Scope / INOVE | CC BY 4.0 | As above | Observed, processed |
| `planets/earth_2k.webp`, `earth_1k.webp` | [Blue Marble Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/), August 2004 ([world.200408](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base/august/world.200408.3x5400x2700.jpg)) | Reto Stöckli, NASA Earth Observatory | NASA | Resized to 2048 x 1024 WebP; 1K resized from the 2K file | Observed composite |
| `planets/mars_2k.webp`, `mars_1k.webp` | [2k_mars.jpg](https://www.solarsystemscope.com/textures/download/2k_mars.jpg) | Solar System Scope / INOVE | CC BY 4.0 | WebP quality 87, 2048 x 1024; 1K resized from the 2K file | Observed, processed |
| `rings/saturn_ring_alpha.webp` | [2k_saturn_ring_alpha.png](https://www.solarsystemscope.com/textures/download/2k_saturn_ring_alpha.png) | Solar System Scope / INOVE | CC BY 4.0 | Converted to WebP with alpha, 2048 x 125 | Observed, processed |

### Moons

| File | Source | Credit | Licence | Modifications | Type |
| --- | --- | --- | --- | --- | --- |
| `moons/moon_2k.webp`, `moon_1k.webp` | [NASA CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/), `lroc_color_2k.jpg`, 2025 colour map | NASA's Scientific Visualization Studio; NASA/LRO/LROC | NASA | WebP quality 87; 1K resize; includes polar fill | Observed |
| `moons/phobos_viking.webp`, `deimos_viking.webp` | [Viking mosaics](#mars-moon-surfaces-in-321) | NASA/JPL/Solar System Simulator | NASA | See the Mars moon section | Observed |
| `moons/phobos_normal.webp`, `deimos_normal.webp` | [Shape models](#mars-moon-surfaces-in-321) | Willner et al. (DLR); P. Thomas | See the Mars moon section | Baked normal maps | Derived from shape data |
| `moons/mimas_2k.webp`, `mimas_1k.webp` | [PIA18437](https://science.nasa.gov/photojournal/color-maps-of-mimas-2014/) | NASA/JPL-Caltech/Space Science Institute/Lunar and Planetary Institute | NASA | Saturation 30%; dark border lines repaired; resized | Observed |
| `moons/enceladus_2k.webp`, `enceladus_1k.webp` | [PIA18435](https://science.nasa.gov/photojournal/color-maps-of-enceladus-2014/) | Same as Mimas | NASA | Saturation 25%; brightened (gamma 0.55); borders repaired; resized | Observed |
| `moons/rhea_2k.webp`, `rhea_1k.webp` | [PIA18438](https://science.nasa.gov/photojournal/color-maps-of-rhea-2014/) | Same as Mimas | NASA | Saturation 25%; borders repaired; resized | Observed |
| `moons/iapetus_2k.webp`, `iapetus_1k.webp` | [PIA18436](https://science.nasa.gov/photojournal/color-maps-of-iapetus-2014/) | Same as Mimas | NASA | Saturation 35%; borders repaired; resized | Observed |
| `moons/triton_2k.webp`, `triton_1k.webp` | [PIA18668](https://science.nasa.gov/photojournal/map-of-triton/) | NASA/JPL-Caltech/Lunar & Planetary Institute | NASA | Saturation 40%; borders repaired; unimaged area (about 39% of the map) filled with feathered grey; resized | Observed, partly filled |
| `moons/ariel_1k.webp` | [NASA 3D Resources: Uranus - Ariel](https://github.com/nasa/NASA-3D-Resources/tree/master/Images%20and%20Textures/Uranus%20-%20Ariel), TIFF | NASA (NASA 3D Resources; no per-file credit stated) | NASA | Borders repaired; unimaged area (about 62%) filled with feathered grey; 1440 x 720 to 1K | Observed, mostly filled |
| `moons/umbriel_1k.webp` | [Uranus - Umbriel](https://github.com/nasa/NASA-3D-Resources/tree/master/Images%20and%20Textures/Uranus%20-%20Umbriel), TIFF | Same as Ariel | NASA | As Ariel (about 59% filled) | Observed, mostly filled |
| `moons/oberon_1k.webp` | [Uranus - Oberon](https://github.com/nasa/NASA-3D-Resources/tree/master/Images%20and%20Textures/Uranus%20-%20Oberon), TIFF | Same as Ariel | NASA | As Ariel (about 62% filled) | Observed, mostly filled |
| `moons/titania_2k.webp`, `titania_1k.webp` | [Uranus - Titania](https://github.com/nasa/NASA-3D-Resources/tree/master/Images%20and%20Textures/Uranus%20-%20Titania), TIFF | Same as Ariel | NASA | As Ariel (about 63% filled); the `_2k` file is the native 1440 x 720 | Observed, mostly filled |
| `moons/miranda_2k.webp`, `miranda_1k.webp` | [Uranus - Miranda](https://github.com/nasa/NASA-3D-Resources/tree/master/Images%20and%20Textures/Uranus%20-%20Miranda), TIFF | Same as Ariel | NASA | As Ariel (about 57% filled); the `_2k` file is the native 1440 x 720 | Observed, mostly filled |
| `moons/io_2k.webp`, `io_1k.webp` | **Unresolved** | Unknown | **Not established** | Legacy file, see below | Unknown |
| `moons/europa_2k.webp` | **Unresolved** | Unknown | **Not established** | Legacy file | Unknown |
| `moons/ganymede_2k.webp`, `ganymede_1k.webp` | **Unresolved** | Unknown | **Not established** | Legacy file, see below | Unknown |
| `moons/callisto_2k.webp` | **Unresolved** | Unknown | **Not established** | Legacy file | Unknown |
| `moons/titan_2k.webp` | **Unresolved** | Unknown | **Not established** | Legacy file | Unknown |
| `moons/charon_2k.webp` | **Unresolved** | Unknown | **Not established** | Legacy file | Unknown |

The Saturn moon maps (PIA18435 to PIA18438) were published with enhanced colour
that reaches into ultraviolet and infrared. Saturation was reduced so that the
icy moons look mostly grey-white. The Triton source colours were also enhanced
and have been toned down. Grey areas on Triton and the Uranian moons were never
imaged; they contain no surface information.

### Dwarf planets

| File | Source | Credit | Licence | Modifications | Type |
| --- | --- | --- | --- | --- | --- |
| `dwarf-planets/pluto_2k.webp`, `pluto_1k.webp` | [PIA11707](https://science.nasa.gov/photojournal/pluto-color-map/) | NASA/Johns Hopkins University Applied Physics Laboratory/Southwest Research Institute | NASA | Saturation 75%; unimaged south (about 31%) filled with feathered grey; resized | Observed, partly filled |
| `dwarf-planets/ceres_2k.webp`, `ceres_1k.webp` | [PIA20354](https://science.nasa.gov/photojournal/colorized-map-of-ceres-mercator-projection/) (Dawn). The page says Mercator, but the 4000 x 2000 JPEG has an equirectangular layout. | NASA/JPL-Caltech/UCLA/MPS/DLR/IDA | NASA | Green channel only, giving a greyscale map without the added colour; unimaged south polar band (about 4%) filled with feathered grey; resized | Observed, greyscale |
| `dwarf-planets/haumea_2k.webp` | [2k_haumea_fictional.jpg](https://www.solarsystemscope.com/textures/download/2k_haumea_fictional.jpg) | Solar System Scope / INOVE | CC BY 4.0 | Converted to WebP | **Artwork** (fictional surface) |
| `dwarf-planets/makemake_2k.webp` | [2k_makemake_fictional.jpg](https://www.solarsystemscope.com/textures/download/2k_makemake_fictional.jpg) | Solar System Scope / INOVE | CC BY 4.0 | Converted to WebP | **Artwork** (fictional surface) |
| `dwarf-planets/eris_2k.webp` | [2k_eris_fictional.jpg](https://www.solarsystemscope.com/textures/download/2k_eris_fictional.jpg) | Solar System Scope / INOVE | CC BY 4.0 | Converted to WebP | **Artwork** (fictional surface) |

### Nebulae and galaxies

Deep-sky images are two-dimensional views, often combining several wavelengths.
Their colours need not match what the eye would see.

M82, the Butterfly Nebula and Centaurus A were downloaded from the listed pages.
The other source matches in this table were established by thumbnail pixel
correlation between the shipped file and the public image. This is strong
evidence of origin, not legal verification.

| File | Source | Credit | Licence | Modifications | Type |
| --- | --- | --- | --- | --- | --- |
| `galaxies/m82_cigar_galaxy.webp` | [heic0604a](https://esahubble.org/images/heic0604a/) | NASA, ESA and the Hubble Heritage Team (STScI/AURA). Acknowledgment: J. Gallagher (University of Wisconsin), M. Mountain (STScI) and P. Puxley (NSF). | CC BY 4.0 | Sides cropped; 1600 x 1347 WebP | Observed composite |
| `nebulae/butterfly_nebula.webp` | [heic0910h](https://esahubble.org/images/heic0910h/) | NASA, ESA and the Hubble SM4 ERO Team | CC BY 4.0 | Sides cropped; 1280 x 1600 WebP | Observed composite |
| `galaxies/ngc5128_centaurus_a.webp` | [eso0903a](https://www.eso.org/public/images/eso0903a/) | ESO/WFI (Optical); MPIfR/ESO/APEX/A.Weiss et al. (Submillimetre); NASA/CXC/CfA/R.Kraft et al. (X-ray) | CC BY 4.0 | 1519 x 1600 WebP | Observed composite |
| `nebulae/orion_nebula.webp` | [heic0601a](https://esahubble.org/images/heic0601a/) | NASA, ESA, M. Robberto (Space Telescope Science Institute/ESA) and the Hubble Space Telescope Orion Treasury Project Team | CC BY 4.0 | Resized, WebP | Observed composite |
| `nebulae/crab_nebula.webp` | [heic0515a](https://esahubble.org/images/heic0515a/) | NASA, ESA and Allison Loll/Jeff Hester (Arizona State University). Acknowledgement: Davide De Martin (ESA/Hubble) | CC BY 4.0 | Resized, WebP | Observed composite |
| `nebulae/ring_nebula.webp` | [heic1310a](https://esahubble.org/images/heic1310a/) | NASA, ESA, and C. Robert O’Dell (Vanderbilt University). | CC BY 4.0 | Resized, WebP | Observed composite |
| `galaxies/whirlpool_galaxy.webp` | [heic0506a](https://esahubble.org/images/heic0506a/) | NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA) | CC BY 4.0 | Resized, WebP | Observed composite |
| `galaxies/sombrero_galaxy.webp` | [opo0328a](https://esahubble.org/images/opo0328a/) | NASA/ESA and The Hubble Heritage Team (STScI/AURA) | CC BY 4.0 | Resized, WebP | Observed composite |
| `galaxies/andromeda_galaxy.webp` | [Wikimedia Commons: Andromeda Galaxy (with h-alpha)](https://commons.wikimedia.org/wiki/File:Andromeda_Galaxy_(with_h-alpha).jpg) | Adam Evans | CC BY 2.0 | Resized, WebP | Observed |
| `galaxies/m101_pinwheel_galaxy.webp` | [PIA15630](https://science.nasa.gov/photojournal/pinwheel-galaxy-rainbow/) | NASA/JPL-Caltech/ESA/STScI/CXC | NASA | Resized, WebP | Observed, false colour |
| `galaxies/m33_triangulum_galaxy.webp` | [PIA11998](https://science.nasa.gov/photojournal/nasas-galaxy-mission-celebrates-sixth-anniversary/) | NASA/JPL-Caltech | NASA | Resized, WebP | Observed, false colour |
| `galaxies/m81_bodes_galaxy.webp` | [PIA09579](https://science.nasa.gov/photojournal/m81-galaxy-is-pretty-in-pink/) | NASA/JPL-Caltech/ESA/Harvard-Smithsonian CfA | NASA | Resized, WebP | Observed, false colour |
| `galaxies/ngc253_sculptor_galaxy.webp` | [PIA13440](https://science.nasa.gov/photojournal/the-many-infrared-personalities-of-the-sculptor-galaxy/) | NASA/JPL-Caltech/UCLA | NASA | Converted to WebP | Observed, infrared false colour |
| `galaxies/lmc_galaxy.webp` | [PIA07137](https://science.nasa.gov/photojournal/whats-old-is-new-in-the-large-magellanic-cloud/) | NASA/JPL-Caltech/STScI | NASA | Resized, WebP | Observed, infrared false colour |
| `galaxies/smc_galaxy.webp` | [PIA25164](https://science.nasa.gov/photojournal/small-magellanic-cloud-imaged-by-herschel-planck-iras-cobe/) | ESA/NASA/JPL-Caltech/CSIRO/NANTEN2/C. Clark (STScI) | NASA; partner rights as credited | Resized, WebP | Observed, false colour |
| `nebulae/eagle_nebula.webp` | [PIA25433](https://science.nasa.gov/photojournal/the-eagle-nebula-observed-by-wise/) | NASA/JPL-Caltech | NASA | Resized, WebP | Observed, infrared false colour |
| `nebulae/lagoon_nebula.webp` | [PIA13453](https://science.nasa.gov/photojournal/wise-catches-the-lagoon-nebula-in-center-of-action/) | NASA/JPL-Caltech/UCLA | NASA | Resized, WebP | Observed, infrared false colour |
| `nebulae/helix_nebula.webp` | [PIA15658](https://science.nasa.gov/photojournal/ngc-7293-the-helix-nebula/) | NASA/JPL-Caltech | NASA | Resized, WebP | Observed, false colour |
| `galaxies/milky_way_nasa.webp` | [PIA10748](https://science.nasa.gov/photojournal/our-milky-way-gets-a-makeover-artist-concept/) | NASA/JPL-Caltech | NASA | Resized, WebP | **Artwork** (artist concept) |

### Night-sky star map

| File | Source | Credit | Licence | Processing | Nature |
|------|--------|--------|---------|------------|--------|
| `stars/starmap_4k.webp`, `stars/starmap_2k.webp` | [Deep Star Maps 2020](https://svs.gsfc.nasa.gov/4851) | NASA/Goddard Space Flight Center Scientific Visualization Studio. Gaia DR2: ESA/Gaia/DPAC | NASA; Gaia data as credited | 4K EXR tone-mapped to sRGB, resized, WebP | Catalogue rendering, equatorial (ICRF/J2000) coordinates |

The sky is drawn in equatorial coordinates, matching the constellations. It is
not rotated into the ecliptic, so it does not line up with the planetary plane.

### Unresolved provenance

The legacy Io, Europa, Ganymede, Callisto, Titan and Charon maps are retained,
not certified or relicensed. Their original downloads, credits and derivative
history are unknown and remain a **provenance release gate**. Do not treat
repository availability, a NASA-like appearance, or an MIT-licensed downloader
as a licence to an underlying image.

Io and Ganymede legacy 4K maps were resized to 2K, with 1K mobile derivatives
(Lanczos, WebP quality 87/85). This reduces their estimated combined RGBA8
full-mipmap storage from about 85.3 MiB to 21.3 MiB at 2K, or 5.3 MiB at 1K.
Those are format-based estimates, not measured GPU memory.

No shipped texture is now attributed to
[threex.planets](https://github.com/jeromeetienne/threex.planets) or to
[three.js](https://github.com/mrdoob/three.js) example media.

## Software notices

The self-hosted Three.js release retains its [MIT license](vendor/three@0.188.0/LICENSE).
WebXR Input Profiles and Draco retain their separate notices linked above.
These third-party licenses do not establish the application's own copyright
holder or replace an application-level license declaration.

## Procedural fallbacks and scientific limits

Procedural maps and spacecraft remain available if optional media cannot load.
The 1800-2050 JPL Table 1 planetary approximation is not a precision ephemeris;
the interface warns when extrapolating beyond that interval. Moon phases,
compressed comet paths, historical spacecraft orbits and linear deep-space
probe extrapolations remain illustrative.

Source verification for newly acquired assets is a practical provenance check,
not legal certification. Report a missing credit through the repository issues.
