<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  generateSamplePrintItems,
  getPaperDimensions,
  nextPrintItemId,
  packPrintItems,
  PAPER_SPECS,
  PX_PER_MM_300DPI,
  renderCalibrationRulerToCanvas,
  renderPackedPageToCanvas,
  SIZE_PRESETS,
  type Orientation,
  type PaperKey,
  type PrintItem,
  type SizePresetKey,
} from '../utils/printPacker'

const paper = ref<PaperKey>('6inch')
const orientation = ref<Orientation>('portrait')
const marginMm = ref<number>(3)
const gapMm = ref<number>(2)
const showCropMarks = ref<boolean>(true)
const calibrationMode = ref<boolean>(false)

const items = ref<PrintItem[]>([])
const currentPageIdx = ref<number>(0)
const previewCanvasRef = ref<HTMLCanvasElement | null>(null)
const exportNotice = ref<string>('')
const uploadError = ref<string>('')

// Loaded HTMLImageElement cache keyed by item.id
const imageMap = new Map<string, HTMLImageElement>()
const imageVersion = ref(0)

function registerImage(item: PrintItem) {
  const img = new Image()
  img.onload = () => {
    imageMap.set(item.id, img)
    imageVersion.value += 1
  }
  img.src = item.dataUrl
}

const packResult = computed(() =>
  packPrintItems(items.value, paper.value, orientation.value, marginMm.value, gapMm.value),
)

const activePage = computed(() => {
  if (packResult.value.pages.length === 0) return null
  const idx = Math.min(currentPageIdx.value, packResult.value.pages.length - 1)
  return packResult.value.pages[idx]
})

const paperDims = computed(() => getPaperDimensions(paper.value, orientation.value))

watch(
  () => packResult.value.pages.length,
  (len) => {
    if (len === 0) currentPageIdx.value = 0
    else if (currentPageIdx.value >= len) currentPageIdx.value = len - 1
  },
)

watch(
  [packResult, currentPageIdx, showCropMarks, calibrationMode, imageVersion, paper, orientation],
  () => {
    drawPreview()
  },
  { deep: true },
)

function drawPreview() {
  const canvas = previewCanvasRef.value
  if (!canvas) return
  const dims = paperDims.value
  // Target high-DPI crisp preview width ~540px
  const pxPerMm = Math.min(540 / dims.w, 640 / dims.h)

  if (calibrationMode.value) {
    renderCalibrationRulerToCanvas(canvas, dims.w, dims.h, pxPerMm)
    return
  }

  renderPackedPageToCanvas(
    canvas,
    activePage.value,
    dims.w,
    dims.h,
    marginMm.value,
    showCropMarks.value,
    pxPerMm,
    imageMap,
  )
}

function fillSampleMix() {
  const samples = generateSamplePrintItems()
  items.value = samples
  imageMap.clear()
  samples.forEach(registerImage)
  calibrationMode.value = false
  currentPageIdx.value = 0
  uploadError.value = ''
}

function clearAllItems() {
  items.value = []
  imageMap.clear()
  currentPageIdx.value = 0
  uploadError.value = ''
}

function onFilesUpload(ev: Event) {
  const input = ev.target as HTMLInputElement
  const files = input.files
  if (!files || files.length === 0) return
  uploadError.value = ''

  Array.from(files).forEach((file) => {
    if (!file.type.startsWith('image/')) {
      uploadError.value = `「${file.name}」不是支持的图片文件`
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = String(reader.result || '')
      const probe = new Image()
      probe.onload = () => {
        const newItem: PrintItem = {
          id: nextPrintItemId(),
          name: file.name.replace(/\.[^.]+$/, '').slice(0, 18) || '本地图片',
          dataUrl,
          imgWidth: probe.width,
          imgHeight: probe.height,
          preset: 'photocard',
          widthMm: 55,
          heightMm: 85,
          copies: 1,
          fitMode: 'fill',
        }
        items.value.push(newItem)
        imageMap.set(newItem.id, probe)
        imageVersion.value += 1
        calibrationMode.value = false
      }
      probe.src = dataUrl
    }
    reader.readAsDataURL(file)
  })
  input.value = ''
}

