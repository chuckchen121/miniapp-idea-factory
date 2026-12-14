<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import {
  BARS_BEFORE_GUEST,
  OPENING,
  clampBpm,
  dropGuest,
  finishBar,
  keepGuest,
  randomizeTake,
  signature,
  type Take,
} from '../utils/tempoTake'

const take = ref<Take>({ ...OPENING, kick: [...OPENING.kick], hat: [...OPENING.hat] })
const previous = ref<Take | null>(null)
const bars = ref(0)
const notice = ref('先听。换一版不会改速度。')
const playing = ref(false)
const step = ref(0)
const pattern = computed(() => signature(take.value))

let ctx: AudioContext | null = null
let timer = 0
let nextTime = 0
let stepIndex = 0

function rng() {
  return Math.random()
}

function snapshot(source: Take): Take {
  return {
    bpm: source.bpm,
    kick: [...source.kick],
    hat: [...source.hat],
    guest: source.guest ? [...source.guest] : null,
    guestLocked: source.guestLocked,
  }
}

function reroll() {
  const result = randomizeTake(take.value, rng)
  if (!result.ok) {
    notice.value = result.reason
    return
  }
  previous.value = snapshot(take.value)
  take.value = result.take
  notice.value = '换了一版。速度没动。'
}

function undo() {
  if (!previous.value) {
    notice.value = '还没有可以退回的一版。'
    return
  }
  take.value = snapshot(previous.value)
  previous.value = null
  notice.value = '回到上一版。'
}

function advanceBar() {
  const result = finishBar(bars.value, take.value, rng)
  bars.value = result.barsIntoVisit
  take.value = result.take
  notice.value = result.arrived ? '第八圈，客人进来了。留下，还是丢掉？' : `这一圈走完，${bars.value}/${BARS_BEFORE_GUEST}。`
}

function keep() {
  if (!take.value.guest) {
    notice.value = '现在没有客人。'
    return
  }
  take.value = keepGuest(take.value)
  notice.value = '客人留下了。再换一版也不会把它清掉。'
}

function drop() {
  if (!take.value.guest) {
    notice.value = '现在没有客人。'
    return
  }
  take.value = dropGuest(take.value)
  notice.value = '客人丢掉了。'
}

function setBpm(delta: number) {
  const bpm = clampBpm(take.value.bpm + delta)
  if (bpm === take.value.bpm) {
    notice.value = bpm <= 128 ? '速度已经是 128。' : '速度已经是 148。'
    return
  }
  take.value = { ...take.value, bpm }
  notice.value = `速度改成 ${bpm}。换一版不会再改它。`
}

function playHit(kind: 'kick' | 'hat' | 'guest', time: number) {
  if (!ctx) return
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.connect(gain)
  gain.connect(ctx.destination)
  if (kind === 'kick') {
    osc.frequency.setValueAtTime(140, time)
    osc.frequency.exponentialRampToValueAtTime(48, time + 0.12)
    gain.gain.setValueAtTime(0.7, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18)
  } else if (kind === 'hat') {
    osc.type = 'square'
    osc.frequency.setValueAtTime(2200, time)
    gain.gain.setValueAtTime(0.12, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05)
  } else {
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(440, time)
    gain.gain.setValueAtTime(0.25, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.1)
  }
  osc.start(time)
  osc.stop(time + 0.2)
}

function schedule() {
  if (!ctx) return
  const horizon = ctx.currentTime + 0.25
  const stepDur = 60 / take.value.bpm / 2
  while (nextTime < horizon) {
    const current = take.value
    if (current.kick[stepIndex]) playHit('kick', nextTime)
    if (current.hat[stepIndex]) playHit('hat', nextTime)
    if (current.guest?.[stepIndex]) playHit('guest', nextTime)
    step.value = stepIndex
    if (stepIndex === 7) {
      const result = finishBar(bars.value, current, rng)
      bars.value = result.barsIntoVisit
      if (result.take !== current) take.value = result.take
      if (result.arrived) notice.value = '第八圈，客人进来了。留下，还是丢掉？'
    }
    nextTime += stepDur
    stepIndex = (stepIndex + 1) % 8
  }
}

