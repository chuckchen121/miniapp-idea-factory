<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { STEPS, arrivalGap, shotClears, summary } from '../utils/gapTap.ts'

const gap = ref(0)
const hits = ref(0)
const shots = ref(0)
const flying = ref(false)
const last = ref('')
let timer = 0

const cells = computed(() =>
  Array.from({ length: STEPS }, (_, index) => {
    const angle = (index / STEPS) * Math.PI * 2 - Math.PI / 2
    return {
      index,
      open: index === gap.value,
      x: 50 + Math.cos(angle) * 34,
      y: 50 + Math.sin(angle) * 34,
    }
  }),
)

const finished = computed(() => shots.value >= 3)

function tick() {
  if (flying.value || finished.value) return
  gap.value = (gap.value + 1) % STEPS
}

function shoot() {
  if (flying.value || finished.value) return
  flying.value = true
  const now = gap.value
  window.setTimeout(() => {
    gap.value = (now + 1) % STEPS
  }, 180)
  window.setTimeout(() => {
    const hit = shotClears(now)
    gap.value = arrivalGap(now)
    if (hit) hits.value += 1
    shots.value += 1
    last.value = hit ? '穿过了' : '被挡住'
    flying.value = false
  }, 420)
}

function again() {
  hits.value = 0
  shots.value = 0
  last.value = ''
  flying.value = false
  gap.value = 0
}

onMounted(() => {
  timer = window.setInterval(tick, 700)
})

onBeforeUnmount(() => window.clearInterval(timer))
</script>

<template>
  <div class="page">
    <header>
      <p class="eyebrow">TOP3 · 休闲</p>
      <h1>只等这一缝</h1>
      <p class="sub">不能选方向。球永远冲着顶上那一格，出手后缝还会再走两格。</p>
    </header>

    <div class="yard" :class="{ flying }">
      <span
        v-for="cell in cells"
        :key="cell.index"
        class="cell"
        :class="{ open: cell.open, pocket: cell.index === 0 }"
        :style="{ left: `${cell.x}%`, top: `${cell.y}%` }"
      />
      <span class="ball" />
    </div>

    <p class="live">{{ last || '缝在转，球还在脚下' }}</p>
    <p class="score">{{ summary(hits, shots) }}</p>
    <button v-if="!finished" type="button" :disabled="flying" @click="shoot">送出</button>
    <button v-else type="button" @click="again">再来一局</button>
  </div>
</template>

<style scoped>
.page {
  max-width: 520px;
  margin: 0 auto;
  padding: 22px 16px 48px;
  color: #1f2a1c;
}

.eyebrow {
  margin: 0;
  color: #3f6212;
  font-size: 13px;
  font-weight: 700;
}

h1 {
  margin: 4px 0 0;
  font-size: 32px;
}

.sub,
.live,
.score {
  line-height: 1.5;
  color: #3f4a38;
}

.yard {
  position: relative;
  width: min(100%, 320px);
  aspect-ratio: 1;
  margin: 12px auto;
  border-radius: 24px;
  background:
    radial-gradient(circle at 50% 50%, transparent 0 46%, rgba(63, 98, 18, 0.08) 47% 100%),
    #f3f7ef;
  border: 1px solid #d5e3cc;
}

.cell {
  position: absolute;
  width: 18px;
  height: 18px;
  margin: -9px 0 0 -9px;
  border-radius: 6px;
  background: #3f6212;
}

.cell.open {
  background: transparent;
  box-shadow: inset 0 0 0 2px #ca8a04;
}

.cell.pocket.open {
  box-shadow: inset 0 0 0 2px #b45309;
}

.ball {
  position: absolute;
  left: 50%;
  top: 78%;
  width: 16px;
  height: 16px;
  margin-left: -8px;
  border-radius: 50%;
  background: #b45309;
  transition: top 0.4s linear;
}

.flying .ball {
  top: 18%;
}

button {
  font: inherit;
  font-weight: 700;
  border: 0;
  border-radius: 999px;
  padding: 12px 22px;
  background: #3f6212;
  color: #f7fee7;
}

button:disabled {
  opacity: 0.5;
}
</style>
