import { createRouter, createWebHashHistory } from 'vue-router'
import Home from './pages/Home.vue'
import ARibbon from './pages/ARibbon.vue'
import BEar from './pages/BEar.vue'
import CGap from './pages/CGap.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: Home, meta: { title: '2026-12-06 TOP3 创意合集' } },
    { path: '/a', name: 'product-a', component: ARibbon, meta: { title: '盒面这一圈' } },
    { path: '/b', name: 'product-b', component: BEar, meta: { title: '听完再拧' } },
    { path: '/c', name: 'product-c', component: CGap, meta: { title: '只等这一缝' } },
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
