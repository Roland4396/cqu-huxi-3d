export type HuxiVenueCategory = 'brick' | 'water' | 'park' | 'arts'

export interface HuxiVenueMeta {
  id: string
  name: string
  landmark: string
  group: string
  category: HuxiVenueCategory
  spineColor: string
  lore: string
}

export const HUXI_CATEGORY_COLORS: Record<HuxiVenueCategory, string> = {
  brick: '#B83B28',
  water: '#2E7D87',
  park: '#4A7856',
  arts: '#945E14',
}

export const HUXI_FALLBACK_SPINE_COLOR = '#5C6B73'

/**
 * 完整收录重庆大学虎溪校区 32 处标志性建筑与景观坐标。
 */
export const HUXI_MAPPED_VENUES: readonly HuxiVenueMeta[] = Object.freeze([
  {
    id: 'huxi-teaching',
    name: '第一教学楼',
    landmark: 'teaching',
    group: '教学与交流',
    category: 'brick',
    spineColor: HUXI_CATEGORY_COLORS.brick,
    lore: '坐落云湖北岸的宽展教学组团，素雅外廊串联起虎溪日常课堂与学科前沿讲座。',
  },
  {
    id: 'huxi-information',
    name: '信息大楼',
    landmark: 'information',
    group: '教学与交流',
    category: 'brick',
    spineColor: HUXI_CATEGORY_COLORS.brick,
    lore: '位居校区东北教学轴线，规整合院承载着信息学科报告、科研交流与技术沙龙。',
  },
  {
    id: 'huxi-library',
    name: '图书馆',
    landmark: 'library',
    group: '教学与交流',
    category: 'brick',
    spineColor: HUXI_CATEGORY_COLORS.brick,
    lore: '云湖南岸的红砖 L 形地标，深挑檐与铜色格栅映照湖光，北侧花境伴读四季。',
  },
  {
    id: 'huxi-first-lab',
    name: '第一实验楼',
    landmark: 'firstLab',
    group: '教学与交流',
    category: 'brick',
    spineColor: HUXI_CATEGORY_COLORS.brick,
    lore: '紧邻第一教学楼东侧的理工实验组团，静谧合院见证着无数实践课与科创实验。',
  },
  {
    id: 'huxi-second-lab',
    name: '第二实验楼',
    landmark: 'secondLab',
    group: '教学与交流',
    category: 'brick',
    spineColor: HUXI_CATEGORY_COLORS.brick,
    lore: '位居缙湖与图书馆西南片区，连接科研实训与跨学科工作坊的沉稳建筑群落。',
  },
  {
    id: 'huxi-student-center',
    name: '学生活动中心',
    landmark: 'studentCenter',
    group: '教学与交流',
    category: 'arts',
    spineColor: HUXI_CATEGORY_COLORS.arts,
    lore: '白色剧场与暖红砖曲面厅堂相映，是社团展演、文艺晚会与青年论坛的舞台。',
  },
  {
    id: 'huxi-art',
    name: '艺术大楼',
    landmark: 'art',
    group: '教学与交流',
    category: 'arts',
    spineColor: HUXI_CATEGORY_COLORS.arts,
    lore: '临近云湖东岸的暖陶色艺术空间，常年汇聚画展、设计评图与美育创作工坊。',
  },
  {
    id: 'huxi-humanities',
    name: '文科楼',
    landmark: 'humanities',
    group: '教学与交流',
    category: 'arts',
    spineColor: HUXI_CATEGORY_COLORS.arts,
    lore: '踞于东大门内侧南翼，读书会、人文沙龙与思辨讲座在此延展重大百年文脉。',
  },
  {
    id: 'huxi-administration',
    name: '综合楼',
    landmark: 'administration',
    group: '教学与交流',
    category: 'brick',
    spineColor: HUXI_CATEGORY_COLORS.brick,
    lore: '面向圆形广场与西侧园林的会议与服务枢纽，串联校级典礼与师生交流。',
  },
  {
    id: 'huxi-science',
    name: '理科楼',
    landmark: 'science',
    group: '教学与交流',
    category: 'brick',
    spineColor: HUXI_CATEGORY_COLORS.brick,
    lore: '冷灰花岗岩体块配以高空连廊与白色巨柱悬挑，LA–LD 建筑群汇聚理学课堂、学术讲座与科创实验。',
  },
  {
    id: 'huxi-engineering-lab',
    name: '工科实验大楼',
    landmark: 'engineeringLab',
    group: '教学与交流',
    category: 'brick',
    spineColor: HUXI_CATEGORY_COLORS.brick,
    lore: '四座纯白方格院落环抱中央五边形深红竖栅塔楼，屋顶花园与朱红门洞构筑西南科研新核。',
  },
  {
    id: 'huxi-energy',
    name: '储能创新大楼',
    landmark: 'energyBuilding',
    group: '教学与交流',
    category: 'brick',
    spineColor: HUXI_CATEGORY_COLORS.brick,
    lore: '双梯形冷白网格立面与南向三层挑空门廊相映，聚焦新型储能与前沿工科交叉创新交流。',
  },
  {
    id: 'huxi-college-complex',
    name: '学院综合楼',
    landmark: 'collegeComplex',
    group: '教学与交流',
    category: 'arts',
    spineColor: HUXI_CATEGORY_COLORS.arts,
    lore: '五翼梳状指廊披覆天青蓝坡顶与暖赭石墙面，串联多学科院系办公、学术研讨与展览空间。',
  },
  {
    id: 'huxi-sports',
    name: '体育中心',
    landmark: 'sports',
    group: '运动场地',
    category: 'park',
    spineColor: HUXI_CATEGORY_COLORS.park,
    lore: '校区东北角的弧形金属穹顶场馆，采光天窗与翼廊容纳室内赛事与青春呐喊。',
  },
  {
    id: 'huxi-track',
    name: '田径场',
    landmark: 'track',
    group: '运动场地',
    category: 'park',
    spineColor: HUXI_CATEGORY_COLORS.park,
    lore: '南北向延展的标准跑道与绿茵场，四座高杆灯塔在山城暮色下点亮夜跑与校运会。',
  },
  {
    id: 'huxi-courts',
    name: '梅园球场',
    landmark: 'courts',
    group: '运动场地',
    category: 'park',
    spineColor: HUXI_CATEGORY_COLORS.park,
    lore: '网球、篮球、足球与羽乒场地齐聚的露天运动矩阵，日夜跃动着热血身影。',
  },
  {
    id: 'huxi-song-track',
    name: '松园运动场',
    landmark: 'songTrack',
    group: '运动场地',
    category: 'park',
    spineColor: HUXI_CATEGORY_COLORS.park,
    lore: '紧邻松园生活区的标准红塑跑道与成片露天球场，晨跑、球赛与体测活动常年活力满满。',
  },
  {
    id: 'huxi-swim',
    name: '第一游泳池',
    landmark: 'swimPool',
    group: '运动场地',
    category: 'water',
    spineColor: HUXI_CATEGORY_COLORS.water,
    lore: '晴蓝双泳道露天泳池掩映于松园南侧，是夏日水上课程、游泳达标赛与趣味竞速的主场。',
  },
  {
    id: 'huxi-sw-track',
    name: '西南运动场',
    landmark: 'swTrack',
    group: '运动场地',
    category: 'park',
    spineColor: HUXI_CATEGORY_COLORS.park,
    lore: '校区西南角的开阔标准运动场与十五片球场矩阵，承接大型趣味运动会、足篮联赛与夜跑打卡。',
  },
  {
    id: 'huxi-second-tennis',
    name: '第二网球场',
    landmark: 'secondTennis',
    group: '运动场地',
    category: 'park',
    spineColor: HUXI_CATEGORY_COLORS.park,
    lore: '临近虎溪河畔的哑光暖白双贝壳弧形穹顶球馆，风雨无阻地承载网球教学、社团约球与校际对抗。',
  },
  {
    id: 'huxi-songyuan',
    name: '松园生活区',
    landmark: 'songyuan',
    group: '生活园区',
    category: 'brick',
    spineColor: HUXI_CATEGORY_COLORS.brick,
    lore: '砖红与暖灰双坡瓦顶配白色老虎窗的西北学生社区，涵盖松园一至七栋及第二食堂，日常摆点与社群活动汇聚。',
  },
  {
    id: 'huxi-zhuyuan',
    name: '竹园生活区',
    landmark: 'zhuyuan',
    group: '生活园区',
    category: 'brick',
    spineColor: HUXI_CATEGORY_COLORS.brick,
    lore: '深灰褐退台坡顶院落群，串联竹园一至六栋与第一食堂，书院沙龙、志愿服务与校园市集常驻于此。',
  },
  {
    id: 'huxi-meiyuan',
    name: '梅园生活区',
    landmark: 'meiyuan',
    group: '生活园区',
    category: 'brick',
    spineColor: HUXI_CATEGORY_COLORS.brick,
    lore: '暗红砖坡顶与洁白端墙相映的北翼社区，紧邻梅园球场与综合楼，承载丰富的舍区文化与团学活动。',
  },
  {
    id: 'huxi-lanyuan',
    name: '兰园生活区',
    landmark: 'lanyuan',
    group: '生活园区',
    category: 'brick',
    spineColor: HUXI_CATEGORY_COLORS.brick,
    lore: '沿虎溪河畔以四十五度棋盘排布的暖褐红坡顶组团，覆盖兰园一至八栋与第三食堂，兼具河景与烟火气。',
  },
  {
    id: 'huxi-heyuan',
    name: '荷园生活区',
    landmark: 'heyuan',
    group: '生活园区',
    category: 'brick',
    spineColor: HUXI_CATEGORY_COLORS.brick,
    lore: '位于西南滨河片区的第四期学生公寓与菊园社区，玫红坡顶围合绿意庭院，毗邻工科实验组团与西南运动场。',
  },
  {
    id: 'huxi-east-gate',
    name: '东大门',
    landmark: 'eastGate',
    group: '户外与集合点',
    category: 'brick',
    spineColor: HUXI_CATEGORY_COLORS.brick,
    lore: '南翼的「重慶大學」红字透过镂空石屏，英文校名立在水池边。车道另一侧，斜挑檐下的木格墙刻着「研究学术，造就人才；佑启乡邦，振导社会」。',
  },
  {
    id: 'huxi-north-gate',
    name: '北大门',
    landmark: 'northGate',
    group: '户外与集合点',
    category: 'brick',
    spineColor: HUXI_CATEGORY_COLORS.brick,
    lore: '从大学城南路望向大北门，东翼石塔的玻璃转角映着天光，中央门洞上开有三扇天窗，西翼收进一面校训墙。往西走，商业街两栋楼之间的薄荷绿连廊便是小北门。',
  },
  {
    id: 'huxi-west-gate',
    name: '西大门',
    landmark: 'westGate',
    group: '户外与集合点',
    category: 'brick',
    spineColor: HUXI_CATEGORY_COLORS.brick,
    lore: '松园旁的西一门以粗面条石托起暗红校名，旁署「林森」。沿西界向南，西二门的灰墙覆着深色瓦脊；再过运动场，西三门只留低矮的平顶砖岗亭。',
  },
  {
    id: 'huxi-yun-lake',
    name: '云湖周边',
    landmark: 'lake',
    group: '户外与集合点',
    category: 'water',
    spineColor: HUXI_CATEGORY_COLORS.water,
    lore: '虎溪中轴上的开阔水镜，天鹅悠游于图书馆与教学楼倒影之间，最具诗意的集合点。',
  },
  {
    id: 'huxi-jin-lake',
    name: '缙湖周边',
    landmark: 'jinLake',
    group: '户外与集合点',
    category: 'water',
    spineColor: HUXI_CATEGORY_COLORS.water,
    lore: '蜿蜒于西侧园林旁的静谧水岸，临水步径与木椅收藏着校园的微风与慢时光。',
  },
  {
    id: 'huxi-fountain',
    name: '圆形广场',
    landmark: 'fountain',
    group: '户外与集合点',
    category: 'water',
    spineColor: HUXI_CATEGORY_COLORS.water,
    lore: '云湖西畔的同心圆喷泉节点，开阔石阶常作为游园打卡与户外路演的中心舞台。',
  },
  {
    id: 'huxi-garden',
    name: '校园园林',
    landmark: 'garden',
    group: '户外与集合点',
    category: 'park',
    spineColor: HUXI_CATEGORY_COLORS.park,
    lore: '西侧成片的缓坡草坪与曲折花境步道，四季花木交错，宜于户外写生与自然探索。',
  },
])

