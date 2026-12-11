<script setup lang="ts">
withDefaults(
  defineProps<{
    mood?: 'day' | 'twilight'
    cameraOffsetX?: number
  }>(),
  {
    mood: 'day',
    cameraOffsetX: 0,
  },
)
</script>

<template>
  <div
    :class="['huxi-loader', { 'is-twilight': mood === 'twilight' }]"
    :style="{ '--loader-offset-x': String(cameraOffsetX ?? 0) }"
    aria-hidden="true"
  >
    <div class="huxi-loader__inner">
      <span class="huxi-loader__seal">虎</span>
      <p class="huxi-loader__title">重庆大学 · 虎溪校区</p>
      <div class="huxi-loader__track">
        <div class="huxi-loader__bar" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.huxi-loader {
  --ld-mist: rgba(255, 252, 245, 0.42);
  --ld-ink: #4d463e;
  --ld-accent: #a63426;
  --ld-track: rgba(45, 56, 62, 0.14);

  position: absolute;
  inset: 0;
  z-index: 3;
  display: grid;
  place-items: center;
  padding: 24px 24px 56px;
  pointer-events: none;
  background: radial-gradient(
    ellipse 54% 48% at 52% 48%,
    var(--ld-mist) 0%,
    transparent 74%
  );
}

.huxi-loader.is-twilight {
  --ld-mist: rgba(18, 34, 48, 0.34);
  --ld-ink: #cfc7b8;
  --ld-accent: #f0c36d;
  --ld-track: rgba(240, 195, 109, 0.18);
}

.huxi-loader__inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 11px;
  opacity: 0;
  transform: translateX(calc(var(--loader-offset-x, 0) * -100%));
  transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
  animation: ld-appear 0.35s cubic-bezier(0.22, 1, 0.36, 1) 0.08s forwards;
}

.huxi-loader__seal {
  width: 36px;
  height: 36px;
  border-radius: 7px;
  display: grid;
  place-items: center;
  background: #a63426;
  color: #fcf9f2;
  font-family: 'Songti SC', 'Noto Serif CJK SC', serif;
  font-size: 18px;
  font-weight: 700;
  box-shadow:
    inset 0 1px 0 rgba(240, 195, 109, 0.38),
    0 8px 20px -8px rgba(25, 23, 21, 0.28);
}

.huxi-loader.is-twilight .huxi-loader__seal {
  box-shadow:
    inset 0 1px 0 rgba(240, 195, 109, 0.45),
    0 10px 24px -6px rgba(2, 8, 13, 0.6);
}

.huxi-loader__title {
  font-size: 12.5px;
  font-weight: 500;
  letter-spacing: 0.1em;
  color: var(--ld-ink);
  line-height: 1.3;
  white-space: nowrap;
}

.huxi-loader__track {
  position: relative;
  width: 120px;
  height: 2px;
  border-radius: 999px;
  overflow: hidden;
  background: var(--ld-track);
}

.huxi-loader__bar {
  position: absolute;
  inset: 0 auto 0 0;
  width: 42%;
  border-radius: 999px;
  background: var(--ld-accent);
  animation: ld-glide 1.15s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}

@keyframes ld-appear {
  to {
    opacity: 1;
  }
}

@keyframes ld-glide {
  0% {
    transform: translateX(-110%);
  }
  100% {
    transform: translateX(260%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .huxi-loader__inner {
    opacity: 1;
    transition: none;
    animation: none;
  }
  .huxi-loader__bar {
    width: 100%;
    opacity: 0.55;
    animation: none;
  }
}
</style>
