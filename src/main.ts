import { createApp } from 'vue'
import './style.css'
import App from './App.vue'

// A file dropped next to the drop area would otherwise replace the page.
window.addEventListener('dragover', (event) => event.preventDefault())
window.addEventListener('drop', (event) => event.preventDefault())

createApp(App).mount('#app')