function applyPresetToItem(item: PrintItem, presetKey: SizePresetKey) {
  item.preset = presetKey
  const found = SIZE_PRESETS.find((p) => p.key === presetKey)
  if (found && presetKey !== 'custom') {
    item.widthMm = found.widthMm
    item.heightMm = found.heightMm
  }
}

function onCustomDimInput(item: PrintItem) {
  item.preset = 'custom'
}

function stepCopies(item: PrintItem, delta: number) {
  const next = Math.max(1, Math.min(20, Math.round(item.copies) + delta))
  item.copies = next
}

function removeItem(id: string) {
  items.value = items.value.filter((i) => i.id !== id)
  imageMap.delete(id)
}

function exportHighResPng() {
  const dims = paperDims.value
  const off = document.createElement('canvas')

  if (calibrationMode.value) {
    renderCalibrationRulerToCanvas(off, dims.w, dims.h, PX_PER_MM_300DPI)
    const link = document.createElement('a')
    link.download = `寸纸拼版_10cm校准尺_${dims.w}x${dims.h}mm_300DPI.png`
    link.href = off.toDataURL('image/png')
    link.click()
    exportNotice.value = `已本地导出 10cm 校准尺（${off.width}×${off.height}px · 300 DPI 无水印）`
  } else {
    if (!activePage.value) return
    renderPackedPageToCanvas(
      off,
      activePage.value,
      dims.w,
      dims.h,
      marginMm.value,
      showCropMarks.value,
      PX_PER_MM_300DPI,
      imageMap,
    )
    const pageNo = activePage.value.pageIndex + 1
    const link = document.createElement('a')
    link.download = `寸纸拼版_${paper.value === '6inch' ? '6寸' : 'A4'}_第${pageNo}页_${dims.w}x${dims.h}mm_300DPI.png`
    link.href = off.toDataURL('image/png')
    link.click()
    exportNotice.value = `已本地导出第 ${pageNo} 页拼版图（${off.width}×${off.height}px · ${dims.w}×${dims.h}mm @ 300 DPI 无水印）`
  }

  window.setTimeout(() => {
    exportNotice.value = ''
  }, 4500)
}

onMounted(() => {
  // Start with sample mix pre-loaded so first impression is rich, while clear button reveals clean empty state
  fillSampleMix()
})
</script>

