<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  ROW_LABELS,
  STEPS,
  DrumLoop,
  anyOn,
  clearUnlocked,
  cloneGrid,
  emptyGrid,
  regenerate,
  unlockedTargets,
  type DrumCell,
  type GrooveStyle,
} from '../utils/rhythmGrid'

const STORAGE_KEY = 'mif-20261204-drum'

const grid = ref<DrumCell[][]>(emptyGrid())
const style = ref<GrooveStyle>('straight')
const onlyHat = ref(false)
const lockMode = ref(false)
const bpm = ref(96)
const playing = ref(false)
const playhead = ref(0)
const message = ref('先生成一小节，再把想留下的格子锁住。')
const messageTone = ref<'ok' | 'bad' | ''>('')
let loop: DrumLoop | null = null
let audio: AudioContext | null = null
let raf = 0

const canPlay = computed(() => anyOn(grid.value))

function setMessage(text: string, tone: 'ok' | 'bad' | '') {
  message.value = text
  messageTone.value = tone
}

function persist() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ grid: grid.value, style: style.value, onlyHat: onlyHat.value, bpm: bpm.value }),
  )
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return false
    const data = JSON.parse(raw) as {
      grid?: DrumCell[][]
      style?: GrooveStyle
      onlyHat?: boolean
      bpm?: number
    }
    if (!Array.isArray(data.grid) || data.grid.length !== 3) return false
    grid.value = data.grid.map((row) =>
      row.slice(0, STEPS).map((cell) => ({ on: Boolean(cell.on), locked: Boolean(cell.locked) })),
    )
    if (grid.value.some((row) => row.length !== STEPS)) return false
    style.value = data.style ?? 'straight'
    onlyHat.value = Boolean(data.onlyHat)
    bpm.value = Number(data.bpm) || 96
    return true
  } catch {
    return false
  }
}

function ensureAudio() {
  if (!audio) audio = new AudioContext()
  if (!loop) {
    loop = new DrumLoop(audio, () => ({ grid: grid.value, bpm: bpm.value }))
  }
  return audio
}

function paintHead() {
  if (!loop || !audio || !playing.value) return
  playhead.value = loop.visibleStep(audio.currentTime)
  raf = requestAnimationFrame(paintHead)
}

function stop() {
  loop?.stop()
  playing.value = false
  if (raf) cancelAnimationFrame(raf)
  raf = 0
}

function togglePlay() {
  if (!canPlay.value) {
    setMessage('格子是空的。先生成，或点亮至少一格。', 'bad')
    return
  }
  if (playing.value) {
    stop()
    setMessage('已停。', 'ok')
    return
  }
  const ctx = ensureAudio()
  loop?.start()
  playing.value = true
  paintHead()
  if (ctx.state === 'suspended') void ctx.resume()
  setMessage('正在循环这一小节。', 'ok')
}

function reroll() {
  const count = unlockedTargets(grid.value, onlyHat.value)
  if (count === 0) {
    setMessage(onlyHat.value ? '踩镲全锁住了，没有格子可重掷。' : '全部锁住了，没有格子可重掷。', 'bad')
    return
  }
  const next = cloneGrid(grid.value)
  regenerate(next, style.value, onlyHat.value)
  grid.value = next
  setMessage(onlyHat.value ? '只重掷了没锁的踩镲。' : '没锁的格子已换过，锁住的还在。', 'ok')
  persist()
}

function wipe() {
  const next = cloneGrid(grid.value)
  clearUnlocked(next)
  grid.value = next
  if (!anyOn(next)) stop()
  setMessage('没锁的格子已清空。', 'ok')
  persist()
}

function tap(row: number, step: number) {
  const next = cloneGrid(grid.value)
  const cell = next[row][step]
  if (lockMode.value) cell.locked = !cell.locked
  else cell.on = !cell.on
  grid.value = next
  if (!anyOn(next) && playing.value) stop()
  persist()
}

watch(bpm, () => persist())

onMounted(() => {
  if (!load()) reroll()
})

onUnmounted(() => {
  stop()
  void audio?.close()
})
</script>

