<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  CLOCK_PRESETS,
  formatClock,
  makeRole,
  nextColor,
  remainingSec,
  rolesFromPreset,
  totalBudgetSec,
  type PriorityRole,
} from '../utils/priorityClock'

const STORAGE_KEY = 'mif-20261204-clock'

const roles = ref<PriorityRole[]>([])
const activeId = ref<string | null>(null)
const running = ref(false)
const boost = ref(false)
const soundOn = ref(true)
const exhaustedName = ref('')
const error = ref('')
const draftName = ref('')
const draftMin = ref(30)
const canvasRef = ref<HTMLCanvasElement | null>(null)
let raf = 0
let last = 0
let audio: AudioContext | null = null

const active = computed(() => roles.value.find((role) => role.id === activeId.value) ?? null)
const stillSec = computed(() => roles.value.reduce((sum, role) => sum + Math.max(0, remainingSec(role)), 0))
const centerText = computed(() => {
  if (running.value && active.value) return formatClock(remainingSec(active.value))
  return formatClock(stillSec.value)
})
const centerCaption = computed(() => {
  if (running.value && active.value) return `${active.value.name} 还剩`
  if (!roles.value.length) return '还没有角色'
  return '今天还剩'
})

function persist() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      roles: roles.value,
      activeId: activeId.value,
      soundOn: soundOn.value,
    }),
  )
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return false
    const data = JSON.parse(raw) as {
      roles?: PriorityRole[]
      activeId?: string | null
      soundOn?: boolean
    }
    if (!Array.isArray(data.roles) || data.roles.length === 0) return false
    roles.value = data.roles.map((role) => ({
      id: String(role.id),
      name: String(role.name),
      budgetMin: Number(role.budgetMin),
      color: String(role.color),
      usedSec: Number(role.usedSec) || 0,
    }))
    activeId.value = data.activeId ?? null
    soundOn.value = data.soundOn !== false
    return true
  } catch {
    return false
  }
}

function applyPreset(id: string) {
  const preset = CLOCK_PRESETS.find((item) => item.id === id)
  if (!preset) return
  stopLoop()
  roles.value = rolesFromPreset(preset)
  activeId.value = null
  exhaustedName.value = ''
  error.value = ''
  persist()
}

function clearAll() {
  stopLoop()
  roles.value = []
  activeId.value = null
  exhaustedName.value = ''
  error.value = ''
  persist()
}

function addRole() {
  const name = draftName.value.trim()
  if (!name) {
    error.value = '先写这个角色叫什么。'
    return
  }
  if (name.length > 12) {
    error.value = '名字不超过 12 个字。'
    return
  }
  if (!Number.isFinite(draftMin.value) || draftMin.value < 5 || draftMin.value > 240) {
    error.value = '份量要在 5 到 240 分钟之间。'
    return
  }
  if (roles.value.length >= 6) {
    error.value = '一天先只放 6 个角色。'
    return
  }
  roles.value = [
    ...roles.value,
    makeRole({ name, budgetMin: Math.round(draftMin.value), color: nextColor(roles.value) }, `role-${Date.now()}`),
  ]
  draftName.value = ''
  error.value = ''
  persist()
}

function removeRole(id: string) {
  if (activeId.value === id) stopLoop()
  roles.value = roles.value.filter((role) => role.id !== id)
  if (activeId.value === id) activeId.value = null
  persist()
}

function beep() {
  if (!soundOn.value) return
  if (!audio) audio = new AudioContext()
  if (audio.state === 'suspended') void audio.resume()
  const osc = audio.createOscillator()
  const gain = audio.createGain()
  osc.frequency.value = 880
  gain.gain.setValueAtTime(0.0001, audio.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.2, audio.currentTime + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.35)
  osc.connect(gain)
  gain.connect(audio.destination)
  osc.start()
  osc.stop(audio.currentTime + 0.36)
}

function stopLoop() {
  running.value = false
  if (raf) cancelAnimationFrame(raf)
  raf = 0
}