function toggle() {
  if (playing.value) {
    window.clearInterval(timer)
    playing.value = false
    void ctx?.suspend()
    notice.value = '停了。可以用「这一圈走完」把第八圈快进出来。'
    return
  }
  const AudioCtx = window.AudioContext
  ctx = ctx ?? new AudioCtx()
  void ctx.resume()
  nextTime = ctx.currentTime + 0.06
  stepIndex = 0
  playing.value = true
  timer = window.setInterval(schedule, 25)
  notice.value = '在响。换一版不会把速度一起换掉。'
}

onBeforeUnmount(() => {
  window.clearInterval(timer)
  void ctx?.close()
})
</script>

<template>
  <div class="page">
    <header>
      <p class="kicker">TOP2 · #/b</p>
      <h1>留下这一版</h1>
      <p class="lead">没有格子可以点。循环自己走，你只决定留下哪一版、哪一位客人。</p>
    </header>
    <p class="notice" data-notice="take" role="status">{{ notice }}</p>
    <p class="meta" :data-pattern="pattern" :data-bpm="take.bpm" :data-bars="bars">
      速度 {{ take.bpm }} · 这一圈 {{ bars }}/{{ BARS_BEFORE_GUEST }}
      <span v-if="take.guestLocked"> · 客人已留下</span>
      <span v-else-if="take.guest"> · 客人在听</span>
    </p>
    <div class="dots" aria-hidden="true">
      <span v-for="index in 8" :key="index" :class="{ on: playing && step === index - 1 }"></span>
    </div>
    <div class="row">
      <button type="button" @click="toggle">{{ playing ? '停止' : '播放' }}</button>
      <button type="button" data-action="reroll" @click="reroll">换一版</button>
      <button type="button" data-action="undo" :disabled="!previous" @click="undo">回到上一版</button>
    </div>
    <div class="row">
      <button type="button" @click="setBpm(-2)">速度 −</button>
      <button type="button" @click="setBpm(2)">速度 +</button>
      <button type="button" data-action="bar" :disabled="playing" @click="advanceBar">这一圈走完</button>
    </div>
    <div v-if="take.guest" class="guest">
      <p>客人正在这一版里。留下之后，再换一版也还在。</p>
      <div class="row">
        <button type="button" data-action="keep" @click="keep">留下</button>
        <button type="button" data-action="drop" @click="drop">丢掉</button>
      </div>
    </div>
    <p v-else class="quiet">第八圈之前没有客人。播放会自己数圈，停着时可以按「这一圈走完」。</p>
  </div>
</template>

<style scoped>
.page {
  max-width: 760px;
  margin: 0 auto;
  padding: 20px 16px 40px;
}

.kicker {
  margin: 0;
  color: #5c6b7e;
  font-size: 13px;
}

h1 {
  margin: 6px 0 0;
  font-size: 32px;
}

.lead,
.quiet,
.meta {
  color: #3e4c63;
  line-height: 1.55;
}

.notice {
  margin: 14px 0;
  padding: 12px 14px;
  border-radius: 12px;
  background: #e7f6ef;
  color: #145c3a;
}

.dots {
  display: flex;
  gap: 8px;
  margin: 8px 0 16px;
}

.dots span {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #c5d0dc;
}

.dots span.on {
  background: #1e3a5f;
}

.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}

button {
  min-height: 48px;
  padding: 0 14px;
  border: 0;
  border-radius: 12px;
  background: #1e3a5f;
  color: #f8fafc;
  font-weight: 700;
}

button:disabled {
  background: #c5d0dc;
  color: #5c6b7e;
}

.guest {
  margin-top: 12px;
  padding: 12px;
  border-radius: 14px;
  background: #fff7e8;
}
</style>
