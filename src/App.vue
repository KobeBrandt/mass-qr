<script setup lang="ts">
import { ref } from 'vue'
import ImportPanel from './components/ImportPanel.vue'
import ManualForm from './components/ManualForm.vue'
import ResultList from './components/ResultList.vue'
import { useQrItems } from './composables/useQrItems'

const { items, scannedIds, scannedCount, problems, message, addResult, reportError, remove, clear } = useQrItems()
const isManual = ref(false)
</script>

<template>
  <header class="no-print">
    <h1>Mass QR</h1>
    <p>Turn a 2FA export, links or text into QR codes you can scan. Everything stays in this browser tab, and closing it removes your codes.</p>
  </header>
  <main>
    <section class="source no-print" aria-label="Add codes">
      <div class="switch" role="group" aria-label="How to add codes">
        <button type="button" :aria-pressed="!isManual" @click="isManual = false">Import</button>
        <button type="button" :aria-pressed="isManual" @click="isManual = true">Fill in</button>
      </div>
      <ImportPanel v-show="!isManual" @result="addResult" @error="reportError" />
      <ManualForm v-show="isManual" @result="addResult" @error="reportError" />
      <p role="status" class="status">{{ message }}</p>
      <div role="alert">
        <div v-if="problems.length" class="problems">
          <strong>{{ problems.length === 1 ? 'One thing could not be added' : `${problems.length} things could not be added` }}</strong>
          <ul><li v-for="(problem, index) in problems" :key="index">{{ problem }}</li></ul>
        </div>
      </div>
    </section>
    <section aria-label="Your QR codes">
      <ResultList
        v-if="items.length" :items="items" :scanned-ids="scannedIds" :scanned-count="scannedCount"
        @scanned="scannedIds.add($event)" @remove="remove" @clear="clear" @error="reportError"
      />
      <div v-else class="empty">
        <h2>Move your 2FA codes</h2>
        <ol>
          <li>Export your codes from your old app and add the file here.</li>
          <li>Choose “Scan one by one” and scan each code with your new app.</li>
          <li>Check that both show the same number, then delete the export file.</li>
        </ol>
        <p class="hint">Works with exports from Proton Authenticator, Google Authenticator, Aegis, 2FAS, Bitwarden, Ente Auth, andOTP, Raivo and FreeOTP+. Encrypted exports don’t work.</p>
      </div>
    </section>
  </main>
  <footer class="no-print">
    <p class="hint">Anyone who sees a 2FA QR code can copy it, so don’t share your screen. <a href="https://github.com/KobeBrandt/mass-qr">Source code on GitHub</a></p>
  </footer>
</template>

<style scoped>
header,
main,
footer {
  max-width: 1280px;
  margin: 0 auto;
  padding: 0 24px;
}
header {
  padding-top: 40px;
  padding-bottom: 28px;
}
header p {
  max-width: 62ch;
  margin-top: 8px;
}
main {
  display: grid;
  grid-template-columns: 360px minmax(0, 1fr);
  align-items: start;
  gap: 40px;
}
footer {
  padding-top: 40px;
  padding-bottom: 32px;
}
.switch {
  display: flex;
  gap: 4px;
  margin-bottom: 20px;
  padding: 4px;
  background: var(--line);
  border-radius: 12px;
}
.switch button {
  flex: 1;
  background: none;
  border-color: transparent;
}
.switch button[aria-pressed='true'] {
  background: var(--surface);
}
.status {
  margin-top: 12px;
  color: var(--success);
  font-weight: 600;
}
.problems {
  margin-top: 12px;
  padding: 12px 14px;
  color: var(--warning);
  background: var(--warning-soft);
  border-radius: 10px;
  overflow-wrap: anywhere;
}
.problems ul {
  max-height: 240px;
  margin: 4px 0 0;
  padding-left: 20px;
  overflow: auto;
}
.empty {
  max-width: 60ch;
  padding-top: 4px;
}
.empty ol {
  display: grid;
  gap: 8px;
  margin: 16px 0 20px;
  padding-left: 24px;
}
@media (max-width: 860px) {
  header {
    padding-top: 24px;
  }
  header,
  main,
  footer {
    padding-left: 16px;
    padding-right: 16px;
  }
  main {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media print {
  main {
    display: block;
    padding: 0;
  }
}
</style>