function frame(now: number) {
  if (!running.value || !active.value) return
  if (!last) last = now
  const dt = Math.min(1, (now - last) / 1000) * (boost.value ? 10 : 1)
  last = now
  const role = active.value
  role.usedSec += dt
  if (role.usedSec >= role.budgetMin * 60) {
    role.usedSec = role.budgetMin * 60
    exhaustedName.value = role.name
    stopLoop()
    beep()
    persist()
  }
  draw()
  if (running.value) raf = requestAnimationFrame(frame)
}

function toggleRole(id: string) {
  const role = roles.value.find((item) => item.id === id)
  if (!role) return
  if (remainingSec(role) <= 0) {
    exhaustedName.value = role.name
    error.value = `${role.name} 的份量已经用完。可以再给 5 分钟，或换一个角色。`
    return
  }
  error.value = ''
  if (activeId.value === id && running.value) {
    stopLoop()
    persist()
    draw()
    return
  }
  activeId.value = id
  exhaustedName.value = ''
  running.value = true
  last = 0
  if (raf) cancelAnimationFrame(raf)
  raf = requestAnimationFrame(frame)
  persist()
}

function grantFive() {
  const role = roles.value.find((item) => item.name === exhaustedName.value) ?? active.value
  if (!role) return
  role.budgetMin += 5
  exhaustedName.value = ''
  error.value = ''
  persist()
  draw()
}

function newDay() {
  stopLoop()
  roles.value.forEach((role) => {
    role.usedSec = 0
  })
  activeId.value = null
  exhaustedName.value = ''
  error.value = ''
  persist()
  draw()
}

function draw() {
  const canvas = canvasRef.value
  if (!canvas) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const size = canvas.clientWidth
  canvas.width = Math.round(size * dpr)
  canvas.height = Math.round(size * dpr)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, size, size)
  const cx = size / 2
  const cy = size / 2
  const radius = size * 0.36
  ctx.beginPath()
  ctx.strokeStyle = '#e7e0d4'
  ctx.lineWidth = 18
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.stroke()

  const total = totalBudgetSec(roles.value)
  if (total <= 0) return
  let angle = -Math.PI / 2
  roles.value.forEach((role) => {
    const sweep = (role.budgetMin * 60 / total) * Math.PI * 2
    const used = Math.min(role.usedSec, role.budgetMin * 60) / (role.budgetMin * 60)
    ctx.beginPath()
    ctx.strokeStyle = role.color
    ctx.globalAlpha = 0.28
    ctx.lineWidth = 18
    ctx.arc(cx, cy, radius, angle, angle + sweep)
    ctx.stroke()
    ctx.globalAlpha = 1
    if (used > 0) {
      ctx.beginPath()
      ctx.strokeStyle = role.color
      ctx.lineWidth = 18
      ctx.arc(cx, cy, radius, angle, angle + sweep * used)
      ctx.stroke()
    }
    if (role.id === activeId.value) {
      ctx.beginPath()
      ctx.strokeStyle = role.color
      ctx.lineWidth = 3
      ctx.arc(cx, cy, radius + 14, angle, angle + sweep)
      ctx.stroke()
    }
    angle += sweep
  })
}

watch(roles, () => draw(), { deep: true })

onMounted(() => {
  if (!load()) applyPreset('weekday')
  draw()
  window.addEventListener('resize', draw)
})

onUnmounted(() => {
  stopLoop()
  window.removeEventListener('resize', draw)
  void audio?.close()
})
</script>

