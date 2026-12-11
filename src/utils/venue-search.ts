// Landmark search for the atlas list. Matches the official name and everyday
// short names first, then the landmark key (`library`, by prefix), then the
// group and the card text (so 食堂 finds the dormitory areas with canteens).
import { HUXI_MAPPED_VENUES, type HuxiVenueMeta } from '@/components/visual/huxi-venues'

// Short names used on the plan, plus a few everyday ones.
const ALIASES: Record<string, readonly string[]> = {
  'huxi-teaching': ['一教', '教学楼'],
  'huxi-information': ['信息楼'],
  'huxi-first-lab': ['一实验'],
  'huxi-second-lab': ['二实验'],
  'huxi-student-center': ['学活', '大剧场', '剧场'],
  'huxi-art': ['艺术楼'],
  'huxi-science': ['LA', 'LB', 'LC', 'LD'],
  'huxi-engineering-lab': ['工科楼', '工科实验楼'],
  'huxi-energy': ['储能楼', '储能大楼'],
  'huxi-college-complex': ['学院楼'],
  'huxi-sports': ['体育馆'],
  'huxi-track': ['操场', '跑道'],
  'huxi-swim': ['泳池', '游泳池'],
  'huxi-songyuan': ['松园', '二食堂', '第二食堂'],
  'huxi-zhuyuan': ['竹园', '一食堂', '第一食堂'],
  'huxi-meiyuan': ['梅园'],
  'huxi-lanyuan': ['兰园', '三食堂', '第三食堂'],
  'huxi-heyuan': ['荷园', '菊园'],
  'huxi-east-gate': ['东门', '老校门', '复刻老校门'],
  'huxi-north-gate': ['北门', '大北门', '小北门', '北二门'],
  'huxi-west-gate': ['西门', '西一门', '西二门', '西三门'],
  'huxi-yun-lake': ['云湖'],
  'huxi-jin-lake': ['缙湖'],
  'huxi-fountain': ['喷泉', '广场'],
  'huxi-garden': ['园林', '草坪'],
}

const normalize = (text: string) => text.trim().toLowerCase().replace(/\s+/g, '')

const index = HUXI_MAPPED_VENUES.map((venue, order) => ({
  venue,
  order,
  names: [venue.name, ...(ALIASES[venue.id] ?? [])].map(normalize),
  key: normalize(venue.landmark),
  text: normalize(`${venue.group}${venue.lore}`),
}))

/** Matching landmarks, best first; all landmarks for an empty query. */
export function searchVenues(query: string): readonly HuxiVenueMeta[] {
  const q = normalize(query)
  if (!q) return HUXI_MAPPED_VENUES
  return index
    .map((entry) => {
      let score = 0
      if (entry.names.includes(q) || entry.key === q) score = 4
      else if (entry.names.some((name) => name.startsWith(q)) || entry.key.startsWith(q)) score = 3
      else if (entry.names.some((name) => name.includes(q))) score = 2
      else if (entry.text.includes(q)) score = 1
      return { ...entry, score }
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map((entry) => entry.venue)
}
