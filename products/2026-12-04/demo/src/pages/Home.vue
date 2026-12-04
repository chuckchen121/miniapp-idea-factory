<script setup lang="ts">
const cards = [
  {
    to: '/a',
    code: 'A',
    kicker: 'TOP1 · 生活手作',
    title: '裁片缝份贴条',
    line: '自己画一片直边轮廓，每条边单独写上缝份，净线和裁切线同时出现。',
    tone: 'a',
  },
  {
    to: '/b',
    code: 'B',
    kicker: 'TOP2 · 一天的份量',
    title: '今日份量钟',
    line: '几个角色各有一份时间。同一时刻只走一个钟，份量用完就把你赶出去。',
    tone: 'b',
  },
  {
    to: '/c',
    code: 'C',
    kicker: 'TOP3 · 一小节',
    title: '锁格再生鼓',
    line: '点亮喜欢的格子并锁住，再重掷其余格子。不是曲库，也不是节拍器会员。',
    tone: 'c',
  },
]
</script>

<template>
  <div class="home">
    <header class="hero">
      <p class="eyebrow">2026-12-04 · 共用 Demo</p>
      <h1>今天的三件小工具</h1>
      <p class="lead">
        都在这一页里。没有登录，没有支付。缝份图、份量钟和鼓点格子只留在这台设备上。
      </p>
    </header>
    <div class="grid">
      <RouterLink v-for="card in cards" :key="card.to" :to="card.to" class="card" :class="card.tone">
        <span class="code">{{ card.code }}</span>
        <p class="kicker">{{ card.kicker }}</p>
        <h2>{{ card.title }}</h2>
        <p>{{ card.line }}</p>
        <span class="go">打开 →</span>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
.home {
  max-width: 980px;
  margin: 0 auto;
  padding: 28px 16px 64px;
}

.hero {
  margin-bottom: 22px;
}

.eyebrow {
  margin: 0 0 8px;
  color: #9a3412;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

h1 {
  margin: 0 0 8px;
  font-family: 'Songti SC', 'Noto Serif SC', Georgia, serif;
  font-size: clamp(1.8rem, 4vw, 2.5rem);
  letter-spacing: -0.03em;
}

.lead {
  margin: 0;
  max-width: 38rem;
  color: #57534e;
  line-height: 1.7;
}

.grid {
  display: grid;
  gap: 14px;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
}

.card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 220px;
  padding: 18px 18px 16px;
  border-radius: 18px;
  text-decoration: none;
  color: #1c1917;
  background: #fffdf8;
  border: 1px solid #e7e0d4;
  box-shadow: 0 1px 0 rgba(28, 25, 23, 0.03);
}

.card.a { background: linear-gradient(180deg, #fffdf8, #f3efe4); }
.card.b { background: linear-gradient(180deg, #fffdf8, #e7f0ee); }
.card.c { background: linear-gradient(180deg, #fffdf8, #f8efe4); }

.code {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #1c1917;
  color: #fffaf3;
  font-size: 13px;
  font-weight: 700;
}

.kicker {
  margin: 0;
  color: #78716c;
  font-size: 12px;
  font-weight: 700;
}

h2 {
  margin: 0;
  font-size: 1.35rem;
}

.card p {
  margin: 0;
  color: #44403c;
  line-height: 1.6;
  flex: 1;
}

.go {
  font-weight: 700;
  color: #9a3412;
}
</style>
