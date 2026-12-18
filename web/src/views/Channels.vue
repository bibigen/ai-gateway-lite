<template>
  <h2 class="page-title">渠道管理</h2>
  <p class="page-sub">按优先级分组 + 组内加权路由；上游失败自动降级到下一个候选渠道</p>

  <el-button type="primary" class="mb16" @click="dialog = true">新增渠道</el-button>
  <el-card shadow="never">
    <el-table :data="channels" size="small">
      <el-table-column prop="id" label="ID" width="60" />
      <el-table-column prop="name" label="名称" min-width="180" />
      <el-table-column prop="provider" label="协议" width="150" />
      <el-table-column label="模型" min-width="200">
        <template #default="{ row }">
          <el-tag v-for="m in row.models" :key="m" size="small" style="margin-right:4px">{{ m }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="weight" label="权重" width="70" />
      <el-table-column prop="priority" label="优先级" width="80" />
      <el-table-column label="启用" width="80">
        <template #default="{ row }">
          <el-switch v-model="row.enabled" @change="(v: boolean) => toggle(row.id, v)" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="90">
        <template #default="{ row }">
          <el-button size="small" type="danger" text @click="remove(row.id)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
  </el-card>

  <el-dialog v-model="dialog" title="新增渠道" width="560px">
    <el-form label-width="90px">
      <el-form-item label="名称"><el-input v-model="form.name" /></el-form-item>
      <el-form-item label="协议">
        <el-select v-model="form.provider" style="width:100%">
          <el-option label="openai-compatible（OpenAI / 通义千问 / Ollama）" value="openai-compatible" />
          <el-option label="anthropic（Claude）" value="anthropic" />
          <el-option label="mock（本地零配置演示）" value="mock" />
        </el-select>
      </el-form-item>
      <el-form-item label="Base URL"><el-input v-model="form.baseUrl" placeholder="https://api.openai.com/v1" /></el-form-item>
      <el-form-item label="上游 Key"><el-input v-model="form.apiKey" type="password" show-password /></el-form-item>
      <el-form-item label="模型列表"><el-input v-model="modelText" placeholder="逗号分隔，如 gpt-4o-mini,qwen-plus" /></el-form-item>
      <el-form-item label="权重"><el-input-number v-model="form.weight" :min="1" :max="100" /></el-form-item>
      <el-form-item label="优先级"><el-input-number v-model="form.priority" :min="0" :max="100" /></el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="dialog = false">取消</el-button>
      <el-button type="primary" @click="create">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { api, type Channel } from '../api'

const channels = ref<Channel[]>([])
const dialog = ref(false)
const modelText = ref('')
const form = reactive({
  name: '', provider: 'openai-compatible', baseUrl: '', apiKey: '',
  weight: 1, priority: 0,
})

const load = async () => { channels.value = await api.channels() }
onMounted(load)

const create = async () => {
  try {
    await api.createChannel({
      ...form,
      models: modelText.value.split(/[,，\s]+/).map((s) => s.trim()).filter(Boolean),
      enabled: true,
    })
    ElMessage.success('渠道已创建')
    dialog.value = false
    await load()
  } catch (e: any) {
    ElMessage.error(e?.response?.data?.error?.message ?? '创建失败')
  }
}

const toggle = async (id: number, enabled: boolean) => {
  await api.toggleChannel(id, enabled)
  ElMessage.success(enabled ? '已启用' : '已停用')
}

const remove = async (id: number) => {
  await ElMessageBox.confirm('确认删除该渠道？', '提示', { type: 'warning' })
  await api.removeChannel(id)
  await load()
}
</script>
