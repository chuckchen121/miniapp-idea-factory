import { createRouter, createWebHashHistory } from 'vue-router'
import Home from './pages/Home.vue'
import ATraits from './pages/ATraits.vue'
import BTake from './pages/BTake.vue'
import CHold from './pages/CHold.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: Home, meta: { title: '2026-12-14 TOP3 创意合集' } },
    { path: '/a', name: 'product-a', component: ATraits, meta: { title: '两处都对' } },
    { path: '/b', name: 'product-b', component: BTake, meta: { title: '留下这一版' } },
    { path: '/c', name: 'product-c', component: CHold, meta: { title: '重复先停' } },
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
