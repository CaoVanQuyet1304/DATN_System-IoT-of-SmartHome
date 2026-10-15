<template>
  <div class="app-layout">
    <Sidebar
      :collapsed="sidebarCollapsed"
      :mobile-open="mobileSidebarOpen"
      @toggle-collapse="toggleSidebarCollapse"
      @close-mobile="mobileSidebarOpen = false"
    />
    <div v-if="mobileSidebarOpen" class="sidebar-backdrop" @click="mobileSidebarOpen = false"></div>
    <div class="main-content">
      <Header @toggle-sidebar="mobileSidebarOpen = !mobileSidebarOpen" />
      <main class="content-area">
        <slot></slot>
      </main>
    </div>
  </div>
</template>

<script>
import { ref } from 'vue';
import Sidebar from './Sidebar.vue';
import Header from './Header.vue';

export default {
  name: 'Layout',
  components: {
    Sidebar,
    Header
  },
  setup() {
    const sidebarCollapsed = ref(
      window.localStorage.getItem('sidebar-collapsed') === 'true'
    );
    const mobileSidebarOpen = ref(false);

    function toggleSidebarCollapse() {
      sidebarCollapsed.value = !sidebarCollapsed.value;
      window.localStorage.setItem('sidebar-collapsed', String(sidebarCollapsed.value));
    }

    return {
      sidebarCollapsed,
      mobileSidebarOpen,
      toggleSidebarCollapse
    };
  }
};
</script>

<style scoped>
.app-layout {
  display: flex;
  min-height: 100vh;
}

.main-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
}

.content-area {
  flex: 1;
  padding: 24px;
  width: 100%;
  background: var(--light-bg);
  box-sizing: border-box;
  min-width: 0;
  overflow-x: hidden;
  overflow-y: auto;
}

.sidebar-backdrop {
  display: none;
}

.content-area::-webkit-scrollbar { width: 6px; }
.content-area::-webkit-scrollbar-track { background: transparent; }
.content-area::-webkit-scrollbar-thumb {
  background: var(--border-color);
  border-radius: 3px;
}

@media (max-width: 1024px) {
  .content-area {
    padding: 20px;
  }
}

@media (max-width: 768px) {
  .main-content {
    margin-left: 0;
  }
  
  .content-area {
    padding: 16px;
  }
  
  .sidebar-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 999;
    background: rgba(15, 23, 42, 0.45);
  }
}
</style>
