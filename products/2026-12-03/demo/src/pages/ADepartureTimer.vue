<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  applyEmergencyRescue,
  buildStepsFromTemplate,
  computeBackwardSchedule,
  DEFAULT_CHECKLIST,
  formatMinutesOfDay,
  formatSecondsClock,
  loadDepartureState,
  makeId,
  parseTimeToMinutes,
  playGentleChime,
  ROUTINE_TEMPLATES,
  saveDepartureState,
  type ChecklistItem,
  type RescueStepRuntime,
  type RoutineStep,
  type RoutineTemplate,
  type StepKind,
} from '../utils/departureTimer'

const initial = loadDepartureState()
const departureTime = ref<string>(initial.departureTime)
const steps = ref<RoutineStep[]>(initial.steps)
const checklist = ref<ChecklistItem[]>(initial.checklist)
const soundEnabled = ref<boolean>(initial.soundEnabled)

// New step form state
const newName = ref('')
const newMinutes = ref<number | string>(8)
const newKind = ref<StepKind>('normal')
const formError = ref('')
const timeError = ref('')

// Mode: 'plan' | 'run' | 'done'
const mode = ref<'plan' | 'run' | 'done'>('plan')

// Running state
const runtimeSteps = ref<RescueStepRuntime[]>([])
const currentIndex = ref(0)
const isPaused = ref(false)
const speedMultiplier = ref<1 | 10>(1)
const delaySeconds = ref(0)
const totalAddedDelaySeconds = ref(0)
const rescueBanner = ref<string[]>([])
const rescueNotice = ref('')
const showChecklistDrawer = ref(false)
const canvasRef = ref<HTMLCanvasElement | null>(null)

// Current clock ticker (updates every 10s in plan mode)
const nowTick = ref(Date.now())
let clockInterval: number | null = null
let rafId: number | null = null
let lastFrameMs = 0

watch(
  [departureTime, steps, checklist, soundEnabled],
  () => {
    saveDepartureState({
      departureTime: departureTime.value,
      steps: steps.value,
      checklist: checklist.value,
      soundEnabled: soundEnabled.value,
    })
  },
  { deep: true },
)

const schedule = computed(() => {
  // Depend on nowTick so relative minutes refresh
  void nowTick.value
  return computeBackwardSchedule(departureTime.value, steps.value)
})

const currentStep = computed<RescueStepRuntime | null>(() => {
  if (currentIndex.value < 0 || currentIndex.value >= runtimeSteps.value.length) return null
  return runtimeSteps.value[currentIndex.value]
})

const nextActiveStep = computed<RescueStepRuntime | null>(() => {
  for (let i = currentIndex.value + 1; i < runtimeSteps.value.length; i += 1) {
    if (!runtimeSteps.value[i].skipped) return runtimeSteps.value[i]
  }
  return null
})

const remainingTotalSeconds = computed(() => {
  let sum = 0
  for (let i = currentIndex.value; i < runtimeSteps.value.length; i += 1) {
    const st = runtimeSteps.value[i]
    if (!st.skipped) sum += Math.max(0, st.remainingSeconds)
  }
  return sum
})

const isLastStretch = computed(() => {
  if (mode.value !== 'run') return false
  return remainingTotalSeconds.value <= 30 || !nextActiveStep.value
})

const estimatedFinishLabel = computed(() => {
  const baseMin = parseTimeToMinutes(departureTime.value)
  if (baseMin === null) return '--:--'
  const delayMin = Math.ceil(delaySeconds.value / 60)
  return formatMinutesOfDay(baseMin + delayMin)
})

const hasRescuableSteps = computed(() => {
  for (let i = currentIndex.value; i < runtimeSteps.value.length; i += 1) {
    const st = runtimeSteps.value[i]
    if (st.skipped) continue
    if (st.kind === 'buffer' && st.remainingSeconds > (i === currentIndex.value ? 30 : 0)) {
      return true
    }
    if (st.kind === 'optional' && i > currentIndex.value && st.remainingSeconds > 0) {
      return true
    }
    if (st.kind === 'optional' && i === currentIndex.value && st.remainingSeconds > 20) {
      return true
    }
  }
  return false
})

const checkedCount = computed(() => checklist.value.filter((c) => c.checked).length)

function kindLabel(kind: StepKind): string {
  if (kind === 'optional') return '选做'
  if (kind === 'buffer') return '缓冲'
  return '必做'
}

function applyTemplate(key: RoutineTemplate['key']) {
  const tpl = buildStepsFromTemplate(key)
  departureTime.value = tpl.departureTime
  steps.value = tpl.steps
  formError.value = ''
  timeError.value = ''
}

function alignDeadlineToNow() {
  const total = schedule.value.totalMinutes || 30
  const now = new Date()
  const target = now.getHours() * 60 + now.getMinutes() + total + 2
  departureTime.value = formatMinutesOfDay(target)
  timeError.value = ''
}

function validateTimeInput() {
  if (parseTimeToMinutes(departureTime.value) === null) {
    timeError.value = '请输入合法的 24 小时制出门时刻（如 08:30）'
    return false
  }
  timeError.value = ''
  return true
}

