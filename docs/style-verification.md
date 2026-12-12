# Huxi sculpture studio · production verification

[Eight Chrome photographs of the collection](images/style-gallery.png) · [Executable regression suite](../tests/style-studio.py)

## What was measured

Google Chrome **154.0.8037.57**, WebGL 2, **ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)**. Both builds used the production base `/cqu-huxi-3d/`. Before means the **supplied uncommitted seven-world rebuild**, including its Holo shader fix, not Git HEAD or the former gallery. One headless browser at a time. No artificial DPR cap, reduced geometry, shadow-resolution change or alternate renderer in the exhibit.

### Steady overview submissions

Desktop 1440 × 900, DPR 1, atlas open, default showroom attendance. Measurements below exclude the one activation frame that renders the 2048² atlas. Day and Twilight had identical counts in every cell. The test checks the triangle counts as well as the draw budgets, so missing objects cannot silently buy back a budget. The extra 1,771 Clay triangles are the status flags. These are submission counts, not FPS.

| Edition | Color before | Color after | Clay before | Clay after | Color triangles | Clay triangles |
|---|---:|---:|---:|---:|---:|---:|
| maquette | 88 | **25** | 213 | **41** | 132,340 | 134,111 |
| lego | 12 | **11** | 16 | **15** | 460,018 | 461,789 |
| shanshui | 105 | **43** | 224 | **56** | 227,650 | 229,421 |
| anime | 95 | **33** | 214 | **46** | 201,234 | 203,005 |
| papercut | 110 | **48** | 229 | **61** | 135,578 | 137,349 |
| holo | 29 | **26** | 33 | **30** | 108,709 | 110,480 |
| autumn | 110 | **48** | 229 | **61** | 369,438 | 371,209 |
| snow | 119 | **53** | 238 | **66** | 513,789 | 515,560 |

After #1 (focus outline, park and slab adjustments) the overview submits more triangles; draw calls are unchanged. Color counts on main are now maquette 139,000, lego 460,538, shanshui 228,450, anime 205,234, papercut 136,150, holo 108,709, autumn 372,422 and snow 515,889, with Clay still 1,771 higher. The regression test uses these values; the table above is the original measurement.

The CPU survey retains the original venue matrices and surface classes. The GPU submits opaque campus primitives by prototype, shadow participation and Lambert/PBR lighting family. A linear-space finish table carries the original diffuse, emissive, roughness, metalness and style class. Footprint changes repack existing indices and instance ranges; water, moving swans, lettering and independent translucent layers retain their own draw lists. No geometry decimation or shadow proxies.

LEGO’s plaque mount uses two instances of one box. Holo’s static CAD strokes retain per-vertex RGBA; moving rings, beams, diamonds and depth-writing glass remain separate. Snow and Papercut submit their five plaque rim faces together. Papercut and Shanshui share one immutable architectural edge buffer; Anime keeps its different threshold. The scroll silks, etched glass, cloud shader, particle banks and moving birds keep their original materials and tessellation.

### Shader calls and residency

Absolute cold counts and *additional* actual WebGL calls thereafter, in visit order. G/T/P is cumulative resident Three.js geometries/textures/programs after a settled Color frame, not the allocation size of a single edition.

| Stage | Before compile/link | After compile/link | Before G/T/P | After G/T/P |
|---|---:|---:|---:|---:|
| Cold maquette | 24 / 12 | 22 / 11 | 40/4/12 | 25/4/11 |
| First lego | 10 / 5 | 16 / 8 | 52/5/17 | 36/5/19 |
| First shanshui | 20 / 10 | 22 / 11 | 72/8/27 | 56/8/30 |
| First anime | 12 / 6 | 16 / 8 | 83/8/33 | 67/8/38 |
| First papercut | 16 / 8 | 16 / 8 | 108/11/41 | 91/11/46 |
| First holo | 30 / 15 | 32 / 16 | 134/13/56 | 114/13/62 |
| First autumn | 8 / 4 | 8 / 4 | 159/15/60 | 139/15/66 |
| First snow | 20 / 10 | 20 / 10 | 188/18/70 | 168/18/76 |
| First complete Clay pass | 2 / 1 | 4 / 2 | 227/18/71 | 187/18/78 |
| Warm pass incl. both moods and Clay → Color | 0 / 0 | 0 / 0 | 227/18/71 | 187/18/78 |

The cold boot links 11 programs rather than 12. There is a first-visit trade-off: the full Color/Clay collection links 78 variants rather than 71. Both versions reuse their warmed programs; the optimized version also has fewer resident geometries and explicitly deletes every program.

After explicit disposal: **0/0/3 before → 0/0/0 after**. Explicit program deletes / links: **68/71 → 78/78**. The wrappers count actual GL object creation/deletion and snapshot the live sets immediately **before** the loss extension is called. No counter is cleared on loss.

| Raw handles after teardown | Before | After |
|---|---:|---:|
| Buffer | 0 | 0 |
| Texture | 4 | 0 |
| Program | 3 | 0 |
| Framebuffer | 3 | 0 |
| Renderbuffer | 0 | 0 |
| VertexArray | 0 | 0 |

