<template>
  <h2 class="page-title">总览</h2>
  <p class="page-sub">网关全链路运行数据：调用量、Token、费用、成功率与渠道分布</p>

  <el-row :gutter="16" class="mb16">
    <el-col :span="6" v-for="m in metrics" :key="m.label">
      <el-card shadow="never">
        <div class="metric-label">{{ m.label }}</div>
        <div class="metric-value" :class="{ 'metric-accent': m.accent }">{{ m.value }}</div>
        <div style="color: var(--aigw-muted); font-size: 12px; margin-top: 8px">{{ m.hint }}</div>
      </el-card>
    </el-col>
  </el-row>

  <el-row :gutter="16" class="mb16">
    <el-col :span="16">
      <el-card shadow="never">
        <div style="font-size:14px; margin-bottom:8px">近 7 日趋势（调用次数 / 费用）</div>
        <div ref="trendEl" class="chart"></div>
      </el-card>
    </el-col>
    <el-col :span="8">
      <el-card shadow="never">
        <div style="font-size:14px; margin-bottom:8px">按模型分布</div>
        <div ref="modelEl" class="chart"></div>
      </el-card>
    </el-col>
  </el-row>

  <el-row :gutter="16">
    <el-col :span="12">
      <el-card shadow="never">
        <div style="font-size:14px; margin-bottom:8px">渠道用量</div>
        <el-table :data="data?.byChannel ?? []" size="small">
          <el-table-column prop="name" label="渠道" />
          <el-table-column prop="calls" label="调用" width="90" />
          <el-table-column label="Token" width="110">
            <template #default="{ row }">{{ num(row.tokens) }}</template>
          </el-table-column>
          <el-table-column label="费用" width="110">
            <template #default="{ row }">{{ yuan(row.costYuan) }}</template>
          </el-table-column>
        </el-table>
      </el-card>
    </el-col>
    <el-col :span="12">
      <el-card shadow="never">
        <div style="font-size:14px; margin-bottom:8px">最近失败 / 降级记录</div>
        <el-table :data="data?.recentFailures ?? []" size="small" empty-text="暂无失败记录">
          <el-table-column prop="model" label="模型" width="140" />
          <el-table-column prop="status" label="状态" width="80" />
          <el-table-column prop="error" label="原因" show-overflow-tooltip />
        </el-table>
      </el-card>
    </el-col>
  </el-row>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import * as echarts from 'echarts/core'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { api, num, yuan, type Overview } from '../api'

// 按需注册，避免把整个 echarts 打进产物
echarts.use([BarChart, LineChart, PieChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer])

type Chart = ReturnType<typeof echarts.init>

const data = ref<Overview | null>(null)
const trendEl = ref<HTMLDivElement | null>(null)
const modelEl = ref<HTMLDivElement | null>(null)
let trendChart: Chart | null = null
let modelChart: Chart | null = null

const metrics = computed(() => {
  const t = data.value?.total
  return [
    { label: '今日调用', value: num(t?.todayCalls ?? 0), hint: `累计 ${num(t?.calls ?? 0)} 次`, accent: true },
    { label: '今日 Token', value: num(t?.todayTokens ?? 0), hint: `累计 ${num(t?.tokens ?? 0)}` },
    { label: '今日费用', value: yuan(t?.todayCostYuan ?? 0), hint: `累计 ${yuan(t?.costYuan ?? 0)}` },
    {
      label: '成功率 / 平均延迟',
      value: `${((t?.successRate ?? 1) * 100).toFixed(1)}%`,
      hint: `${t?.avgLatencyMs ?? 0} ms`,
    },
  ]
})

const renderCharts = () => {
  const d = data.value
  if (!d) return
  const axis = { axisLine: { lineStyle: { color: '#3a4a68' } }, axisLabel: { color: '#8fa0bd' } }
  if (trendEl.value) {
    trendChart = echarts.init(trendEl.value)
    trendChart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { textStyle: { color: '#8fa0bd' }, data: ['调用次数', '费用(¥)'] },
      grid: { left: 44, right: 48, top: 40, bottom: 28 },
      xAxis: { type: 'category', data: d.trend.map((x) => x.date), ...axis },
      yAxis: [
        { type: 'value', ...axis, splitLine: { lineStyle: { color: '#26324a' } } },
        { type: 'value', ...axis, splitLine: { show: false } },
      ],
      series: [
        { name: '调用次数', type: 'bar', data: d.trend.map((x) => x.calls), itemStyle: { color: '#3ddc97' } },
        { name: '费用(¥)', type: 'line', yAxisIndex: 1, smooth: true, data: d.trend.map((x) => x.costYuan), itemStyle: { color: '#f0a35e' } },
      ],
    })
  }
  if (modelEl.value) {
    modelChart = echarts.init(modelEl.value)
    modelChart.setOption({
      tooltip: { trigger: 'item' },
      legend: { show: false },
      series: [
        {
          type: 'pie',
          radius: ['42%', '70%'],
          label: { color: '#8fa0bd', fontSize: 11 },
          data: d.byModel.map((x) => ({ name: x.name, value: x.calls })),
        },
      ],
    })
  }
}

const resize = () => { trendChart?.resize(); modelChart?.resize() }

onMounted(async () => {
  data.value = await api.overview()
  await nextTick()
  renderCharts()
  window.addEventListener('resize', resize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', resize)
  trendChart?.dispose()
  modelChart?.dispose()
})
</script>