function addStep() {
  const trimmed = newName.value.trim()
  const mins = Number(newMinutes.value)
  if (!trimmed) {
    formError.value = '请填写步骤名称，例如「刷牙洗脸」'
    return
  }
  if (!Number.isFinite(mins) || mins <= 0 || mins > 180) {
    formError.value = '步骤时长需为 1–180 之间的正整数分钟'
    return
  }
  steps.value.push({
    id: makeId('st'),
    name: trimmed,
    minutes: Math.round(mins),
    kind: newKind.value,
  })
  newName.value = ''
  newMinutes.value = 8
  newKind.value = 'normal'
  formError.value = ''
}

function updateStepMinutes(step: RoutineStep, delta: number) {
  const next = step.minutes + delta
  if (next < 1 || next > 180) return
  step.minutes = next
}

function cycleKind(step: RoutineStep) {
  const order: StepKind[] = ['normal', 'optional', 'buffer']
  const idx = order.indexOf(step.kind)
  step.kind = order[(idx + 1) % order.length]
}

function moveStep(index: number, delta: -1 | 1) {
  const target = index + delta
  if (target < 0 || target >= steps.value.length) return
  const arr = [...steps.value]
  const [item] = arr.splice(index, 1)
  arr.splice(target, 0, item)
  steps.value = arr
}

function removeStep(id: string) {
  steps.value = steps.value.filter((s) => s.id !== id)
}

function resetChecklist() {
  checklist.value = DEFAULT_CHECKLIST.map((c) => ({ ...c, checked: false }))
}

function startRun() {
  if (!validateTimeInput()) return
  if (steps.value.length === 0) {
    formError.value = '请先添加至少 1 个步骤，或一键选择上方场景模板'
    return
  }
  formError.value = ''
  runtimeSteps.value = steps.value.map((s) => ({
    id: s.id,
    name: s.name,
    originalMinutes: s.minutes,
    remainingSeconds: s.minutes * 60,
    kind: s.kind,
    skipped: false,
    compressedSeconds: 0,
  }))
  currentIndex.value = 0
  isPaused.value = false
  delaySeconds.value = 0
  totalAddedDelaySeconds.value = 0
  rescueBanner.value = []
  rescueNotice.value = ''
  showChecklistDrawer.value = false
  mode.value = 'run'
  lastFrameMs = performance.now()
  if (soundEnabled.value) playGentleChime('step')
  nextTick(() => {
    drawTimerCanvas()
    startLoop()
  })
}

function advanceToNextStep() {
  let next = currentIndex.value + 1
  while (next < runtimeSteps.value.length && runtimeSteps.value[next].skipped) {
    next += 1
  }
  if (next >= runtimeSteps.value.length) {
    stopLoop()
    mode.value = 'done'
    if (soundEnabled.value) playGentleChime('finish')
    return
  }
  currentIndex.value = next
  if (soundEnabled.value) playGentleChime('step')
  drawTimerCanvas()
}

function completeCurrentEarly() {
  const cur = currentStep.value
  if (!cur) return
  const saved = Math.floor(cur.remainingSeconds)
  if (delaySeconds.value > 0 && saved > 0) {
    delaySeconds.value = Math.max(0, delaySeconds.value - saved)
  }
  cur.remainingSeconds = 0
  advanceToNextStep()
}

function addDawdleDelay() {
  const cur = currentStep.value
  if (!cur) return
  const extra = 180 // +3 minutes
  cur.remainingSeconds += extra
  delaySeconds.value += extra
  totalAddedDelaySeconds.value += extra
  rescueNotice.value = ''
  drawTimerCanvas()
}

function triggerRescue() {
  if (delaySeconds.value <= 0) return
  const res = applyEmergencyRescue(runtimeSteps.value, currentIndex.value, delaySeconds.value)
  delaySeconds.value = res.remainingDelaySeconds
  rescueBanner.value = res.actions
  if (res.recoveredSeconds > 0) {
    const mins = Math.round((res.recoveredSeconds / 60) * 10) / 10
    rescueNotice.value =
      res.remainingDelaySeconds === 0
        ? `已追回 ${mins} 分钟，重新对齐 ${departureTime.value} 出门！`
        : `已竭力追回 ${mins} 分钟，仍超出 ${Math.ceil(res.remainingDelaySeconds / 60)} 分钟，建议加快当前步骤。`
    if (soundEnabled.value) playGentleChime('rescue')
  } else {
    rescueNotice.value = '后续已无缓冲或选做步骤可压缩，建议直接加快当前步骤。'
  }
  drawTimerCanvas()
}

function exitRun() {
  stopLoop()
  mode.value = 'plan'
}

function stopLoop() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
}

function startLoop() {
  stopLoop()
  lastFrameMs = performance.now()
  const tick = (now: number) => {
    const dtSec = Math.min(0.25, (now - lastFrameMs) / 1000)
    lastFrameMs = now
    if (mode.value === 'run' && !isPaused.value && currentStep.value) {
      currentStep.value.remainingSeconds -= dtSec * speedMultiplier.value
      if (currentStep.value.remainingSeconds <= 0) {
        currentStep.value.remainingSeconds = 0
        advanceToNextStep()
      }
    }
    if (mode.value === 'run') {
      drawTimerCanvas()
      rafId = requestAnimationFrame(tick)
    }
  }
  rafId = requestAnimationFrame(tick)
}

