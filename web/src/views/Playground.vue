<template>
  <h2 class="page-title">在线调试</h2>
  <p class="page-sub">直接请求 /v1/chat/completions（走 API Key 鉴权，与管理端 JWT 是两套凭证）</p>

  <el-row :gutter="16">
    <el-col :span="10">
      <el-card shadow="never">
        <el-form label-width="90px">
          <el-form-item label="API Key">
            <el-input v-model="key" type="password" show-password placeholder="sk-..." />
          </el-form-item>
          <el-form-item label="模型">
            <el-select v-model="model" style="width:100%" filterable allow-create>
              <el-option v-for="m in models" :key="m" :label="m" :value="m" />
            </el-select>
          </el-form-item>
          <el-form-item label="流式">
            <el-switch v-model="stream" />
            <span style="margin-left:10px; color:var(--aigw-muted); font-size:12px">SSE 逐字输出</span>
          </el-form-item>
          <el-form-item label="消息">
            <el-input v-model="prompt" type="textarea" :rows="5" />
          </el-form-item>
        </el-form>
        <el-button type="primary" style="width:100%" :loading="loading" @click="send">发送请求</el-button>
        <div style="margin-top:12px; color:var(--aigw-muted); font-size:12px">
          默认已灌入本地 Mock 渠道，填好 Key 即可零配置跑通全链路；调用后到「调用日志」查看计量与计费结果。
        </div>
      </el-card>
    </el-col>
    <el-col :span="14">
      <el-card shadow="never" style="min-height: 380px">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px">
          <b>响应</b>
          <span class="mono" style="color:var(--aigw-muted)">{{ meta }}</span>
        </div>
        <div style="white-space: pre-wrap; line-height:1.8; font-size:14px; min-height:280px">
          {{ output || '（等待请求）' }}
        </div>
      </el-card>
    </el-col>
  </el-row>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { api } from '../api'

const key = ref(localStorage.getItem('aigw_demo_key') ?? '')
const model = ref('gpt-4o-mini')
const models = ref<string[]>([])
const stream = ref(true)
const prompt = ref('用三句话说明什么是 LLM 网关。')
const output = ref('')
const meta = ref('')
const loading = ref(false)

onMounted(async () => {
  models.value = await api.models()
  if (models.value.length && !models.value.includes(model.value)) model.value = models.value[0]
})

/** 原生 fetch 读 SSE：不依赖 SDK，正好演示 OpenAI 兼容协议 */
const send = async () => {
  if (!key.value) { ElMessage.warning('请先填入 API Key'); return }
  output.value = ''
  meta.value = ''
  loading.value = true
  const t0 = performance.now()
  try {
    const res = await fetch('/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key.value}` },
      body: JSON.stringify({
        model: model.value,
        messages: [{ role: 'user', content: prompt.value }],
        stream: stream.value,
      }),
    })
    const rid = res.headers.get('x-request-id') ?? '-'
    if (!res.ok) {
      const j: any = await res.json().catch(() => ({}))
      throw new Error(j?.error?.message ?? `HTTP ${res.status}`)
    }

    if (stream.value && res.body) {
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        let idx: number
        while ((idx = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, idx).trim()
          buffer = buffer.slice(idx + 1)
          if (!line.startsWith('data:')) continue
          const data = line.slice(5).trim()
          if (!data || data === '[DONE]') continue
          try {
            const chunk = JSON.parse(data)
            output.value += chunk?.choices?.[0]?.delta?.content ?? ''
          } catch { /* 忽略单帧解析异常 */ }
        }
      }
    } else {
      const j: any = await res.json()
      output.value = j?.choices?.[0]?.message?.content ?? JSON.stringify(j, null, 2)
    }
    meta.value = `request-id: ${rid.slice(0, 8)}… · ${Math.round(performance.now() - t0)} ms`
  } catch (e: any) {
    ElMessage.error(e?.message ?? '请求失败')
    output.value = e?.message ?? '请求失败'
  } finally {
    loading.value = false
  }
}
</script>
