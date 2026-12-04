<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { formatNumber, formatRemain, parseLine, type ParseResult } from '../utils/digitNext'

const STORAGE_KEY = 'digit-next-2026-12-05'
const input = ref('')
const result = ref<ParseResult>({ type: 'empty' })
const alarmAt = ref<number | null>(null)
const alarmLabel = ref('')
const now = ref(Date.now())
const rang = ref(false)
let timer = 0

const remainMs = computed(() => (alarmAt.value == null ? null : alarmAt.value - now.value))
const ringing = computed(() => remainMs.value != null && remainMs.value <= 0)

const status = computed(() => {
  if (result.value.type === 'invalid') return result.value.message
  if (result.value.type === 'math') return `算式结果是 ${formatNumber(result.value.value)}。这一行没有设定时。`
  if (result.value.type === 'empty' && alarmAt.value == null) return '敲三位或四位数字，再按等于。630 是早上 6:30。'
  if (ringing.value) return '到点了。只有这一页还开着才会出现这句，锁屏和后台都不会响。'
  if (alarmAt.value != null && remainMs.value != null) {
    return `下一次 ${alarmLabel.value}，还有 ${formatRemain(remainMs.value)}。离开页面后倒计时会停。`
  }
  return '敲三位或四位数字，再按等于。'
})

function persist() {
  if (alarmAt.value == null) {
    localStorage.removeItem(STORAGE_KEY)
    return
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ at: alarmAt.value, label: alarmLabel.value }))
}

function submit() {
  const parsed = parseLine(input.value, Date.now())
  result.value = parsed
  if (parsed.type === 'alarm') {
    alarmAt.value = parsed.at
    alarmLabel.value = parsed.label
    rang.value = false
    persist()
    return
  }
  if (parsed.type === 'math' || parsed.type === 'invalid' || parsed.type === 'empty') {
    alarmAt.value = null
    alarmLabel.value = ''
    rang.value = false
    persist()
  }
}

function cancel() {
  alarmAt.value = null
  alarmLabel.value = ''
  rang.value = false
  if (result.value.type === 'alarm') result.value = { type: 'empty' }
  persist()
}

function beep() {
  const Ctx = window.AudioContext
  if (!Ctx) return
  const ctx = new Ctx()
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.value = 880
  gain.gain.setValueAtTime(0.04, ctx.currentTime)
  osc.connect(gain).connect(ctx.destination)
  osc.start()
  osc.stop(ctx.currentTime + 0.18)
  osc.onended = () => void ctx.close()
}

onMounted(() => {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved) {
    try {
      const data = JSON.parse(saved) as { at?: number; label?: string }
      if (typeof data.at === 'number' && typeof data.label === 'string') {
        alarmAt.value = data.at
        alarmLabel.value = data.label
        result.value = {
          type: 'alarm',
          digits: data.label.startsWith('早上') ? 3 : 4,
          hour: 0,
          minute: 0,
          at: data.at,
          label: data.label,
        }
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY)
    }
  }
  timer = window.setInterval(() => {
    now.value = Date.now()
    if (alarmAt.value != null && alarmAt.value - now.value <= 0 && !rang.value) {
      rang.value = true
      beep()
    }
  }, 250)
})

onUnmounted(() => window.clearInterval(timer))
</script>

<template>
  <section class="page">
    <p class="kicker">TOP1 · 生活效率</p>
    <h1>三位下一次</h1>
    <p class="lead">纯数字按等于，变成下一次这个时刻。带运算符的一行只做算术。这里没有系统闹钟。</p>

    <label class="field">
      <span>输入</span>
      <input
        v-model="input"
        data-testid="digit-input"
        inputmode="text"
        autocomplete="off"
        placeholder="630 或 1830 或 12+3×4"
        @keyup.enter="submit"
      />
    </label>
    <div class="row">
      <button type="button" data-testid="digit-eq" @click="submit">等于</button>
      <button type="button" class="ghost" data-testid="digit-cancel" :disabled="alarmAt == null" @click="cancel">
        取消定时
      </button>
    </div>

    <p class="status" :class="{ bad: result.type === 'invalid', good: ringing }" data-testid="digit-status">
      {{ status }}
    </p>

    <div v-if="result.type === 'math'" class="panel" data-testid="digit-math">
      <p class="panel-label">算术</p>
      <p class="big">{{ formatNumber(result.value) }}</p>
    </div>
    <div v-else-if="alarmLabel" class="panel" :class="{ ringing }" data-testid="digit-alarm">
      <p class="panel-label">{{ ringing ? '到点' : '下一次' }}</p>
      <p class="big">{{ alarmLabel }}</p>
      <p v-if="remainMs != null && !ringing" class="sub">还有 {{ formatRemain(remainMs) }}</p>
    </div>
  </section>
</template>

<style scoped>
.page {
  max-width: 560px;
  margin: 0 auto;
  padding: 22px 16px 48px;
}

.kicker {
  margin: 0;
  color: #1d4e89;
  font-size: 12px;
  font-weight: 750;
  letter-spacing: 0.06em;
}

h1 {
  margin: 6px 0;
  font-family: 'Songti SC', 'Noto Serif SC', Georgia, serif;
  font-size: 2rem;
}

.lead,
.status,
.sub {
  color: #3e4c63;
  line-height: 1.55;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 18px;
  font-size: 13px;
  font-weight: 700;
}

input {
  width: 100%;
  border: 1px solid #c9d4e3;
  background: #fff;
  border-radius: 14px;
  padding: 14px 16px;
  font-size: 1.45rem;
  color: #142033;
}

.row {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}

button {
  min-height: 44px;
  border: 0;
  border-radius: 999px;
  padding: 0 18px;
  background: #1e3a5f;
  color: #f8fafc;
  font-weight: 750;
}

button.ghost {
  background: #e4eaf2;
  color: #142033;
}

button:disabled {
  opacity: 0.45;
}

.status {
  min-height: 3.2em;
}

.status.bad {
  color: #9f1239;
}

.status.good {
  color: #0f766e;
  font-weight: 750;
}

.panel {
  margin-top: 8px;
  padding: 18px;
  border-radius: 18px;
  background: #f8fafc;
  border: 1px solid rgba(20, 32, 51, 0.08);
}

.panel.ringing {
  background: #ecfdf5;
  border-color: #99f6e4;
}

.panel-label {
  margin: 0;
  font-size: 12px;
  font-weight: 750;
  letter-spacing: 0.06em;
  color: #1d4e89;
}

.big {
  margin: 6px 0 0;
  font-size: clamp(2rem, 8vw, 3rem);
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.03em;
}

.sub {
  margin: 6px 0 0;
}
</style>
