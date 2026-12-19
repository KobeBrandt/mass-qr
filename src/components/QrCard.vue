<script setup lang="ts">
import type { QrItem } from '../composables/useQrItems'
import LiveCode from './LiveCode.vue'
import QrImage from './QrImage.vue'

defineProps<{ item: QrItem; scanned: boolean }>()
defineEmits<{ open: []; png: []; svg: []; remove: [] }>()
</script>

<template>
  <li class="card" :class="{ scanned }">
    <button class="preview" type="button" :aria-label="`Show ${item.title} large`" @click="$emit('open')">
      <QrImage :matrix="item.matrix" :label="item.title" />
    </button>
    <div class="details">
      <h3 :title="item.title">{{ item.title }}</h3>
      <p v-if="item.subtitle" class="hint subtitle" :title="item.subtitle">{{ item.subtitle }}</p>
      <LiveCode v-if="item.otp" class="no-print" :otp="item.otp" />
      <p v-if="item.warning" class="warning">{{ item.warning }}</p>
      <p v-if="scanned" class="done no-print">Scanned</p>
    </div>
    <div class="actions no-print">
      <button type="button" class="quiet" :aria-label="`Download ${item.title} as PNG`" @click="$emit('png')">PNG</button>
      <button type="button" class="quiet" :aria-label="`Download ${item.title} as SVG`" @click="$emit('svg')">SVG</button>
      <button type="button" class="quiet remove" :aria-label="`Remove ${item.title}`" @click="$emit('remove')">Remove</button>
    </div>
  </li>
</template>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding: 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 14px;
  break-inside: avoid;
}
.preview {
  min-height: 0;
  padding: 0;
  background: none;
  border: 0;
  cursor: zoom-in;
}
.scanned .preview {
  opacity: 0.35;
}
.details {
  flex: 1;
  min-width: 0;
}
h3,
.subtitle {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.warning {
  color: var(--warning);
}
.done {
  color: var(--success);
  font-weight: 600;
}
.actions {
  display: flex;
  gap: 4px;
  margin: 0 -4px -4px;
}
.remove {
  margin-left: auto;
}
@media print {
  .card {
    border-color: #bbb;
  }
  .scanned .preview {
    opacity: 1;
  }
}
</style>
