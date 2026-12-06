<script setup lang="ts">
import { computed, ref } from 'vue'
import { cellKey, isComplete, nextGhost, SLOTS, tryPlace, type Filled } from '../utils/supportSnap.ts'

const pieces = [
  { id: 'cap', name: '顶块', color: '#9a3412' },
  { id: 'tray-r', name: '右托', color: '#c2410c' },
  { id: 'tray-l', name: '左托', color: '#b45309' },
  { id: 'tray-m', name: '中托', color: '#d97706' },
  { id: 'post-r', name: '右柱', color: '#44403c' },
  { id: 'post-l', name: '左柱', color: '#57534e' },
  { id: 'post-m', name: '中柱', color: '#292524' },
]

const selected = ref('cap')
const filled = ref<Filled>({})
const message = ref('先点一件，再点格子。顶块现在吸不上去。')
const relaxed = ref(true)
const rows = [2, 1, 0]
const cols = [0, 1, 2]

const ghost = computed(() => (relaxed.value ? nextGhost(filled.value) : null))
const done = computed(() => isComplete(filled.value))
const remaining = computed(() => pieces.filter((piece) => !Object.values(filled.value).includes(piece.id)))

function pieceById(id: string | undefined) {
  return pieces.find((piece) => piece.id === id)
}

function slotOf(x: number, y: number) {
  return SLOTS.find((slot) => slot.x === x && slot.y === y)
}

function cellStyle(x: number, y: number) {
  const placed = pieceById(filled.value[cellKey(x, y)])
  if (placed) return { background: placed.color, color: '#fffaf5' }
  return {}
}

function place(x: number, y: number) {
  if (done.value) return
  const result = tryPlace(filled.value, selected.value, x, y)
  if (!result.ok) {
    message.value = result.reason
    return
  }
  filled.value = { ...filled.value, [cellKey(x, y)]: selected.value }
  const next = remaining.value.find((piece) => piece.id !== selected.value)
  if (next) selected.value = next.id
  message.value = isComplete(filled.value) ? '这一层都有支撑。' : '吸上了。再选下一件。'
}

function reset() {
  filled.value = {}
  selected.value = 'cap'
  message.value = '先点一件，再点格子。顶块现在吸不上去。'
}
</script>

<template>
  <div class="page">
    <header>
      <p class="kicker">TOP2 · 自选支撑拼</p>
      <h1>自己选一件，下面有了才吸得上</h1>
      <p>侧视架子。游戏不替你抽下一件。放松档会标出下一格能放的位置，挑战档把虚影关掉。</p>
    </header>

    <div class="toolbar">
      <button type="button" :class="{ on: relaxed }" @click="relaxed = true">放松</button>
      <button type="button" :class="{ on: !relaxed }" @click="relaxed = false">挑战</button>
      <button type="button" class="quiet" @click="reset">重来</button>
    </div>

    <p class="status" :class="{ done }" role="status">{{ message }}</p>

    <div class="board" aria-label="侧视架子">
      <div v-for="y in rows" :key="y" class="row">
        <template v-for="x in cols" :key="`${x}-${y}`">
          <button
            v-if="slotOf(x, y)"
            type="button"
            class="cell"
            :class="{ ghost: ghost?.x === x && ghost?.y === y }"
            :style="cellStyle(x, y)"
            @click="place(x, y)"
          >
            {{ pieceById(filled[cellKey(x, y)])?.name || (ghost?.x === x && ghost?.y === y ? '可放' : '') }}
          </button>
          <span v-else class="gap" />
        </template>
      </div>
    </div>

    <ul class="tray">
      <li v-for="piece in remaining" :key="piece.id">
        <button
          type="button"
          :class="{ on: selected === piece.id }"
          :style="{ '--chip': piece.color }"
          @click="selected = piece.id"
        >
          {{ piece.name }}
        </button>
      </li>
    </ul>
    <p v-if="remaining.length === 0" class="empty">零件用完了。</p>
    <p class="note">没有书立画稿，也没有计时。放错会停在原处。</p>
  </div>
</template>

<style scoped>
.page {
  max-width: 640px;
  margin: 0 auto;
  padding: 22px 16px 40px;
}

.kicker {
  margin: 0 0 6px;
  color: #9a3412;
  font-size: 13px;
  font-weight: 700;
}

h1 {
  margin: 0;
  font-size: 28px;
  line-height: 1.2;
}

header p {
  margin: 8px 0 0;
  color: #44403c;
  line-height: 1.55;
}

.toolbar,
.tray {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}

button {
  border: 0;
  border-radius: 999px;
  padding: 8px 12px;
  background: #f5f0ea;
  color: #292524;
  font-weight: 700;
}

button.on {
  background: #9a3412;
  color: #fffaf5;
}

button.quiet {
  background: transparent;
  text-decoration: underline;
}

.status {
  margin: 12px 0 0;
  padding: 10px 12px;
  border-radius: 12px;
  background: #fff7ed;
  color: #9a3412;
  font-weight: 700;
}

.status.done {
  background: #ecfdf3;
  color: #166534;
}

.board {
  margin-top: 16px;
  padding: 14px;
  border-radius: 18px;
  background: #efe6d6;
}

.row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 8px;
}

.row:first-child {
  margin-top: 0;
}

.cell {
  min-height: 64px;
  border-radius: 12px;
  background: rgba(255, 250, 245, 0.72);
  border: 1px dashed #a8a29e;
  color: inherit;
}

.cell.ghost {
  border-style: solid;
  border-color: #9a3412;
  background: #ffedd5;
}

.gap {
  min-height: 64px;
}

.tray button {
  border: 3px solid var(--chip);
}

.tray button.on {
  background: var(--chip);
  color: #fffaf5;
}

.empty,
.note {
  color: #78716c;
  font-size: 13px;
  line-height: 1.5;
}

@media (max-width: 480px) {
  h1 {
    font-size: 24px;
  }

  .cell,
  .gap {
    min-height: 56px;
  }
}
</style>
