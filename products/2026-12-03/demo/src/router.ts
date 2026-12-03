import { createRouter, createWebHashHistory } from 'vue-router'
import Home from './pages/Home.vue'
import ADepartureTimer from './pages/ADepartureTimer.vue'
import BFloorplanRuler from './pages/BFloorplanRuler.vue'
import CPrintPacker from './pages/CPrintPacker.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: Home,
      meta: { title: '2026-12-03 TOP3 创意合集' },
    },
    {
      path: '/a',
      name: 'product-a',
      component: ADepartureTimer,
      meta: { title: '出门倒推时钟 · 视觉扇形分步计时' },
    },
    {
      path: '/b',
      name: 'product-b',
      component: BFloorplanRuler,
      meta: { title: '放得下吗 · 2D 户型试摆尺' },
    },
    {
      path: '/c',
      name: 'product-c',
      component: CPrintPacker,
      meta: { title: '寸纸拼版 · 本地冲印与小卡混排器' },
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
  if (pageTitle) {
    document.title = `${pageTitle} | Miniapp Idea Factory`
  }
})

export default router
