<template>
  <header class="header">
    <div class="header-left">
      <button class="header-icon-btn sidebar-menu-btn" type="button" aria-label="Mở menu" @click="toggleSidebar">
        <i class="bi bi-list"></i>
      </button>
      <h1 class="page-title">{{ pageTitle }}</h1>
      <div class="search-box">
        <i class="bi bi-search"></i>
        <input 
          type="text" 
          v-model="searchQuery"
          @input="handleSearch"
          placeholder="Tìm kiếm thiết bị hoặc dữ liệu..."
        >
      </div>
    </div>
    <div class="header-right">
      <div class="notification-btn-wrapper">
        <button class="header-icon-btn" @click="toggleNotificationPanel">
          <i class="bi bi-bell"></i>
          <span class="notification-badge" v-if="unreadCount > 0">{{ unreadCount }}</span>
        </button>
        <!-- Notification Panel -->
        <div v-show="showNotifications" class="notification-panel">
          <div class="notification-panel-header">
            <h3 class="notification-panel-title">
              <i class="bi bi-bell-fill icon-spacer icon-primary"></i>Thông báo
            </h3>
            <button class="btn btn-sm btn-ghost" @click="markAllAsRead">
              <i class="bi bi-check-all"></i> Đánh dấu đã đọc
            </button>
          </div>
          <div class="notification-list">
            <div v-if="recentAlerts.length === 0" class="notification-empty">
              Không có thông báo mới
            </div>
            <div 
              v-for="alert in recentAlerts" 
              :key="alert.id"
              class="notification-item"
              :class="`severity-${alert.severity || 'info'}`"
              @click="viewAlert(alert)"
            >
              <i :class="`bi bi-${getAlertIcon(alert.severity)}-fill`"></i>
              <div class="notification-content">
                <div class="notification-title">{{ alert.message || 'Cảnh báo hệ thống' }}</div>
                <div class="notification-time">{{ formatTime(alert.triggeredAt || alert.createdAt) }}</div>
              </div>
            </div>
          </div>
          <div class="notification-panel-footer">
            <button class="btn btn-ghost btn-sm" @click="viewAllAlerts">
              Xem tất cả <i class="bi bi-arrow-right"></i>
            </button>
          </div>
        </div>
      </div>
      <button class="header-icon-btn" @click="showHelp">
        <i class="bi bi-question-circle"></i>
      </button>
      <div
        class="user-menu"
        role="button"
        tabindex="0"
        :aria-expanded="showUserMenu"
        @click="toggleUserMenu"
        @keydown.enter="toggleUserMenu"
        @keydown.space.prevent="toggleUserMenu"
      >
        <img 
          :src="userAvatar" 
          alt="" 
          class="user-avatar"
        >
        <div class="user-info">
          <div class="user-name">{{ userName }}</div>
          <div class="user-role">{{ userRole }}</div>
        </div>
        <i class="bi bi-chevron-down user-menu-chevron"></i>
        
        <!-- User Dropdown -->
        <div v-show="showUserMenu" class="user-dropdown-menu" @click.stop>
          <a href="#" class="user-dropdown-item" @click.prevent="goToSettings">
            <i class="bi bi-gear"></i> Cài đặt
          </a>
          <div class="user-dropdown-divider"></div>
          <a href="#" class="user-dropdown-item text-danger" @click.prevent="logout">
            <i class="bi bi-box-arrow-right"></i> Đăng xuất
          </a>
        </div>
      </div>
    </div>
  </header>
</template>

<script>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import authStore from '../../stores/auth.js';
import alertsStore from '../../stores/alerts.js';
import socketStore from '../../stores/socket.js';

