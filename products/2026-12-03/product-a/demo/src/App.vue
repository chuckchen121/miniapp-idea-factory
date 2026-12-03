<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import ShopCanvas from './components/ShopCanvas.vue'
import Toast from './components/Toast.vue'
import { drawBusinessCard } from './lib/drawShop'
import {
  DEFAULT_SHOP,
  PROP_OPTIONS,
  ROOFS,
  WALL_COLORS,
  type PropId,
  type RoofId,
  type ShopState,
  type WallColorId,
} from './types'

const shop = reactive<ShopState>({
  ...DEFAULT_SHOP,
  props: { ...DEFAULT_SHOP.props },
})

const nameTouched = ref(false)
const downloading = ref(false)
const toastMsg = ref('')
const toastVisible = ref(false)
let toastTimer: ReturnType<typeof setTimeout> | null = null

const nameError = computed(() => nameTouched.value && !shop.shopName.trim())
const canExport = computed(() => !!shop.shopName.trim())

const wallIds = Object.keys(WALL_COLORS) as WallColorId[]
const roofIds = Object.keys(ROOFS) as RoofId[]

function showToast(msg: string) {
  toastMsg.value = msg
  toastVisible.value = true
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastVisible.value = false
  }, 2200)
}

function toggleProp(id: PropId) {
  shop.props[id] = !shop.props[id]
}

function onNameBlur() {
  nameTouched.value = true
}

