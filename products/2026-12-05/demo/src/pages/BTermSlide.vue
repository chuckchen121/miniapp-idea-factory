<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  PROBLEMS,
  cloneEquation,
  formatSide,
  hintConstantId,
  isSolved,
  moveTerm,
  type Equation,
  type Side,
} from '../utils/termSlide'

const index = ref(0)
const equation = ref<Equation>(cloneEquation(PROBLEMS[0].equation))
const selected = ref<string | null>(null)
const hint = ref<string | null>(null)
const message = ref('点一个数字，再点另一边。符号会反过来。')
const cleared = ref(0)

const problem = computed(() => PROBLEMS[index.value])
const solved = computed(() => isSolved(equation.value, problem.value.answer))
const finished = computed(() => cleared.value >= PROBLEMS.length)

function resetCurrent() {
  equation.value = cloneEquation(problem.value.equation)
  selected.value = null
  hint.value = null
  message.value = '点一个数字，再点另一边。符号会反过来。'
}

function choose(id: string) {
  if (solved.value) return
  selected.value = id
  message.value = '再点等号的另一边。'
}

function drop(side: Side) {
  if (!selected.value || solved.value) {
    message.value = '先点一个数字。'
    return
  }
  const moved = moveTerm(equation.value, selected.value, side)
  if (!moved.ok) {
    if (!hint.value) hint.value = hintConstantId(equation.value)
    message.value = moved.message
    selected.value = null
    return
  }
  equation.value = moved.equation
  selected.value = null
  hint.value = null
  if (isSolved(equation.value, problem.value.answer)) {
    message.value = `左边只剩 x，右边是 ${problem.value.answer}。`
    return
  }
  message.value = moved.message
}

function nextProblem() {
  if (index.value >= PROBLEMS.length - 1) {
    cleared.value = PROBLEMS.length
    message.value = '三道都移完了。'
    return
  }
  cleared.value = Math.max(cleared.value, index.value + 1)
  index.value += 1
  resetCurrent()
}

function again() {
  index.value = 0
  cleared.value = 0
  resetCurrent()
}
</script>

<template>
  <section class="page">
    <p class="kicker">TOP2 · 一道方程</p>
    <h1>错一步移项</h1>
    <p class="lead">只做一元一次。非法的挪动会弹回；这一局的第一次错误，才会标出可以挪的数字。</p>

    <p v-if="finished" class="status good" data-testid="term-status">三道都移完了。x 都单独留在左边。</p>
    <template v-else>
      <p class="progress">第 {{ index + 1 }} / {{ PROBLEMS.length }} 题 · {{ problem.prompt }}</p>
      <div class="board" data-testid="term-board">
        <div class="side" data-testid="side-left" @click="drop('left')">
          <span class="side-label">左边</span>
          <button
            v-for="term in equation.left"
            :key="term.id"
            type="button"
            class="term"
            :class="{ on: selected === term.id, hint: hint === term.id }"
            :data-testid="`term-${term.id}`"
            @click.stop="choose(term.id)"
          >
            {{ term.kind === 'x' ? 'x' : term.n }}
          </button>
          <span v-if="equation.left.length === 0" class="empty">0</span>
        </div>
        <div class="eq" aria-hidden="true">=</div>
        <div class="side" data-testid="side-right" @click="drop('right')">
          <span class="side-label">右边</span>
          <button
            v-for="term in equation.right"
            :key="term.id"
            type="button"
            class="term"
            :class="{ on: selected === term.id, hint: hint === term.id }"
            :data-testid="`term-${term.id}`"
            @click.stop="choose(term.id)"
          >
            {{ term.kind === 'x' ? 'x' : term.n }}
          </button>
          <span v-if="equation.right.length === 0" class="empty">0</span>
        </div>
      </div>
      <p class="readout" data-testid="term-readout">{{ formatSide(equation.left) }} = {{ formatSide(equation.right) }}</p>
      <p class="status" :class="{ good: solved }" data-testid="term-status">{{ message }}</p>
      <div class="row">
        <button type="button" data-testid="term-next" :disabled="!solved" @click="nextProblem">下一题</button>
        <button type="button" class="ghost" @click="resetCurrent">这题重来</button>
      </div>
    </template>
    <button v-if="finished" type="button" class="ghost again" @click="again">从第一题再来</button>
  </section>
</template>

<style scoped>
.page {
  max-width: 640px;
  margin: 0 auto;
  padding: 22px 16px 48px;
}

.kicker {
  margin: 0;
  color: #9a3412;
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
.progress {
  color: #3e4c63;
  line-height: 1.55;
}

.board {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 8px;
  align-items: stretch;
  margin-top: 12px;
}

.side {
  min-height: 148px;
  padding: 12px;
  border-radius: 16px;
  background: #fff;
  border: 1px dashed #c9d4e3;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-content: flex-start;
}

.side-label,
.empty {
  width: 100%;
  color: #64748b;
  font-size: 12px;
  font-weight: 700;
}

.eq {
  align-self: center;
  font-size: 1.8rem;
  font-weight: 750;
}

.term {
  min-width: 52px;
  min-height: 44px;
  border-radius: 12px;
  border: 1px solid #d6dee8;
  background: #f8fafc;
  font-size: 1.15rem;
  font-weight: 750;
}

.term.on {
  border-color: #1e3a5f;
  background: #e8eef7;
}

.term.hint {
  outline: 2px solid #ea580c;
  outline-offset: 2px;
}

.readout {
  font-variant-numeric: tabular-nums;
  font-size: 1.25rem;
  font-weight: 750;
}

.status.good {
  color: #0f766e;
  font-weight: 750;
}

.row {
  display: flex;
  gap: 8px;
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

.again {
  margin-top: 12px;
}
</style>
