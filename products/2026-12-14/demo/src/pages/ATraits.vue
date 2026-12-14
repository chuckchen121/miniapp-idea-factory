<script setup lang="ts">
import { computed, ref } from 'vue'
import { BOXES, emptySlots, isWon, judge, makeTiles, slotKey, type SlotMap, type Tile } from '../utils/bothTraits'

const pile = ref<Tile[]>(shuffle(makeTiles()))
const slots = ref<SlotMap>(emptySlots())
const selectedId = ref<string | null>(pile.value[0]?.id ?? null)
const notice = ref('先点一块，再点匣子里的空格。两处都对才会留下。')

const won = computed(() => isWon(slots.value))

function shuffle(list: Tile[]) {
  const next = [...list]
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const swap = next[i]
    next[i] = next[j]
    next[j] = swap
  }
  return next
}

function selectTile(id: string) {
  selectedId.value = id
  notice.value = '再点一个空格。'
}

function place(boxId: string, index: number) {
  const tile = pile.value.find((item) => item.id === selectedId.value)
  const box = BOXES.find((item) => item.id === boxId)
  if (!tile || !box) {
    notice.value = '先从下面点一块。'
    return
  }
  const key = slotKey(boxId, index)
  const result = judge(tile, box, Boolean(slots.value[key]))
  if (!result.ok) {
    notice.value = result.reason
    return
  }
  slots.value = { ...slots.value, [key]: tile.id }
  pile.value = pile.value.filter((item) => item.id !== tile.id)
  selectedId.value = pile.value[0]?.id ?? null
  notice.value = isWon(slots.value) ? '这一匣齐了。' : '放进去了。'
}

function tileIn(boxId: string, index: number) {
  const id = slots.value[slotKey(boxId, index)]
  return pileTiles().find((item) => item.id === id) ?? allTiles.find((item) => item.id === id)
}

const allTiles = makeTiles()

function pileTiles() {
  return pile.value
}

function reset() {
  pile.value = shuffle(makeTiles())
  slots.value = emptySlots()
  selectedId.value = pile.value[0]?.id ?? null
  notice.value = '先点一块，再点匣子里的空格。两处都对才会留下。'
}

function hueColor(hue: string) {
  if (hue === '赤') return '#c4493a'
  if (hue === '青') return '#2a6f8f'
  return '#c49212'
}
</script>

<template>
  <div class="page">
    <header>
      <p class="kicker">TOP1 · #/a</p>
      <h1>两处都对</h1>
      <p class="lead">匣子上写着颜色和刻痕。只对其中一处，这块会弹回来。</p>
    </header>

    <p class="notice" data-notice="traits" role="status">{{ notice }}</p>

    <section class="boxes" aria-label="四个匣子">
      <article v-for="box in BOXES" :key="box.id" class="box">
        <h2>{{ box.hue }} · {{ box.notches }} 道</h2>
        <div class="slots">
          <button
            v-for="index in [0, 1]"
            :key="index"
            type="button"
            class="slot"
            :data-slot="`${box.id}:${index}`"
            @click="place(box.id, index)"
          >
            <span v-if="tileIn(box.id, index)" class="tile in" :style="{ background: hueColor(tileIn(box.id, index)!.hue) }">
              <i v-for="n in tileIn(box.id, index)!.notches" :key="n"></i>
            </span>
            <span v-else class="empty">空格</span>
          </button>
        </div>
      </article>
    </section>

    <section>
      <h2 class="pile-title">{{ won ? '匣子已经齐了' : pile.length ? '还没放的' : '下面空了' }}</h2>
      <div v-if="pile.length" class="pile">
        <button
          v-for="tile in pile"
          :key="tile.id"
          type="button"
          class="tile"
          :class="{ on: selectedId === tile.id }"
          :data-tile="tile.id"
          :style="{ background: hueColor(tile.hue) }"
          :aria-pressed="selectedId === tile.id"
          @click="selectTile(tile.id)"
        >
          <i v-for="n in tile.notches" :key="n"></i>
        </button>
      </div>
      <p v-else class="quiet">没有待放的块。</p>
    </section>

    <button type="button" class="reset" @click="reset">再来一匣</button>
  </div>
</template>

<style scoped>
.page {
  max-width: 760px;
  margin: 0 auto;
  padding: 20px 16px 40px;
}

.kicker {
  margin: 0;
  color: #5c6b7e;
  font-size: 13px;
}

h1 {
  margin: 6px 0 0;
  font-size: 32px;
}

.lead,
.quiet {
  color: #3e4c63;
  line-height: 1.55;
}

.notice {
  margin: 14px 0;
  padding: 12px 14px;
  border-radius: 12px;
  background: #fff7e8;
  color: #6a4b12;
  line-height: 1.5;
}

.boxes {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.box {
  background: #f8fafc;
  border-radius: 16px;
  padding: 12px;
  border: 1px solid rgba(20, 32, 51, 0.08);
}

.box h2,
.pile-title {
  margin: 0 0 8px;
  font-size: 15px;
}

.slots,
.pile {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.slot,
.tile,
.reset {
  min-height: 48px;
  border-radius: 12px;
  border: 0;
}

.slot {
  flex: 1;
  min-width: 72px;
  background: #e7edf4;
  color: #5c6b7e;
}

.tile {
  width: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: white;
}

.tile.in {
  width: 100%;
  min-height: 44px;
}

.tile.on {
  outline: 3px solid #142033;
}

.tile i,
.tile.in i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #fff;
  display: block;
}

.reset {
  margin-top: 18px;
  padding: 0 16px;
  background: #1e3a5f;
  color: #f8fafc;
  font-weight: 700;
}

@media (max-width: 480px) {
  .boxes {
    grid-template-columns: 1fr;
  }
}
</style>
