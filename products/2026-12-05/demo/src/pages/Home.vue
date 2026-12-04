<script setup lang="ts">
const cards = [
  {
    to: '/a',
    code: 'A',
    kicker: 'TOP1 · 随手敲的时刻',
    title: '三位下一次',
    line: '敲 630 得到下一次早上 6:30。带上加减乘除，就只算出结果，不设定时。',
    tone: 'a',
  },
  {
    to: '/b',
    code: 'B',
    kicker: 'TOP2 · 一道方程',
    title: '错一步移项',
    line: '把数字挪到等号另一边。第一次挪错，才标出这一步真正能挪的那一项。',
    tone: 'b',
  },
  {
    to: '/c',
    code: 'C',
    kicker: 'TOP3 · 一张订单',
    title: '齿比对照',
    line: '只改中间小轮的齿数。表针和一句「偏快 / 偏慢」告诉你，这一齿是不是订单要的。',
    tone: 'c',
  },
]
</script>

<template>
  <div class="home">
    <header class="hero">
      <p class="eyebrow">2026-12-05 · 共用 Demo</p>
      <h1>今天的三件小工具</h1>
      <p class="lead">
        都在这一页里。没有登录，没有支付。时刻、式子和齿数只留在这台设备上。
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
  color: #1e3a5f;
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
  color: #3e4c63;
  line-height: 1.6;
}

.grid {
  display: grid;
  gap: 12px;
}

.card {
  display: block;
  padding: 18px 18px 16px;
  border-radius: 18px;
  text-decoration: none;
  color: inherit;
  background: #f8fafc;
  border: 1px solid rgba(20, 32, 51, 0.08);
}

.card h2 {
  margin: 4px 0 8px;
  font-size: 1.35rem;
}

.card p {
  margin: 0;
  color: #3e4c63;
  line-height: 1.55;
}

.kicker {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.code {
  float: right;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 750;
  background: #e4eaf2;
}

.go {
  display: inline-block;
  margin-top: 12px;
  font-size: 13px;
  font-weight: 700;
}

.card.a .kicker { color: #1d4e89; }
.card.b .kicker { color: #9a3412; }
.card.c .kicker { color: #0f766e; }

@media (min-width: 800px) {
  .grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
</style>
