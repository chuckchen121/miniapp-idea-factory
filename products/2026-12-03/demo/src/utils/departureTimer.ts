export type StepKind = 'normal' | 'optional' | 'buffer'

export interface RoutineStep {
  id: string
  name: string
  minutes: number
  kind: StepKind
}

export interface ScheduledStep extends RoutineStep {
  startMinOfDay: number
  endMinOfDay: number
  startLabel: string
  endLabel: string
}

export interface ChecklistItem {
  id: string
  label: string
  checked: boolean
}

export interface DepartureState {
  departureTime: string // HH:MM
  steps: RoutineStep[]
  checklist: ChecklistItem[]
  soundEnabled: boolean
}

export interface RescueStepRuntime {
  id: string
  name: string
  originalMinutes: number
  remainingSeconds: number
  kind: StepKind
  skipped: boolean
  compressedSeconds: number
}

export interface RescueResult {
  recoveredSeconds: number
  actions: string[]
  remainingDelaySeconds: number
}

export const STORAGE_KEY_A = 'miniapp_2026_12_03_departure_timer_v1'

export const DEFAULT_CHECKLIST: ChecklistItem[] = [
  { id: 'keys', label: '钥匙 / 门禁卡', checked: false },
  { id: 'phone', label: '手机（电量充足）', checked: false },
  { id: 'powerbank', label: '充电宝 / 耳机', checked: false },
  { id: 'idcard', label: '身份证 / 工牌 / 交通卡', checked: false },
]

export interface RoutineTemplate {
  key: 'commute' | 'train' | 'bedtime' | 'empty'
  label: string
  desc: string
  departureTime: string
  steps: Omit<RoutineStep, 'id'>[]
}

export const ROUTINE_TEMPLATES: RoutineTemplate[] = [
  {
    key: 'commute',
    label: '早八通勤',
    desc: '经典早八 45 分钟防迟到',
    departureTime: '08:00',
    steps: [
      { name: '洗漱刷牙洁面', minutes: 10, kind: 'normal' },
      { name: '基础护肤 / 化淡妆', minutes: 12, kind: 'normal' },
      { name: '挑衣服换装整理', minutes: 8, kind: 'normal' },
      { name: '选做：手冲咖啡 / 烤吐司', minutes: 6, kind: 'optional' },
      { name: '防磨蹭弹性缓冲', minutes: 5, kind: 'buffer' },
      { name: '穿鞋核对随身物出门', minutes: 4, kind: 'normal' },
    ],
  },
  {
    key: 'train',
    label: '赶高铁',
    desc: '发车前证件与打车留余量',
    departureTime: '09:30',
    steps: [
      { name: '核对身份证/充电器装包', minutes: 8, kind: 'normal' },
      { name: '洗漱换外出服', minutes: 12, kind: 'normal' },
      { name: '选做：整理桌面倒垃圾', minutes: 5, kind: 'optional' },
      { name: '叫车与下楼等车缓冲', minutes: 8, kind: 'buffer' },
      { name: '锁门关电出发去站点', minutes: 5, kind: 'normal' },
    ],
  },
  {
    key: 'bedtime',
    label: '睡前洗漱',
    desc: '23:30 准点上床防熬夜',
    departureTime: '23:30',
    steps: [
      { name: '放下手机准备次日衣物', minutes: 5, kind: 'normal' },
      { name: '洗澡吹头发', minutes: 18, kind: 'normal' },
      { name: '刷牙与夜间护肤', minutes: 8, kind: 'normal' },
      { name: '选做：拉伸放松 5 分钟', minutes: 5, kind: 'optional' },
      { name: '睡前收尾缓冲', minutes: 4, kind: 'buffer' },
    ],
  },
  {
    key: 'empty',
    label: '清空重来',
    desc: '空白自定义流程',
    departureTime: '08:30',
    steps: [],
  },
]

let seq = 1
export function makeId(prefix = 'step'): string {
  seq += 1
  return `${prefix}_${Date.now().toString(36)}_${seq}`
}

