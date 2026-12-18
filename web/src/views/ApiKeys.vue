<template>
  <h2 class="page-title">API Key</h2>
  <p class="page-sub">对外发放的调用凭证；数据库只存 SHA-256 哈希，明文仅在创建时返回一次</p>

  <el-alert v-if="newKey" type="success" :closable="false" class="mb16">
    <div class="mono" style="word-break: break-all">新 Key：{{ newKey }}</div>
    <div style="font-size:12px; margin-top:6px">请立即复制保存，页面关闭后无法再次查看。</div>
    <el-button size="small" style="margin-top:8px" @click="copy">复制</el-button>
  </el-alert>

  <el-button type="primary" class="mb16" @click="dialog = true">新建 Key</el-button>
  <el-card shadow="never">
    <el-table :data="keys" size="small">
      <el-table-column prop="id" label="ID" width="60" />
      <el-table-column prop="name" label="名称" min-width="150" />
      <el-table-column prop="keyPrefix" label="前缀" width="160" class-name="mono" />
      <el-table-column label="已用 / 额度" min-width="220">
        <template #default="{ row }">
          <el-progress :percentage="Math.min(100, row.balanceYuan ? (row.usedYuan / row.balanceYuan) * 100 : 0)"
                       :format="() => `${yuan(row.usedYuan)} / ${yuan(row.balanceYuan)}`" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="90">
        <template #default="{ row }">
          <el-button size="small" type="danger" text @click="remove(row.id)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
  </el-card>

  <el-dialog v-model="dialog" title="新建 API Key" width="440px">
    <el-form label-width="90px">
      <el-form-item label="名称"><el-input v-model="name" /></el-form-item>
      <el-form-item label="额度(元)"><el-input-number v-model="yuanBalance" :min="1" :max="100000" /></el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="dialog = false">取消</el-button>
      <el-button type="primary" @click="create">创建</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { api, yuan, type ApiKeyItem } from '../api'

const keys = ref<ApiKeyItem[]>([])
const dialog = ref(false)
const name = ref('新应用')
const yuanBalance = ref(10)
const newKey = ref('')

const load = async () => { keys.value = await api.keys() }
onMounted(load)

const create = async () => {
  const r = await api.createKey(name.value, Math.round(yuanBalance.value * 1_000_000))
  newKey.value = r.key
  localStorage.setItem('aigw_demo_key', r.key)
  dialog.value = false
  ElMessage.success('已创建，并已自动填入在线调试页')
  await load()
}

const copy = () => {
  navigator.clipboard?.writeText(newKey.value)
  ElMessage.success('已复制')
}

const remove = async (id: number) => {
  await ElMessageBox.confirm('确认删除该 Key？', '提示', { type: 'warning' })
  await api.removeKey(id)
  await load()
}
</script>
