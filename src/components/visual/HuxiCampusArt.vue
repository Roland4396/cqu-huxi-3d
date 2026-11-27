<script setup lang="ts">
import { campusMood } from '@/utils/campus-mood'
import { HuxiDrawing } from './huxi-artwork'
</script>

<template>
  <svg
    class="campus-art"
    :class="{ 'campus-art--twilight': campusMood === 'twilight' }"
    :data-campus-mood="campusMood"
    viewBox="0 0 600 380"
    fill="none"
    aria-hidden="true"
  >
    <HuxiDrawing />
  </svg>
</template>

<style scoped>
.campus-art {
  --art-shadow: #7c705d;
  --art-shadow-opacity: .24;
  --art-base-fill: #24343b;
  --art-base-stroke: #e0b465;
  --art-ground-fill: #879970;
  --art-ground-stroke: #ddd4b6;
  --art-park-primary: #7a9860;
  --art-park-secondary: #94a86e;
  --art-path-stroke: #ddd4b6;
  --art-road-stroke: #5d6e6e;
  --art-lake-fill: #4e9491;
  --art-lake-stroke: #e2dac0;
  --art-track-fill: #5e8b62;
  --art-track-stroke: #c2694f;
  --art-court-fill: #4e8da6;
  --art-court-stroke: #f3eee0;
  --art-library-top: #df7554;
  --art-building-top: #eae4d1;
  --art-library-fins: #6e2419;
  --art-window-stroke: #3a6a70;
  --art-tree-shadow: #263c35;
  --art-tree-trunk: #7c6246;
  --art-canopy-0: #aebf84;
  --art-canopy-1: #729058;
  --art-canopy-2: #8ba56a;
  --art-historic-pillar: #e2dac0;
  --art-historic-cap: #9ea59d;
  --art-historic-accent: #b53d2c;
  --art-east-base: #ddd4b6;
  --art-east-pool: #3e7f83;
  --art-east-front: #e6e1cd;
  --art-east-stroke: #8f9a98;
  --art-east-top: #f3eee0;
  --art-east-grid: #4c6468;
  --art-east-label-fill: #f5e6c4;
  --art-east-label-stroke: #102229;
  --art-caption-fill: #4a4339;
  --art-block-library: #c2422e;
  --art-block-library-side: #8c2c1f;
  --art-block-brick: #b53d2c;
  --art-block-brick-side: #842b1e;
  --art-block-art: #c28562;
  --art-block-art-side: #855c44;
  --art-block-cream: #e6e1cd;
  --art-block-cream-side: #9aa4a2;
  --art-block-stone: #dfd8c1;
  --art-block-stone-side: #919c9a;
  --art-block-sports: #cdd6d6;
  --art-block-sports-side: #7c9296;
}

.campus-art--twilight {
  --art-shadow: #050e14;
  --art-shadow-opacity: .48;
  --art-base-fill: #142028;
  --art-ground-fill: #465b55;
  --art-ground-stroke: #8f9d95;
  --art-park-primary: #3b584d;
  --art-park-secondary: #4b6355;
  --art-path-stroke: #99a39f;
  --art-road-stroke: #35474f;
  --art-lake-fill: #1b4958;
  --art-lake-stroke: #9fa8a3;
  --art-track-fill: #3b5a49;
  --art-track-stroke: #9a533e;
  --art-court-fill: #2f657a;
  --art-court-stroke: #cfd8d4;
  --art-library-top: #bd5c42;
  --art-building-top: #b7c2c4;
  --art-library-fins: #531b13;
  --art-window-stroke: #e4a84e;
  --art-tree-shadow: #0d1a1b;
  --art-tree-trunk: #5e4c3a;
  --art-canopy-0: #647d64;
  --art-canopy-1: #466153;
  --art-canopy-2: #55705d;
  --art-historic-pillar: #b6bdb6;
  --art-historic-cap: #647580;
  --art-historic-accent: #c95642;
  --art-east-base: #99a39f;
  --art-east-pool: #1e5865;
  --art-east-front: #b5c0c4;
  --art-east-stroke: #647580;
  --art-east-top: #cfd8d6;
  --art-east-grid: #283d46;
  --art-caption-fill: #e7d6b0;
  --art-block-library: #a83c2b;
  --art-block-library-side: #6f2419;
  --art-block-brick: #9c3627;
  --art-block-brick-side: #682218;
  --art-block-art: #9d6c50;
  --art-block-art-side: #674736;
  --art-block-cream: #a6b3b7;
  --art-block-cream-side: #6b7b82;
  --art-block-stone: #9daab0;
  --art-block-stone-side: #63737a;
  --art-block-sports: #8ba2a8;
  --art-block-sports-side: #566d74;
}
</style>