export function buildStepsFromTemplate(key: RoutineTemplate['key']): {
  departureTime: string
  steps: RoutineStep[]
} {
  const tpl = ROUTINE_TEMPLATES.find((t) => t.key === key) || ROUTINE_TEMPLATES[0]
  return {
    departureTime: tpl.departureTime,
    steps: tpl.steps.map((s) => ({ ...s, id: makeId('st') })),
  }
}

export function parseTimeToMinutes(hhmm: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim())
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

export function formatMinutesOfDay(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440
  const hh = Math.floor(normalized / 60)
  const mm = normalized % 60
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

export function formatSecondsClock(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds))
  const m = Math.floor(safe / 60)
  const s = safe % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function computeBackwardSchedule(
  departureTime: string,
  steps: RoutineStep[],
): {
  valid: boolean
  totalMinutes: number
  mustStartMinOfDay: number
  mustStartLabel: string
  scheduled: ScheduledStep[]
  diffFromNowMinutes: number
} {
  const depMin = parseTimeToMinutes(departureTime)
  if (depMin === null) {
    return {
      valid: false,
      totalMinutes: 0,
      mustStartMinOfDay: 0,
      mustStartLabel: '--:--',
      scheduled: [],
      diffFromNowMinutes: 0,
    }
  }

  const totalMinutes = steps.reduce((sum, s) => sum + s.minutes, 0)
  let cursor = depMin
  const reversed: ScheduledStep[] = []
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    const step = steps[i]
    const endMin = cursor
    const startMin = cursor - step.minutes
    reversed.push({
      ...step,
      startMinOfDay: startMin,
      endMinOfDay: endMin,
      startLabel: formatMinutesOfDay(startMin),
      endLabel: formatMinutesOfDay(endMin),
    })
    cursor = startMin
  }
  const scheduled = reversed.reverse()
  const mustStartMinOfDay = depMin - totalMinutes

  const now = new Date()
  const nowMin = now.getHours() * 60 + now.getMinutes()
  // Shortest signed delta to mustStart within [-720, +720] so cross-midnight feels intuitive
  let diff = ((mustStartMinOfDay % 1440) + 1440) % 1440 - nowMin
  if (diff > 720) diff -= 1440
  if (diff < -720) diff += 1440

  return {
    valid: true,
    totalMinutes,
    mustStartMinOfDay,
    mustStartLabel: formatMinutesOfDay(mustStartMinOfDay),
    scheduled,
    diffFromNowMinutes: diff,
  }
}

/**
 * Compress upcoming buffer steps first, then skip upcoming optional steps
 * to absorb delaySeconds and realign departure deadline.
 */
