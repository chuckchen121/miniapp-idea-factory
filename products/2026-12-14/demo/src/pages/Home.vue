<script setup lang="ts">
const cards = [
  {
    to: '/a',
    mark: 'A',
    title: '两处都对',
    line: '颜色和刻痕都对上，才能放进匣子。只对一处会弹回来，并告诉你差在哪。',
  },
  {
    to: '/b',
    mark: 'B',
    title: '留下这一版',
    line: '循环接着响。换一版不改速度，上一版可以退回去。第八圈来的客人，留下或丢掉。',
  },
  {
    to: '/c',
    mark: 'C',
    title: '重复先停',
    line: '两下记下整数元。两分钟内同一方向、同一金额，先问你是不是记重了。',
  },
]
</script>

<template>
  <div class="home">
    <header class="hero">
      <p class="kicker">2026-12-14 · 三个可玩的核心流程</p>
      <h1>今日创意</h1>
      <p class="lead">同一套页面，三条路由。数据留在这台设备上，没有账号。</p>
    </header>
    <ul class="cards">
      <li v-for="card in cards" :key="card.to">
        <RouterLink :to="card.to" class="card">
          <span class="mark">{{ card.mark }}</span>
          <span>
            <strong>{{ card.title }}</strong>
            <em>{{ card.line }}</em>
          </span>
        </RouterLink>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.home {
  max-width: 760px;
  margin: 0 auto;
  padding: 28px 16px 48px;
}

.kicker {
  margin: 0 0 8px;
  color: #5c6b7e;
  font-size: 13px;
  letter-spacing: 0.04em;
}

h1 {
  margin: 0;
  font-size: 36px;
  line-height: 1.1;
}

.lead {
  margin: 10px 0 0;
  color: #3e4c63;
  line-height: 1.6;
}

.cards {
  list-style: none;
  margin: 22px 0 0;
  padding: 0;
  display: grid;
  gap: 12px;
}

.card {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  padding: 16px;
  border-radius: 16px;
  background: #f8fafc;
  color: inherit;
  text-decoration: none;
  border: 1px solid rgba(20, 32, 51, 0.08);
}

.card strong {
  display: block;
  font-size: 18px;
}

.card em {
  display: block;
  margin-top: 4px;
  font-style: normal;
  color: #3e4c63;
  line-height: 1.5;
}

.mark {
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: #1e3a5f;
  color: #f8fafc;
  font-weight: 700;
}
</style>
