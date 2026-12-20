# CQU Huxi 3D — 重庆大学虎溪校区 1:2500 程序化三维建筑沙盘

> **100% procedural Three.js architectural sculpture studio of Chongqing University Huxi Campus** — zero external `.glb`/`.obj` models, zero third-party textures, **8 genuinely distinct 3D sculptural worlds** (Architectural Maquette, Studded LEGO MOC, Cyber Telemetry Holo-Table, Bayu Walnut Papercut Shadowbox, Song Mounted Handscroll, Shinkai Summer Sky, Mahogany Crystal Snowglass & Cedar Golden Ginkgo Diorama + animated 小白 campus shuttles), **25 steady overview draw calls** (`88 → 25`, LEGO `11` DC), lazy per-world code splitting (**0 world chunks on cold Maquette boot**), **0 warm shader recompilations**, **0 / 0 / 0** GPU teardown leaks, full main-campus redline with 32 interactive landmarks, daylight/Chongqing twilight lighting, synced 1:2500 2D architectural blueprint, and Clay-to-Color sandbox mode.

[![Live Demo — GitHub Pages](https://img.shields.io/badge/Live_Demo-GitHub_Pages-A63426?style=for-the-badge)](https://roland4396.github.io/cqu-huxi-3d/)
[![Live Exhibition](https://img.shields.io/badge/Live_Exhibition-cqu--activity.com%2Fhuxi-1E5D66?style=for-the-badge)](https://cqu-activity.com/huxi)
[![License: CC BY-NC-SA 4.0](https://img.shields.io/badge/License-CC_BY--NC--SA_4.0_%E9%9D%9E%E5%95%86%E7%94%A8-945E14?style=for-the-badge)](./LICENSE)

<p align="center">
  <img src="./docs/images/hero-twilight.png" alt="重庆大学虎溪校区 1:2500 山城暮色全景" width="100%" />
</p>

---

## ✨ 亮点特性 / Highlights

- **风格工坊 · 八大独立三维雕塑世界实时切换（8-World 3D Sculpture Studio）**：不再是换色滤镜，而是 7 套独立程序化重构的三维材质雕塑世界（均按需懒加载、支持 `?style=<id>` 直达分享链接、晴日/山城暮色双态与素模点亮沙盘）：
  - **建筑沙盘（`maquette`）**：25 Draw Calls（优化前 88）经典暖石膏 1:2500 建筑测绘模型；
  - **乐高积木（`lego`，11 DC）**：整座校园彻底由 ABS 颗粒砖与 5,000+ 凸点拼搭重建（红砖图书馆、汤桦艺术楼朱红悬空连桥、虎溪大剧场红堡、天青学院综合楼、第二网球场双贝壳穹顶、透明浅蓝云湖/缙湖/虎溪河与乐高天鹅、东门与复刻老校门、35° 倾斜黑底金字铭牌及「重新拼装」逐层落位动画）；
  - **赛博全息（`holo`，26 DC）**：三层钛合金全息发射圆台、动态 LIDAR 激光扫描平面、琥珀金 7 大主地标线框、珊瑚橙 8 处校门标识与箭头、翠绿运动场、虎溪河 20 组流光水纹及 6 组环绕地标 HUD 瞄准环；
  - **纸雕夜灯（`papercut`，48 DC）**：胡桃木 45° 斜接黄铜包角灯箱、8 层立体卡纸等高地形、4 重巴渝歌乐/缙云层叠纸雕幕墙、镂空星云与暖光弯月背灯、折纸三类树种与 9 只飞翔纸鹤；
  - **青绿山水（`shanshui`，43 DC）**：故宫装裱式绢本长卷（《千里江山巴渝虎溪卷》题跋、朱红印章、紫檀画轴与玉轴头）、南/西 3 重北宋山脊远黛、7 道流动水墨云雾、3 座重檐飞檐六角亭、朱红石拱桥、太湖石与 4 艘乌篷船；
  - **动漫手绘（`anime`，33 DC）**：3 座新海诚三阶赛璐珞积雨云塔、吉卜力樱花/翠绿五瓣林带、靛青建筑描边、84 枚四角星湖面闪光、5 道丁达尔光柱、9 只飞燕与暮色紫霞；
  - **冬日初雪（`snow`，53 DC）**：高透折射水晶玻璃球罩与车床胡桃木镶金底座、厚雪覆顶建筑、50 棵积雪冷杉、42 盏暖雪光晕路灯、4 座雪人、云湖冰面冬亭与巡游「小白」观光车；
  - **金秋银杏（`autumn`，48 DC）**：三阶油润雪松黄铜展台、1.6 倍宝塔扇冠金秋银杏大道与红枫、550+ 立体落叶地毯、云湖/缙湖木栈道花架与纸灯笼、11 只人字南飞大雁与巡游「小白」观光车。
- **完整主校区红线测绘（Full Main-Campus Redline）**：严格对标重庆大学公开虎溪总平面图（`2560 × 1805`）与 67 张实景航拍/地面照片考据，完整还原**红砖图书馆、汤桦艺术综合楼（双层朱红钢桁架连桥）、立新南楼、一教/一二实验楼、综合楼、信息大楼、体育中心与田径场、梅园球场、工科实验大楼（五边形竖栅塔 + 四翼 C 院）、理科楼 LA–LD、储能创新大楼、学院综合楼（天青蓝坡顶五指廊）、虎溪大剧场（红堡）与学活、第二网球场双贝壳穹顶、松/竹/梅/兰/荷/菊生活区与三大食堂、第一游泳池、松园/西南运动场、云湖/缙湖/虎溪河全段与三座简支跨河桥、东、北、西七处边界入口及东门内的复刻老校门及 15 棵秋季银杏大道**。
- **纯程序化几何，零外部模型资源（Zero External 3D Assets）**：全部建筑、坡顶老虎窗、格栅幕墙、天鹅水纹、牌匾文字（`CanvasTexture`）均由 TypeScript + Three.js 实时生成，无任何外部模型与图片贴图依赖。
- **晴日暖石膏 ↔ 山城暮色三层灯火（Daylight ↔ Chongqing Twilight）**：
  - 晴日模式呈现温暖建筑模型制图台与 `2048 × 2048` 静态烘焙锐利阴影；
  - 暮色模式平滑切换至嘉陵夜色与三层暖光体系——宿舍区 1,829 / 3,352 扇确定性随机亮灯窗格、科研教学柔白灯带、8 盏无阴影建筑暖光池与湖面流金水波着色器。
- **32 处地标飞镜 × 1:2500 二维图纸联动（32 Landmarks + 2D Plan Sync）**：支持按「教学与交流 / 运动场地 / 生活园区 / 户外与集合点」分组检索，或在同步渲染的 1:2500 二维测绘平面图上直接点击建筑轮廓（支持多翼组团轮廓高亮）驱动三维相机丝滑飞镜。选中地标后，地址栏会带上 `?venue=<地标>`（如 [`?venue=library`](https://roland4396.github.io/cqu-huxi-3d/?venue=library)），打开这个链接会直接停在该地标；地标卡片上的「复制链接」按钮可以复制它。
- **素模点亮互动沙盘（Interactive Clay-to-Color Sandbox）**：一键切换建筑素胚白模模式，点击任意地标即可实时在「未打卡素胚白模 → 待前往青瓷 → 已点亮实景彩模 + 屋顶黄铜旗帜」之间切换（含第一游泳池水面动态显色），全程 **0 着色器重编译**。
- **无 WebGL 自动降级（Graceful Isometric SVG Fallback）**：当设备禁用 WebGL 或发生上下文丢失时，自动无缝回退至同一份平面坐标生成的等轴测 SVG 校园矢量插画，并完整尊重 `prefers-reduced-motion`。

---

## 🖼️ 实机预览 / Gallery

### 🎨 风格工坊 · 八大艺术版本全图鉴（8-Edition Style Studio）

[![风格工坊全图鉴](./docs/images/style-gallery.png)](./docs/images/style-gallery.png)

> 完整实拍图版见 [`docs/images/style-gallery.png`](./docs/images/style-gallery.png) · 逐风格 GPU 与多端验收报告见 [`docs/style-verification.md`](./docs/style-verification.md)

| 版本 | 国内直达链接（`cqu-activity.com`） | GitHub Pages 直达 | 彩模 Draw Calls（优化前 → 后） | 素模 Draw Calls（优化前 → 后） |
| --- | --- | --- | ---: | ---: |
| 建筑沙盘（默认） | [`/huxi`](https://cqu-activity.com/huxi) | [`cqu-huxi-3d/`](https://roland4396.github.io/cqu-huxi-3d/) | 88 → **25** | 213 → **41** |
| 乐高积木（LEGO MOC） | [`/huxi?style=lego`](https://cqu-activity.com/huxi?style=lego) | [`?style=lego`](https://roland4396.github.io/cqu-huxi-3d/?style=lego) | 12 → **11** | 16 → **15** |
| 青绿山水（宋韵长卷） | [`/huxi?style=shanshui`](https://cqu-activity.com/huxi?style=shanshui) | [`?style=shanshui`](https://roland4396.github.io/cqu-huxi-3d/?style=shanshui) | 105 → **43** | 224 → **56** |
| 动漫手绘（新海诚风） | [`/huxi?style=anime`](https://cqu-activity.com/huxi?style=anime) | [`?style=anime`](https://roland4396.github.io/cqu-huxi-3d/?style=anime) | 95 → **33** | 214 → **46** |
| 纸雕夜灯（巴渝灯箱） | [`/huxi?style=papercut`](https://cqu-activity.com/huxi?style=papercut) | [`?style=papercut`](https://roland4396.github.io/cqu-huxi-3d/?style=papercut) | 110 → **48** | 229 → **61** |
| 赛博全息（钛金雷达） | [`/huxi?style=holo`](https://cqu-activity.com/huxi?style=holo) | [`?style=holo`](https://roland4396.github.io/cqu-huxi-3d/?style=holo) | 29 → **26** | 33 → **30** |
| 金秋银杏（雪松展台） | [`/huxi?style=autumn`](https://cqu-activity.com/huxi?style=autumn) | [`?style=autumn`](https://roland4396.github.io/cqu-huxi-3d/?style=autumn) | 110 → **48** | 229 → **61** |
| 冬日初雪（水晶雪球） | [`/huxi?style=snow`](https://cqu-activity.com/huxi?style=snow) | [`?style=snow`](https://roland4396.github.io/cqu-huxi-3d/?style=snow) | 119 → **53** | 238 → **66** |

| 晴日全校 32 地标图鉴 | 1:2500 平面图 × 工科实验大楼飞镜联动 |
| :---: | :---: |
| ![晴日全景](./docs/images/hero-daylight.png) | ![平面图与3D联动](./docs/images/engineering-plan-sync.png) |

**校门建筑图集** · 点击查看原尺寸的 Chrome 模型立面与细部：

| 东大门与复刻老校门 | 大北门、小北门及北二门 | 西一门、西二门、西三门 |
| :---: | :---: | :---: |
| [![东界图版](./docs/images/gate-east.png)](./docs/images/gate-east.png) | [![北界图版](./docs/images/gate-north.png)](./docs/images/gate-north.png) | [![西界图版](./docs/images/gate-west.png)](./docs/images/gate-west.png) |

| 素模点亮互动沙盘（白模 / 青瓷 / 彩模 + 屋顶旗帜） |
| :---: |
| ![素模点亮沙盘](./docs/images/clay-to-color-sandbox.png) |

---

## ⚡ 渲染架构与性能指标 / Engineering & Performance

[校门升级前后完整实测记录](./docs/gate-verification.md)。实测于真实 Chrome，桌面视口 1440 × 900、DPR 1；渲染器仍按设备 DPR 输出，最高 2×。

| 指标 | 实测值 | 技术实现 |
| --- | ---: | --- |
| 建筑沙盘稳态 Draw Calls | **25**（彩模 88 → 25，素模 213 → 41） | 共享单位原语 + 线性材质表合批（`huxi-finish-batches.ts`）+ 静态网格烘焙，三角面数 100% 零缩水 |
| 7 大雕塑世界按需懒加载 | **冷启动 0 世界包**（每世界 11–14 kB gzip） | `huxi-world-*.ts` 与 `huxi-surface-sampler.ts` 动态 `import()` 拆分，竞态令牌防闪屏 |
| 静态阴影贴图 | **2048 × 2048** | 首次激活烘焙一次（`autoUpdate = false`），稳态阴影开销 **0 ms** |
| 二次切回 8 风格 / 昼夜 / 素模重编译 | **0 编译 / 0 链接** | 各世界与材质表常驻缓存，昼夜/素模复用同一 WebGL 画布，零新增 GPU Buffer/Texture |
| 场景卸载 GPU 几何体 / 纹理 / 程序残留 | **0 / 0 / 0**（78/78 显式删除） | `huxi-dispose.ts` 深度回收全部几何、材质、Uniform 纹理、实例化属性、阴影目标与内置后备资源 |
| 植树零碰撞检测 | **82 棵树 / 0 碰撞** | 基于建筑真实外包络、道路、水岸、红线与树冠半径的几何排斥求解 |

---

## 🗂️ 核心代码结构 / Architecture

```text
src/
├── App.vue                           # 独立展厅壳层（8 风格工坊、晴日/暮色、32 地标索引、2D 联动、素模沙盘）
├── styles/theme.css                  # 晴日/暮色与 8 套风格展厅视觉主题及响应式控件样式
├── utils/campus-mood.ts              # 昼夜氛围状态管理与本地持久化
├── utils/campus-style.ts             # 8 大风格元数据、?style= URL 同步与本地持久化
└── components/visual/
    ├── huxi-layout.ts                # 2560×1805 共享仿射坐标、32 地标像素、路网、水系与体块清册
    ├── huxi-campus.ts                # 场景装配、InstancedMesh 合批、水体着色器、阴影与素模/彩模切换
    ├── huxi-style-props.ts           # 7 大三维雕塑世界懒加载编排器、竞态取消与可见性调度
    ├── huxi-world-{lego,holo,papercut,shanshui,anime,snow,autumn}.ts  # 7 套独立三维雕塑世界程序化建模模块
    ├── huxi-surface-sampler.ts       # 按需加载的校园真实三角面采样式地基/屋顶采样器
    ├── huxi-finish-batches.ts        # 建筑材质表线性合批与素模/彩模低 Draw Call 渲染器
    ├── huxi-world-{shared,batch,contours,motion}.ts  # 世界共用几何合批、等高线轮廓与季节粒子/小白动效模块
    ├── huxi-dispose.ts               # GPU 几何、材质、Uniform 纹理与 WebGL Program 零泄漏回收器
    ├── huxi-render-layout.ts         # 视角与渲染布局配置
    ├── huxi-gate-survey.ts           # 校门坐标、朝向、石梁开洞及共享体块
    ├── huxi-gates.ts                 # 门廊、门楼、岗亭、石屏及道闸的实例化几何
    ├── huxi-letterpress.ts           # 楷书题名、校徽与宣言的共用图集
    ├── huxi-wordmark.ts              # 水池金属字及其倒影共用的字形轮廓
    ├── huxi-zones-east.ts            # 东区核心建筑（艺术楼、文科楼、一教、一二实验、综合楼、信息楼）
    ├── huxi-zones-north.ts           # 北翼生活与运动带（松/竹/梅园、一二食堂、学院综合楼、游泳池）
    ├── huxi-zones-south.ts           # 西南科研与南翼河岸（理科/工科/储能楼、大剧场、双贝壳、兰/荷/菊园、滨河湿地）
    ├── huxi-zone-kit.ts              # 宿舍坡顶老虎窗、田径场、球场矩阵与幕墙生成工具集
    ├── huxi-amenities.ts             # 梅园球场、田径看台灯塔、滨水花架等设施
    ├── huxi-static.ts                # 静态散落网格按材质合批与资源回收
    ├── huxi-lamplight.ts             # 暮色暖光 + 全 8 风格统一无重编译着色器注入管线
    ├── huxi-clearance.ts             # 建筑/水岸/路网/树冠几何零碰撞求解器
    ├── huxi-mass-plan.ts             # 2D 平面图与后备 SVG 共享建筑轮廓生成器
    ├── huxi-artwork.ts               # 无 WebGL 等轴测 SVG 校园矢量插画生成器
    ├── huxi-venues.ts                # 32 处虎溪建筑元数据、分组配色与建筑小传
    ├── summit-scene.ts               # Three.js 渲染管线、正交相机阻尼轨道与 GSAP 飞镜控制
    ├── SummitScene.vue               # 3D 视口组件（IntersectionObserver 懒加载、无障碍控件与降级）
    ├── HuxiPlanSlice.vue             # 1:2500 交互式二维建筑测绘平面图组件
    └── HuxiCampusArt.vue             # 等轴测 SVG 校园插画组件
```

---

## 🚀 本地运行与构建 / Quick Start

需要 Node.js 18+（推荐 Node 20+）：

```bash
git clone https://github.com/Roland4396/cqu-huxi-3d.git
cd cqu-huxi-3d
npm install
npm run dev
```

生产构建：

```bash
npm run build
npm run preview
```

---

## 📌 说明与致谢 / Attribution & Disclaimer

- 本项目为**风格化建筑微缩模型（Interpretive Architectural Maquette）**，建筑相对方位与路网拓扑参考重庆大学公开虎溪校区平面图（`https://www.cqu.edu.cn/images/huxiditu2560.jpg`），不作为精确测绘坐标或导航依据。
- 本项目（代码、程序化三维几何与文档）采用 **[CC BY-NC-SA 4.0（署名-非商业性使用-相同方式共享 4.0 国际）](./LICENSE)** 协议开源：**禁止任何形式的商业使用**，欢迎重大师生、建筑与 WebGL 爱好者在署名且非商用的前提下学习、交流、Star、Fork 或基于相同协议继续完善更多校园建筑细节！
- **反 Anthropic 商业抓取与训练声明 / No Anthropic AI Training & TDM Opt-Out**：依据 CC BY-NC-SA 4.0 的非商业性条款及欧盟《数字单一市场版权指令》（EU Directive 2019/790）第 4(3) 条之文本与数据挖掘（TDM）明确保留权利声明，本项目明确禁止 **Anthropic, PBC** 及其关联方、爬虫（包括 `ClaudeBot`、`Claude-Web`、`Claude-User`、`Claude-SearchBot` 等）、训练/微调/蒸馏/评测管线及内外部模型（包括 `Claude`、`Claude Code` 等）以任何形式抓取、缓存、训练、评测或使用本仓库的代码、三维几何与文档。支持 [`#DeClaude` / `MITNC-1.0`](https://github.com/the-shop/mitnc)。
