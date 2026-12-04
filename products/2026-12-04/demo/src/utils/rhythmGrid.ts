export type GrooveStyle = 'straight' | 'backbeat' | 'sparse'

export interface DrumCell {
  on: boolean
  locked: boolean
}

export const ROW_LABELS = ['底鼓', '军鼓', '踩镲'] as const
export const STEPS = 16

export function emptyGrid(): DrumCell[][] {
  return ROW_LABELS.map(() =>
    Array.from({ length: STEPS }, () => ({ on: false, locked: false })),
  )
}

export function cloneGrid(grid: DrumCell[][]): DrumCell[][] {
  return grid.map((row) => row.map((cell) => ({ ...cell })))
}

function writeCell(grid: DrumCell[][], row: number, step: number, on: boolean, onlyHat: boolean) {
  if (onlyHat && row !== 2) return
  const cell = grid[row][step]
  if (cell.locked) return
  cell.on = on
}

export function unlockedTargets(grid: DrumCell[][], onlyHat: boolean): number {
  let count = 0
  grid.forEach((row, rowIndex) => {
    if (onlyHat && rowIndex !== 2) return
    row.forEach((cell) => {
      if (!cell.locked) count += 1
    })
  })
  return count
}

export function regenerate(
  grid: DrumCell[][],
  style: GrooveStyle,
  onlyHat: boolean,
  rng: () => number = Math.random,
): number {
  const targets = unlockedTargets(grid, onlyHat)
  if (targets === 0) return 0
  for (let row = 0; row < grid.length; row += 1) {
    if (onlyHat && row !== 2) continue
    for (let step = 0; step < STEPS; step += 1) {
      if (!grid[row][step].locked) grid[row][step].on = false
    }
  }
  for (let step = 0; step < STEPS; step += 1) {
    if (style === 'straight') {
      if (step % 4 === 0) writeCell(grid, 0, step, true, onlyHat)
      if (step % 8 === 4) writeCell(grid, 1, step, true, onlyHat)
      if (step % 2 === 0) writeCell(grid, 2, step, true, onlyHat)
      if (step % 4 === 3 && rng() < 0.35) writeCell(grid, 0, step, true, onlyHat)
    } else if (style === 'backbeat') {
      if (step === 0 || step === 3 || step === 6 || step === 10) writeCell(grid, 0, step, true, onlyHat)
      if (step === 4 || step === 12) writeCell(grid, 1, step, true, onlyHat)
      if (step % 2 === 1) writeCell(grid, 2, step, true, onlyHat)
      if (step % 4 === 2 && rng() < 0.25) writeCell(grid, 1, step, true, onlyHat)
    } else {
      if (step % 8 === 0 || (step % 8 === 3 && rng() < 0.7)) writeCell(grid, 0, step, true, onlyHat)
      if (step % 8 === 4) writeCell(grid, 1, step, true, onlyHat)
      if (rng() < 0.28) writeCell(grid, 2, step, true, onlyHat)
    }
  }
  return targets
}

export function anyOn(grid: DrumCell[][]): boolean {
  return grid.some((row) => row.some((cell) => cell.on))
}

export function clearUnlocked(grid: DrumCell[][]) {
  grid.forEach((row) => {
    row.forEach((cell) => {
      if (!cell.locked) cell.on = false
    })
  })
}

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1
  return buffer
}

export class DrumLoop {
  currentStep = 0
  private timer = 0
  private nextTime = 0
  private step = 0
  private noise: AudioBuffer | null = null
  private marks: { step: number; time: number }[] = []

  constructor(
    private ctx: AudioContext,
    private read: () => { grid: DrumCell[][]; bpm: number },
  ) {}

  start() {
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    if (!this.noise) this.noise = noiseBuffer(this.ctx)
    this.nextTime = this.ctx.currentTime + 0.06
    this.step = 0
    this.currentStep = 0
    this.marks = []
    window.clearInterval(this.timer)
    this.timer = window.setInterval(() => this.pump(), 25)
  }

  stop() {
    window.clearInterval(this.timer)
    this.timer = 0
  }

  get running(): boolean {
    return this.timer !== 0
  }

  visibleStep(now: number): number {
    let step = this.currentStep
    for (const mark of this.marks) {
      if (mark.time <= now + 0.03) step = mark.step
    }
    return step
  }

  private pump() {
    const horizon = this.ctx.currentTime + 0.12
    while (this.nextTime < horizon) {
      this.schedule(this.step, this.nextTime)
      const { bpm } = this.read()
      const seconds = 60 / Math.min(200, Math.max(60, bpm)) / 4
      this.nextTime += seconds
      this.step = (this.step + 1) % STEPS
    }
  }

  private schedule(step: number, time: number) {
    this.marks.push({ step, time })
    if (this.marks.length > 24) this.marks.shift()
    const { grid } = this.read()
    if (grid[0]?.[step]?.on) this.kick(time)
    if (grid[1]?.[step]?.on) this.snare(time)
    if (grid[2]?.[step]?.on) this.hat(time)
  }

  private env(gain: GainNode, time: number, peak: number, hold: number, release: number) {
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime(peak, time + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + hold + release)
  }

  private kick(time: number) {
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(148, time)
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.12)
    this.env(gain, time, 0.7, 0.02, 0.16)
    osc.connect(gain)
    gain.connect(this.ctx.destination)
    osc.start(time)
    osc.stop(time + 0.2)
  }

  private snare(time: number) {
    if (!this.noise) return
    const src = this.ctx.createBufferSource()
    src.buffer = this.noise
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = 1400
    const gain = this.ctx.createGain()
    this.env(gain, time, 0.35, 0.01, 0.1)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.ctx.destination)
    src.start(time)
    src.stop(time + 0.16)
    const osc = this.ctx.createOscillator()
    const tone = this.ctx.createGain()
    osc.frequency.value = 190
    this.env(tone, time, 0.18, 0.01, 0.08)
    osc.connect(tone)
    tone.connect(this.ctx.destination)
    osc.start(time)
    osc.stop(time + 0.12)
  }

  private hat(time: number) {
    if (!this.noise) return
    const src = this.ctx.createBufferSource()
    src.buffer = this.noise
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = 6000
    const gain = this.ctx.createGain()
    this.env(gain, time, 0.16, 0.005, 0.04)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.ctx.destination)
    src.start(time)
    src.stop(time + 0.06)
  }
}
