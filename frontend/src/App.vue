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
import { defineAsyncComponent, onMounted, onUnmounted } from 'vue'
import { useToast, toast } from './composables/useToast.js'
import socketStore from './stores/socket.js'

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

    // Hiển thị thông báo khi luật tự động hoặc lịch trình kích hoạt thiết bị
    function handleAutomationTrigger(event) {
      if (!event) {
        return
      }

      const sourceLabel = event.source === 'schedule' ? 'Lịch trình' : 'Luật tự động'
      const sourceName = event.sourceName ? ` "${event.sourceName}"` : ''
      const deviceLabel = event.deviceName || event.deviceCode || 'thiết bị'
      const actionDetail = event.actionLabel ? ` (${event.actionLabel})` : ''

      toast.show(`${sourceLabel}${sourceName} đã kích hoạt ${deviceLabel}${actionDetail}`, 'info', 6000)
    }

    const unsubscribes = []
    onMounted(() => {
      // Sự kiện phát từ backend mỗi khi luật/lịch trình thực thi lệnh điều khiển
      unsubscribes.push(socketStore.on('automation:trigger', handleAutomationTrigger))
    })
    onUnmounted(() => {
      unsubscribes.forEach(unsub => unsub?.())
      unsubscribes.length = 0
    })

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
