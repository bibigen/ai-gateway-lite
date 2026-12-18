<template>
  <div style="min-height:100%; display:flex; align-items:center; justify-content:center">
    <el-card style="width: 400px; padding: 12px">
      <div style="font-size: 20px; font-weight: 700; margin-bottom: 6px">
        <span style="color: var(--aigw-accent)">◆</span> AI Gateway Lite
      </div>
      <div style="color: var(--aigw-muted); font-size: 13px; margin-bottom: 24px">
        LLM 统一接入网关 · 管理控制台
      </div>
      <el-form @submit.prevent="submit">
        <el-form-item label="账号">
          <el-input v-model="username" autocomplete="username" />
        </el-form-item>
        <el-form-item label="密码">
          <el-input v-model="password" type="password" show-password autocomplete="current-password" @keyup.enter="submit" />
        </el-form-item>
        <el-button type="primary" style="width:100%" :loading="loading" @click="submit">登录</el-button>
      </el-form>
      <div style="margin-top: 16px; color: var(--aigw-muted); font-size: 12px" class="mono">
        默认账号见 .env.example（admin / admin123）
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'
import { api } from '../api'

const router = useRouter()
const username = ref('admin')
const password = ref('admin123')
const loading = ref(false)

const submit = async () => {
  loading.value = true
  try {
    const r = await api.login(username.value, password.value)
    localStorage.setItem('aigw_token', r.token)
    ElMessage.success('登录成功')
    router.push('/dashboard')
  } catch (e: any) {
    ElMessage.error(e?.response?.data?.error?.message ?? '登录失败')
  } finally {
    loading.value = false
  }
}
</script>
