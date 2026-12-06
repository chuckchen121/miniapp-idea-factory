<script setup lang="ts">
import { computed, ref } from 'vue'
import { nameShot, planarDistance } from '../utils/shotName.ts'

const CENTER = 150
const M_PER_PX = 0.07

const xM = ref(0)
const yM = ref(3)
const heightM = ref(1.6)
const stageEl = ref<HTMLElement | null>(null)

const distanceM = computed(() => planarDistance(xM.value, yM.value))
const named = computed(() => nameShot(distanceM.value, heightM.value))

const cameraStyle = computed(() => ({
  left: `${CENTER + xM.value / M_PER_PX}px`,
  top: `${CENTER - yM.value / M_PER_PX}px`,
}))

const figureScale = computed(() => {
  const distance = Math.max(distanceM.value, 0.4)
  return Math.min(2.4, Math.max(0.28, 1.6 / distance))
})

const gloss: Record<string, string> = {
  靠近: '人在画面里很大',
  压人: '镜头从下往上，人显得压过来',
  显小: '镜头从上往下，人显得小',
  拉开: '人离得远，场面被拉开',
}

function placeFromPointer(event: PointerEvent) {
  const rect = stageEl.value?.getBoundingClientRect()
  if (!rect) return
  const px = event.clientX - rect.left
  const py = event.clientY - rect.top
  xM.value = (px - CENTER) * M_PER_PX
  yM.value = (CENTER - py) * M_PER_PX
}

function onPointerDown(event: PointerEvent) {
  stageEl.value?.setPointerCapture(event.pointerId)
  placeFromPointer(event)
}

function onPointerMove(event: PointerEvent) {
  if (event.buttons === 0 && event.pointerType === 'mouse') return
  if (!stageEl.value?.hasPointerCapture(event.pointerId) && event.pointerType === 'mouse') return
  placeFromPointer(event)
}

function nudge(scale: number) {
  const distance = planarDistance(xM.value, yM.value) || 0.01
  const next = Math.max(0.15, distance * scale)
  xM.value = (xM.value / distance) * next
  yM.value = (yM.value / distance) * next
}

function reset() {
  xM.value = 0
  yM.value = 3
  heightM.value = 1.6
}
</script>

<template>
  <div class="page">
    <header class="head">
      <p class="kicker">TOP1 · 拖机位命名</p>
      <h1>拖一下，看它叫什么景</h1>
      <p>俯视简笔人。拖相机改远近，滑高度改俯仰。旁边只留一个意图词。</p>
    </header>

    <div class="layout">
      <div
        ref="stageEl"
        class="stage"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
      >
        <div class="figure" aria-hidden="true">
          <span class="head-dot" />
          <span class="body" />
        </div>
        <div class="camera" :style="cameraStyle" aria-hidden="true">机</div>
      </div>

      <section class="readout" aria-live="polite">
        <p v-if="named.ok" class="label">{{ named.label }}</p>
        <p v-else class="label warn">{{ named.reason }}</p>
        <p v-if="named.ok" class="intent">{{ named.intent }} · {{ gloss[named.intent] }}</p>
        <p v-else class="intent">这一下不算一个景别。</p>
        <dl>
          <div>
            <dt>水平距离</dt>
            <dd>{{ distanceM.toFixed(1) }} 米</dd>
          </div>
          <div>
            <dt>镜头高度</dt>
            <dd>{{ heightM.toFixed(1) }} 米</dd>
          </div>
        </dl>
        <label class="slider">
          高度
          <input v-model.number="heightM" type="range" min="0.2" max="3.2" step="0.1" />
        </label>
        <div class="frame" aria-hidden="true">
          <span class="person" :style="{ transform: `scale(${figureScale})` }" />
        </div>
        <div class="actions">
          <button type="button" @click="nudge(0.72)">再近一点</button>
          <button type="button" @click="nudge(1.45)">再远一点</button>
          <button type="button" @click="heightM = Math.min(3.2, heightM + 0.3)">升高</button>
          <button type="button" @click="heightM = Math.max(0.2, heightM - 0.3)">降低</button>
          <button type="button" class="ghost" @click="reset">复位</button>
        </div>
      </section>
    </div>
    <p class="note">名字按距离和高度算，不是某一部电影的分镜表，也没有 158 条技法。</p>
  </div>
