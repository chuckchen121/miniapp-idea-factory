<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { evaluate, formatFactor, formatTenth, type IngredientInput } from './lib/calc'
import { clearDraft, loadDraft, saveDraft } from './lib/storage'

const ingredients = ref<IngredientInput[]>([])
const targetFlour = ref('')
const fromDiameter = ref('')
const toDiameter = ref('')
const hydrated = ref(false)
const clearArmed = ref(false)
const notice = ref('')

const outcome = computed(() =>
  evaluate({
    ingredients: ingredients.value,
    targetFlour: targetFlour.value,
    fromDiameter: fromDiameter.value,
    toDiameter: toDiameter.value,
  }),
)

const phase = computed(() => {
  if (!hydrated.value) return 'loading'
  if (!outcome.value.ok && outcome.value.phase === 'empty') return 'empty'
  if (!outcome.value.ok && outcome.value.phase === 'invalid') return 'invalid'
  if (!outcome.value.ok) return 'editing'
  return 'success'
})

const statusText = computed(() => {
  if (phase.value === 'loading') return '正在读取本机记录'
  if (phase.value === 'empty') return '还没有原料'
  if (phase.value === 'editing') return '输入中'
  if (phase.value === 'invalid') return '校验未通过'
  return '已换算'
})

const statusTone = computed(() => {
  if (phase.value === 'success') return 'ok'
  if (phase.value === 'invalid') return 'danger'
  if (phase.value === 'editing') return 'warn'
  return 'neutral'
})

const issues = computed(() => (outcome.value.ok ? [] : outcome.value.issues))

function issueOn(rowId: string, field: 'name' | 'grams'): boolean {
  return issues.value.some((issue) => issue.rowId === rowId && issue.field === field)
}

function newId(): string {
  return crypto.randomUUID()
}

function addRow(): void {
  clearArmed.value = false
  notice.value = ''
  ingredients.value.push({
    id: newId(),
    name: '',
    grams: '',
    isFlour: ingredients.value.length === 0,
  })
  void nextTick(() => {
    const nodes = document.querySelectorAll<HTMLInputElement>('[data-name-input]')
    nodes[nodes.length - 1]?.focus()
  })
}

function removeRow(id: string): void {
  clearArmed.value = false
  ingredients.value = ingredients.value.filter((row) => row.id !== id)
}

function fillExample(): void {
  clearArmed.value = false
  notice.value = '已填入示例数字，可以再改。这不是菜谱库。'
  ingredients.value = [
    { id: newId(), name: '高筋面粉', grams: '500', isFlour: true },
    { id: newId(), name: '水', grams: '350', isFlour: false },
    { id: newId(), name: '细盐', grams: '10', isFlour: false },
  ]
  targetFlour.value = '500'
  fromDiameter.value = '18'
  toDiameter.value = '21'
}

function requestClear(): void {
  clearArmed.value = true
  notice.value = ''
}

function cancelClear(): void {
  clearArmed.value = false
}

function confirmClear(): void {
  ingredients.value = []
  targetFlour.value = ''
  fromDiameter.value = ''
  toDiameter.value = ''
  clearArmed.value = false
  notice.value = '已清空本机记录。'
  clearDraft()
}

onMounted(() => {
  const draft = loadDraft()
  if (draft) {
    ingredients.value = draft.ingredients
    targetFlour.value = draft.targetFlour
    fromDiameter.value = draft.fromDiameter
    toDiameter.value = draft.toDiameter
  }
  hydrated.value = true
})

watch(
  [ingredients, targetFlour, fromDiameter, toDiameter, hydrated],
  () => {
    if (!hydrated.value) return
    if (ingredients.value.length === 0 && !targetFlour.value && !fromDiameter.value && !toDiameter.value) {
      clearDraft()
      return
    }
    saveDraft({
      ingredients: ingredients.value,
      targetFlour: targetFlour.value,
      fromDiameter: fromDiameter.value,
      toDiameter: toDiameter.value,
    })
  },
  { deep: true },
)
</script>