<template>
  <section class="clock">
    <header>
      <p class="kicker">TOP2 · 今日份量钟</p>
      <h1>同一时刻，只走一个钟</h1>
      <p>这不是 25 分钟一轮的番茄钟。每个角色有自己的份量，点一个，别的就停。</p>
    </header>

    <div class="presets">
      <button v-for="preset in CLOCK_PRESETS" :key="preset.id" type="button" @click="applyPreset(preset.id)">
        {{ preset.name }}
      </button>
      <button type="button" class="ghost" @click="clearAll">清空</button>
      <button type="button" class="ghost" @click="newDay">按今天重置</button>
    </div>

    <div class="dial-wrap">
      <canvas ref="canvasRef" class="dial" />
      <div class="center">
        <span>{{ centerCaption }}</span>
        <strong>{{ centerText }}</strong>
      </div>
    </div>

    <p v-if="exhaustedName" class="alert">{{ exhaustedName }} 的份量用完了，钟已经停。 <button type="button" @click="grantFive">再给 5 分钟</button></p>
    <p v-if="error" class="bad">{{ error }}</p>

    <div v-if="!roles.length" class="empty">还没有角色。下面加一个，或载入「工作日」。</div>

    <ul v-else class="roles">
      <li v-for="role in roles" :key="role.id">
        <button type="button" class="role" :class="{ on: role.id === activeId && running }" @click="toggleRole(role.id)">
          <i :style="{ background: role.color }" />
          <span>
            <strong>{{ role.name }}</strong>
            <em>剩 {{ formatClock(remainingSec(role)) }} / {{ role.budgetMin }} 分钟</em>
          </span>
          <b>{{ role.id === activeId && running ? '暂停' : '开始' }}</b>
        </button>
        <button type="button" class="x" @click="removeRole(role.id)" :aria-label="`删除${role.name}`">×</button>
      </li>
    </ul>

    <form class="add" @submit.prevent="addRole">
      <input v-model="draftName" type="text" maxlength="12" placeholder="角色，例如读书" />
      <input v-model.number="draftMin" type="number" min="5" max="240" step="5" />
      <button type="submit">加上</button>
    </form>

    <div class="toggles">
      <label><input v-model="boost" type="checkbox" /> 10× 演示</label>
      <label><input v-model="soundOn" type="checkbox" @change="persist" /> 用完时轻响</label>
    </div>
    <p class="note">页面开着才会在份量用尽时停表。锁屏、后台闹钟和手表做不到，这里不假装做得到。数据只在这台设备上。</p>
  </section>
</template>

<style scoped>
.clock {
  max-width: 520px;
  margin: 0 auto;
  padding: 18px 14px 48px;
}

.kicker { margin: 0 0 4px; color: #0f766e; font-size: 12px; font-weight: 700; }
h1 { margin: 0 0 6px; font-size: 1.55rem; letter-spacing: -0.03em; }
header p { margin: 0; color: #57534e; line-height: 1.6; }

.presets, .toggles, .add { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.presets button, .add button, .alert button, .x {
  border: 1px solid #d7ebe6;
  background: #fffdf8;
  border-radius: 999px;
  padding: 8px 12px;
}
.ghost { background: transparent; }

.dial-wrap { position: relative; margin: 16px auto; width: min(100%, 340px); }
.dial { width: 100%; aspect-ratio: 1; display: block; }
.center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}
.center span { color: #78716c; font-size: 13px; }
.center strong { font-size: 2.4rem; font-variant-numeric: tabular-nums; letter-spacing: -0.04em; }

.alert, .bad, .empty, .note { font-size: 14px; line-height: 1.6; }
.alert { color: #9a3412; }
.bad { color: #9f1239; }
.empty, .roles li { background: #fffdf8; border: 1px solid #e7e0d4; border-radius: 14px; }
.empty { padding: 12px; }
.roles { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 8px; }
.roles li { display: flex; align-items: center; padding: 6px; }
.role {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  border: none;
  background: transparent;
  text-align: left;
  color: inherit;
  padding: 6px;
}
.role i { width: 12px; height: 36px; border-radius: 999px; display: block; }
.role span { flex: 1; display: flex; flex-direction: column; }
.role em { color: #78716c; font-style: normal; font-size: 12px; font-variant-numeric: tabular-nums; }
.role.on { outline: 2px solid #0f766e; border-radius: 12px; }
.x { width: 36px; height: 36px; }
.add input {
  border: 1px solid #e7e0d4;
  border-radius: 12px;
  padding: 8px 10px;
  background: #fffdf8;
}
.add input[type='text'] { flex: 1; min-width: 140px; }
.add input[type='number'] { width: 76px; }
.toggles label { font-size: 14px; color: #44403c; }
.note { color: #57534e; }
</style>