function drawTimerCanvas() {
  const canvas = canvasRef.value
  const step = currentStep.value
  if (!canvas || !step) return

  const size = 280
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
    canvas.width = size * dpr
    canvas.height = size * dpr
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.save()
  ctx.scale(dpr, dpr)
  ctx.clearRect(0, 0, size, size)

  const cx = size / 2
  const cy = size / 2
  const outerR = 124
  const innerR = 72
  const denom = Math.max(step.originalMinutes * 60, step.remainingSeconds, 1)
  const ratio = Math.max(0, Math.min(1, step.remainingSeconds / denom))

  // Color spectrum: Green (>50%) -> Amber (20%-50%) -> Coral Red (<20%)
  let sectorStart = '#10b981'
  let sectorEnd = '#0f766e'
  let ringBg = '#e6f4ef'
  if (ratio <= 0.2 || delaySeconds.value > 0) {
    sectorStart = '#f87171'
    sectorEnd = '#dc2626'
    ringBg = '#fee2e2'
  } else if (ratio <= 0.5) {
    sectorStart = '#fbbf24'
    sectorEnd = '#d97706'
    ringBg = '#fef3c7'
  }

  // Outer dial shadow plate
  ctx.beginPath()
  ctx.arc(cx, cy, outerR + 8, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.lineWidth = 1.5
  ctx.strokeStyle = '#e5e0d4'
  ctx.stroke()

  // Background track
  ctx.beginPath()
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2)
  ctx.fillStyle = ringBg
  ctx.fill()

  // 60 dial tick marks
  for (let i = 0; i < 60; i += 1) {
    const angle = (i / 60) * Math.PI * 2 - Math.PI / 2
    const isMajor = i % 5 === 0
    const r1 = outerR - (isMajor ? 10 : 5)
    const r2 = outerR - 1
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1)
    ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2)
    ctx.strokeStyle = isMajor ? 'rgba(27,32,30,0.28)' : 'rgba(27,32,30,0.12)'
    ctx.lineWidth = isMajor ? 2 : 1
    ctx.stroke()
  }

  // Visual disappearing pie wedge (clockwise remaining from 12 o'clock)
  if (ratio > 0.001) {
    const startAngle = -Math.PI / 2
    const endAngle = startAngle + Math.PI * 2 * ratio
    const grad = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR)
    grad.addColorStop(0, sectorStart)
    grad.addColorStop(1, sectorEnd)

    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.arc(cx, cy, outerR - 12, startAngle, endAngle, false)
    ctx.closePath()
    ctx.fillStyle = grad
    ctx.fill()
  }

  // Center crisp hub
  ctx.beginPath()
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(27, 32, 30, 0.08)'
  ctx.stroke()

  // Center remaining MM:SS
  ctx.fillStyle = delaySeconds.value > 0 ? '#b91c1c' : '#1b201e'
  ctx.font = '800 36px "PingFang SC", system-ui, monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(formatSecondsClock(step.remainingSeconds), cx, cy - 6)

  // Center percentage / status caption
  ctx.fillStyle = '#636b67'
  ctx.font = '600 12px "PingFang SC", system-ui, sans-serif'
  const caption = isPaused.value
    ? '已暂停'
    : delaySeconds.value > 0
      ? `延误 +${Math.ceil(delaySeconds.value / 60)}分`
      : `本步剩余 ${Math.round(ratio * 100)}%`
  ctx.fillText(caption, cx, cy + 24)

  ctx.restore()
}

onMounted(() => {
  clockInterval = window.setInterval(() => {
    nowTick.value = Date.now()
  }, 10000)
})

onUnmounted(() => {
  stopLoop()
  if (clockInterval !== null) clearInterval(clockInterval)
})
</script>

