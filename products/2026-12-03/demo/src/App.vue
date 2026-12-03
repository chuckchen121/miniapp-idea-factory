<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const isHome = computed(() => route.path === '/')

const navItems = [
  { path: '/a', code: 'A', short: '出门倒推' },
  { path: '/b', code: 'B', short: '户型试摆' },
  { path: '/c', code: 'C', short: '寸纸拼版' },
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
  font-family: 'PingFang SC', 'Noto Sans SC', 'Hiragino Sans GB', 'Microsoft YaHei', system-ui, -apple-system, sans-serif;
  -webkit-font-smoothing: antialiased;
  color: #1c1917;
  background: #f5f2eb;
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
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(15, 23, 42, 0.08);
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
  background: #f1f5f9;
  color: #0f172a;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  transition: background 0.18s ease, transform 0.12s ease;
}

.shell-home-link:hover {
  background: #e2e8f0;
}

.shell-back-arrow {
  font-size: 14px;
  line-height: 1;
}

.shell-tabs {
  display: flex;
  align-items: center;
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
  font-weight: 600;
  color: #475569;
  text-decoration: none;
  border: 1px solid transparent;
  background: transparent;
  transition: all 0.16s ease;
}

.shell-tab:hover {
  background: #f8fafc;
  color: #0f172a;
}

.shell-tab.active {
  background: #0f172a;
  color: #ffffff;
}

.shell-tab-code {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  font-size: 11px;
  background: rgba(148, 163, 184, 0.25);
}

.shell-tab.active .shell-tab-code {
  background: rgba(255, 255, 255, 0.22);
}

.shell-main {
  flex: 1;
}

@media (max-width: 480px) {
  .shell-nav-inner {
    padding: 8px 10px;
    gap: 6px;
  }

  .shell-home-link,
  .shell-tab {
    font-size: 12px;
    padding: 5px 9px;
  }
}
</style>
