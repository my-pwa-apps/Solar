# Asset credits and licenses

Space Voyage is an educational approximation. Image maps may contain enhanced
colors, reconstructed areas or artistic content; they are not measurement data.
All runtime assets are self-hosted. No endorsement by NASA, its partners, or
controller manufacturers is implied. Credits are also linked from Settings.

## Selected polish assets

| Shipped files | Source and credit | Terms and modifications |
| --- | --- | --- |
| `textures/moons/moon_1k.webp`, `moon_2k.webp` | [NASA CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/), NASA's Scientific Visualization Studio; NASA/LRO/LROC. Source: `lroc_color_2k.jpg`, updated 2025 color map. | [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Converted JPEG to WebP (quality 87); 1K derivative resized with Lanczos. Includes polar fill; not a new scientific data product. |
| `textures/planets/mars_2k.webp` | [Solar System Scope textures](https://www.solarsystemscope.com/textures/), Solar System Scope / INOVE. Source: `2k_mars.jpg`. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Converted to WebP (quality 87), 2048 x 1024. Enhanced/processed surface map, not an unprocessed photograph. |
| `models/spacecraft/hubble.glb` | [NASA 3D Resources: Hubble Space Telescope (A)](https://science.nasa.gov/3d-resources/hubble-space-telescope-a/), NASA. Catalog published March 28, 2025. | [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Original GLB, unchanged; centered and uniformly normalized at runtime. 7,672 triangles, 5 materials, embedded images. A visual representation, not an engineering model. |
| `models/spacecraft/iss.glb` | [NASA 3D Resources: International Space Station (ISS) (A)](https://science.nasa.gov/3d-resources/international-space-station-iss-a/), NASA/Ames Research Center. Catalog published April 7, 2025. | [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Original 39,708-byte GLB, unchanged; centered and uniformly normalized at runtime. 6,642 triangles, 6 materials, no image textures. Simplified configuration, not a current engineering reference. |
| `models/spacecraft/voyager.glb` | [NASA 3D Resources: Voyager Probe (B)](https://science.nasa.gov/3d-resources/voyager-probe-b/), NASA. Catalog published April 18, 2025. | [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Derived from `Voyager Probe (B).glb`: removed redundant embedded PNG fallbacks, resized both 1024px images to 512px, re-encoded as WebP quality 90. WebP support required. Geometry unchanged (20,390 triangles); centered/normalized at runtime. Shared by Voyager 1 and 2 as an illustrative representation, not a per-mission engineering model. |
| `models/spacecraft/jwst.glb` | [NASA 3D Resources: James Webb Space Telescope (B)](https://science.nasa.gov/3d-resources/james-webb-space-telescope-b/), NASA/Christopher R. Meaney. | [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Simplified mesh, six materials and reconstructed gold mirror segments. |
| `models/spacecraft/juno.glb` | [NASA 3D Resources: Juno (B)](https://science.nasa.gov/3d-resources/juno-b/), NASA. | [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Reduced geometry and four simplified materials. |
| `models/spacecraft/cassini.glb` | [NASA 3D Resources: Cassini-Huygens (A)](https://science.nasa.gov/3d-resources/cassini-huygens-a/), NASA/Brian E. Kumanchik. | [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Merged geometry and packed surface textures into a WebP atlas. |
| `models/spacecraft/new-horizons.glb` | [NASA 3D Resources: New Horizons](https://science.nasa.gov/3d-resources/new-horizons/), NASA. | [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Assembled the antenna, body and RTG from the printable STL set, simplified and colorized. |
| `models/spacecraft/pioneer.glb` | [NASA 3D Resources: Pioneer 10](https://github.com/nasa/NASA-3D-Resources/tree/master/3D%20Models/Pioneer%2010), NASA. | [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Merged geometry and packed textures into a WebP atlas. Also represents Pioneer 11. |
| `vendor/xr-input-profiles/` | [WebXR Input Profiles assets](https://github.com/immersive-web/webxr-input-profiles), `@webxr-input-profiles/assets` **1.0.20**, copyright 2019 Amazon. | [MIT license](vendor/xr-input-profiles/LICENSE.md), upstream [notes and trademark restrictions](vendor/xr-input-profiles/README.md). Selected `generic-trigger`, `oculus-touch-v2`, `oculus-touch-v3`, `meta-quest-touch-plus`; generated profile index trimmed to those assets. Controller trademarks are not licensed for endorsement or alternate skins. |
| `vendor/three@0.186.1/examples/jsm/libs/draco/` | [Google Draco](https://github.com/google/draco), distributed with Three.js 0.186.1. | [Apache 2.0](vendor/three@0.186.1/examples/jsm/libs/draco/LICENSE). Unmodified glTF WASM decoder and wrapper, matching upstream [distribution notes](vendor/three@0.186.1/examples/jsm/libs/draco/README.md). |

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

## Existing textures and provenance limits

The previous attribution file described an October 2025 JPEG download set, not
the current WebP inventory. That historical account is **not proof** of each
current file's upstream origin or reuse rights.

The existing application source explicitly identifies
`textures/dwarf-planets/{haumea,makemake,eris}_2k.webp` as
[Solar System Scope](https://www.solarsystemscope.com/textures/) assets,
**CC BY 4.0**, credit **Solar System Scope / INOVE**. Their surface maps are
fictional/artistic; these objects do not have resolved photographic surface maps.
The WebP derivatives differ from the source JPEGs. The precise historical
conversion settings have not been recovered.

The following legacy files are retained, not newly certified or relicensed.
Their exact original downloads and derivative history remain a **provenance
release gate**. Do not treat repository availability, a NASA-like appearance,
or an MIT-licensed downloader as a license to an underlying image.

| Directory | Retained legacy inventory requiring original-source reconciliation |
| --- | --- |
| `textures/planets/` | Sun, Mercury, Venus, Earth (1K, 2K and atmosphere), Mars 1K, Jupiter, Saturn, Uranus and Neptune maps |
| `textures/moons/` | All pre-existing moon maps except the replaced NASA Moon files above |
| `textures/dwarf-planets/` | Pluto and Ceres maps |
| Other texture directories | Nebula, galaxy, star-field and any other pre-existing image maps |

Earth now selects the **already-shipped** 2K map on higher-quality devices;
this is not a claim that its provenance was newly verified. Io and Ganymede
legacy 4K maps were resized to actual 2K, with new 1K mobile derivatives
(Lanczos, WebP quality 87/85). This reduces their estimated combined RGBA8
full-mipmap storage from about 85.3 MiB to 21.3 MiB at 2K, or 5.3 MiB at 1K.
Those are format-based estimates, not measured GPU memory.

For unresolved imagery, the historically cited upstream projects were:

- [threex.planets](https://github.com/jeromeetienne/threex.planets), Jerome
  Etienne, MIT for its code and distributed materials as documented upstream.
- [three.js](https://github.com/mrdoob/three.js), three.js authors, MIT for
  the library; individual example media must still be checked separately.

## Software notices

The self-hosted Three.js release retains its [MIT license](vendor/three@0.186.1/LICENSE).
WebXR Input Profiles and Draco retain their separate notices linked above.
These third-party licenses do not establish the application's own copyright
holder or replace an application-level license declaration.

Historical MIT notice retained for the previously attributed upstream sources:

```text
MIT License

Copyright (c) 2011-2024 Jerome Etienne (threex.planets)
Copyright (c) 2010-2024 three.js authors (three.js)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Procedural fallbacks and scientific limits

Procedural maps and spacecraft remain available if optional media cannot load.
The 1800-2050 JPL Table 1 planetary approximation is not a precision ephemeris;
the interface warns when extrapolating beyond that interval. Moon phases,
compressed comet paths, historical spacecraft orbits and linear deep-space
probe extrapolations remain illustrative.

Source verification for newly acquired assets is a practical provenance check,
not legal certification. Report a missing credit through the repository issues.
