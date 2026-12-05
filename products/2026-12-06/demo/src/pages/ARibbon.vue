<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  crossWrapCm,
  faceLabel,
  findSlantDeg,
  formatCm,
  netFaces,
  netLine,
  netSize,
  runPreset,
  type RibbonKind,
} from '../utils/ribbon.ts'

const length = ref('30')
const width = ref('20')
const height = ref('12')
const kind = ref<RibbonKind>('narrow')
const deg = ref(16)
const seekNote = ref('')

const parsed = computed(() => {
  const L = Number(length.value)
  const W = Number(width.value)
  const H = Number(height.value)
  if (!Number.isFinite(L) || !Number.isFinite(W) || !Number.isFinite(H)) {
    return { error: '请填数字' as const }
  }
  return { L, W, H }
})

const trace = computed(() => {
  if ('error' in parsed.value) return null
  const { L, W, H } = parsed.value
  return runPreset(kind.value, L, W, H, deg.value)
})

const box = computed(() => ('error' in parsed.value ? null : parsed.value))
const size = computed(() => (box.value ? netSize(box.value.L, box.value.W, box.value.H) : null))
const faces = computed(() => (box.value ? netFaces(box.value.L, box.value.W, box.value.H) : []))
const lines = computed(() =>
  box.value && trace.value
    ? trace.value.segments.map((seg) => netLine(seg, box.value!.L, box.value!.W, box.value!.H))
    : [],
)
const orderText = computed(() =>
  trace.value && trace.value.order.length ? trace.value.order.map((face) => faceLabel(face)).join(' → ') : '',
)
const crossText = computed(() => (box.value ? formatCm(crossWrapCm(box.value.L, box.value.W, box.value.H)) : ''))

const kinds: { id: RibbonKind; label: string }[] = [
  { id: 'narrow', label: '窄圈' },
  { id: 'long', label: '长圈' },
  { id: 'belt', label: '腰圈' },
  { id: 'slant', label: '斜圈' },
]

function useFoundAngle() {
  if (!box.value) return
  kind.value = 'slant'
  const found = findSlantDeg(box.value.L, box.value.W, box.value.H)
  if (found == null) {
    seekNote.value = '从正面中心出发，按 1° 扫描没有不撞角的斜圈。窄圈和长圈仍然闭合。'
    return
  }
  deg.value = found
  seekNote.value = `找到 ${found}°，这一圈闭合。`
}
</script>

<template>
  <div class="page">
    <header>
      <p class="eyebrow">TOP1 · 创意工具</p>
      <h1>盒面这一圈</h1>
      <p class="sub">一条拉直的闭合线绕过盒面。十字两圈的总长只作对照，不画成这一条。</p>
    </header>

    <form class="dims" @submit.prevent>
      <label>长<input v-model="length" inputmode="decimal" aria-label="长厘米" /></label>
      <label>宽<input v-model="width" inputmode="decimal" aria-label="宽厘米" /></label>
      <label>高<input v-model="height" inputmode="decimal" aria-label="高厘米" /></label>
    </form>

    <div class="kinds" role="tablist" aria-label="圈的种类">
      <button
        v-for="item in kinds"
        :key="item.id"
        type="button"
        :class="{ on: kind === item.id }"
        @click="kind = item.id"
      >
        {{ item.label }}
      </button>
    </div>

    <label v-if="kind === 'slant'" class="angle">
      斜圈角度 {{ deg }}°
      <input v-model.number="deg" type="range" min="8" max="172" step="1" />
      <button type="button" class="seek" @click="useFoundAngle">找一条能闭合的</button>
      <span v-if="seekNote" class="seek-note">{{ seekNote }}</span>
    </label>

    <p v-if="'error' in parsed" class="bad">{{ parsed.error }}</p>
    <section v-else-if="trace" class="result" :class="{ ok: trace.closed, bad: !trace.closed }">
      <p class="status">{{ trace.note }}</p>
      <p class="len">
        <strong>{{ trace.closed ? formatCm(trace.lengthCm) : '—' }}</strong>
        <span>厘米，这一圈</span>
      </p>
      <p v-if="orderText" class="order">经过 {{ orderText }}</p>
      <p class="cross">十字两圈对照 {{ crossText }} 厘米（窄圈加长圈，含四个竖棱）。腰圈不在这个数里。</p>
    </section>

    <svg
      v-if="size && trace && trace.segments.length"
      class="net"
      :viewBox="`-2 -2 ${size.width + 4} ${size.height + 4}`"
      role="img"
      aria-label="礼盒展开图上的这一圈"
    >
      <rect
        v-for="face in faces"
        :key="face.face"
        :x="face.x"
        :y="face.y"
        :width="face.w"
        :height="face.h"
        class="face"
      />
      <text
        v-for="face in faces"
        :key="`${face.face}-label`"
        :x="face.x + face.w / 2"
        :y="face.y + face.h / 2"
        class="face-name"
      >
        {{ faceLabel(face.face) }}
      </text>
      <line
        v-for="(line, index) in lines"
        :key="index"
        :x1="line.a.x"
        :y1="line.a.y"
        :x2="line.b.x"
        :y2="line.b.y"
        class="ribbon"
      />
    </svg>
    <p class="hint">展开图把背面放在右侧。线跨到背面时会断开，长度仍按盒面累加。</p>
  </div>
</template>

<style scoped>
.page {
  max-width: 640px;
  margin: 0 auto;
  padding: 22px 16px 40px;
  color: #2a2118;
}

.eyebrow {
  margin: 0;
  color: #9a3412;
  font-size: 13px;
  font-weight: 700;
}

h1 {
  margin: 4px 0 0;
  font-size: 32px;
}

.sub,
.hint,
.cross,
.order {
  color: #5c4d40;
  line-height: 1.55;
}

.dims {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

label {
  display: grid;
  gap: 4px;
  min-width: 0;
  font-size: 13px;
  font-weight: 700;
}

input[type='range'] {
  width: 100%;
}

.dims input {
  width: 100%;
  min-width: 0;
  font: inherit;
  font-size: 18px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid #e7d7c3;
  background: #fffaf3;
  color: inherit;
}

.kinds {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 12px 0;
}

button {
  font: inherit;
  border: 0;
  border-radius: 999px;
  padding: 8px 14px;
  background: #efe4d4;
  color: #2a2118;
  font-weight: 700;
}

button.on {
  background: #9a3412;
  color: #fffaf3;
}

.angle {
  margin-bottom: 8px;
}

.seek {
  margin-top: 8px;
}

.seek-note {
  font-weight: 650;
  color: #5c4d40;
}

.result {
  background: #fffaf3;
  border-radius: 16px;
  padding: 14px 16px;
  border: 1px solid #e7d7c3;
}

.result.ok {
  border-color: #3f6212;
}

.result.bad,
.bad {
  color: #9f1239;
}

.status {
  margin: 0;
  font-weight: 700;
}

.len {
  margin: 8px 0 0;
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.len strong {
  font-size: 40px;
  line-height: 1;
  color: #2a2118;
}

.net {
  width: 100%;
  margin-top: 14px;
  background: #fffaf3;
  border-radius: 16px;
}

.face {
  fill: #f6ecdf;
  stroke: #c4b09a;
  stroke-width: 0.4;
}

.face-name {
  font-size: 3.2px;
  text-anchor: middle;
  dominant-baseline: middle;
  fill: #8a7562;
}

.ribbon {
  stroke: #9a3412;
  stroke-width: 1.1;
  stroke-linecap: round;
}
</style>