<template>
  <div class="c-page">
    <div class="c-container">
      <!-- Header -->
      <header class="c-header">
        <div>
          <span class="c-eyebrow">TOP 3 · 纯本地 300 DPI 毫米拼版 · 零上传无水印</span>
          <h1>寸纸拼版 · 本地冲印与小卡混排器</h1>
        </div>
        <button
          type="button"
          class="c-cal-toggle"
          :class="{ active: calibrationMode }"
          @click="calibrationMode = !calibrationMode"
        >
          {{ calibrationMode ? '← 返回拼版预览' : '📏 10cm 物理校准尺' }}
        </button>
      </header>

      <!-- Paper & Margin Settings Bar -->
      <section class="c-card c-settings-bar">
        <div class="c-setting-group">
          <span class="c-setting-label">目标纸张</span>
          <div class="c-seg">
            <button
              v-for="spec in Object.values(PAPER_SPECS)"
              :key="spec.key"
              type="button"
              :class="{ active: paper === spec.key }"
              @click="paper = spec.key"
            >
              {{ spec.label }}
            </button>
          </div>
          <div class="c-seg">
            <button
              type="button"
              :class="{ active: orientation === 'portrait' }"
              @click="orientation = 'portrait'"
            >
              纵向
            </button>
            <button
              type="button"
              :class="{ active: orientation === 'landscape' }"
              @click="orientation = 'landscape'"
            >
              横向
            </button>
          </div>
        </div>

        <div class="c-setting-group compact">
          <label class="c-range-ctrl">
            <span>页边距 <strong>{{ marginMm }}mm</strong></span>
            <input v-model.number="marginMm" type="range" min="0" max="10" step="1" />
          </label>
          <label class="c-range-ctrl">
            <span>图块间距 <strong>{{ gapMm }}mm</strong></span>
            <input v-model.number="gapMm" type="range" min="0" max="5" step="1" />
          </label>
          <label class="c-check-ctrl">
            <input v-model="showCropMarks" type="checkbox" />
            <span>裁切参考线</span>
          </label>
        </div>
      </section>

      <!-- Main Split Workspace -->
      <section class="c-workspace">
        <!-- Left: Real-Scale Paper Preview -->
        <div class="c-preview-col">
          <div class="c-card c-preview-card">
            <div class="c-metrics-bar">
              <template v-if="calibrationMode">
                <span class="c-metric-pill accent">📏 校准尺模式 · {{ paperDims.w }}×{{ paperDims.h }}mm</span>
                <span class="c-metric-pill">含 10cm 毫米尺 + 55×85 小卡框</span>
              </template>
              <template v-else>
                <span class="c-metric-pill ok">
                  本页利用率 {{ activePage ? activePage.utilizationPct : 0 }}%
                </span>
                <span class="c-metric-pill">
                  共 {{ packResult.pages.length }} 页 · {{ packResult.totalTiles }} 张图块
                </span>
                <div v-if="packResult.pages.length > 1" class="c-pager">
                  <button
                    type="button"
                    :disabled="currentPageIdx === 0"
                    @click="currentPageIdx -= 1"
                  >
                    ‹ 上页
                  </button>
                  <span>第 {{ currentPageIdx + 1 }} / {{ packResult.pages.length }} 页</span>
                  <button
                    type="button"
                    :disabled="currentPageIdx >= packResult.pages.length - 1"
                    @click="currentPageIdx += 1"
                  >
                    下页 ›
                  </button>
                </div>
              </template>
            </div>

            <!-- Cutting Mat + True-Ratio Paper Canvas -->
            <div class="c-cutting-mat">
              <div v-if="!calibrationMode && items.length === 0" class="c-empty-stage">
                <div class="c-empty-icon">✂️</div>
                <h3>当前纸张为空（{{ paperDims.w }}×{{ paperDims.h }}mm）</h3>
                <p>上传手机里的照片，或一键填入 3 组原创矢量素材立即体验多尺寸混排。</p>
                <div class="c-empty-btns">
                  <button type="button" class="c-btn-accent" @click="fillSampleMix">
                    ✨ 一键填入混排示例
                  </button>
                  <label class="c-btn-soft">
                    + 上传本地图片
                    <input type="file" accept="image/*" multiple hidden @change="onFilesUpload" />
                  </label>
                </div>
              </div>
              <canvas
                v-show="calibrationMode || items.length > 0"
                ref="previewCanvasRef"
                class="c-paper-canvas"
              ></canvas>
            </div>

            <div class="c-export-row">
              <button
                type="button"
                class="c-btn-export"
                :disabled="!calibrationMode && !activePage"
                @click="exportHighResPng"
              >
                {{
                  calibrationMode
                    ? '⬇ 导出 10cm 校准尺高清 PNG（300 DPI）'
                    : `⬇ 一键本地导出第 ${currentPageIdx + 1} 页高清 PNG（300 DPI · 无水印）`
                }}
              </button>
              <p v-if="exportNotice" class="c-export-toast">{{ exportNotice }}</p>
            </div>
          </div>

          <!-- Mandatory Anti-Fail Print Checklist -->
          <div class="c-card c-guard-card">
            <h3>🛡 打印防翻车短清单（必读）</h3>
            <ul>
              <li>
                <strong>打印务必选「实际尺寸 / 100% 缩放」：</strong>关闭驱动默认的「适应页面/自动缩放」，否则小卡与寸照会缩水 3%–5%。首次打印建议先用「10cm 物理校准尺」拿直尺验证。
              </li>
              <li>
                <strong>合规边界说明：</strong>本工具仅按精确物理毫米尺寸排版，<strong>不承诺官方证件照合规审核</strong>（如人像比例、背景色值、回执号等请以官方要求为准）。
              </li>
              <li>
                <strong>纯本地零上传：</strong>所有照片仅在浏览器内存 Canvas 合成，不经过任何服务器，无水印无订阅墙。
              </li>
            </ul>
          </div>
        </div>

        <!-- Right: Print Items & Specs Control -->
        <aside class="c-items-col">
          <div class="c-card">
            <div class="c-items-head">
              <h2>待拼排素材（{{ items.length }} 组）</h2>
              <div class="c-items-ops">
                <label class="c-op-btn primary">
                  + 上传图片
                  <input type="file" accept="image/*" multiple hidden @change="onFilesUpload" />
                </label>
                <button type="button" class="c-op-btn soft" @click="fillSampleMix">填入混排示例</button>
                <button
                  v-if="items.length > 0"
                  type="button"
                  class="c-op-btn danger"
                  @click="clearAllItems"
                >
                  清空
                </button>
              </div>
            </div>

            <p v-if="uploadError" class="c-error-banner">{{ uploadError }}</p>

            <div v-if="packResult.errors.length > 0" class="c-error-banner">
              <div v-for="(err, idx) in packResult.errors" :key="idx">⚠ {{ err }}</div>
            </div>

            <div v-if="items.length === 0" class="c-items-empty">
              暂无素材。点击上方「+ 上传图片」或「填入混排示例」开始自动混排。
            </div>

            <ul v-else class="c-item-list">
              <li
                v-for="item in items"
                :key="item.id"
                class="c-item-card"
                :class="{ invalid: packResult.oversizedItemIds.includes(item.id) }"
              >
                <div class="c-item-top">
                  <img :src="item.dataUrl" :alt="item.name" class="c-thumb" />
                  <div class="c-item-meta">
                    <strong>{{ item.name }}</strong>
                    <span class="c-item-dim-tag">
                      {{ item.widthMm }}×{{ item.heightMm }}mm · {{ item.copies }} 份 ·
                      {{ item.fitMode === 'fit' ? 'Fit 完整留白' : 'Fill 铺满裁切' }}
                    </span>
                  </div>
                  <button
                    type="button"
                    class="c-del-btn"
                    title="移除该条目"
                    @click="removeItem(item.id)"
                  >
                    ✕
                  </button>
                </div>

                <!-- Preset Buttons -->
                <div class="c-preset-row">
                  <button
                    v-for="p in SIZE_PRESETS"
                    :key="p.key"
                    type="button"
                    class="c-preset-chip"
                    :class="{ active: item.preset === p.key }"
                    @click="applyPresetToItem(item, p.key)"
                  >
                    {{ p.label }}
                  </button>
                </div>

                <!-- Custom Width/Height + Copies + Fit/Fill -->
                <div class="c-item-controls">
                  <div class="c-mm-inputs">
                    <input
                      v-model.number="item.widthMm"
                      type="number"
                      min="5"
                      max="300"
                      aria-label="宽毫米"
                      @input="onCustomDimInput(item)"
                    />
                    <span>×</span>
                    <input
                      v-model.number="item.heightMm"
                      type="number"
                      min="5"
                      max="300"
                      aria-label="高毫米"
                      @input="onCustomDimInput(item)"
                    />
                    <span class="unit">mm</span>
                  </div>

                  <div class="c-copy-stepper">
                    <button type="button" @click="stepCopies(item, -1)" aria-label="减少份数">−</button>
                    <span>{{ item.copies }}份</span>
                    <button type="button" @click="stepCopies(item, 1)" aria-label="增加份数">+</button>
                  </div>

                  <div class="c-fit-toggle">
                    <button
                      type="button"
                      :class="{ active: item.fitMode === 'fit' }"
                      @click="item.fitMode = 'fit'"
                    >
                      Fit 留白
                    </button>
                    <button
                      type="button"
                      :class="{ active: item.fitMode === 'fill' }"
                      @click="item.fitMode = 'fill'"
                    >
                      Fill 裁切
                    </button>
                  </div>
                </div>
              </li>
            </ul>
          </div>
        </aside>
      </section>
    </div>
  </div>
