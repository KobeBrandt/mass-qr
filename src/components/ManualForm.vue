<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { FORMS } from '../lib/forms'
import type { ImportResult, QrKind } from '../lib/types'

const emit = defineEmits<{ result: [result: ImportResult]; error: [error: unknown] }>()
const kind = ref<QrKind>('otp')
const values = ref<Record<string, string>>({})
const form = computed(() => FORMS.find((candidate) => candidate.kind === kind.value))

function reset(): void {
  values.value = Object.fromEntries(form.value?.fields.map((field) => [field.key, field.initial ?? '']) ?? [])
}

function setValue(key: string, event: Event): void {
  values.value[key] = (event.target as HTMLInputElement).value
}

function submit(): void {
  if (!form.value) return
  try {
    emit('result', { drafts: [form.value.build(values.value)], problems: [] })
    reset()
  } catch (error) {
    emit('error', error)
  }
}

watch(kind, reset, { immediate: true })
</script>

<template>
  <form autocomplete="off" @submit.prevent="submit">
    <div class="field">
      <label for="kind">Type</label>
      <select id="kind" v-model="kind">
        <option v-for="option in FORMS" :key="option.kind" :value="option.kind">{{ option.label }}</option>
      </select>
    </div>
    <div v-for="field in form?.fields" :key="`${kind}-${field.key}`" class="field">
      <label :for="`field-${field.key}`">{{ field.label }} <span v-if="!field.required && !field.options" class="hint">(optional)</span></label>
      <select v-if="field.type === 'select'" :id="`field-${field.key}`" :value="values[field.key]" @change="setValue(field.key, $event)">
        <option v-for="[value, label] in field.options" :key="value" :value="value">{{ label }}</option>
      </select>
      <textarea v-else-if="field.type === 'textarea'" :id="`field-${field.key}`" rows="3" :value="values[field.key]" @input="setValue(field.key, $event)" />
      <input v-else :id="`field-${field.key}`" :type="field.type ?? 'text'" step="any" spellcheck="false" :required="field.required" :value="values[field.key]" @input="setValue(field.key, $event)" />
    </div>
    <button class="primary" type="submit">Create QR code</button>
  </form>
</template>

<style scoped>
form {
  display: grid;
  gap: 14px;
}
.field {
  display: grid;
  gap: 6px;
}
</style>
