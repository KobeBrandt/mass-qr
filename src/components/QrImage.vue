<script setup lang="ts">
import { computed } from 'vue'
import { matrixToPath, type QrMatrix } from '../lib/qr'

const props = defineProps<{ matrix: QrMatrix; label: string }>()
const path = computed(() => matrixToPath(props.matrix))
</script>

<template>
  <svg class="qr" role="img" :aria-label="`QR code for ${label}`" :viewBox="`0 0 ${matrix.size} ${matrix.size}`" shape-rendering="crispEdges">
    <path :d="path" />
  </svg>
</template>

<style scoped>
.qr {
  display: block;
  width: 100%;
  background: #fff;
  fill: #000;
  border-radius: 6px;
}
</style>