<template>
  <div class="a-page">
    <div class="a-container">
      <!-- Top Summary Header -->
      <header class="a-header">
        <div class="a-title-row">
          <div>
            <div class="a-eyebrow">TOP 1 · 洗漱台亮屏陪伴模式</div>
            <h1>出门倒推时钟</h1>
          </div>
          <button
            type="button"
            class="a-sound-btn"
            :class="{ on: soundEnabled }"
            @click="soundEnabled = !soundEnabled"
          >
            {{ soundEnabled ? '🔔 轻提示音开' : '🔕 静音' }}
          </button>
        </div>

        <!-- Backward Calculation Banner -->
        <div
          class="a-summary-card"
          :class="{
            danger: mode === 'run' ? delaySeconds > 0 : schedule.valid && schedule.diffFromNowMinutes < 0 && steps.length > 0,
            safe: mode === 'run' ? delaySeconds === 0 : schedule.valid && schedule.diffFromNowMinutes >= 0 && steps.length > 0,
          }"
        >
          <div class="a-summary-main">
            <div class="a-summary-metric">
              <span class="a-label">必须出门</span>
              <div class="a-time-picker-wrap" v-if="mode === 'plan'">
                <input
                  v-model="departureTime"
                  type="time"
                  class="a-time-input"
                  aria-label="必须出门时刻"
                  @change="validateTimeInput"
                />
              </div>
              <strong v-else class="a-big-time">{{ departureTime }}</strong>
            </div>

            <div class="a-divider"></div>

            <div class="a-summary-metric">
              <span class="a-label">{{ mode === 'run' ? '预计实际出门' : '最晚启动时刻' }}</span>
              <strong class="a-big-time">
                {{ mode === 'run' ? estimatedFinishLabel : steps.length ? schedule.mustStartLabel : '--:--' }}
              </strong>
            </div>

            <div class="a-divider"></div>

            <div class="a-summary-metric">
              <span class="a-label">{{ mode === 'run' ? '剩余总计' : '流程总耗时' }}</span>
              <strong class="a-big-time">
                {{ mode === 'run' ? `${Math.ceil(remainingTotalSeconds / 60)}分` : `${schedule.totalMinutes}分` }}
              </strong>
            </div>
          </div>

          <div class="a-status-line" v-if="mode === 'plan'">
            <template v-if="timeError">
              <span class="a-pill danger">{{ timeError }}</span>
            </template>
            <template v-else-if="steps.length === 0">
              <span class="a-pill neutral">当前为空流程，请先选模板或添加步骤</span>
            </template>
            <template v-else-if="schedule.diffFromNowMinutes >= 0">
              <span class="a-pill safe">
                必须在 {{ schedule.mustStartLabel }} 启动 · 距现在充裕 +{{ schedule.diffFromNowMinutes }} 分钟
              </span>
            </template>
            <template v-else>
              <span class="a-pill danger">
                最晚应于 {{ schedule.mustStartLabel }} 启动 · 相对当前已超时 {{ Math.abs(schedule.diffFromNowMinutes) }} 分钟
              </span>
            </template>
            <button
              v-if="steps.length > 0"
              type="button"
              class="a-align-btn"
              @click="alignDeadlineToNow"
            >
              对齐此刻出发
            </button>
          </div>

          <div class="a-status-line" v-else-if="mode === 'run'">
            <span v-if="delaySeconds > 0" class="a-pill danger">
              ⚠️ 预计迟到 {{ Math.ceil(delaySeconds / 60) }} 分钟（目标 {{ departureTime }} → 预计 {{ estimatedFinishLabel }}）
            </span>
            <span v-else class="a-pill safe">
              ✓ 节奏稳健，将准时于 {{ departureTime }} 前出门
            </span>
          </div>
        </div>
      </header>

      <!-- VIEW 1: PLAN MODE -->
      <section v-if="mode === 'plan'" class="a-plan-view">
        <!-- Preset Templates -->
        <div class="a-card">
          <div class="a-card-head">
            <h2>场景预设模板</h2>
            <span class="a-hint">一键套用，随时微调</span>
          </div>
          <div class="a-template-grid">
            <button
              v-for="tpl in ROUTINE_TEMPLATES"
              :key="tpl.key"
              type="button"
              class="a-tpl-btn"
              :class="{ empty: tpl.key === 'empty' }"
              @click="applyTemplate(tpl.key)"
            >
              <strong>{{ tpl.label }}</strong>
              <span>{{ tpl.desc }}</span>
            </button>
          </div>
        </div>

        <!-- Backward Timeline Steps -->
        <div class="a-card">
          <div class="a-card-head">
            <h2>倒推步骤时间轴（{{ steps.length }} 步）</h2>
            <span class="a-hint">点击标签可切换 必做 / 选做 / 缓冲</span>
          </div>

          <div v-if="steps.length === 0" class="a-empty-box">
            <div class="a-empty-icon">⏱</div>
            <p class="a-empty-title">还没有出门步骤</p>
            <p class="a-empty-sub">点击上方「早八通勤」「赶高铁」快速载入，或在下方手动添加你的第一步。</p>
            <div class="a-empty-actions">
              <button type="button" class="a-btn-soft" @click="applyTemplate('commute')">载入早八通勤</button>
              <button type="button" class="a-btn-soft" @click="applyTemplate('train')">载入赶高铁</button>
            </div>
          </div>

          <ul v-else class="a-step-list">
            <li v-for="(st, idx) in schedule.scheduled" :key="st.id" class="a-step-item">
              <div class="a-step-time">
                <span class="a-t-start">{{ st.startLabel }}</span>
                <span class="a-t-end">↓ {{ st.endLabel }}</span>
              </div>

              <div class="a-step-body">
                <div class="a-step-top">
                  <span class="a-step-name">{{ st.name }}</span>
                  <button
                    type="button"
                    class="a-kind-tag"
                    :class="st.kind"
                    title="点击切换属性：必做 / 选做 / 缓冲"
                    @click="cycleKind(steps[idx])"
                  >
                    {{ kindLabel(st.kind) }}
                  </button>
                </div>
                <div class="a-step-controls">
                  <div class="a-min-stepper">
                    <button type="button" @click="updateStepMinutes(steps[idx], -1)" aria-label="减少 1 分钟">−</button>
                    <span>{{ st.minutes }} 分钟</span>
                    <button type="button" @click="updateStepMinutes(steps[idx], 1)" aria-label="增加 1 分钟">+</button>
                  </div>
                  <div class="a-order-btns">
                    <button type="button" :disabled="idx === 0" @click="moveStep(idx, -1)" title="上移">↑</button>
                    <button type="button" :disabled="idx === steps.length - 1" @click="moveStep(idx, 1)" title="下移">↓</button>
                    <button type="button" class="del" @click="removeStep(st.id)" title="删除">✕</button>
                  </div>
                </div>
              </div>
            </li>
          </ul>

          <!-- Add New Step Inline Form -->
          <form class="a-add-form" @submit.prevent="addStep">
            <div class="a-add-row">
              <input
                v-model="newName"
                type="text"
                maxlength="24"
                placeholder="新增步骤，如：吹头发 / 涂防晒"
                class="a-input-name"
              />
              <input
                v-model="newMinutes"
                type="number"
                min="1"
                max="180"
                class="a-input-min"
                aria-label="时长分钟"
              />
              <span class="a-unit">分</span>
            </div>
            <div class="a-add-row bottom">
              <div class="a-kind-picker">
                <button
                  v-for="k in (['normal', 'optional', 'buffer'] as StepKind[])"
                  :key="k"
                  type="button"
                  class="a-kind-opt"
                  :class="{ active: newKind === k }"
                  @click="newKind = k"
                >
                  {{ kindLabel(k) }}
                </button>
              </div>
              <button type="submit" class="a-btn-add">+ 添加步骤</button>
            </div>
            <p v-if="formError" class="a-error-msg">{{ formError }}</p>
          </form>
        </div>

        <!-- Primary Launch CTA -->
        <div class="a-launch-bar">
          <button
            type="button"
            class="a-btn-primary"
            :disabled="steps.length === 0 || Boolean(timeError)"
            @click="startRun"
          >
            开始亮屏倒推计时（{{ schedule.totalMinutes }} 分钟）
          </button>
          <p class="a-keep-awake-note">
            💡 亮屏陪伴提示：微信小程序端不依赖后台锁屏闹钟，正式版调用常亮屏幕接口放洗漱台即可远距看清。
          </p>
        </div>
      </section>

      <!-- VIEW 2: RUNNING VISUAL PIE TIMER -->
      <section v-else-if="mode === 'run'" class="a-run-view">
        <div class="a-timer-stage" :class="{ alert: delaySeconds > 0 }">
          <div class="a-stage-top">
            <span class="a-step-counter">
              第 {{ currentIndex + 1 }} / {{ runtimeSteps.length }} 步 · {{ currentStep ? kindLabel(currentStep.kind) : '' }}
            </span>
            <button
              type="button"
              class="a-speed-pill"
              :class="{ fast: speedMultiplier === 10 }"
              @click="speedMultiplier = speedMultiplier === 1 ? 10 : 1"
            >
              {{ speedMultiplier === 10 ? '⚡ 10× 演示加速中' : '1× 真实速度（点此 10× 体验）' }}
            </button>
          </div>

          <h2 class="a-active-step-name">{{ currentStep?.name }}</h2>

          <div class="a-canvas-wrap">
            <canvas ref="canvasRef" class="a-pie-canvas" width="280" height="280"></canvas>
          </div>

          <div class="a-next-banner">
            <template v-if="nextActiveStep">
              <span>下一项预告：</span>
              <strong>{{ nextActiveStep.name }}</strong>
              <span class="a-next-min">（{{ Math.ceil(nextActiveStep.remainingSeconds / 60) }} 分钟）</span>
            </template>
            <template v-else>
              <strong>🏁 这是最后一步，准备拿齐随身物品出门！</strong>
            </template>
          </div>

          <!-- Core Controls -->
          <div class="a-run-controls">
            <button type="button" class="a-ctrl-btn" @click="isPaused = !isPaused">
              {{ isPaused ? '▶ 继续计时' : '⏸ 暂停' }}
            </button>
            <button type="button" class="a-ctrl-btn primary" @click="completeCurrentEarly">
              ✓ 提前完成 → 下一步
            </button>
          </div>
        </div>

        <!-- Emergency Rescue Panel -->
        <div class="a-rescue-card" :class="{ triggered: delaySeconds > 0 }">
          <div class="a-rescue-head">
            <div>
              <h3>超时急救 · 弹性防迟到</h3>
              <p>化妆卡壳或找衣服磨蹭了？模拟延误并一键压缩后续缓冲与选做项。</p>
            </div>
            <button type="button" class="a-dawdle-btn" @click="addDawdleDelay">
              +3 分钟磨蹭了
            </button>
          </div>

          <div v-if="delaySeconds > 0" class="a-rescue-action-box">
            <p class="a-delay-alert">
              当前已累计延误 <strong>{{ Math.ceil(delaySeconds / 60) }} 分钟</strong>，预计推迟至
              <strong>{{ estimatedFinishLabel }}</strong> 出门。
            </p>
            <button
              type="button"
              class="a-btn-rescue"
              :disabled="!hasRescuableSteps"
              @click="triggerRescue"
            >
              🚑 一键压缩缓冲与跳过选做项（重新对齐 {{ departureTime }}）
            </button>
          </div>

          <div v-if="rescueNotice" class="a-rescue-receipt">
            <strong>{{ rescueNotice }}</strong>
            <ul v-if="rescueBanner.length">
              <li v-for="(act, idx) in rescueBanner" :key="idx">{{ act }}</li>
            </ul>
          </div>
        </div>

        <!-- Departure Quick Checklist (auto highlighted on last 30s / last step) -->
        <div class="a-card a-checklist-card" :class="{ highlighted: isLastStretch }">
          <div class="a-card-head">
            <h2>
              {{ isLastStretch ? '🎒 临出门速查清单（最后检查）' : '🎒 出门速查清单' }}
              <span class="a-check-count">{{ checkedCount }}/{{ checklist.length }}</span>
            </h2>
            <button
              v-if="!isLastStretch"
              type="button"
              class="a-link-btn"
              @click="showChecklistDrawer = !showChecklistDrawer"
            >
              {{ showChecklistDrawer ? '收起' : '展开勾选' }}
            </button>
          </div>
          <div v-if="isLastStretch || showChecklistDrawer" class="a-checklist-grid">
            <label
              v-for="item in checklist"
              :key="item.id"
              class="a-check-item"
              :class="{ done: item.checked }"
            >
              <input v-model="item.checked" type="checkbox" />
              <span>{{ item.label }}</span>
            </label>
          </div>
        </div>

        <!-- Upcoming Step Progress Strip -->
        <div class="a-card">
          <div class="a-card-head">
            <h2>剩余流程一览</h2>
            <button type="button" class="a-link-btn danger" @click="exitRun">退出并返回编排</button>
          </div>
          <ul class="a-mini-timeline">
            <li
              v-for="(st, idx) in runtimeSteps"
              :key="st.id"
              :class="{
                current: idx === currentIndex,
                passed: idx < currentIndex,
                skipped: st.skipped,
              }"
            >
              <span class="dot-status"></span>
              <span class="name">{{ st.name }}</span>
              <span class="meta">
                <template v-if="st.skipped">已急救跳过</template>
                <template v-else-if="idx < currentIndex">已完成</template>
                <template v-else>{{ formatSecondsClock(st.remainingSeconds) }}</template>
              </span>
            </li>
          </ul>
        </div>
      </section>

      <!-- VIEW 3: DONE SUMMARY -->
      <section v-else class="a-done-view">
        <div class="a-card a-done-card">
          <div class="a-done-badge">{{ delaySeconds === 0 ? '🎉 准时出门达标' : '🏃 流程完成，快出门！' }}</div>
          <h2>全部准备已完成</h2>
          <p class="a-done-sub">
            目标出门时刻 <strong>{{ departureTime }}</strong>
            <template v-if="totalAddedDelaySeconds > 0 && delaySeconds === 0">
              ，期间虽触发磨蹭延误，但通过急救压缩成功追回节奏！
            </template>
            <template v-else-if="delaySeconds > 0">
              ，本次超出 {{ Math.ceil(delaySeconds / 60) }} 分钟，下次可多留 3 分钟缓冲。
            </template>
            <template v-else>
              ，从容不迫，祝今天一切顺利！
            </template>
          </p>

          <div class="a-done-check">
            <h3>最后 5 秒确认随身物（{{ checkedCount }}/{{ checklist.length }}）</h3>
            <div class="a-checklist-grid">
              <label
                v-for="item in checklist"
                :key="item.id"
                class="a-check-item"
                :class="{ done: item.checked }"
              >
                <input v-model="item.checked" type="checkbox" />
                <span>{{ item.label }}</span>
              </label>
            </div>
          </div>

          <div class="a-done-actions">
            <button
              type="button"
              class="a-btn-soft"
              @click="
                resetChecklist();
                startRun();
              "
            >
              再来一次
            </button>
            <button type="button" class="a-btn-primary" @click="exitRun">返回编辑流程</button>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.a-page {
  --a-bg: #f6f4ee;
  --a-surface: #ffffff;
  --a-surface-soft: #efece3;
  --a-ink: #1b201e;
  --a-muted: #636b67;
  --a-border: #e3dfd3;
  --a-safe: #168a5b;
  --a-warn: #d97706;
  --a-danger: #dc2626;
  --a-accent: #0f766e;

  min-height: calc(100vh - 48px);
  background: radial-gradient(820px 360px at 15% -10%, #e4f3ee 0%, transparent 60%), var(--a-bg);
  color: var(--a-ink);
  padding: 18px 14px 48px;
}

.a-container {
  max-width: 560px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.a-title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.a-eyebrow {
  font-size: 12px;
  font-weight: 700;
  color: var(--a-accent);
  margin-bottom: 2px;
}

.a-title-row h1 {
  margin: 0;
  font-size: 24px;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.a-sound-btn {
  border: 1px solid var(--a-border);
  background: var(--a-surface);
  color: var(--a-muted);
  border-radius: 999px;
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.a-sound-btn.on {
  border-color: rgba(15, 118, 110, 0.35);
  color: var(--a-accent);
  background: #effaf7;
}

.a-summary-card {
  background: var(--a-surface);
  border: 1.5px solid var(--a-border);
  border-radius: 20px;
  padding: 16px;
  box-shadow: 0 8px 24px rgba(27, 32, 30, 0.04);
}

.a-summary-card.safe {
  border-color: rgba(22, 138, 91, 0.32);
}

.a-summary-card.danger {
  border-color: rgba(220, 38, 38, 0.45);
  background: #fffafa;
}

.a-summary-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.a-summary-metric {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.a-label {
  font-size: 11.5px;
  color: var(--a-muted);
  font-weight: 600;
}

.a-big-time {
  font-size: 22px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.a-time-input {
  width: 98px;
  font-size: 18px;
  font-weight: 800;
  color: var(--a-ink);
  background: var(--a-surface-soft);
  border: 1px solid var(--a-border);
  border-radius: 10px;
  padding: 3px 6px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.a-divider {
  width: 1px;
  height: 36px;
  background: var(--a-border);
}

.a-status-line {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed var(--a-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.a-pill {
  font-size: 12.5px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
}

.a-pill.safe {
  background: #e6f6ef;
  color: #116945;
}

.a-pill.danger {
  background: #fee2e2;
  color: #b91c1c;
}

.a-pill.neutral {
  background: var(--a-surface-soft);
  color: var(--a-muted);
}

.a-align-btn {
  border: 1px solid rgba(15, 118, 110, 0.3);
  background: #ffffff;
  color: var(--a-accent);
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.a-card {
  background: var(--a-surface);
  border: 1px solid var(--a-border);
  border-radius: 18px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.a-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.a-card-head h2 {
  margin: 0;
  font-size: 15.5px;
  font-weight: 800;
  display: flex;
  align-items: center;
  gap: 6px;
}

.a-hint {
  font-size: 12px;
  color: var(--a-muted);
}

.a-template-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.a-tpl-btn {
  text-align: left;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid var(--a-border);
  background: #faf9f5;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 2px;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.a-tpl-btn:hover {
  border-color: var(--a-accent);
  background: #f0faf7;
}

.a-tpl-btn strong {
  font-size: 13.5px;
  color: var(--a-ink);
}

.a-tpl-btn span {
  font-size: 11.5px;
  color: var(--a-muted);
}

.a-tpl-btn.empty {
  border-style: dashed;
}

.a-empty-box {
  text-align: center;
  padding: 24px 14px;
  border: 1.5px dashed var(--a-border);
  border-radius: 14px;
  background: #fbfaf7;
}

.a-empty-icon {
  font-size: 28px;
  margin-bottom: 6px;
}

.a-empty-title {
  margin: 0 0 4px;
  font-weight: 700;
  font-size: 15px;
}

.a-empty-sub {
  margin: 0 0 12px;
  font-size: 12.5px;
  color: var(--a-muted);
}

.a-empty-actions {
  display: flex;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
}

.a-step-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.a-step-item {
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 13px;
  border: 1px solid var(--a-border);
  background: #fdfcf9;
}

.a-step-time {
  min-width: 54px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  border-right: 1px solid var(--a-border);
  padding-right: 10px;
  font-variant-numeric: tabular-nums;
}

.a-t-start {
  font-size: 14px;
  font-weight: 800;
  color: var(--a-accent);
}

.a-t-end {
  font-size: 11px;
  color: var(--a-muted);
}

.a-step-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.a-step-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.a-step-name {
  font-size: 14px;
  font-weight: 700;
  word-break: break-word;
}

.a-kind-tag {
  border: none;
  border-radius: 999px;
  padding: 3px 9px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  flex-shrink: 0;
}

.a-kind-tag.normal {
  background: #e9eef2;
  color: #334155;
}

.a-kind-tag.optional {
  background: #e0f2fe;
  color: #0369a1;
}

.a-kind-tag.buffer {
  background: #fef3c7;
  color: #b45309;
}

.a-step-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.a-min-stepper {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--a-surface-soft);
  border-radius: 999px;
  padding: 2px 6px;
  font-size: 12.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.a-min-stepper button {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: none;
  background: #ffffff;
  color: var(--a-ink);
  font-weight: 800;
  cursor: pointer;
}

.a-order-btns {
  display: flex;
  gap: 4px;
}

.a-order-btns button {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  border: 1px solid var(--a-border);
  background: #ffffff;
  color: var(--a-muted);
  cursor: pointer;
  font-size: 12px;
}

.a-order-btns button:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.a-order-btns button.del:hover {
  color: var(--a-danger);
  border-color: #fca5a5;
}

.a-add-form {
  padding-top: 10px;
  border-top: 1px solid var(--a-border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.a-add-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.a-add-row.bottom {
  justify-content: space-between;
  flex-wrap: wrap;
}

.a-input-name {
  flex: 1;
  min-width: 0;
  padding: 9px 11px;
  border: 1px solid var(--a-border);
  border-radius: 10px;
  font-size: 13.5px;
}

.a-input-min {
  width: 64px;
  padding: 9px 8px;
  border: 1px solid var(--a-border);
  border-radius: 10px;
  font-size: 13.5px;
  text-align: center;
}

.a-unit {
  font-size: 12.5px;
  color: var(--a-muted);
}

.a-kind-picker {
  display: inline-flex;
  background: var(--a-surface-soft);
  padding: 3px;
  border-radius: 10px;
  gap: 3px;
}

.a-kind-opt {
  border: none;
  background: transparent;
  padding: 5px 10px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--a-muted);
  cursor: pointer;
}

.a-kind-opt.active {
  background: #ffffff;
  color: var(--a-ink);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.a-btn-add {
  border: none;
  background: var(--a-ink);
  color: #ffffff;
  border-radius: 10px;
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.a-error-msg {
  margin: 0;
  font-size: 12.5px;
  color: var(--a-danger);
  font-weight: 600;
}

.a-launch-bar {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.a-btn-primary {
  width: 100%;
  border: none;
  border-radius: 15px;
  padding: 14px 18px;
  background: var(--a-accent);
  color: #ffffff;
  font-size: 16px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 10px 24px rgba(15, 118, 110, 0.22);
  transition: transform 0.14s ease, opacity 0.16s ease;
}

.a-btn-primary:hover:not(:disabled) {
  opacity: 0.94;
}

.a-btn-primary:disabled {
  background: #cbd5e1;
  box-shadow: none;
  cursor: not-allowed;
}

.a-btn-soft {
  border: 1px solid var(--a-border);
  background: #ffffff;
  color: var(--a-ink);
  border-radius: 12px;
  padding: 9px 14px;
  font-size: 13.5px;
  font-weight: 700;
  cursor: pointer;
}

.a-keep-awake-note {
  margin: 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--a-muted);
  text-align: center;
}

/* RUN MODE */
.a-run-view {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.a-timer-stage {
  background: var(--a-surface);
  border: 1.5px solid var(--a-border);
  border-radius: 22px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.a-timer-stage.alert {
  border-color: rgba(220, 38, 38, 0.45);
  box-shadow: 0 0 0 4px rgba(220, 38, 38, 0.08);
}

.a-stage-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.a-step-counter {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--a-muted);
}

.a-speed-pill {
  border: 1px solid var(--a-border);
  background: var(--a-surface-soft);
  color: var(--a-ink);
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
}

.a-speed-pill.fast {
  background: #fef3c7;
  border-color: #f59e0b;
  color: #92400e;
}

.a-active-step-name {
  margin: 0;
  font-size: 22px;
  font-weight: 800;
  text-align: center;
}

.a-canvas-wrap {
  display: flex;
  justify-content: center;
  align-items: center;
}

.a-pie-canvas {
  width: 260px;
  height: 260px;
  display: block;
}

.a-next-banner {
  width: 100%;
  text-align: center;
  background: #f8f6f0;
  border-radius: 12px;
  padding: 9px 12px;
  font-size: 13px;
  color: var(--a-muted);
}

.a-next-banner strong {
  color: var(--a-ink);
}

.a-next-min {
  color: var(--a-accent);
  font-weight: 700;
}

.a-run-controls {
  width: 100%;
  display: grid;
  grid-template-columns: 1fr 1.4fr;
  gap: 10px;
}

.a-ctrl-btn {
  border: 1px solid var(--a-border);
  background: #ffffff;
  color: var(--a-ink);
  border-radius: 13px;
  padding: 12px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}

.a-ctrl-btn.primary {
  background: var(--a-accent);
  border-color: var(--a-accent);
  color: #ffffff;
}

.a-rescue-card {
  background: var(--a-surface);
  border: 1.5px solid var(--a-border);
  border-radius: 18px;
  padding: 15px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.a-rescue-card.triggered {
  border-color: #fca5a5;
  background: #fff7f7;
}

.a-rescue-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.a-rescue-head h3 {
  margin: 0 0 2px;
  font-size: 15px;
  font-weight: 800;
}

.a-rescue-head p {
  margin: 0;
  font-size: 12px;
  color: var(--a-muted);
}

.a-dawdle-btn {
  flex-shrink: 0;
  border: 1.5px solid #f59e0b;
  background: #fffbeb;
  color: #b45309;
  border-radius: 11px;
  padding: 8px 12px;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.a-rescue-action-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px dashed #fca5a5;
}

.a-delay-alert {
  margin: 0;
  font-size: 13px;
  color: #991b1b;
}

.a-btn-rescue {
  width: 100%;
  border: none;
  border-radius: 12px;
  padding: 12px 14px;
  background: var(--a-danger);
  color: #ffffff;
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
}

.a-btn-rescue:disabled {
  background: #cbd5e1;
  cursor: not-allowed;
}

.a-rescue-receipt {
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  border-radius: 12px;
  padding: 10px 12px;
  font-size: 12.5px;
  color: #065f46;
}

.a-rescue-receipt ul {
  margin: 6px 0 0;
  padding-left: 18px;
}

.a-checklist-card.highlighted {
  border: 2px solid var(--a-accent);
  background: #f0faf7;
}

.a-check-count {
  font-size: 12px;
  font-weight: 700;
  color: var(--a-accent);
  background: #e6f5f2;
  padding: 2px 8px;
  border-radius: 999px;
}

.a-checklist-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.a-check-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 11px;
  border: 1px solid var(--a-border);
  background: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.a-check-item.done {
  border-color: #86efac;
  background: #f0fdf4;
  color: #166534;
  text-decoration: line-through;
}

.a-link-btn {
  border: none;
  background: transparent;
  color: var(--a-accent);
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
}

.a-link-btn.danger {
  color: var(--a-danger);
}

.a-mini-timeline {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.a-mini-timeline li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  padding: 6px 8px;
  border-radius: 9px;
}

.a-mini-timeline li.current {
  background: #eefaf6;
  font-weight: 700;
}

.a-mini-timeline li.passed {
  color: var(--a-muted);
}

.a-mini-timeline li.skipped {
  color: #9ca3af;
  text-decoration: line-through;
}

.dot-status {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #cbd5e1;
}

.a-mini-timeline li.current .dot-status {
  background: var(--a-accent);
}

.a-mini-timeline li.passed .dot-status {
  background: var(--a-safe);
}

.a-mini-timeline .name {
  flex: 1;
}

.a-mini-timeline .meta {
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  color: var(--a-muted);
}

/* DONE VIEW */
.a-done-card {
  text-align: center;
  padding: 24px 18px;
  gap: 14px;
}

.a-done-badge {
  align-self: center;
  padding: 6px 14px;
  border-radius: 999px;
  background: #e6f6ef;
  color: #116945;
  font-size: 13px;
  font-weight: 800;
}

.a-done-card h2 {
  margin: 0;
  font-size: 22px;
}

.a-done-sub {
  margin: 0;
  font-size: 14px;
  color: var(--a-muted);
  line-height: 1.6;
}

.a-done-check {
  text-align: left;
  padding: 12px;
  border-radius: 14px;
  background: #faf9f5;
  border: 1px solid var(--a-border);
}

.a-done-check h3 {
  margin: 0 0 10px;
  font-size: 13.5px;
}

.a-done-actions {
  display: grid;
  grid-template-columns: 1fr 1.4fr;
  gap: 10px;
}

@media (max-width: 420px) {
  .a-big-time {
    font-size: 19px;
  }

  .a-checklist-grid {
    grid-template-columns: 1fr;
  }
}
</style>
