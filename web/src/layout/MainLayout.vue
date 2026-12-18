<template>
  <el-container style="height: 100%">
    <el-aside width="220px" style="border-right: 1px solid var(--aigw-border)">
      <div style="padding: 20px 16px; font-weight: 700; letter-spacing: .5px">
        <span style="color: var(--aigw-accent)">◆</span> AI Gateway
        <div style="font-size: 11px; color: var(--aigw-muted); font-weight: 400; margin-top: 4px">
          Lite · 统一接入网关控制台
        </div>
      </div>
      <el-menu :default-active="route.path" router>
        <el-menu-item index="/dashboard"><el-icon><DataLine /></el-icon>总览</el-menu-item>
        <el-menu-item index="/channels"><el-icon><Connection /></el-icon>渠道管理</el-menu-item>
        <el-menu-item index="/api-keys"><el-icon><Key /></el-icon>API Key</el-menu-item>
        <el-menu-item index="/logs"><el-icon><Document /></el-icon>调用日志</el-menu-item>
        <el-menu-item index="/pricing"><el-icon><Coin /></el-icon>模型单价</el-menu-item>
        <el-menu-item index="/playground"><el-icon><ChatDotRound /></el-icon>在线调试</el-menu-item>
      </el-menu>
      <div style="position: absolute; bottom: 16px; left: 16px; font-size: 11px; color: var(--aigw-muted)">
        v1.0.0 · MIT
      </div>
    </el-aside>

    <el-container>
      <el-header height="56px" style="display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid var(--aigw-border)">
        <span style="font-size: 14px">{{ route.meta.title || '控制台' }}</span>
        <div style="display:flex; align-items:center; gap:14px">
          <el-tag size="small" type="success" effect="dark">{{ health }}</el-tag>
          <el-button size="small" text @click="logout">退出登录</el-button>
        </div>
      </el-header>
      <el-main style="padding: 24px; overflow: auto">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import axios from 'axios'
import { DataLine, Connection, Key, Document, Coin, ChatDotRound } from '@element-plus/icons-vue'

const route = useRoute()
const router = useRouter()
const health = ref('checking...')

onMounted(async () => {
  try {
    const r = await axios.get('/api/health')
    health.value = r.data.status === 'ok' ? '服务正常' : '异常'
  } catch {
    health.value = '服务离线'
  }
})

const logout = () => {
  localStorage.removeItem('aigw_token')
  router.push('/login')
}
</script>