export const VENUE_TO_LANDMARK: Record<string, string> = Object.freeze(
  Object.fromEntries(HUXI_MAPPED_VENUES.map((v) => [v.id, v.landmark])),
)

export const LANDMARK_TO_VENUE: Record<string, string> = Object.freeze(
  Object.fromEntries(HUXI_MAPPED_VENUES.map((v) => [v.landmark, v.id])),
)

const venueById = new Map<string, HuxiVenueMeta>(
  HUXI_MAPPED_VENUES.map((v) => [v.id, v]),
)

const venueByLandmark = new Map<string, HuxiVenueMeta>(
  HUXI_MAPPED_VENUES.map((v) => [v.landmark, v]),
)

export function getVenueMeta(venueId?: string | null): HuxiVenueMeta | null {
  if (!venueId) return null
  return venueById.get(venueId) ?? venueByLandmark.get(venueId) ?? null
}

export function getLandmarkSpineColor(
  venueIdOrLandmark?: string | null,
): string {
  if (!venueIdOrLandmark) return HUXI_FALLBACK_SPINE_COLOR
  const meta =
    venueById.get(venueIdOrLandmark) ??
    venueByLandmark.get(venueIdOrLandmark)
  return meta ? meta.spineColor : HUXI_FALLBACK_SPINE_COLOR
}
