# 虎溪校门 · Render verification

[East elevation, pool, declaration wall and memorial](images/gate-east.png) · [North portal, skylights and small gates](images/gate-north.png) · [Three west gates](images/gate-west.png)

The plates contain WebGL renders of the production geometry in Chrome. The north soffit detail uses a pedestrian-height perspective camera; the other elevations use an orthographic camera. The seven perimeter entrances and the interior memorial are architectural sites, not eight new collectible venues. The north road is 大学城南路; the southern boundary follows the 虎溪河.

## Measurements

Google Chrome **154.0.8037.57**, Vite production preview, **1440 × 900**, device pixel ratio **1**, WebGL 2 / ANGLE SwiftShader. Both samples use the settled daylight overview with the atlas open and the static **2048 × 2048** sun shadow already rendered. The comparison is against the interrupted run's retained pre-upgrade build. The QA harness exposed renderer references in the served production JavaScript. The exhibit build also exposed close-up cameras. Neither probe ships with the application or changes the overview geometry, materials, lighting or resolution.

| Metric | Before | After |
| --- | ---: | ---: |
| Draw calls | 85 | 88 |
| Triangles | 119,428 | 132,340 |
| Linked shader programs | 11 | 11 |
| Resident geometries | 40 | 40 |
| Resident textures | 6 | 4 |
| GLSL shader compilations during sandbox color changes | 0 | 0 |
| Geometries counted after disposal (per renderer) | 0 | 0 |
| Textures counted after disposal (per renderer) | 1 | 0 |
| Trees tested / clearance violations | 82 / 0 | 82 / 0 |
| Console errors / uncaught page errors | 0 / 0 | 0 / 0 |

The compilation counter wraps the real WebGL `compileShader` call, starting **after** the sandbox renderer's initial construction. The normal and sandbox modes construct separate renderers; the zero measures *changing statuses in the live sandbox*, not a cold renderer startup. A separate lifecycle pass at **720 × 480** measured the final normal renderer at 40 geometries / 4 textures and the live sandbox at 67 / 4. Switching out of normal mode and then unmounting the sandbox returned **each renderer to 0 / 0**. Three r186's physical-material lookup texture accounted for the single baseline residual counter.

## Geometry and UI checks

- East gate western limit: **4.8300**. Memorial eastern limit: **2.9545**. Clear east–west gap: **1.8755** model units. East gate north–south extent: **2.6140**.
- The baseline memorial and its paving both intersected the art complex’s exclusion box. After the upgrade no gate exclusion box intersects an unrelated building. The memorial still shares a footprint with its **own paving**.
- Tree crowns were checked against buildings, paths, shores, the campus boundary, other tree crowns and shrubs.
- **9** view buttons; the same **32** venue IDs. North, west and east selections were exercised from the blueprint. The 37 drafting labels (32 venue names plus five survey annotations) had **zero** bounding-box intersections in Chrome, including checks against the compass and scale labels.
- With WebGL 2 disabled at **390 × 844**, the mobile SVG fallback rendered all eight gate sites.