</template>

<style scoped>
.c-page {
  --c-bg: #f4f1ec;
  --c-surface: #ffffff;
  --c-mat: #e5dfd4;
  --c-ink: #1f1d1a;
  --c-muted: #6e685f;
  --c-border: #e3dcd0;
  --c-accent: #c2410c;
  --c-accent-soft: #fff1e8;
  --c-ok: #15803d;
  --c-danger: #dc2626;

  min-height: calc(100vh - 48px);
  background: radial-gradient(880px 360px at 10% -10%, #ffe9d8 0%, transparent 55%), var(--c-bg);
  color: var(--c-ink);
  padding: 18px 14px 48px;
}

.c-container {
  max-width: 1080px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.c-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.c-eyebrow {
  display: block;
  font-size: 12px;
  font-weight: 700;
  color: var(--c-accent);
  margin-bottom: 2px;
}

.c-header h1 {
  margin: 0;
  font-size: 23px;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.c-cal-toggle {
  border: 1.5px solid var(--c-border);
  background: #ffffff;
  color: var(--c-ink);
  border-radius: 12px;
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.c-cal-toggle.active {
  background: var(--c-accent);
  border-color: var(--c-accent);
  color: #ffffff;
}

.c-card {
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-radius: 18px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.c-settings-bar {
  gap: 10px;
}

.c-setting-group {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.c-setting-group.compact {
  padding-top: 8px;
  border-top: 1px dashed var(--c-border);
  justify-content: space-between;
}

.c-setting-label {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--c-muted);
}

.c-seg {
  display: inline-flex;
  background: #f1ece3;
  padding: 3px;
  border-radius: 10px;
  gap: 3px;
  flex-wrap: wrap;
}

.c-seg button {
  border: none;
  background: transparent;
  padding: 6px 11px;
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--c-muted);
  cursor: pointer;
}

.c-seg button.active {
  background: #ffffff;
  color: var(--c-accent);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}

.c-range-ctrl {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--c-muted);
}

.c-range-ctrl strong {
  color: var(--c-ink);
  font-variant-numeric: tabular-nums;
}

.c-range-ctrl input {
  width: 90px;
  accent-color: var(--c-accent);
}

.c-check-ctrl {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--c-ink);
  cursor: pointer;
}

.c-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}

.c-preview-col,
.c-items-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.c-metrics-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.c-metric-pill {
  font-size: 12px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 999px;
  background: #f5f2ec;
  color: var(--c-muted);
}

.c-metric-pill.ok {
  background: #ecfdf5;
  color: #166534;
}

.c-metric-pill.accent {
  background: var(--c-accent-soft);
  color: var(--c-accent);
}

.c-pager {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
}

.c-pager button {
  border: 1px solid var(--c-border);
  background: #ffffff;
  border-radius: 8px;
  padding: 4px 9px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.c-pager button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.c-cutting-mat {
  background:
    linear-gradient(90deg, rgba(120, 113, 108, 0.08) 1px, transparent 1px) 0 0 / 20px 20px,
    linear-gradient(rgba(120, 113, 108, 0.08) 1px, transparent 1px) 0 0 / 20px 20px,
    var(--c-mat);
  border-radius: 14px;
  padding: 18px;
  min-height: 360px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.c-paper-canvas {
  max-width: 100%;
  max-height: 520px;
  width: auto;
  height: auto;
  background: #ffffff;
  box-shadow: 0 14px 32px rgba(31, 29, 26, 0.16);
  border-radius: 2px;
  display: block;
}

.c-empty-stage {
  background: rgba(255, 255, 255, 0.92);
  border: 1.5px dashed #cbd5e1;
  border-radius: 14px;
  padding: 26px 18px;
  text-align: center;
  max-width: 380px;
}

.c-empty-icon {
  font-size: 30px;
  margin-bottom: 6px;
}

.c-empty-stage h3 {
  margin: 0 0 6px;
  font-size: 16px;
}

.c-empty-stage p {
  margin: 0 0 14px;
  font-size: 13px;
  color: var(--c-muted);
  line-height: 1.55;
}

.c-empty-btns {
  display: flex;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
}

.c-btn-accent {
  border: none;
  background: var(--c-accent);
  color: #ffffff;
  border-radius: 10px;
  padding: 9px 14px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.c-btn-soft {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--c-border);
  background: #ffffff;
  color: var(--c-ink);
  border-radius: 10px;
  padding: 8px 13px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.c-export-row {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.c-btn-export {
  width: 100%;
  border: none;
  background: var(--c-accent);
  color: #ffffff;
  border-radius: 13px;
  padding: 13px 16px;
  font-size: 14.5px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 8px 20px rgba(194, 65, 12, 0.22);
}

.c-btn-export:disabled {
  background: #cbd5e1;
  box-shadow: none;
  cursor: not-allowed;
}

.c-export-toast {
  margin: 0;
  padding: 8px 12px;
  border-radius: 10px;
  background: #ecfdf5;
  border: 1px solid #86efac;
  color: #166534;
  font-size: 12.5px;
  font-weight: 700;
  text-align: center;
}

.c-guard-card {
  background: #fffcf8;
  border-color: #f3dcc8;
}

.c-guard-card h3 {
  margin: 0;
  font-size: 14.5px;
  color: #9a3412;
}

.c-guard-card ul {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12.5px;
  line-height: 1.6;
  color: #57534e;
}

.c-items-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.c-items-head h2 {
  margin: 0;
  font-size: 15.5px;
  font-weight: 800;
}

.c-items-ops {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.c-op-btn {
  display: inline-flex;
  align-items: center;
  border-radius: 9px;
  padding: 6px 10px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  border: 1px solid transparent;
}

.c-op-btn.primary {
  background: var(--c-ink);
  color: #ffffff;
}

.c-op-btn.soft {
  background: var(--c-accent-soft);
  color: var(--c-accent);
  border-color: #fed7aa;
}

.c-op-btn.danger {
  background: #fff5f5;
  color: var(--c-danger);
  border-color: #fecaca;
}

.c-error-banner {
  margin: 0;
  padding: 10px 12px;
  border-radius: 11px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
  font-size: 12.5px;
  font-weight: 600;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.c-items-empty {
  padding: 20px 12px;
  text-align: center;
  font-size: 13px;
  color: var(--c-muted);
  border: 1px dashed var(--c-border);
  border-radius: 12px;
}

.c-item-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.c-item-card {
  border: 1px solid var(--c-border);
  border-radius: 14px;
  padding: 11px;
  background: #fdfcfa;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.c-item-card.invalid {
  border-color: #f87171;
  background: #fff7f7;
}

.c-item-top {
  display: flex;
  align-items: center;
  gap: 10px;
}

.c-thumb {
  width: 44px;
  height: 44px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid var(--c-border);
  flex-shrink: 0;
}

.c-item-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.c-item-meta strong {
  font-size: 13.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.c-item-dim-tag {
  font-size: 11.5px;
  color: var(--c-muted);
}

.c-del-btn {
  border: 1px solid var(--c-border);
  background: #ffffff;
  color: var(--c-muted);
  width: 26px;
  height: 26px;
  border-radius: 8px;
  cursor: pointer;
}

.c-del-btn:hover {
  color: var(--c-danger);
  border-color: #fca5a5;
}

.c-preset-row {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.c-preset-chip {
  border: 1px solid var(--c-border);
  background: #ffffff;
  color: #44403c;
  border-radius: 999px;
  padding: 3px 8px;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}

.c-preset-chip.active {
  background: var(--c-accent-soft);
  border-color: var(--c-accent);
  color: var(--c-accent);
}

.c-item-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.c-mm-inputs {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--c-muted);
}

.c-mm-inputs input {
  width: 50px;
  padding: 4px 5px;
  border: 1px solid var(--c-border);
  border-radius: 7px;
  font-size: 12.5px;
  font-weight: 700;
  text-align: center;
}

.c-copy-stepper {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #f1ece3;
  padding: 2px 6px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
}

.c-copy-stepper button {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: none;
  background: #ffffff;
  font-weight: 800;
  cursor: pointer;
}

.c-fit-toggle {
  display: inline-flex;
  background: #f1ece3;
  padding: 2px;
  border-radius: 8px;
  gap: 2px;
}

.c-fit-toggle button {
  border: none;
  background: transparent;
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--c-muted);
  cursor: pointer;
}

.c-fit-toggle button.active {
  background: #ffffff;
  color: var(--c-ink);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

@media (max-width: 880px) {
  .c-workspace {
    grid-template-columns: 1fr;
  }
}
</style>