export function applyEmergencyRescue(
  runtimeSteps: RescueStepRuntime[],
  currentIndex: number,
  delaySeconds: number,
): RescueResult {
  let needToRecover = Math.max(0, Math.round(delaySeconds))
  const actions: string[] = []
  let recovered = 0

  if (needToRecover <= 0) {
    return { recoveredSeconds: 0, actions: [], remainingDelaySeconds: 0 }
  }

  // Pass 1: Compress buffer steps (including current if buffer, and future buffers)
  for (let i = currentIndex; i < runtimeSteps.length && needToRecover > 0; i += 1) {
    const st = runtimeSteps[i]
    if (st.skipped || st.kind !== 'buffer') continue
    const minKeep = i === currentIndex ? 30 : 0
    const compressible = Math.max(0, Math.floor(st.remainingSeconds) - minKeep)
    if (compressible <= 0) continue
    const cut = Math.min(compressible, needToRecover)
    st.remainingSeconds -= cut
    st.compressedSeconds += cut
    if (st.remainingSeconds <= 0 && i > currentIndex) {
      st.skipped = true
      actions.push(`压缩并清零缓冲「${st.name}」（追回 ${Math.round(cut / 60 * 10) / 10} 分钟）`)
    } else {
      actions.push(`压缩缓冲「${st.name}」-${Math.round(cut / 60 * 10) / 10} 分钟`)
    }
    needToRecover -= cut
    recovered += cut
  }

  // Pass 2: Skip upcoming optional steps
  for (let i = currentIndex + 1; i < runtimeSteps.length && needToRecover > 0; i += 1) {
    const st = runtimeSteps[i]
    if (st.skipped || st.kind !== 'optional' || st.remainingSeconds <= 0) continue
    const saved = Math.floor(st.remainingSeconds)
    st.skipped = true
    st.compressedSeconds += saved
    st.remainingSeconds = 0
    needToRecover = Math.max(0, needToRecover - saved)
    recovered += saved
    actions.push(`跳过选做项「${st.name}」（追回 ${Math.round(saved / 60 * 10) / 10} 分钟）`)
  }

  // Pass 3: If current step itself is optional and delay still remains, allow trimming it
  if (needToRecover > 0 && currentIndex < runtimeSteps.length) {
    const cur = runtimeSteps[currentIndex]
    if (!cur.skipped && cur.kind === 'optional' && cur.remainingSeconds > 20) {
      const cut = Math.min(Math.floor(cur.remainingSeconds - 15), needToRecover)
      cur.remainingSeconds -= cut
      cur.compressedSeconds += cut
      needToRecover -= cut
      recovered += cut
      actions.push(`精简当前选做「${cur.name}」-${Math.round(cut / 60 * 10) / 10} 分钟`)
    }
  }

  return {
    recoveredSeconds: recovered,
    actions,
    remainingDelaySeconds: needToRecover,
  }
}

let audioCtx: AudioContext | null = null

export function playGentleChime(type: 'step' | 'finish' | 'rescue'): void {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    if (!audioCtx) audioCtx = new Ctx()
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume()
    }
    const now = audioCtx.currentTime
    const notes =
      type === 'finish'
        ? [523.25, 659.25, 783.99, 1046.5]
        : type === 'rescue'
          ? [587.33, 783.99]
          : [523.25, 659.25]

    notes.forEach((freq, idx) => {
      if (!audioCtx) return
      const osc = audioCtx.createOscillator()
      const gain = audioCtx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + idx * 0.12)
      gain.gain.setValueAtTime(0.0001, now + idx * 0.12)
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.12 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.12 + 0.28)
      osc.connect(gain)
      gain.connect(audioCtx.destination)
      osc.start(now + idx * 0.12)
      osc.stop(now + idx * 0.12 + 0.3)
    })
  } catch {
    // Ignore audio context restrictions when autoplay is blocked
  }
}

export function loadDepartureState(): DepartureState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_A)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DepartureState>
      if (typeof parsed.departureTime === 'string' && Array.isArray(parsed.steps)) {
        return {
          departureTime: parsed.departureTime,
          steps: parsed.steps
            .filter((s) => s && typeof s.name === 'string' && typeof s.minutes === 'number' && s.minutes > 0)
            .map((s) => ({
              id: s.id || makeId('st'),
              name: s.name,
              minutes: Math.min(180, Math.max(1, Math.round(s.minutes))),
              kind: s.kind === 'optional' || s.kind === 'buffer' ? s.kind : 'normal',
            })),
          checklist:
            Array.isArray(parsed.checklist) && parsed.checklist.length > 0
              ? parsed.checklist.map((c) => ({
                  id: String(c.id || makeId('chk')),
                  label: String(c.label || ''),
                  checked: Boolean(c.checked),
                }))
              : DEFAULT_CHECKLIST.map((c) => ({ ...c })),
          soundEnabled: parsed.soundEnabled !== false,
        }
      }
    }
  } catch {
    // Fall back to default template
  }
  const tpl = buildStepsFromTemplate('commute')
  return {
    departureTime: tpl.departureTime,
    steps: tpl.steps,
    checklist: DEFAULT_CHECKLIST.map((c) => ({ ...c })),
    soundEnabled: true,
  }
}

export function saveDepartureState(state: DepartureState): void {
  try {
    localStorage.setItem(STORAGE_KEY_A, JSON.stringify(state))
  } catch {
    // Ignore storage quota errors
  }
}
