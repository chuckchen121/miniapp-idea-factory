<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  daysUntil,
  dueLabel,
  listedPeople,
  localISODate,
  preparePerson,
  type Person,
} from '../utils/dueFacts.ts'

const STORAGE_KEY = 'mif-due-facts-v1'
const today = localISODate()
const people = ref<Person[]>([])
const name = ref('')
const fact1 = ref('')
const fact2 = ref('')
const fact3 = ref('')
const due = ref(today)
const message = ref('名单里只出现七天内要见的人，含已经过了日期的。')
const openId = ref('')

const visible = computed(() => listedPeople(people.value, today))
const hiddenCount = computed(() => people.value.length - visible.value.length)

onMounted(() => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as Person[]
    if (Array.isArray(parsed)) people.value = parsed
  } catch {
    message.value = '这台设备上的记录读不出来，可以重新记。'
  }
})

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(people.value))
}

function save() {
  const result = preparePerson(
    { name: name.value, facts: [fact1.value, fact2.value, fact3.value], due: due.value },
    today,
    `${Date.now()}`,
  )
  if (!result.ok) {
    message.value = result.reason
    return
  }
  people.value = [result.person, ...people.value.filter((person) => person.name !== result.person.name)]
  persist()
  openId.value = result.listed ? result.person.id : ''
  message.value = result.listed
    ? `${result.person.name}会出现在名单上。${dueLabel(result.days)}。`
    : `${result.person.name}已记下，到期前七天才出现在名单上。`
  name.value = ''
  fact1.value = ''
  fact2.value = ''
  fact3.value = ''
}

function remove(id: string) {
  people.value = people.value.filter((person) => person.id !== id)
  persist()
  message.value = '删掉了。没有同步到别处。'
}

function labelFor(person: Person) {
  const days = daysUntil(person.due, today)
  return days === null ? person.due : dueLabel(days)
}
</script>

<template>
  <div class="page">
    <header>
      <p class="kicker">TOP3 · 见面前三条</p>
      <h1>快见面了，只看三条</h1>
      <p>一个名字下面只留三条自己写下的事实，外加一个日期。不读通讯录，也不能把这些事实发出去。</p>
    </header>

    <p class="today">这台设备上的今天是 {{ today }}。</p>
    <form @submit.prevent="save">
      <label>
        名字
        <input v-model="name" maxlength="20" placeholder="怎么称呼" />
      </label>
      <label>
        事实 1
        <input v-model="fact1" maxlength="40" placeholder="自己记下的一件小事" />
      </label>
      <label>
        事实 2
        <input v-model="fact2" maxlength="40" placeholder="可以空着" />
      </label>
      <label>
        事实 3
        <input v-model="fact3" maxlength="40" placeholder="没有第四条" />
      </label>
      <label>
        下次日期
        <input v-model="due" type="date" required />
      </label>
      <button type="submit">记下</button>
    </form>

    <p class="status" role="status">{{ message }}</p>

    <section>
      <h2>这七天</h2>
      <p v-if="visible.length === 0" class="empty">这七天没有要见的人。</p>
      <ul v-else>
        <li v-for="person in visible" :key="person.id">
          <button type="button" class="card" @click="openId = openId === person.id ? '' : person.id">
            <strong>{{ person.name }}</strong>
            <span>{{ labelFor(person) }}</span>
          </button>
          <div v-if="openId === person.id" class="facts">
            <p v-for="(fact, index) in person.facts" :key="index">
              {{ fact || '（这一条空着）' }}
            </p>
            <button type="button" class="quiet" @click="remove(person.id)">从这台设备删除</button>
          </div>
        </li>
      </ul>
      <p v-if="hiddenCount > 0" class="hint">另外 {{ hiddenCount }} 人还没到前七天，名单里不显示。</p>
    </section>
  </div>
</template>

<style scoped>
.page {
  max-width: 640px;
  margin: 0 auto;
  padding: 22px 16px 48px;
}

.kicker {
  margin: 0 0 6px;
  color: #3f6212;
  font-size: 13px;
  font-weight: 700;
}

h1 {
  margin: 0;
  font-size: 28px;
}

header p,
.today,
.hint,
.empty {
  color: #3f3f46;
  line-height: 1.55;
}

.today {
  margin: 8px 0 0;
  font-size: 13px;
}

form {
  margin-top: 16px;
  display: grid;
  gap: 10px;
  padding: 14px;
  border-radius: 18px;
  background: #f7fee7;
}

label {
  display: grid;
  gap: 4px;
  font-size: 13px;
  font-weight: 700;
}

input {
  border: 1px solid #d9f99d;
  border-radius: 10px;
  padding: 10px 12px;
  font: inherit;
  background: #fff;
}

button {
  border: 0;
  border-radius: 999px;
  padding: 10px 14px;
  background: #3f6212;
  color: #f7fee7;
  font-weight: 750;
}

button.quiet {
  margin-top: 8px;
  background: transparent;
  color: #3f6212;
  text-decoration: underline;
  padding: 4px 0;
}

.status {
  margin: 12px 0 0;
  font-weight: 700;
}

h2 {
  margin: 22px 0 8px;
  font-size: 18px;
}

ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 8px;
}

.card {
  width: 100%;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  background: #fff;
  color: #142013;
  border: 1px solid #d9f99d;
  border-radius: 14px;
  text-align: left;
}

.facts {
  padding: 8px 12px 12px;
}

.facts p {
  margin: 6px 0;
}

@media (max-width: 480px) {
  h1 {
    font-size: 24px;
  }
}
</style>
