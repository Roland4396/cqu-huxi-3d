import type { CampusView } from './huxi-campus'

export const campusGuide: Partial<
  Record<CampusView, { caption: string; source: string }>
> = {
  eastGate: {
    caption: '东大门 · 长门架与校名水景',
    source: 'https://www.cqu.edu.cn/zjzd/gyzd/jz_db/5.htm',
  },
  courts: {
    caption: '梅园球场 · 多种运动空间',
    source: 'https://www.cqu.edu.cn/info/2991/1691.htm',
  },
  studentCenter: {
    caption: '学生活动中心 · 剧场与交流',
    source: 'https://www.cqu.edu.cn/info/2991/1901.htm',
  },
  garden: {
    caption: '校园园林 · 林间步道与花境',
    source: 'https://huxi.cqu.edu.cn/zjhx/xyhj.htm',
  },
}
