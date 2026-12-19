<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'
import type { QrItem } from '../composables/useQrItems'
import LiveCode from './LiveCode.vue'
import QrImage from './QrImage.vue'

const props = defineProps<{ items: QrItem[]; scannedIds: Set<number> }>()
const index = defineModel<number>('index', { required: true })
const emit = defineEmits<{ scanned: [id: number]; close: [] }>()
const dialog = useTemplateRef('dialog')
const item = computed(() => props.items[index.value])
const isLast = computed(() => index.value === props.items.length - 1)

onMounted(() => dialog.value?.showModal())

function move(offset: number): void {
  index.value = Math.min(props.items.length - 1, Math.max(0, index.value + offset))
}

function markScanned(): void {
  if (item.value) emit('scanned', item.value.id)
  if (isLast.value) dialog.value?.close()
  else move(1)
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="scan-title" @close="emit('close')" @keydown.left="move(-1)" @keydown.right="move(1)">
    <template v-if="item">
      <header>
        <p class="hint">{{ index + 1 }} of {{ items.length }}<template v-if="scannedIds.has(item.id)">, scanned</template></p>
        <button type="button" class="quiet" @click="dialog?.close()">Close</button>
      </header>
      <QrImage class="image" :matrix="item.matrix" :label="item.title" />
      <div class="details" aria-live="polite">
        <h2 id="scan-title">{{ item.title }}</h2>
        <p class="hint subtitle">{{ item.subtitle }}</p>
        <p v-if="item.warning" class="hint">{{ item.warning }}</p>
      </div>
      <LiveCode v-if="item.otp" :otp="item.otp" />
      <footer>
        <button type="button" :disabled="index === 0" @click="move(-1)">Previous</button>
        <button type="button" :disabled="isLast" @click="move(1)">Skip</button>
        <button type="button" class="primary" autofocus @click="markScanned">{{ isLast ? 'Scanned, finish' : 'Scanned, next' }}</button>
      </footer>
    </template>
  </dialog>
</template>

<style scoped>
dialog {
  width: min(460px, calc(100vw - 24px));
  max-height: calc(100dvh - 24px);
  margin: auto;
  padding: 20px;
  color: inherit;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
}
dialog::backdrop {
  background: rgb(0 0 0 / 0.6);
}
header,
footer {
  display: flex;
  align-items: center;
  gap: 8px;
}
header {
  justify-content: space-between;
  margin-bottom: 8px;
}
footer {
  margin-top: 16px;
}
.primary {
  flex: 1;
}
.image {
  max-width: min(100%, 55dvh);
  margin: 0 auto 16px;
}
h2 {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.subtitle {
  min-height: 1.5em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