export default {
  name: 'Header',
  emits: ['toggle-sidebar'],
  setup(props, { emit }) {
    const router = useRouter();
    const route = useRoute();
    
    const searchQuery = ref('');
    const showNotifications = ref(false);
    const showUserMenu = ref(false);
    
    const pageTitle = computed(() => route.meta.title || 'Giám sát hệ thống');
    const unreadCount = computed(() => alertsStore.unreadCount.value);
    const recentAlerts = computed(() => alertsStore.recentAlerts.value);
    
    const currentUser = computed(() => authStore.currentUser.value);
    const userName = computed(() => currentUser.value?.fullName || currentUser.value?.email || 'Admin');
    const userRole = computed(() => {
      const role = currentUser.value?.role;
      return role === 'admin' ? 'Quản trị viên' : 'Người dùng';
    });
    const userAvatar = computed(() => {
      const name = userName.value;
      return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=005B71&color=fff`;
    });
    
    function handleSearch() {
      // Emit search event for other components
      window.dispatchEvent(new CustomEvent('global-search', { 
        detail: { query: searchQuery.value } 
      }));
    }

    function toggleSidebar() {
      emit('toggle-sidebar');
    }
    
    function toggleNotificationPanel() {
      showNotifications.value = !showNotifications.value;
      showUserMenu.value = false;
    }
    
    function toggleUserMenu() {
      showUserMenu.value = !showUserMenu.value;
      showNotifications.value = false;
    }
    
    function closePanels(e) {
      if (!e.target.closest('.notification-btn-wrapper')) {
        showNotifications.value = false;
      }
      if (!e.target.closest('.user-menu')) {
        showUserMenu.value = false;
      }
    }
    
    function handleNewAlert(alert) {
      if (!alert || alert.id == null) return;
      alertsStore.addAlert(alert);
      alertsStore.fetchAlertSummary().catch(() => {});
    }

    function handleAlertUpdate(alert) {
      if (!alert || alert.id == null) return;
      alertsStore.updateAlert(alert);
      alertsStore.fetchAlertSummary().catch(() => {});
    }

    const socketUnsubscribes = [];

    onMounted(() => {
      document.addEventListener('click', closePanels);
      alertsStore.fetchAlerts();
      // Đăng ký nhận cảnh báo mới theo thời gian thực để menu thông báo luôn theo sát thực tế
      socketStore.initializeSocket();
      socketUnsubscribes.push(socketStore.on('alert:new', handleNewAlert));
      socketUnsubscribes.push(socketStore.on('alert:update', handleAlertUpdate));
    });
    
    onUnmounted(() => {
      document.removeEventListener('click', closePanels);
      socketUnsubscribes.forEach(unsub => unsub?.());
      socketUnsubscribes.length = 0;
    });
    
    function getAlertIcon(severity) {
      const icons = {
        critical: 'exclamation-circle',
        warning: 'exclamation-triangle',
        info: 'info-circle'
      };
      return icons[severity] || 'info-circle';
    }
    
    function formatTime(timestamp) {
      if (!timestamp) return 'N/A';
      return new Date(timestamp).toLocaleTimeString('vi-VN', { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
    }
    
    async function markAllAsRead() {
      try {
        await alertsStore.markAllAsRead();
      } catch (error) {
        console.error('Đánh dấu đã đọc thất bại:', error.message);
      }
    }
    
    function viewAlert(alert) {
      showNotifications.value = false;
      // Điều hướng đến trang quản lý cảnh báo và mở chi tiết cảnh báo được chọn
      if (alert && alert.id != null) {
        router.push({ name: 'history', query: { id: alert.id } });
      } else {
        router.push('/history');
      }
    }
    
    function viewAllAlerts() {
      showNotifications.value = false;
      router.push('/history');
    }
    
    function showHelp() {
      alert('Trợ giúp:\n- Liên hệ admin để được hỗ trợ\n- Hotline: 1900-xxxx');
    }
    
    function goToSettings() {
      showUserMenu.value = false;
      router.push('/settings');
    }
    
    function logout() {
      authStore.logout();
    }
    
    return {
      searchQuery,
      showNotifications,
      showUserMenu,
      pageTitle,
      unreadCount,
      recentAlerts,
      userName,
      userRole,
      userAvatar,
      toggleSidebar,
      handleSearch,
      toggleNotificationPanel,
      toggleUserMenu,
      getAlertIcon,
      formatTime,
      markAllAsRead,
      viewAlert,
      viewAllAlerts,
      showHelp,
      goToSettings,
      logout
    };
  }
};
</script>

<style scoped>
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 24px;
  background: var(--card-bg);
  border-bottom: 1px solid var(--border-color);
  min-width: 0;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 24px;
  flex: 1;
}

.page-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0;
  font-family: var(--font-body);
}

.header-right {
  display: flex;
  align-items: center;
  gap: 20px;
}

.header-icon-btn {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 18px;
  color: var(--text-secondary);
  position: relative;
  transition: all 0.2s ease;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-md);
}

.header-icon-btn:hover {
  color: var(--primary-color);
  background: var(--neutral-100);
}

.notification-badge {
  position: absolute;
  top: 2px;
  right: 2px;
  background: var(--danger-color);
  color: white;
  font-size: 10px;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 10px;
  min-width: 16px;
  text-align: center;
}

.user-menu {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 12px;
  border-radius: var(--radius-lg);
  cursor: pointer;
  transition: all 0.2s ease;
}

.user-menu:hover { background: var(--neutral-100); }

.user-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid var(--border-color);
}

.user-info { text-align: left; }

.user-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.user-role {
  font-size: 11px;
  color: var(--text-muted);
}

.user-menu-chevron {
  color: var(--text-muted);
  font-size: 12px;
}

.notification-btn-wrapper { position: relative; }

.search-box {
  position: relative;
  display: flex;
  align-items: center;
  max-width: 400px;
  min-width: 0;
}

.sidebar-menu-btn {
  display: none;
  flex: 0 0 36px;
}

.search-box i {
  position: absolute;
  left: 12px;
  color: var(--text-secondary);
  font-size: 14px;
}

.search-box input {
  width: 100%;
  padding: 10px 12px 10px 36px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  font-size: 14px;
  background: var(--neutral-100);
  transition: all 0.2s;
}

.search-box input:focus {
  outline: none;
  border-color: var(--primary-color);
  background: white;
}

.notification-panel {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 8px;
  background: white;
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-xl);
  min-width: 320px;
  max-width: 400px;
  z-index: 1000;
  overflow: hidden;
}

.notification-panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid var(--border-color);
}

.notification-panel-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8px;
}

.icon-spacer { margin-right: 4px; }
.icon-primary { color: var(--primary-color); }

.notification-list {
  max-height: 320px;
  overflow-y: auto;
}

.notification-panel-footer {
  padding: 12px 16px;
  border-top: 1px solid var(--border-color);
  text-align: center;
}

.btn-sm {
  padding: 6px 12px;
  font-size: 12px;
}

.btn-ghost {
  background: transparent;
  color: var(--text-secondary);
  border: 1px solid var(--border-color);
}

.btn-ghost:hover {
  background: var(--neutral-100);
  color: var(--text-primary);
}

.user-dropdown-menu {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  background: white;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  min-width: 200px;
  max-width: calc(100vw - 24px);
  padding: 8px 0;
  z-index: 1100;
}

.user-dropdown-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  color: var(--text-primary);
  text-decoration: none;
  transition: background 0.2s;
}

.user-dropdown-item:hover {
  background: var(--bg-hover);
}

.user-dropdown-divider {
  height: 1px;
  background: var(--border-color);
  margin: 8px 0;
}

.text-danger {
  color: var(--danger-color);
}

.notification-empty {
  padding: 24px;
  text-align: center;
  color: var(--text-secondary);
}

.notification-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  cursor: pointer;
  border-bottom: 1px solid var(--border-color);
  transition: background 0.2s;
}

.notification-item:hover {
  background: var(--bg-hover);
}

.notification-item.severity-critical i {
  color: var(--danger-color);
}

.notification-item.severity-warning i {
  color: var(--warning-color);
}

.notification-item.severity-info i {
  color: var(--info-color);
}

.notification-content {
  flex: 1;
}

.notification-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
}

.notification-time {
  font-size: 11px;
  color: var(--text-secondary);
}

@media (max-width: 768px) {
  .header {
    padding: 12px 16px;
    gap: 8px;
  }

  .sidebar-menu-btn {
    display: flex;
  }

  .header-left {
    gap: 10px;
    min-width: 0;
  }

  .header-left .page-title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .header-left .search-box {
    display: none;
  }

  .header-right {
    gap: 8px;
  }

  .user-menu {
    padding: 4px;
  }

  .user-info,
  .user-menu-chevron {
    display: none;
  }

  .notification-panel {
    position: fixed;
    top: 64px;
    right: 8px;
    width: min(400px, calc(100vw - 16px));
    min-width: 0;
  }
}
</style>