</template>

<style scoped>
.page {
  max-width: 920px;
  margin: 0 auto;
  padding: 22px 16px 40px;
  color: #142033;
}

.kicker {
  margin: 0 0 6px;
  color: #1d4e89;
  font-size: 13px;
  font-weight: 700;
}

h1 {
  margin: 0;
  font-size: 30px;
  line-height: 1.15;
}

.head p {
  margin: 8px 0 0;
  color: #3e4c63;
  line-height: 1.55;
}

.layout {
  margin-top: 18px;
  display: grid;
  grid-template-columns: minmax(0, 300px) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.stage {
  position: relative;
  width: 300px;
  height: 300px;
  max-width: 100%;
  border-radius: 18px;
  background:
    linear-gradient(#d7e3f2 1px, transparent 1px),
    linear-gradient(90deg, #d7e3f2 1px, transparent 1px),
    #f4f8fc;
  background-size: 30px 30px;
  border: 1px solid #c5d4e6;
  touch-action: none;
  user-select: none;
}

.figure {
  position: absolute;
  left: 150px;
  top: 150px;
  width: 18px;
  height: 36px;
  transform: translate(-50%, -50%);
}

.head-dot {
  display: block;
  width: 14px;
  height: 14px;
  margin: 0 auto;
  border-radius: 50%;
  background: #142033;
}

.body {
  display: block;
  width: 4px;
  height: 20px;
  margin: 2px auto 0;
  background: #142033;
  border-radius: 2px;
}

.camera {
  position: absolute;
  width: 36px;
  height: 36px;
  margin: -18px 0 0 -18px;
  border-radius: 10px;
  background: #1d4e89;
  color: #f8fafc;
  display: grid;
  place-items: center;
  font-size: 13px;
  font-weight: 700;
  box-shadow: 0 6px 16px rgba(29, 78, 137, 0.28);
}

.readout {
  background: #f8fafc;
  border: 1px solid rgba(20, 32, 51, 0.08);
  border-radius: 18px;
  padding: 16px;
}

.label {
  margin: 0;
  font-size: 36px;
  line-height: 1.1;
  font-weight: 750;
}

.label.warn {
  color: #9a3412;
  font-size: 28px;
}

.intent {
  margin: 8px 0 0;
  color: #1d4e89;
  font-weight: 650;
}

dl {
  margin: 14px 0 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

dl div {
  background: #e8eef6;
  border-radius: 12px;
  padding: 8px 10px;
}

dt {
  color: #5c6b7e;
  font-size: 12px;
}

dd {
  margin: 2px 0 0;
  font-weight: 700;
}

.slider {
  display: grid;
  gap: 6px;
  margin-top: 12px;
  font-size: 13px;
  font-weight: 650;
}

.frame {
  margin-top: 12px;
  height: 92px;
  border-radius: 12px;
  background: #101820;
  display: grid;
  place-items: center;
  overflow: hidden;
}

.person {
  width: 18px;
  height: 42px;
  border-radius: 9px 9px 4px 4px;
  background: #f4efe4;
  transform-origin: center bottom;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

button {
  border: 0;
  border-radius: 999px;
  padding: 8px 12px;
  background: #1d4e89;
  color: #f8fafc;
  font-weight: 700;
}

button.ghost {
  background: #e4eaf2;
  color: #142033;
}

.note {
  margin: 14px 0 0;
  color: #5c6b7e;
  font-size: 13px;
  line-height: 1.5;
}

@media (max-width: 720px) {
  .layout {
    grid-template-columns: 1fr;
  }

  .stage {
    margin: 0 auto;
  }

  h1 {
    font-size: 26px;
  }

  .label {
    font-size: 30px;
  }
}
</style>
