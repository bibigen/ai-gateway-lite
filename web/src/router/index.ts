import { createRouter, createWebHashHistory } from 'vue-router'
import MainLayout from '../layout/MainLayout.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/login', component: () => import('../views/Login.vue') },
    {
      path: '/',
      component: MainLayout,
      redirect: '/dashboard',
      children: [
        { path: 'dashboard', component: () => import('../views/Dashboard.vue'), meta: { title: '总览' } },
        { path: 'channels', component: () => import('../views/Channels.vue'), meta: { title: '渠道管理' } },
        { path: 'api-keys', component: () => import('../views/ApiKeys.vue'), meta: { title: 'API Key' } },
        { path: 'logs', component: () => import('../views/Logs.vue'), meta: { title: '调用日志' } },
        { path: 'pricing', component: () => import('../views/Pricing.vue'), meta: { title: '模型单价' } },
        { path: 'playground', component: () => import('../views/Playground.vue'), meta: { title: '在线调试' } },
      ],
    },
  ],
})

router.beforeEach((to) => {
  const token = localStorage.getItem('aigw_token')
  if (to.path !== '/login' && !token) return '/login'
  if (to.path === '/login' && token) return '/dashboard'
  return true
})

export default router
