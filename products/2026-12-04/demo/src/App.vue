<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const isHome = computed(() => route.path === '/')

const navItems = [
  { path: '/a', code: 'A', short: '缝份贴条' },
  { path: '/b', code: 'B', short: '份量钟' },
  { path: '/c', code: 'C', short: '锁格鼓' },
]
</script>

<template>
  <div class="shell-root">
    <header v-if="!isHome" class="shell-nav">
      <div class="shell-nav-inner">
        <RouterLink to="/" class="shell-home-link" aria-label="返回当日 TOP3 首页">
          <span class="shell-back-arrow">←</span>
          <span>TOP3 首页</span>
        </RouterLink>
        <nav class="shell-tabs" aria-label="创意 Demo 切换">
          <RouterLink
            v-for="item in navItems"
            :key="item.path"
            :to="item.path"
            class="shell-tab"
            :class="{ active: route.path === item.path }"
          >
            <span class="shell-tab-code">{{ item.code }}</span>
            <span>{{ item.short }}</span>
          </RouterLink>
        </nav>
      </div>
    </header>
    <main class="shell-main">
      <RouterView />
    </main>
  </div>
</template>

<style>
*,
*::before,
*::after {
  box-sizing: border-box;
}

html,
body {
  margin: 0;
  padding: 0;
  font-family: 'PingFang SC', 'Noto Sans SC', 'Hiragino Sans GB', 'Microsoft YaHei', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
  color: #1c1917;
  background: #f4f1ea;
}

button,
input,
select {
  font-family: inherit;
}
</style>

<style scoped>
.shell-root {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.shell-nav {
  position: sticky;
  top: 0;
  z-index: 40;
  background: rgba(255, 252, 247, 0.92);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(28, 25, 23, 0.08);
}

.shell-nav-inner {
  max-width: 1120px;
  margin: 0 auto;
  padding: 10px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.shell-home-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 999px;
  background: #efeae2;
  color: #1c1917;
  font-size: 13px;
  font-weight: 650;
  text-decoration: none;
}

.shell-tabs {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.shell-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 11px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 650;
  color: #57534e;
  text-decoration: none;
}

.shell-tab.active {
  background: #1c1917;
  color: #fffaf3;
}

.shell-tab-code {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  font-size: 11px;
  background: rgba(120, 113, 108, 0.18);
}

.shell-tab.active .shell-tab-code {
  background: rgba(255, 250, 243, 0.2);
}

.shell-main {
  flex: 1;
}

@media (max-width: 480px) {
  .shell-nav-inner {
    padding: 8px 10px;
  }

  .shell-home-link,
  .shell-tab {
    font-size: 12px;
    padding: 5px 9px;
  }
}
</style>
