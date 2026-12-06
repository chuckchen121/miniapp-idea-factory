import { createRouter, createWebHashHistory } from 'vue-router'
import Home from './pages/Home.vue'
import AShot from './pages/AShot.vue'
import BSnap from './pages/BSnap.vue'
import CFacts from './pages/CFacts.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: Home, meta: { title: '2026-12-07 TOP3 创意合集' } },
    { path: '/a', name: 'product-a', component: AShot, meta: { title: '拖机位命名' } },
    { path: '/b', name: 'product-b', component: BSnap, meta: { title: '自选支撑拼' } },
    { path: '/c', name: 'product-c', component: CFacts, meta: { title: '见面前三条' } },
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