<template>
  <main class="app" :data-phase="phase">
    <header class="hero">
      <svg class="mark" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="34" r="22" fill="#E0A15A" />
        <circle cx="32" cy="34" r="14" fill="#F6D7AE" />
        <path d="M18 28c6 4 10-2 16 2s8 6 14 2" fill="none" stroke="#A85B2A" stroke-width="2.4" stroke-linecap="round" />
        <circle cx="24" cy="18" r="6" fill="#FFF9F1" stroke="#E4D0BA" />
      </svg>
      <div>
        <h1>面团配比换模</h1>
        <p class="lede">面粉按 100%。先换到目标面粉克数，再乘圆模底面积。只保存在这台设备上。</p>
        <p class="status" :data-tone="statusTone">{{ statusText }}</p>
      </div>
    </header>

    <div class="actions">
      <button class="btn" type="button" @click="fillExample">填入示例</button>
      <button class="btn secondary" type="button" @click="addRow">添加原料</button>
      <button class="btn ghost" type="button" @click="requestClear">清空</button>
    </div>

    <div v-if="clearArmed" class="confirm">
      <span>确认清空原料、直径和本机记录？</span>
      <button class="btn" type="button" @click="confirmClear">确认清空</button>
      <button class="btn ghost" type="button" @click="cancelClear">取消</button>
    </div>

    <p v-if="notice" class="hint">{{ notice }}</p>

    <section v-if="phase === 'loading'" class="card loading" aria-live="polite">
      <p>正在读取本机记录…</p>
    </section>

    <section v-else-if="phase === 'empty'" class="card empty">
      <h2>还没有原料</h2>
      <p>添加一行，写上名称和克数，并把面粉标成基准。面粉合计会当成 100%，其他原料按它的百分比换算。</p>
      <p>也可以先点「填入示例」：高筋面粉 500g、水 350g、细盐 10g，圆模从 18cm 换到 21cm。示例只为走通计算，不是菜谱。</p>
    </section>

    <template v-else>
      <section class="card">
        <h2>原料</h2>
        <div v-for="row in ingredients" :key="row.id" class="row">
          <div class="fields">
            <label>
              名称
              <input
                v-model="row.name"
                data-name-input
                type="text"
                maxlength="24"
                :aria-invalid="issueOn(row.id, 'name')"
                placeholder="例如 水"
              />
            </label>
            <label>
              克数
              <input
                v-model="row.grams"
                type="text"
                inputmode="decimal"
                :aria-invalid="issueOn(row.id, 'grams')"
                placeholder="例如 10"
              />
            </label>
          </div>
          <div class="row-meta">
            <label class="check">
              <input v-model="row.isFlour" type="checkbox" />
              面粉基准
            </label>
            <button class="btn ghost" type="button" @click="removeRow(row.id)">删除</button>
          </div>
        </div>
      </section>

      <section class="card">
        <h2>目标面粉</h2>
        <label>
          目标面粉克数
          <input
            v-model="targetFlour"
            type="text"
            inputmode="decimal"
            :aria-invalid="issues.some((issue) => issue.field === 'target')"
            placeholder="例如 500"
          />
        </label>
        <p class="hint">各原料先按「占原面粉的百分比」缩到这个克数，然后再乘底面积倍数。</p>
      </section>

      <section class="card">
        <h2>圆模底面积</h2>
        <div class="pair">
          <label>
            原直径（厘米）
            <input
              v-model="fromDiameter"
              type="text"
              inputmode="decimal"
              :aria-invalid="issues.some((issue) => issue.field === 'from')"
              placeholder="18"
            />
          </label>
          <label>
            新直径（厘米）
            <input
              v-model="toDiameter"
              type="text"
              inputmode="decimal"
              :aria-invalid="issues.some((issue) => issue.field === 'to')"
              placeholder="21"
            />
          </label>
        </div>
        <p class="note">高度不同要自己看火。倍数只看底面积：(新直径 / 原直径)²。</p>
      </section>

      <section
        v-if="phase !== 'success'"
        class="card"
        :style="phase === 'invalid' ? { background: 'var(--danger-bg)' } : { background: 'var(--warn-bg)' }"
        role="alert"
      >
        <h2>{{ phase === 'invalid' ? '还不能换算' : '还差这些' }}</h2>
        <ul class="issues">
          <li v-for="(issue, index) in issues" :key="`${issue.field}-${index}`">{{ issue.message }}</li>
        </ul>
      </section>

      <section v-else-if="outcome.ok" class="card" style="background: var(--ok-bg)" aria-live="polite">
        <div class="result-head">
          <h2>换算结果</h2>
          <p class="factor" data-factor>{{ formatFactor(outcome.factor) }}</p>
        </div>
        <p class="hint">
          底面积倍数 = ({{ outcome.toDiameter }} / {{ outcome.fromDiameter }})²，这里显示 4 位小数。克数用完整倍数计算，再四舍五入到 0.1g。
        </p>
        <div class="meta">
          <span>原面粉合计 {{ formatTenth(outcome.flourTotal) }}g = 100%</span>
          <span>目标面粉 {{ formatTenth(outcome.targetFlour) }}g</span>
        </div>
        <ul class="result-list">
          <li v-for="row in outcome.rows" :key="row.id">
            <span>{{ row.name }}</span>
            <strong data-grams>{{ formatTenth(row.grams) }}g</strong>
            <span class="percent" data-percent>占面粉 {{ formatTenth(row.percent) }}%</span>
          </li>
        </ul>
        <p class="note">高度不同要自己看火。</p>
      </section>
    </template>

    <p class="footer">
      这是本地网页 Demo，不是微信小程序，也不代表审核结论。计算不上传。高度不参与。示例数字不是菜谱库。
    </p>
  </main>
</template>
