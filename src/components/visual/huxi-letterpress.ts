import * as THREE from 'three'
import { poolContours } from './huxi-wordmark'

// One mipmapped sheet for the whole maquette. Ink is printed into transparent
// gutters; no external font fetch, per-glyph mesh, or texture per inscription.
const kai = '"Kaiti TC","KaiTi","STKaiti","AR PL KaitiM Big5","AR PL KaitiM GB","Noto Serif CJK SC",serif'
const roman = '"DejaVu Sans",Arial,sans-serif'
const tiles = {
  library: [0, 0, 512, 128],
  eastName: [512, 0, 512, 128],
  lintel: [0, 256, 1536, 128],
  declaration: [0, 384, 1136, 244],
  motto: [0, 640, 780, 256],
  vertical: [1560, 0, 132, 560],
  westName: [1704, 0, 132, 560],
  signature: [1860, 0, 92, 220],
  seal: [1160, 384, 256, 256],
  notice: [1428, 648, 350, 210],
} as const
export type Stamp = keyof typeof tiles
export type GateLettering = (id: Stamp, x: number, y: number, z: number, w: number, h: number, yaw?: number) => void

function sheet() {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1024
  const c = canvas.getContext('2d')!
  function ink(id: Stamp, lines: string[], color: string, font: string, bold = false) {
    const [x, y, w, h] = tiles[id],
      line = (h - 10) / lines.length
    c.font = `${bold ? 'bold' : 'normal'} ${line * 0.92}px ${font}`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = color
    lines.forEach((s, i) => c.fillText(s, x + w / 2, y + 5 + (i + 0.52) * line, w - 10))
  }
  // An orthographic reflection can sample the exact cut metal outlines.
  const { shapes, width, height } = poolContours()
  c.save()
  c.translate(4, 252)
  c.scale(1528 / width, -120 / height)
  c.fillStyle = 'white'
  for (const shape of shapes) {
    c.beginPath()
    for (const path of [shape, ...shape.holes]) {
      path.getPoints().forEach(({ x, y }, i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
      c.closePath()
    }
    c.fill('evenodd')
  }
  c.restore()
  ink('library', ['重庆大学'], '#f3e2c5', kai, true)
  ink('eastName', ['重慶大學'], '#bd2724', kai, true)
  ink('vertical', [...'重慶大學'], '#bd2724', kai, true)
  ink('westName', [...'重慶大學'], '#9e1f1c', kai, true)
  ink('signature', [...'林森'], '#982c22', kai)
  ink('lintel', ['CHONGQING UNIVERSITY'], '#4a4d50', roman, true)
  ink('declaration', ['研究学术　造就人才', '佑启乡邦　振导社会'], '#dcba7e', kai)
  ink('motto', ['耐劳苦　尚俭朴', '勤学业　爱国家'], '#685d4e', kai)
  ink('notice', ['车辆通行', '西二门'], '#fff3dd', kai, true)

  // Miniature relief after the medallion in the CQU east elevation photo:
  // beaded rim, laurel, inverted triangular shield and the 1929 band.
  const [x, y, w] = tiles.seal
  c.save()
  c.translate(x + w / 2, y + w / 2)
  c.scale(1.16, 1.16)
  const metal = c.createLinearGradient(-64, -96, 85, 95)
  metal.addColorStop(0, '#bbb5a3')
  metal.addColorStop(0.44, '#f5edda')
  metal.addColorStop(1, '#9b978b')
  c.fillStyle = metal
  c.strokeStyle = '#514f49'
  c.lineWidth = 4
  c.beginPath()
  c.arc(0, 0, 101, 0, 2 * Math.PI)
  c.fill()
  c.stroke()
  c.beginPath()
  c.arc(0, 0, 96, 0, 2 * Math.PI)
  c.lineWidth = 1
  c.stroke()
  c.fillStyle = '#474640'
  c.font = 'bold 20px ' + kai
  c.fillText('重 慶 大 學', 0, -67)
  c.beginPath()
  c.moveTo(-52, -38)
  c.lineTo(52, -38)
  c.lineTo(0, 58)
  c.closePath()
  c.lineWidth = 4
  c.stroke()
  c.font = 'bold 15px ' + roman
  c.fillText('1 9 2 9', 0, -24)
  for (let i = 0; i < 7; i++) {
    const yy = -12 + i * 9,
      ww = (55 - yy) * 0.54
    c.fillRect(-ww, yy, 2 * ww, 3)
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 8; i++) {
      const a = 0.27 + i * 0.15
      c.beginPath()
      c.ellipse(s * 57 * Math.cos(a), -24 + 80 * Math.sin(a), 3, 7, s * a, 0, Math.PI * 2)
      c.fill()
    }
  const legend = 'CHONGQING UNIVERSITY'
  c.font = 'bold 11px ' + roman
  ;[...legend].forEach((ch, i) => {
    const a = (i / (legend.length - 1) - 0.5) * 2.63
    c.save()
    c.translate(85 * Math.sin(a), 85 * Math.cos(a))
    c.rotate(-a)
    c.fillText(ch, 0, 0)
    c.restore()
  })
  c.restore()
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function campusLetterpress() {
  const texture = sheet()
  type Batch = { positions: number[]; uv: number[]; indices: number[] }
  const batches = new Map<string, Batch>()
  const v = new THREE.Vector3()
  function stamp(
    id: Stamp,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw: number,
    placement: THREE.Matrix4,
    tag: string,
    bounds?: THREE.Box3,
  ) {
    const b = batches.get(tag) ?? { positions: [], uv: [], indices: [] }
    batches.set(tag, b)
    const [px, py, pw, ph] = tiles[id],
      n = b.positions.length / 3
    for (const [i, j] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const u = (i - 0.5) * w
      v.set(x + u * Math.cos(yaw), y + (j - 0.5) * h, z - u * Math.sin(yaw)).applyMatrix4(placement)
      b.positions.push(v.x, v.y, v.z)
      bounds?.expandByPoint(v)
      b.uv.push((px + i * pw) / 2048, 1 - (py + (1 - j) * ph) / 1024)
    }
    b.indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  function bake(root: THREE.Group, geos: Set<THREE.BufferGeometry>, mats: Set<THREE.Material>) {
    const entries: { tag: string; material: THREE.MeshBasicMaterial }[] = []
    for (const [tag, b] of batches) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.positions, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2))
      g.setIndex(b.indices)
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        toneMapped: false,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
      })
      const nameplate = new THREE.Mesh(g, material)
      nameplate.name = 'campus-letterpress'
      root.add(nameplate)
      geos.add(g)
      mats.add(material)
      entries.push({ tag, material })
    }
    batches.clear()
    return entries
  }
  return { texture, stamp, bake }
}