async function downloadCard() {
  nameTouched.value = true
  if (!canExport.value) {
    showToast('请填写店名')
    return
  }

  downloading.value = true
  try {
    const canvas = document.createElement('canvas')
    drawBusinessCard(canvas, shop)
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png'),
    )
    if (!blob) throw new Error('blob failed')

    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${shop.shopName.trim().slice(0, 12)}-铺子名片.png`
    a.click()
    URL.revokeObjectURL(url)
    showToast('已保存图片')
  } catch {
    showToast('当前环境无法下载，请尝试复制文案')
  } finally {
    downloading.value = false
  }
}

async function copyIntro() {
  nameTouched.value = true
  if (!canExport.value) {
    showToast('请填写店名')
    return
  }
  const text = [
    `【${shop.shopName.trim()}】`,
    shop.tagline.trim() || '欢迎光临',
    shop.signText.trim() ? `招牌：${shop.signText.trim()}` : '',
    '—— 来自「铺子名片」',
  ]
    .filter(Boolean)
    .join('\n')

  try {
    await navigator.clipboard.writeText(text)
    showToast('已复制介绍')
  } catch {
    // fallback for older browsers
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.left = '-9999px'
    document.body.appendChild(ta)
    ta.select()
    try {
      document.execCommand('copy')
      showToast('已复制介绍')
    } catch {
      showToast('复制失败，请手动长按选择')
    }
    document.body.removeChild(ta)
  }
}
</script>

<template>
  <div class="page">
    <header class="hero">
      <h1 class="brand">铺子名片</h1>
      <p class="tag">拼一个像素小铺，生成可转发的店铺介绍卡</p>
    </header>

    <section class="panel preview-panel" aria-labelledby="facade-title">
      <div class="panel-head">
        <h2 id="facade-title">门面预览</h2>
        <span class="hint">实时更新</span>
      </div>
      <ShopCanvas :state="shop" />
    </section>

    <section class="panel" aria-labelledby="customize-title">
      <h2 id="customize-title">定制门面</h2>

      <div class="field">
        <span class="label">墙色</span>
        <div class="swatches" role="listbox" aria-label="墙色">
          <button
            v-for="id in wallIds"
            :key="id"
            type="button"
            class="swatch"
            role="option"
            :aria-selected="shop.wallColor === id"
            :class="{ active: shop.wallColor === id }"
            :title="WALL_COLORS[id].label"
            :style="{ background: WALL_COLORS[id].hex }"
            @click="shop.wallColor = id"
          >
            <span class="sr">{{ WALL_COLORS[id].label }}</span>
          </button>
        </div>
      </div>

      <div class="field">
        <span class="label">屋顶</span>
        <div class="chips">
          <button
            v-for="id in roofIds"
            :key="id"
            type="button"
            class="chip"
            :class="{ active: shop.roof === id }"
            @click="shop.roof = id"
          >
            <i class="dot" :style="{ background: ROOFS[id].main }" />
            {{ ROOFS[id].label }}
          </button>
        </div>
      </div>

      <div class="field">
        <label class="label" for="sign">招牌文字</label>
        <input
          id="sign"
          v-model="shop.signText"
          class="input"
          type="text"
          maxlength="6"
          placeholder="最多 6 字"
        />
      </div>

      <div class="field">
        <span class="label">摆件</span>
        <div class="chips">
          <button
            v-for="opt in PROP_OPTIONS"
            :key="opt.id"
            type="button"
            class="chip"
            :class="{ active: shop.props[opt.id] }"
            :aria-pressed="shop.props[opt.id]"
            @click="toggleProp(opt.id)"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>
    </section>

    <section class="panel" aria-labelledby="copy-title">
      <h2 id="copy-title">店铺文案</h2>

      <div class="field">
        <label class="label" for="shop-name">
          店名 <span class="req">*</span>
        </label>
        <input
          id="shop-name"
          v-model="shop.shopName"
          class="input"
          :class="{ error: nameError }"
          type="text"
          maxlength="12"
          placeholder="例如：午后小铺"
          @blur="onNameBlur"
          @input="nameTouched = true"
        />
        <p v-if="nameError" class="error-text">请填写店名</p>
      </div>

      <div class="field">
        <label class="label" for="tagline">一句话介绍</label>
        <textarea
          id="tagline"
          v-model="shop.tagline"
          class="input area"
          maxlength="40"
          rows="2"
          placeholder="例如：手作甜点 · 预约可取"
        />
      </div>
    </section>

    <section class="panel card-panel" aria-labelledby="card-title">
      <div class="panel-head">
        <h2 id="card-title">名片预览</h2>
      </div>

      <article class="biz-card" :class="{ muted: !canExport }">
        <ShopCanvas :state="shop" :display-width="280" />
        <div class="biz-text">
          <h3>{{ shop.shopName.trim() || '请填写店名' }}</h3>
          <p>{{ shop.tagline.trim() || '写一句介绍，出现在名片上' }}</p>
        </div>
      </article>

      <div class="actions">
        <button
          type="button"
          class="btn primary"
          :disabled="!canExport || downloading"
          @click="downloadCard"
        >
          {{ downloading ? '生成中…' : '下载图片' }}
        </button>
        <button
          type="button"
          class="btn ghost"
          :disabled="!canExport"
          @click="copyIntro"
        >
          复制文案
        </button>
      </div>
      <p v-if="!canExport && nameTouched" class="error-text center">
        店名为空，无法导出
      </p>
    </section>

    <footer class="foot">
      Demo · 本地状态 · 无登录无支付
    </footer>

    <Toast :message="toastMsg" :visible="toastVisible" />
  </div>
</template>

<style scoped>
.page {
  max-width: 480px;
  margin: 0 auto;
  padding: var(--space-3) var(--space-3) 48px;
}

.hero {
  padding: var(--space-4) var(--space-2) var(--space-3);
  text-align: center;
}

.brand {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(2rem, 8vw, 2.6rem);
  font-weight: 400;
  letter-spacing: 0.06em;
  color: var(--ink);
  animation: rise 0.55s ease both;
}

.tag {
  margin: 10px 0 0;
  font-size: 14px;
  color: var(--ink-muted);
  line-height: 1.5;
  animation: rise 0.55s ease 0.08s both;
}

.panel {
  margin-top: var(--space-3);
  padding: var(--space-3);
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  animation: rise 0.5s ease both;
}

.panel h2 {
  margin: 0 0 var(--space-3);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.panel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
  margin-bottom: var(--space-2);
}

.panel-head h2 {
  margin: 0;
}

.hint {
  font-size: 12px;
  color: var(--ink-muted);
}

.preview-panel {
  padding-bottom: var(--space-3);
}

.field {
  margin-bottom: var(--space-3);
}

.field:last-child {
  margin-bottom: 0;
}

.label {
  display: block;
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 500;
  color: var(--ink-muted);
}

.req {
  color: var(--danger);
}

.swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.swatch {
  width: var(--touch-min);
  height: var(--touch-min);
  border-radius: 8px;
  border: 2px solid transparent;
  box-shadow: inset 0 0 0 1px rgba(42, 33, 24, 0.15);
  padding: 0;
  transition: transform 0.15s ease, border-color 0.15s ease;
}

.swatch.active {
  border-color: var(--ink);
  transform: scale(1.06);
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chip {
  min-height: var(--touch-min);
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: #fff;
  color: var(--ink);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.chip.active {
  background: var(--ink);
  border-color: var(--ink);
  color: #fff8ec;
}

.chip .dot {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  display: inline-block;
}

.input {
  width: 100%;
  min-height: var(--touch-min);
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #fff;
  color: var(--ink);
}

.input.area {
  resize: vertical;
  min-height: 72px;
  line-height: 1.5;
}

.input.error {
  border-color: var(--danger);
  background: #fff5f3;
}

.error-text {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--danger);
}

.error-text.center {
  text-align: center;
}

.biz-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-3);
  background: linear-gradient(180deg, #fff 0%, #f7ecda 100%);
  border: 1px dashed var(--line);
  border-radius: 8px;
  transition: opacity 0.2s ease;
}

.biz-card.muted {
  opacity: 0.72;
}

.biz-text {
  text-align: center;
}

.biz-text h3 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.55rem;
  font-weight: 400;
  letter-spacing: 0.04em;
}

.biz-text p {
  margin: 8px 0 0;
  font-size: 14px;
  color: var(--ink-muted);
  line-height: 1.5;
  word-break: break-word;
}

.actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: var(--space-3);
}

.btn {
  min-height: var(--touch-min);
  border-radius: 8px;
  border: 1px solid transparent;
  font-weight: 600;
  font-size: 15px;
  transition: background 0.15s ease, opacity 0.15s ease, transform 0.12s ease;
}

.btn:active:not(:disabled) {
  transform: translateY(1px);
}

.btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.btn.primary {
  background: var(--accent);
  color: #fff8ec;
}

.btn.primary:hover:not(:disabled) {
  background: var(--accent-hover);
}

.btn.ghost {
  background: transparent;
  border-color: var(--line);
  color: var(--ink);
}

.btn.ghost:hover:not(:disabled) {
  background: #fff;
}

.foot {
  margin-top: var(--space-4);
  text-align: center;
  font-size: 12px;
  color: var(--ink-muted);
}

.sr {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 360px) {
  .actions {
    grid-template-columns: 1fr;
  }
}
</style>
