<template>
  <h2 class="page-title">调用日志</h2>
  <p class="page-sub">每次调用都留痕：渠道、模型、Token、费用、延迟、状态与脱敏后的请求摘要</p>

  <el-card shadow="never">
    <div style="display:flex; gap:12px; margin-bottom:16px">
      <el-input v-model="model" placeholder="按模型筛选" style="width:220px" clearable @keyup.enter="load(1)" />
      <el-select v-model="status" placeholder="状态" style="width:140px" clearable @change="load(1)">
        <el-option label="成功 200" :value="200" />
        <el-option label="失败 502" :value="502" />
      </el-select>
      <el-button @click="load(1)">查询</el-button>
      <el-button text @click="load(page)">刷新</el-button>
    </div>

    <el-table :data="items" size="small">
      <el-table-column type="expand">
        <template #default="{ row }">
          <div style="padding: 12px 24px; font-size: 12px">
            <div><b>Request ID:</b> <span class="mono">{{ row.requestId }}</span></div>
            <div style="margin-top:6px"><b>请求摘要:</b> {{ row.promptPreview || '-' }}</div>
            <div v-if="row.error" style="margin-top:6px; color:#f0a35e"><b>错误:</b> {{ row.error }}</div>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="id" label="ID" width="70" />
      <el-table-column label="时间" width="170">
        <template #default="{ row }">{{ fmt(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column prop="model" label="模型" min-width="150" />
      <el-table-column prop="channel" label="渠道" min-width="150" />
      <el-table-column label="Token" width="100">
        <template #default="{ row }">{{ row.promptTokens + row.completionTokens }}</template>
      </el-table-column>
      <el-table-column label="费用" width="110">
        <template #default="{ row }">{{ yuan(row.costMicros / 1000000) }}</template>
      </el-table-column>
      <el-table-column prop="latencyMs" label="延迟(ms)" width="100" />
      <el-table-column label="状态" width="90">
        <template #default="{ row }">
          <el-tag :type="row.status === 200 ? 'success' : 'danger'" size="small">{{ row.status }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="流式" width="70">
        <template #default="{ row }">{{ row.stream ? '是' : '否' }}</template>
      </el-table-column>
    </el-table>

    <el-pagination style="margin-top:16px" background layout="total, prev, pager, next"
                   :total="total" :page-size="size" :current-page="page"
                   @current-change="load" />
  </el-card>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { api, yuan, type LogItem } from '../api'

const items = ref<LogItem[]>([])
const total = ref(0)
const page = ref(1)
const size = 20
const model = ref('')
const status = ref<number | ''>('')

const fmt = (s: string) => (s ? new Date(s).toLocaleString('zh-CN') : '-')

const load = async (p = 1) => {
  page.value = p
  const q: Record<string, unknown> = { page: p, size }
  if (model.value) q.model = model.value
  if (status.value !== '') q.status = status.value
  const r = await api.logs(q)
  items.value = r.items
  total.value = r.total
}

onMounted(() => load(1))
</script>
