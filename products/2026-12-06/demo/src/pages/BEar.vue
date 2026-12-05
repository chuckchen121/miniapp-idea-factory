<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { ROUNDS, judgeHz } from '../utils/earMatch.ts'

const round = ref(0)
const slider = ref(42)
const revealed = ref(false)
const heardTarget = ref(false)
const passes = ref(0)
let ctx: AudioContext | null = null
let stopTimer = 0

const done = computed(() => round.value >= ROUNDS.length)
const target = computed(() => ROUNDS[Math.min(round.value, ROUNDS.length - 1)])
const guess = computed(() => 0.8 + (slider.value / 100) * 11.2)
const verdict = computed(() => (revealed.value ? judgeHz(target.value, guess.value) : null))

function audio() {
  if (!ctx) ctx = new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function play(rate: number) {
  const context = audio()
  window.clearTimeout(stopTimer)
  const osc = context.createOscillator()
  const amp = context.createGain()
  const lfo = context.createOscillator()
  const depth = context.createGain()
  osc.type = 'sine'
  osc.frequency.value = 392
  lfo.frequency.value = rate
  depth.gain.value = 0.18
  amp.gain.value = 0.08
  lfo.connect(depth)
  depth.connect(amp.gain)
  osc.connect(amp)
  amp.connect(context.destination)
  const now = context.currentTime
  osc.start(now)
  lfo.start(now)
  osc.stop(now + 1.15)
  lfo.stop(now + 1.15)
  stopTimer = window.setTimeout(() => {
    osc.disconnect()
    lfo.disconnect()
    amp.disconnect()
  }, 1300)
}

function hearTarget() {
  if (done.value) return
  heardTarget.value = true
  play(target.value)
}

function hearMine() {
  if (done.value) return
  play(guess.value)
}

function submit() {
  if (done.value || revealed.value || !heardTarget.value) return
  const result = judgeHz(target.value, guess.value)
  if (result.pass) passes.value += 1
  revealed.value = true
}

function next() {
  if (!revealed.value) return
  revealed.value = false
  heardTarget.value = false
  slider.value = 42
  round.value += 1
}

onBeforeUnmount(() => {
  window.clearTimeout(stopTimer)
  void ctx?.close()
})
</script>

<template>
  <div class="page">
    <header>
      <p class="eyebrow">TOP2 · 生活效率</p>
      <h1>听完再拧</h1>
      <p class="sub">目标是颤动有多快。波形和赫兹在你按下「对一下」之前不出现。</p>
    </header>

    <p v-if="done" class="done">三轮结束，过了 {{ passes }} 轮。刷新可以重来。</p>
    <template v-else>
      <p class="step">第 {{ round + 1 }} / {{ ROUNDS.length }} 轮</p>
      <div class="actions">
        <button type="button" @click="hearTarget">听目标</button>
        <button type="button" class="ghost" :disabled="!heardTarget" @click="hearMine">听我的</button>
      </div>
      <label>
        更慢
        <input v-model.number="slider" type="range" min="0" max="100" :disabled="revealed" />
        更快
      </label>
      <p v-if="!heardTarget" class="wait">先听目标，滑杆上没有读数。</p>
      <button type="button" class="go" :disabled="!heardTarget || revealed" @click="submit">对一下</button>
      <section v-if="verdict" class="card" :class="{ ok: verdict.pass }">
        <p>{{ verdict.note }}</p>
        <p>目标 {{ target.toFixed(1) }} Hz，你的 {{ guess.toFixed(1) }} Hz，差 {{ verdict.abs.toFixed(1) }} Hz。</p>
        <p class="rule">差在 0.6 Hz 以内，或者相对差不超过 12%，算接近。5.0 对 5.5 可以通过。</p>
        <button type="button" @click="next">下一轮</button>
      </section>
    </template>
  </div>
</template>

<style scoped>
.page {
  max-width: 560px;
  margin: 0 auto;
  padding: 22px 16px 48px;
}

.eyebrow {
  margin: 0;
  color: #b45309;
  font-weight: 700;
  font-size: 13px;
}

h1 {
  margin: 4px 0 0;
  font-size: 32px;
}

.sub,
.rule,
.wait {
  color: #57534e;
  line-height: 1.55;
}

.step {
  font-weight: 700;
}

.actions,
label {
  display: flex;
  align-items: center;
  gap: 8px;
}

label {
  margin: 16px 0;
  font-weight: 700;
}

input {
  flex: 1;
}

button {
  font: inherit;
  font-weight: 700;
  border: 0;
  border-radius: 999px;
  padding: 10px 16px;
  background: #b45309;
  color: #fffbeb;
}

button:disabled {
  opacity: 0.45;
}

.ghost {
  background: #f5e6c8;
  color: #44403c;
}

.card {
  margin-top: 12px;
  padding: 14px;
  border-radius: 16px;
  background: #fff7ed;
  border: 1px solid #fdba74;
}

.card.ok {
  border-color: #3f6212;
}

.done {
  font-size: 20px;
  font-weight: 700;
}
</style>
