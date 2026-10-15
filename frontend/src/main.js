import { createApp } from 'vue'
import App from './App.vue'
import router from './router.js'
import authStore from './stores/auth.js'

// Create and mount Vue app
const app = createApp(App)

// Use Vue Router plugin
app.use(router)

// Global error handler
app.config.errorHandler = (err, vm, info) => {
  console.error('Vue Error:', err)
  console.error('Component:', vm)
  console.error('Info:', info)
}

// Global properties
app.config.globalProperties.$auth = authStore

// Mount
app.mount('#app')
