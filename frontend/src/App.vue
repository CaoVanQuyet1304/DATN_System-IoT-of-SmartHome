<template>
  <div class="app">
    <!-- Router View -->
    <router-view />
    
    <!-- Toast Notifications -->
    <Teleport to="#toast-container">
      <div
        v-for="toast in toasts"
        :key="toast.id"
        class="toast"
        :class="`toast-${toast.type}`"
      >
        {{ toast.message }}
      </div>
    </Teleport>
  </div>
</template>

<script>
import { defineAsyncComponent } from 'vue'
import { useToast } from './composables/useToast.js'

// Lazy load views for code splitting with defineAsyncComponent
const DashboardView = defineAsyncComponent(() => import('./views/DashboardView.vue'))
const DevicesView = defineAsyncComponent(() => import('./views/DevicesView.vue'))
const HistoryView = defineAsyncComponent(() => import('./views/HistoryView.vue'))
const ControlView = defineAsyncComponent(() => import('./views/ControlView.vue'))
const SettingsView = defineAsyncComponent(() => import('./views/SettingsView.vue'))

export default {
  name: 'App',
  components: {
    DashboardView,
    DevicesView,
    HistoryView,
    ControlView,
    SettingsView
  },
  setup() {
    // Toast notifications
    const { toasts } = useToast()
    
    return {
      toasts
    }
  }
}
</script>

<style>
.app {
  min-height: 100%;
  width: 100%;
  background-color: transparent;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
