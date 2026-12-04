import { createRouter, createWebHashHistory } from 'vue-router'
import Home from './pages/Home.vue'
import ADigitNext from './pages/ADigitNext.vue'
import BTermSlide from './pages/BTermSlide.vue'
import CGearRatio from './pages/CGearRatio.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: Home, meta: { title: '2026-12-05 TOP3 创意合集' } },
    { path: '/a', name: 'product-a', component: ADigitNext, meta: { title: '三位下一次' } },
    { path: '/b', name: 'product-b', component: BTermSlide, meta: { title: '错一步移项' } },
    { path: '/c', name: 'product-c', component: CGearRatio, meta: { title: '齿比对照' } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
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
