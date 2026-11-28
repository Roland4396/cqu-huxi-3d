# 风格工坊 · Style Studio verification

[Open the full-resolution Chrome contact sheet](images/style-gallery.png). The header contains the original maquette as a reference; the eight plates show the seven artistic editions and the studded east-gate lintel. Each plate is a crop of a 1600 × 960 production-preview screenshot. Exhibit controls were hidden for photography only. The atlas, lighting, geometry, shaders and camera targets are the application's own.

## GPU measurements

Baseline: the supplied, uncommitted **eight-edition working tree**, not the older maquette-only Git revision. Both passes used Google Chrome **154.0.8037.57**, WebGL 2 / ANGLE SwiftShader, Vite production preview at `/cqu-huxi-3d/`, **1440 × 900**, DPR 1, atlas open, overview camera. Calls below are settled daylight frames, excluding a one-time shadow-atlas refresh. Clay uses the showroom's default attended/registered selections.

| Edition | Colour before | Colour after | Clay before | Clay after |
|---|---:|---:|---:|---:|
| maquette | 88 | **88** | 213 | **213** |
| lego | 93 | **88** | 212 | **207** |
| shanshui | 100 | **89** | 225 | **214** |
| anime | 90 | **89** | 215 | **214** |
| papercut | 89 | **87** | 208 | **206** |
| holo | 114 | **91** | 239 | **216** |
| autumn | 101 | **90** | 226 | **215** |
| snow | 101 | **90** | 226 | **215** |

The maquette still draws **132,340 triangles in 88 calls**, with **40 geometries and 4 textures** resident before visiting the artistic editions. The most expensive edition adds three steady draws, not a second scene pass. LEGO replaces organic foliage; its four prop draws need not increase the net frame count.

| Lifecycle or UI measurement | Before | After |
|---|---:|---:|
| Cold colour startup: shader compilations / program links | 22 / 11 | 48 / 24 |
| First full colour edition cycle, including Twilight round trips: additional compilations / links | 42 / 21 | **0 / 0** |
| Enter Clay-to-Color the first time: additional compilations / links | 26 / 13 | **0 / 0** |
| First full clay edition cycle: additional compilations / links | 42 / 21 | **0 / 0** |
| Return from clay to colour: additional compilations / links | 22 / 11 | **0 / 0** |
| Geometries / textures / programs after disposal, per renderer | 0 / 0 / 6 | **0 / 0 / 0** |
| Desktop / phone document horizontal overflow, CSS px | 0 / 0 | **0 / 0** |
| Desktop / phone controls intersecting the LEGO dock, max count | 0 / 1 | **0 / 0** |
| Application console errors / uncaught page errors during the cycle | 0 / 0 | **0 / 0** |

**Counting method.** The probe wraps the actual WebGL 2 `compileShader` and `linkProgram` calls before Vue mounts. The increased cold count is deliberate: the resident variants are compiled once against the real lights. The new showroom retains the *same canvas and renderer* for both modes. All 24 linked programs were explicitly deleted at teardown; the test also checks Three's resource counters. Before the change each of the three baseline renderers (colour, clay, then colour again) reported six residual programs after disposal. The comparison does not count a context loss as a successful material disposal. These are submission/resource measurements, not a hardware frame-rate benchmark.

The retained draw lists also have a memory trade-off. At the end of the combined run, before disposal, the new renderer held **94 geometries, 6 textures and 24 programs**. The old implementation retired one context per mode: the fully cycled colour renderer held **62 / 6 / 32**, and the clay renderer **89 / 6 / 34**. Geometry counts are object counts, not byte measurements.

## Geometry, style and interaction checks

- Six drifting mist ribbons share one instanced plane; the three physical Yun Lake paper rings share one geometry. Holo uses three draws: dial with graduations, five beams, five pulse rings. Three moving 小白 shuttles share one vertex-painted bus prototype and one instance draw in each seasonal edition.
- Roof seating uses actual transformed horizontal faces, with a clearance veto for roof furniture, adjacent wings, gables and raked canopies. Independently ray-tested **98 roof studs**, including **14 on the east-gate lintel**, against the baked natural campus. Tested the centre and 12 rim points per stud: **0 failures**; largest seat-height error **4.14 × 10⁻⁸** model units. Brick foliage, studs and printed signs use the same assembly-height uniform. Pool lettering retains its actual relief, with a coordinated reflection and Holo ink.
- Examined all seven editions in Chrome, including the library at anime twilight, the backlit paper campus, the scan crossing Yun Lake, the ginkgo garden with its white shuttles, the winter roofline, and a separate LEGO east-gate close-up. The sheet contains real scene pixels, not concept art.
- At **1440 × 900** and **390 × 844**, tested the dock with the folio open and closed, including the extra LEGO replay action. No intersections with the folio, coordinates, view selector, caption or reopen button. The old mobile dock intersected the coordinate badge by **2,886.8828125 CSS px²**; the phone layout now gives each its own row.
- **9 view buttons**; the exported sequence of **32 venue IDs** exactly matches the repository revision. The east gate's west limit remains **4.8300**, historic gate's east limit **2.9545**, clear gap **1.8755**, and east-gate north–south extent **2.6140** model units.
- Fresh production boots with `?style=lego`, `?style=shanshui` and `?style=holo` reached a ready WebGL scene with the requested edition selected. A separate production fixture mounted `SummitScene` with **no props**, while the URL and storage requested Holo: the embedded scene correctly rendered **maquette** with nine views.
- Tested a completed LEGO build, a replay interrupted by a style change, animated Twilight, and individual/all/clear clay status changes. Mood interpolation now reuses the existing render clock and preallocated linear-colour endpoints; a mood change does not construct a tween or temporary colours.

A separate GPU-uniform trace at a 200 × 140 drawing buffer observed the LEGO build advance from 0.02 through intermediate values to 1, and the mood advance from 0 through 0.199 to 1, without compiling another shader. At phone resolution a SwiftShader run did not capture a mid-fade sample; these tests establish state changes and budgets, not guaranteed animation smoothness.

## Re-run

From the repository root, with Python Playwright available and Google Chrome installed:

```sh
VITE_BASE=/cqu-huxi-3d/ npm run build
VITE_BASE=/cqu-huxi-3d/ npm run preview -- --port 4173
# In another shell:
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/google-chrome python3 tests/style-studio.py
```

The [regression test](../tests/style-studio.py) exits nonzero on a draw-budget, compilation, disposal, layout, deep-link or browser-error regression. Set `HUXI_QA_IMAGES` to a directory to also save the control-layout screenshots.