<template>
  <section class="drum">
    <header>
      <p class="kicker">TOP3 · 锁格再生鼓</p>
      <h1>留下喜欢的格，重掷其余</h1>
      <p>一小节、三件鼓。锁住的是单个格子，不是整条轨道，也没有曲库和会员。</p>
    </header>

    <div class="controls">
      <label>
        样式
        <select v-model="style">
          <option value="straight">直拍</option>
          <option value="backbeat">后半拍</option>
          <option value="sparse">留白</option>
        </select>
      </label>
      <label>
        BPM {{ bpm }}
        <input v-model.number="bpm" type="range" min="70" max="160" step="1" />
      </label>
      <label class="check"><input v-model="onlyHat" type="checkbox" /> 只重掷踩镲</label>
      <label class="check"><input v-model="lockMode" type="checkbox" /> 点按改为锁定</label>
    </div>

    <div class="grid" role="grid" aria-label="十六格鼓点">
      <div class="beat-row" aria-hidden="true">
        <span></span>
        <span v-for="step in STEPS" :key="`b${step}`" :class="{ now: playing && playhead === step - 1, down: (step - 1) % 4 === 0 }">
          {{ (step - 1) % 4 === 0 ? step : '·' }}
        </span>
      </div>
      <div v-for="(row, rowIndex) in grid" :key="ROW_LABELS[rowIndex]" class="voice" role="row">
        <span class="label">{{ ROW_LABELS[rowIndex] }}</span>
        <button
          v-for="(cell, step) in row"
          :key="step"
          type="button"
          role="gridcell"
          class="cell"
          :class="{ on: cell.on, locked: cell.locked, now: playing && playhead === step }"
          :aria-pressed="cell.on"
          :aria-label="`${ROW_LABELS[rowIndex]} 第 ${step + 1} 格${cell.locked ? ' 已锁' : ''}`"
          @click="tap(rowIndex, step)"
        >
          <i v-if="cell.locked" />
        </button>
      </div>
    </div>

    <p class="banner" :class="messageTone" role="status">{{ message }}</p>

    <div class="actions">
      <button type="button" @click="reroll">重掷未锁</button>
      <button type="button" class="play" :disabled="!canPlay && !playing" @click="togglePlay">
        {{ playing ? '停止' : '播放' }}
      </button>
      <button type="button" class="ghost" @click="wipe">清空未锁</button>
    </div>
    <p class="note">声音在浏览器里合成，不上传。微信里能不能同样发声还没在开发者工具里核对。不要把它做成又一个会员节拍器。</p>
  </section>
</template>

<style scoped>
.drum {
  max-width: 760px;
  margin: 0 auto;
  padding: 18px 14px 48px;
}

.kicker { margin: 0 0 4px; color: #9a3412; font-size: 12px; font-weight: 700; }
h1 { margin: 0 0 6px; font-size: 1.55rem; letter-spacing: -0.03em; }
header p { margin: 0; color: #57534e; line-height: 1.6; }

.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 14px;
  margin: 14px 0;
  align-items: end;
}

.controls label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: #44403c; }
.check { flex-direction: row; align-items: center; }
select, input[type='range'] { accent-color: #9a3412; }
select { border: 1px solid #e7e0d4; border-radius: 8px; padding: 6px; background: #fffdf8; }

.grid { display: grid; gap: 6px; }
.beat-row, .voice { display: grid; grid-template-columns: 48px repeat(16, 1fr); gap: 4px; align-items: center; }
.beat-row span, .label { font-size: 11px; color: #78716c; text-align: center; }
.beat-row .down { color: #1c1917; font-weight: 700; }
.beat-row .now { color: #9a3412; }
.cell {
  aspect-ratio: 1;
  border-radius: 6px;
  border: 1px solid #e7e0d4;
  background: #fffdf8;
  padding: 0;
  position: relative;
}
.cell.on { background: #1c1917; border-color: #1c1917; }
.cell.locked i {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 0;
  height: 0;
  border-top: 7px solid #f59e0b;
  border-left: 7px solid transparent;
}
.cell.now { outline: 2px solid #9a3412; }
.voice:nth-child(2) .cell.on { background: #9a3412; border-color: #9a3412; }
.voice:nth-child(3) .cell.on { background: #1d4ed8; border-color: #1d4ed8; }
.voice:nth-child(4) .cell.on { background: #0f766e; border-color: #0f766e; }

.banner { min-height: 1.4em; font-size: 14px; }
.banner.bad { color: #9f1239; }
.banner.ok { color: #3f6212; }

.actions { display: flex; flex-wrap: wrap; gap: 8px; }
.actions button {
  border: none;
  border-radius: 999px;
  padding: 10px 14px;
  background: #1c1917;
  color: #fffaf3;
  font-weight: 700;
}
.actions .ghost { background: transparent; color: #1c1917; border: 1px solid #e7e0d4; }
.actions .play { background: #9a3412; }
.actions button:disabled { opacity: 0.45; }
.note { color: #57534e; font-size: 13px; line-height: 1.6; }

@media (max-width: 640px) {
  .beat-row, .voice { grid-template-columns: 36px repeat(16, 1fr); gap: 2px; }
  .label { font-size: 10px; }
}
</style>
