<script setup lang="ts">
import { computed } from 'vue'
import { useOtpCode } from '../composables/useOtpCode'
import type { OtpAccount } from '../lib/types'

const props = defineProps<{ otp: OtpAccount }>()
const { code, secondsLeft } = useOtpCode(() => props.otp)
const grouped = computed(() => {
  const half = Math.ceil(code.value.length / 2)
  return `${code.value.slice(0, half)} ${code.value.slice(half)}`
})
</script>

<template>
  <p v-if="otp.type === 'totp'" class="live">
    <span class="hint">Code now</span>
    <span class="code">{{ grouped }}</span>
    <span class="hint time">{{ secondsLeft }}s</span>
  </p>
</template>

<style scoped>
.live {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-height: 1.5em;
}
.code {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.time {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}
</style>
