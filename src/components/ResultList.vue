<script setup lang="ts">
import { computed, ref } from 'vue'
import type { QrItem } from '../composables/useQrItems'
import { downloadPng, downloadSvg, downloadZip } from '../lib/download'
import QrCard from './QrCard.vue'
import ScanDialog from './ScanDialog.vue'

const props = defineProps<{ items: QrItem[]; scannedIds: Set<number>; scannedCount: number }>()
const emit = defineEmits<{ scanned: [id: number]; remove: [id: number]; clear: []; error: [error: unknown] }>()
const FILTER_THRESHOLD = 6
const filter = ref('')
const scanIndex = ref<number | null>(null)

const visible = computed(() => {
  const query = filter.value.trim().toLowerCase()
  return props.items.filter((item) => `${item.title} ${item.subtitle}`.toLowerCase().includes(query))
})

function startScanning(): void {
  const next = visible.value.findIndex((item) => !props.scannedIds.has(item.id))
  scanIndex.value = Math.max(0, next)
}

async function save(download: () => void | Promise<void>): Promise<void> {
  try {
    await download()
  } catch (error) {
    emit('error', error)
  }
}

function clearAll(): void {
  if (confirm('Remove all QR codes from this page?')) emit('clear')
}

function print(): void {
  window.print()
}
</script>

<template>
  <div class="toolbar no-print">
    <h2>{{ items.length }} QR {{ items.length === 1 ? 'code' : 'codes' }}<span v-if="scannedCount" class="hint">, {{ scannedCount }} scanned</span></h2>
    <button type="button" class="primary" :disabled="!visible.length" @click="startScanning">Scan one by one</button>
    <button type="button" :disabled="!visible.length" @click="save(() => downloadZip(visible))">Download ZIP</button>
    <button type="button" @click="print">Print</button>
    <button type="button" class="quiet" @click="clearAll">Clear all</button>
  </div>
  <input v-if="items.length > FILTER_THRESHOLD || filter" v-model="filter" class="filter no-print" type="search" aria-label="Search your QR codes" placeholder="Search by name" />
  <p v-if="!visible.length" class="hint">No codes match “{{ filter }}”.</p>
  <ul class="grid">
    <QrCard
      v-for="(item, index) in visible" :key="item.id" :item="item" :scanned="scannedIds.has(item.id)"
      @open="scanIndex = index" @png="save(() => downloadPng(item))" @svg="save(() => downloadSvg(item))" @remove="emit('remove', item.id)"
    />
  </ul>
  <ScanDialog v-if="scanIndex !== null" v-model:index="scanIndex" :items="visible" :scanned-ids="scannedIds" @scanned="emit('scanned', $event)" @close="scanIndex = null" />
</template>

<style scoped>
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}
h2 {
  flex: 1 1 180px;
}
h2 .hint {
  font-weight: 400;
}
.filter {
  margin-bottom: 16px;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr));
  gap: 16px;
  padding: 0;
  list-style: none;
}
@media print {
  .grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
</style>
