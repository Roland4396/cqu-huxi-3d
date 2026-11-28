import {
  asWorld,
  perimeterPixels,
  lakePixels,
  jinLakePixels,
  huxiRiverPixels,
  parkPixels,
} from './huxi-layout'

export const huxiPerimeter = asWorld(perimeterPixels)
export const huxiLake = asWorld(lakePixels)
export const huxiJinLake = asWorld(jinLakePixels)
export const huxiRiver = asWorld(huxiRiverPixels)
export const huxiParks = parkPixels.map((p) => asWorld(p))

