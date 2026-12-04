<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  FIXED,
  ORDERS,
  judgeTeeth,
  outputPerInput,
  verdictCopy,
  wantedPerInput,
} from '../utils/gearRatio'

const index = ref(0)
const teeth = ref(24)
const inputDeg = ref(0)
const outputDeg = ref(0)
const spinning = ref(false)
const finished = ref(false)
const ran = ref(false)

const order = computed(() => ORDERS[index.value])
const verdict = computed(() => judgeTeeth(teeth.value, order.value.inputTurns))
const got = computed(() => outputPerInput(teeth.value))
const want = computed(() => wantedPerInput(order.value.inputTurns))

const ratioText = computed(() => {
  if (verdict.value === 'invalid') return '齿数要在 8 到 60。'
  return `(${FIXED.a}/${FIXED.b}) × (${teeth.value}/${FIXED.d}) = ${trim(got.value)}，订单要 ${trim(want.value)}。`
})

function trim(value: number): string {
  return String(Math.round(value * 10000) / 10000)
}

function run() {
  ran.value = true
  spinning.value = false
  inputDeg.value = 0
  outputDeg.value = 0
  const turns = outputPerInput(teeth.value)
  requestAnimationFrame(() => {
    spinning.value = true
    inputDeg.value = 360 * order.value.inputTurns
    outputDeg.value = 360 * order.value.inputTurns * (Number.isFinite(turns) ? turns : 0)
  })
}

function bump(delta: number) {
  teeth.value = Math.min(60, Math.max(8, teeth.value + delta))
}

function nextOrder() {
  if (index.value >= ORDERS.length - 1) {
    finished.value = true
    return
  }
  index.value += 1
  teeth.value = 24
  ran.value = false
  spinning.value = false
  inputDeg.value = 0
  outputDeg.value = 0
}

function again() {
  index.value = 0
  teeth.value = 24
  finished.value = false
  ran.value = false
  spinning.value = false
  inputDeg.value = 0
  outputDeg.value = 0
}
</script>

<template>
  <section class="page">
    <p class="kicker">TOP3 · 一张订单</p>
    <h1>齿比对照</h1>
    <p class="lead">
      输入轮 {{ FIXED.a }} 齿，中间大轮 {{ FIXED.b }} 齿，输出轮 {{ FIXED.d }} 齿。只改和中间大轮同轴的小轮。公式一直写在下面。
    </p>

    <p v-if="finished" class="status good" data-testid="gear-status">三张订单的齿数都对上了。</p>
    <template v-else>
      <p class="order" data-testid="gear-order">第 {{ index + 1 }} / {{ ORDERS.length }} 张 · {{ order.title }}</p>
      <div class="dials">
        <div class="dial">
          <span>输入</span>
          <div class="face">
            <i class="hand" :class="{ spinning }" :style="{ transform: `rotate(${inputDeg}deg)` }" />
          </div>
        </div>
        <div class="dial">
          <span>输出</span>
          <div class="face out">
            <i class="hand" :class="{ spinning }" :style="{ transform: `rotate(${outputDeg}deg)` }" />
            <b>目标</b>
          </div>
        </div>
      </div>

      <div class="stepper">
        <button type="button" data-testid="gear-dec" @click="bump(-1)">−</button>
        <label>
          中间小轮
          <input v-model.number="teeth" data-testid="gear-teeth" type="number" min="8" max="60" step="1" />
          齿
        </label>
        <button type="button" data-testid="gear-inc" @click="bump(1)">+</button>
      </div>
      <p class="formula" data-testid="gear-formula">{{ ratioText }}</p>
      <p
        class="status"
        :class="{ good: ran && verdict === 'exact', bad: ran && verdict !== 'exact' }"
        data-testid="gear-status"
      >
        {{ ran ? verdictCopy(verdict) : '先改齿数，再按走时。起始 24 齿通常对不上第一张订单。' }}
      </p>
      <div class="row">
        <button type="button" data-testid="gear-run" @click="run">走时</button>
        <button type="button" data-testid="gear-next" :disabled="verdict !== 'exact'" @click="nextOrder">下一张订单</button>
      </div>
    </template>
    <button v-if="finished" type="button" class="ghost again" @click="again">从第一张再来</button>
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
  color: #0f766e;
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
.order,
.formula {
  color: #3e4c63;
  line-height: 1.55;
}

.dials {
  display: flex;
  gap: 18px;
  margin: 8px 0 4px;
}

.dial {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  font-weight: 750;
}

.face {
  position: relative;
  width: 112px;
  height: 112px;
  border-radius: 50%;
  background:
    radial-gradient(circle at center, transparent 0 46px, #1e3a5f 47px 49px, transparent 50px),
    #fff;
  border: 1px solid #c9d4e3;
}

.face.out b {
  position: absolute;
  top: 8px;
  left: 0;
  right: 0;
  text-align: center;
  font-size: 11px;
  color: #0f766e;
}

.hand {
  position: absolute;
  left: 54px;
  top: 18px;
  width: 3px;
  height: 38px;
  background: #9a3412;
  transform-origin: 50% 38px;
}

.hand.spinning {
  transition: transform 1.2s linear;
}

.stepper {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.stepper label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 750;
}

input {
  width: 72px;
  min-height: 44px;
  border-radius: 12px;
  border: 1px solid #c9d4e3;
  text-align: center;
  font-size: 1.2rem;
}

button {
  min-width: 44px;
  min-height: 44px;
  border: 0;
  border-radius: 999px;
  padding: 0 16px;
  background: #1e3a5f;
  color: #f8fafc;
  font-weight: 750;
}

.row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

button:disabled {
  opacity: 0.45;
}

.ghost,
.again {
  background: #e4eaf2;
  color: #142033;
}

.status.good {
  color: #0f766e;
  font-weight: 750;
}

.status.bad {
  color: #9f1239;
}

.again {
  margin-top: 12px;
}
</style>
