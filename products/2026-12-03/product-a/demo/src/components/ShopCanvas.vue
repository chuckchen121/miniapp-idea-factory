<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { drawShopFacade, SCENE_H, SCENE_W } from '../lib/drawShop'
import type { ShopState } from '../types'

const props = defineProps<{
  state: ShopState
  /** CSS display width in px */
  displayWidth?: number
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const SCALE = 3

function paint() {
  const el = canvasRef.value
  if (!el) return
  const ctx = el.getContext('2d')
  if (!ctx) return
  el.width = SCENE_W * SCALE
  el.height = SCENE_H * SCALE
  ctx.imageSmoothingEnabled = false
  drawShopFacade(ctx, props.state, SCALE)
}

onMounted(paint)
watch(() => props.state, paint, { deep: true })
</script>

<template>
  <div class="stage" :style="{ maxWidth: (displayWidth ?? 360) + 'px' }">
    <canvas ref="canvasRef" class="facade" role="img" aria-label="店铺门面预览" />
  </div>
</template>

<style scoped>
.stage {
  width: 100%;
  margin: 0 auto;
  border: 2px solid var(--line);
  background: #cfe4f2;
  overflow: hidden;
  box-shadow: 0 8px 0 rgba(42, 33, 24, 0.06);
}

.facade {
  display: block;
  width: 100%;
  height: auto;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
}
</style>
