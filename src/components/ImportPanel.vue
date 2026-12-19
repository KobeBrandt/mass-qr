<script setup lang="ts">
import { ref } from 'vue'
import { importFiles, importText } from '../lib/importer'
import type { ImportResult } from '../lib/types'

const emit = defineEmits<{ result: [result: ImportResult]; error: [error: unknown] }>()
const text = ref('')
const onePerLine = ref(true)
const isDragging = ref(false)
const isBusy = ref(false)

async function addFiles(files: File[]): Promise<void> {
  if (!files.length) return
  isBusy.value = true
  emit('result', await importFiles(files))
  isBusy.value = false
}

function onPick(event: Event): void {
  const input = event.target as HTMLInputElement
  void addFiles([...(input.files ?? [])])
  input.value = ''
}

function onDrop(event: DragEvent): void {
  isDragging.value = false
  void addFiles([...(event.dataTransfer?.files ?? [])])
}

function onPaste(event: ClipboardEvent): void {
  const files = [...(event.clipboardData?.files ?? [])]
  if (!files.length) return
  event.preventDefault()
  void addFiles(files)
}

function addText(): void {
  try {
    const result = importText(text.value, onePerLine.value)
    emit('result', result)
    if (!result.problems.length) text.value = ''
  } catch (error) {
    emit('error', error)
  }
}
</script>

<template>
  <div class="panel">
    <label class="drop" :class="{ dragging: isDragging }" @dragover.prevent="isDragging = true" @dragleave="isDragging = false" @drop.prevent="onDrop">
      <input class="visually-hidden" type="file" multiple accept=".json,.csv,.txt,.2fas,text/*,image/*" @change="onPick" />
      <strong>{{ isBusy ? 'Reading…' : 'Choose files or drop them here' }}</strong>
      <span class="hint">A 2FA export (JSON, CSV or text) or pictures of QR codes</span>
    </label>
    <form @submit.prevent="addText">
      <label for="paste">Or paste links, text or an export</label>
      <textarea id="paste" v-model="text" rows="5" spellcheck="false" autocomplete="off" placeholder="https://example.com" @paste="onPaste" />
      <label class="check"><input v-model="onePerLine" type="checkbox" /> Make a code for each line</label>
      <button class="primary" type="submit" :disabled="!text.trim()">Create QR codes</button>
    </form>
  </div>
</template>

<style scoped>
.panel,
form {
  display: grid;
  gap: 12px;
}
.panel {
  gap: 20px;
}
.drop {
  display: grid;
  gap: 4px;
  padding: 28px 20px;
  text-align: center;
  background: var(--accent-soft);
  border: 2px dashed var(--accent);
  border-radius: 14px;
  cursor: pointer;
}
.drop.dragging {
  border-style: solid;
}
.drop:focus-within {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}
.check {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  font-weight: 400;
}
</style>
