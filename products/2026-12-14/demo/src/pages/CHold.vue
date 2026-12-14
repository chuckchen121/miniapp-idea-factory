<script setup lang="ts">
import { computed, ref } from 'vue'
import { confirmDuplicate, dirLabel, formatYuan, propose, type Dir, type Entry } from '../utils/duplicateHold'

const raw = ref('18')
const entries = ref<Entry[]>([])
const notice = ref('填一个整数元，再点支出或收入。没有分类，也不连银行。')
const pending = ref<{ yuan: number; dir: Dir } | null>(null)

const list = computed(() => [...entries.value].reverse())

function yuanNow() {
  return Number(raw.value)
}

function commit(dir: Dir) {
  const now = Date.now()
  const result = propose(entries.value, yuanNow(), dir, now)
  if (result.status === 'reject') {
    pending.value = null
    notice.value = result.reason
    return
  }
  if (result.status === 'hold') {
    pending.value = { yuan: yuanNow(), dir }
    notice.value = `这两分钟里，上一笔也是${dirLabel(dir)} ${formatYuan(yuanNow())}。先别记。`
    return
  }
  pending.value = null
  entries.value = [...entries.value, result.entry]
  notice.value = `记下了：${dirLabel(dir)} ${formatYuan(result.entry.yuan)}。`
}

function keepAnyway() {
  if (!pending.value) return
  const entry = confirmDuplicate(pending.value.yuan, pending.value.dir, Date.now())
  entries.value = [...entries.value, entry]
  notice.value = '仍要记下。这一笔标成可能重复。'
  pending.value = null
}

function dropPending() {
  pending.value = null
  notice.value = '丢掉了，没有写入。'
}

function reset() {
  entries.value = []
  pending.value = null
  raw.value = '18'
  notice.value = '清空了。还没有任何一笔。'
}
</script>

<template>
  <div class="page">
    <header>
      <p class="kicker">TOP3 · #/c</p>
      <h1>重复先停</h1>
      <p class="lead">只记整数元。同一方向、同一金额如果离上一笔不到两分钟，先停下来问你。</p>
    </header>
    <p class="notice" data-notice="hold" role="status">{{ notice }}</p>
    <label>
      金额（元）
      <input v-model="raw" inputmode="numeric" data-amount="yuan" />
    </label>
    <div class="row">
      <button type="button" data-action="out" @click="commit('out')">记下支出</button>
      <button type="button" data-action="in" @click="commit('in')">记下收入</button>
    </div>
    <div v-if="pending" class="hold">
      <p>可能和上一笔重复。</p>
      <div class="row">
        <button type="button" data-action="drop" @click="dropPending">丢掉</button>
        <button type="button" data-action="keep" @click="keepAnyway">仍要记下</button>
      </div>
    </div>
    <section>
      <h2>{{ list.length ? '这一页上的账' : '还没有账' }}</h2>
      <ul v-if="list.length">
        <li v-for="(entry, index) in list" :key="`${entry.at}-${index}`">
          {{ dirLabel(entry.dir) }} {{ formatYuan(entry.yuan) }}
          <em v-if="entry.keptDuplicate">可能重复</em>
        </li>
      </ul>
      <p v-else class="quiet">空的。记一笔之后会出现在这里。</p>
    </section>
    <button type="button" class="ghost" @click="reset">清空</button>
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
  background: #fff1f0;
  color: #7a2e2a;
}

label {
  display: grid;
  gap: 6px;
  font-weight: 700;
}

input {
  min-height: 48px;
  border-radius: 12px;
  border: 1px solid #c5d0dc;
  padding: 0 12px;
  font-size: 20px;
}

.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 12px 0;
}

button {
  min-height: 48px;
  padding: 0 14px;
  border: 0;
  border-radius: 12px;
  background: #1e3a5f;
  color: #f8fafc;
  font-weight: 700;
}

.ghost {
  background: #e4eaf2;
  color: #142033;
}

.hold {
  padding: 12px;
  border-radius: 14px;
  background: #fff7e8;
}

ul {
  list-style: none;
  padding: 0;
  margin: 0;
}

li {
  padding: 10px 0;
  border-bottom: 1px solid rgba(20, 32, 51, 0.08);
}

em {
  margin-left: 8px;
  font-style: normal;
  color: #8a5a12;
}
</style>
