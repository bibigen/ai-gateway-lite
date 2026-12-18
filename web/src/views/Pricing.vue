<template>
  <h2 class="page-title">模型单价</h2>
  <p class="page-sub">按「每 1K token 多少微元」整数计价（1 元 = 1,000,000 微元），避免浮点累加误差</p>

  <el-button type="primary" class="mb16" @click="open()">新增 / 修改单价</el-button>
  <el-card shadow="never">
    <el-table :data="prices" size="small">
      <el-table-column prop="model" label="模型" min-width="200" />
      <el-table-column label="输入 / 1K tokens" min-width="180">
        <template #default="{ row }">{{ yuan(row.promptMicrosPerK / 1000000) }}</template>
      </el-table-column>
      <el-table-column label="输出 / 1K tokens" min-width="180">
        <template #default="{ row }">{{ yuan(row.completionMicrosPerK / 1000000) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="100">
        <template #default="{ row }">
          <el-button size="small" text @click="open(row)">编辑</el-button>
        </template>
      </el-table-column>
    </el-table>
  </el-card>

  <el-dialog v-model="dialog" title="模型单价" width="460px">
    <el-form label-width="150px">
      <el-form-item label="模型名"><el-input v-model="form.model" /></el-form-item>
      <el-form-item label="输入(元/1K)"><el-input-number v-model="form.prompt" :min="0" :step="0.0001" :precision="6" /></el-form-item>
      <el-form-item label="输出(元/1K)"><el-input-number v-model="form.completion" :min="0" :step="0.0001" :precision="6" /></el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="dialog = false">取消</el-button>
      <el-button type="primary" @click="save">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { api, yuan } from '../api'

interface Price { model: string; promptMicrosPerK: number; completionMicrosPerK: number }
const prices = ref<Price[]>([])
const dialog = ref(false)
const form = reactive({ model: '', prompt: 0.001, completion: 0.004 })

const load = async () => { prices.value = await api.prices() }
onMounted(load)

const open = (row?: Price) => {
  form.model = row?.model ?? ''
  form.prompt = row ? row.promptMicrosPerK / 1_000_000 : 0.001
  form.completion = row ? row.completionMicrosPerK / 1_000_000 : 0.004
  dialog.value = true
}

const save = async () => {
  await api.upsertPrice({
    model: form.model,
    promptMicrosPerK: Math.round(form.prompt * 1_000_000),
    completionMicrosPerK: Math.round(form.completion * 1_000_000),
  })
  ElMessage.success('已保存')
  dialog.value = false
  await load()
}
</script>
