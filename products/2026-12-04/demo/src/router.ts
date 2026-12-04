import { createRouter, createWebHashHistory } from 'vue-router'
import Home from './pages/Home.vue'
import ASeamOverlay from './pages/ASeamOverlay.vue'
import BPriorityClock from './pages/BPriorityClock.vue'
import CRhythmGrid from './pages/CRhythmGrid.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: Home,
      meta: { title: '2026-12-04 TOP3 创意合集' },
    },
    {
      path: '/a',
      name: 'product-a',
      component: ASeamOverlay,
      meta: { title: '裁片缝份贴条' },
    },
    {
      path: '/b',
      name: 'product-b',
      component: BPriorityClock,
      meta: { title: '今日份量钟' },
    },
    {
      path: '/c',
      name: 'product-c',
      component: CRhythmGrid,
      meta: { title: '锁格再生鼓' },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})

router.afterEach((to) => {
  const pageTitle = to.meta?.title as string | undefined
  if (pageTitle) document.title = `${pageTitle} | Miniapp Idea Factory`
})

export default router