The initial desktop baseline completed the full first Color/Clay pass, but its browser renderer stopped midway through warm cycling. The before warm/disposal observations above come from a separate run of that same retained production build with a 220 × 150 scene host, both full cycles and the same 71 linked programs. The final after suite uses the same 220 × 150 host for its two complete residency cycles and deletion audit, at native DPR with the full shadow atlas. An independent 1440 × 900 pass checks every Color/Clay × day/Twilight draw and triangle count against that lifecycle run, in fresh per-edition contexts. A preliminary all-resident after run also submitted both full desktop cycles successfully, but Chrome lost the page renderer during the subsequent resize/teardown under host memory pressure. The zero-handle result is from the compact all-resident test, **not** a successful all-resident 1440 × 900 teardown. Every independent per-edition context is also checked at teardown after exercising both native display sizes. These tests do not establish a hardware FPS or peak-RAM bound. The second pass on the warmed renderer creates no additional buffers or textures. Shared campus depth materials and explicit disposal cover uniforms, maps, instanced attributes, the BRDF LUT, the shadow target, and r186’s constructor-owned fallback textures and scratch framebuffers.

### JavaScript bytes

File sizes, decimal bytes, minified production output (gzip level 9 in parentheses). The cold total is **JavaScript**, not fonts, CSS or HTML. Network assertions run in a fresh browser context and inspect actual requests.

| Chunk | Before bytes (gzip) | After bytes (gzip) |
|---|---:|---:|
| index | 136,023 (53,117) | 136,108 (53,159) |
| vendor-three | 575,664 (144,627) | 575,664 (144,627) |
| vendor-gsap | 70,877 (27,765) | 70,877 (27,765) |
| summit-scene | 114,996 (45,055) | 112,775 (43,771) |
| **Cold maquette total** | **897,560 (270,564)** | **895,424 (269,322)** |
| huxi-surface-sampler | — | 2,473 (1,347) |
| huxi-world-anime | 30,551 (11,091) | 30,613 (11,108) |
| huxi-world-autumn | 31,675 (12,252) | 31,855 (12,334) |
| huxi-world-batch | — | 1,058 (623) |
| huxi-world-holo | 40,181 (14,284) | 40,296 (14,360) |
| huxi-world-lego | 33,420 (12,341) | 33,657 (12,457) |
| huxi-world-motion | — | 3,738 (1,919) |
| huxi-world-papercut | 35,701 (13,427) | 35,764 (13,441) |
| huxi-world-shanshui | 32,930 (13,554) | 32,992 (13,567) |
| huxi-world-shared | — | 3,460 (1,804) |
| huxi-world-snow | 30,928 (11,196) | 31,101 (11,284) |

Before, the sampler implementation was embedded in the scene chunk: no separate file request did **not** imply it was lazy. Now only LEGO, Autumn and Snow import its factory; the survey is shared and released once all three are built. Other worlds can use the contour coordinates without the triangle index. The seasonal motion bank is also async. Cold maquette fetches **zero world/helper/sampler chunks**.

### Integration and visual checks

- The `?audit` scene exposes `__huxi.styleState()`: requested ID, committed/ready ID, error, built count, actual visible world IDs and campus visibility. The previous complete model stays on screen until the winning import is ready. Delayed network responses exercise rapid replacement and disposal during load; canceled imports never call a sculptor.
- Nine view buttons, exact exported 32-ID sequence, and real construction bounds: east-gate west 4.8300, memorial east 2.9545, gap 1.8755, north–south span 2.6140. The test-only production fixture mounts the actual Vue component with **no props** against a conflicting URL and stored style. No world requests or document style mutations.
- Desktop 1440 × 900 and phone 390 × 844: 0 px horizontal overflow, dock on screen, no dock collisions, with the drawer open/closed including LEGO replay. Collector inscription vertices are projected through the real camera and checked against the drawer, view selector and dock.
- Completed and interrupted LEGO assembly, three cold deep links, individual/all/clear status actions across all styles, same canvas for both modes, no additional warm shader calls or GPU buffer/texture allocations. **Zero application console errors and zero page errors.**
- The contact sheet uses the actual production overview, style-specific camera, DPR and lighting. Only HTML controls are hidden during photography. The plate assembler checks size/contrast and rejects duplicate images.

The unoptimized LEGO dock also passed the four desktop/phone × open/closed layout measurements (zero overflow and dock collisions). A separate projected-inscription check found an 18.86 px vertical intersection between the Holo inscription and the desktop view selector before the CSS correction. The fix moves the controls, not the camera or plaque. On phones the folio scrolls as a whole so it clears the model without making the last venues inaccessible.

## Reproduce

From the repository root, with dependencies installed, Google Chrome, Python Playwright and Pillow available:

```sh
VITE_BASE=/cqu-huxi-3d/ npm run build
CI=true VITE_BASE=/cqu-huxi-3d/ npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
# In a second shell (the suite builds its isolated no-prop fixture under dist/):
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/google-chrome python3 tests/style-studio.py
```

Allow time for software rasterization: the test runs all contexts sequentially. Set `HUXI_GALLERY=docs/images/style-gallery.png` on the test command to regenerate the poster; `HUXI_QA_IMAGES` optionally saves the UI screenshots. The suite emits a JSON report and runs contexts sequentially with SwiftShader, unsafe SwiftShader opt-in and shared-memory avoidance. Set `HUXI_REPORT_PATH` to save lifecycle checkpoints and the complete report. The all-editions context is retired before separate, native-resolution, cold-Clay desktop/phone cases, avoiding a full-collection desktop swapchain on an 8 GB host. Stop the preview, then remove `dist/`.
