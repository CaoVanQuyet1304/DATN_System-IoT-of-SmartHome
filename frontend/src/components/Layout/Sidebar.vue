<template>
  <aside class="sidebar" :class="{ 'sidebar-collapsed': collapsed, 'mobile-open': mobileOpen }">
    <div class="sidebar-top-row">
      <a href="/" class="sidebar-brand" @click.prevent="navigateTo('/')">
        <div class="sidebar-brand-icon">
          <i class="bi bi-cpu-fill"></i>
        </div>
        <div class="sidebar-brand-copy">
          <div class="sidebar-brand-text">Monolith IoT</div>
          <div
            class="sidebar-brand-subtitle"
            :class="isConnected ? 'status-connected' : 'status-disconnected'"
          >
            {{ isConnected ? 'Đang hoạt động' : 'Mất kết nối' }}
          </div>
        </div>
      </a>

      <button
        class="sidebar-toggle"
        type="button"
        :aria-label="collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'"
        :title="collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'"
        @click="$emit('toggle-collapse')"
      >
        <i class="bi bi-list"></i>
      </button>
    </div>

    <!-- Navigation -->
    <nav>
      <ul class="sidebar-nav">
        <li class="sidebar-nav-item" v-for="item in navItems" :key="item.path">
          <a 
            href="#" 
            class="sidebar-nav-link" 
            :class="{ active: isActive(item.path) }"
            :title="collapsed ? item.label : undefined"
            @click.prevent="navigateTo(item.path)"
          >
            <i :class="item.icon"></i>
            <span>{{ item.label }}</span>
          </a>
        </li>
      </ul>
    </nav>

    <!-- Emergency Stop -->
    <button class="emergency-btn" @click="showEmergencyConfirm">
      <i class="bi bi-exclamation-diamond-fill"></i>
      <span>Dừng khẩn cấp</span>
    </button>

    <!-- Footer -->
    <div class="sidebar-footer">
      <a href="#" class="sidebar-footer-item" @click.prevent="showSupport">
        <i class="bi bi-question-circle"></i>
        <span>Hỗ trợ</span>
      </a>
      <a href="#" class="sidebar-footer-item" @click.prevent="logout">
        <i class="bi bi-box-arrow-right"></i>
        <span>Đăng xuất</span>
      </a>
    </div>
  </aside>
</template>

<script>
import { computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import authStore from '../../stores/auth.js';
import socketStore from '../../stores/socket.js';
import { useApi } from '../../composables/useApi.js';
import { useToast } from '../../composables/useToast.js';

export default {
  name: 'Sidebar',
  props: {
    collapsed: { type: Boolean, default: false },
    mobileOpen: { type: Boolean, default: false }
  },
  emits: ['toggle-collapse', 'close-mobile'],
  setup(props, { emit }) {
    const router = useRouter();
    const route = useRoute();
    const { post } = useApi();
    const { success, error } = useToast();
    
    const isAdmin = computed(() => authStore.isAdmin.value);
    
    const navItems = computed(() => {
      const items = [
        { path: '/', label: 'Trang chủ', icon: 'bi bi-grid-1x2-fill' },
        { path: '/devices', label: 'Quản lí thiết bị', icon: 'bi bi-hdd-network' },
        { path: '/history', label: 'Lịch sử cảnh báo', icon: 'bi bi-clock-history' },
        { path: '/control', label: 'Trung tâm điều khiển', icon: 'bi bi-toggle-on' },
        { path: '/settings', label: 'Cài đặt hệ thống', icon: 'bi bi-gear' }
      ];
      
      // Add admin-only items
      if (isAdmin.value) {
        items.push(
          { path: '/rules', label: 'Luật tự động hóa', icon: 'bi bi-diagram-2' },
          { path: '/schedules', label: 'Lịch trình', icon: 'bi bi-calendar3' },
          { path: '/users', label: 'Quản lý người dùng', icon: 'bi bi-people-fill' },
          { path: '/audit-logs', label: 'Lịch sử hoạt động', icon: 'bi bi-journal-text' }
        );
      }
      
      return items;
    });
    
    const isConnected = computed(() => socketStore.isConnected.value);
    const currentUser = computed(() => authStore.currentUser.value);
    
    function isActive(path) {
      return route.path === path;
    }
    
    function navigateTo(path) {
      router.push(path);
      emit('close-mobile');
    }
    
    async function showEmergencyConfirm() {
      if (!confirm('Bạn có chắc muốn kích hoạt DỪNG KHẨN CẤP?\nTất cả thiết bị đang cảnh báo sẽ bị dừng lại.')) {
        return;
      }
      
      try {
        const response = await post('/emergency-stop', {});
        if (response.success) {
          success('Đã kích hoạt dừng khẩn cấp thành công');
        } else {
          error(response.message || 'Lỗi kích hoạt dừng khẩn cấp');
        }
      } catch (err) {
        error('Lỗi kết nối');
      }
    }
    
    function showSupport() {
      alert('Liên hệ hỗ trợ: support@monolith-iot.com\nHotline: 1900-xxxx');
    }
    
    function logout() {
      authStore.logout();
    }
    
    return {
      navItems,
      isAdmin,
      isConnected,
      currentUser,
      isActive,
      navigateTo,
      showEmergencyConfirm,
      showSupport,
      logout
    };
  }
};
</script>

<style scoped>
.sidebar {
  width: 260px;
  min-width: 260px;
  flex: 0 0 auto;
  background: var(--sidebar-bg);
  color: var(--text-white);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  position: relative;
  box-shadow: var(--shadow-lg);
  z-index: 1000;
  transition: width 0.2s ease, min-width 0.2s ease, transform 0.25s ease;
}

.sidebar.sidebar-collapsed {
  width: 72px;
  min-width: 72px;
}

.sidebar-top-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.sidebar-brand {
  flex: 1;
  min-width: 0;
  padding: 12px 4px;
  display: flex;
  align-items: center;
  gap: 12px;
  text-decoration: none;
  color: var(--text-white);
  cursor: pointer;
  transition: all 0.3s ease;
}

.sidebar-brand:hover { background-color: rgba(255, 255, 255, 0.05); }

.sidebar-toggle {
  flex: 0 0 40px;
  width: 40px;
  height: 40px;
  margin: 0;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  color: rgba(255, 255, 255, 0.75);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  text-align: left;
}

.sidebar-toggle:hover {
  color: white;
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.1);
}

.sidebar-toggle i {
  width: 22px;
  text-align: center;
  font-size: 20px;
}

.sidebar.sidebar-collapsed .sidebar-brand {
  justify-content: center;
  padding: 8px 0;
}

.sidebar.sidebar-collapsed .sidebar-top-row {
  flex-direction: column;
  gap: 4px;
  padding: 8px 4px;
}

.sidebar.sidebar-collapsed .sidebar-brand-copy,
.sidebar.sidebar-collapsed .sidebar-nav-link span,
.sidebar.sidebar-collapsed .sidebar-footer-item span,
.sidebar.sidebar-collapsed .emergency-btn span {
  display: none;
}

.sidebar.sidebar-collapsed .sidebar-toggle {
  justify-content: center;
}

.sidebar.sidebar-collapsed .sidebar-nav-link {
  justify-content: center;
  padding-inline: 8px;
}

.sidebar.sidebar-collapsed .emergency-btn {
  margin-inline: 12px;
  padding-inline: 8px;
}

.sidebar.sidebar-collapsed .sidebar-footer {
  flex-direction: column;
  padding-inline: 8px;
}

.sidebar.sidebar-collapsed .sidebar-footer-item {
  padding: 10px 4px;
}

.sidebar-brand-icon {
  font-size: 24px;
  display: flex;
  align-items: center;
  color: var(--secondary-color);
}

.sidebar-brand-text {
  font-size: 16px;
  font-weight: 700;
  font-family: var(--font-headline);
}

.sidebar-brand-subtitle {
  font-size: 10px;
  opacity: 0.7;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.sidebar-brand-subtitle.status-connected {
  color: #22c55e;
  opacity: 1;
}

.sidebar-brand-subtitle.status-disconnected {
  color: #ef4444;
  opacity: 1;
}

.sidebar-nav {
  list-style: none;
  padding: 12px 0;
  flex: 1;
}

.sidebar-nav-item { margin: 4px 0; }

.sidebar-nav-link {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 20px;
  color: rgba(255, 255, 255, 0.7);
  text-decoration: none;
  transition: all 0.2s ease;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  border-left: 3px solid transparent;
}

.sidebar-nav-link:hover {
  background-color: rgba(255, 255, 255, 0.05);
  color: rgba(255, 255, 255, 0.9);
}

.sidebar-nav-link.active {
  background-color: rgba(0, 163, 173, 0.15);
  color: var(--secondary-color);
  border-left-color: var(--secondary-color);
}

.sidebar-nav-link i {
  width: 20px;
  flex: 0 0 20px;
  text-align: center;
  font-size: 16px;
}

.sidebar-footer {
  padding: 12px 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  gap: 8px;
}

.sidebar-footer-item {
  flex: 1;
  padding: 10px;
  text-align: center;
  color: rgba(255, 255, 255, 0.6);
  text-decoration: none;
  border-radius: var(--radius-md);
  transition: all 0.2s ease;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
}

.sidebar-footer-item:hover {
  background-color: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.9);
}

.emergency-btn {
  margin: 12px 16px;
  padding: 12px;
  background: var(--danger-color);
  color: white;
  border: none;
  border-radius: var(--radius-md);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  transition: all 0.2s ease;
  box-shadow: 0 2px 8px rgba(239, 68, 68, 0.3);
}

.emergency-btn:hover {
  background: var(--danger-light);
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(239, 68, 68, 0.4);
}

.emergency-btn:active {
  transform: translateY(0);
}

@media (max-width: 768px) {
  .sidebar {
    position: fixed;
    inset: 0 auto 0 0;
    width: min(280px, 85vw);
    min-width: min(280px, 85vw);
    height: 100vh;
    height: 100dvh;
    transform: translateX(-105%);
    z-index: 1001;
  }

  .sidebar.sidebar-collapsed {
    width: min(280px, 85vw);
    min-width: min(280px, 85vw);
  }

  .sidebar.mobile-open {
    transform: translateX(0);
  }

  .sidebar.mobile-open .sidebar-brand {
    justify-content: flex-start;
    padding: 12px 4px;
  }

  .sidebar.mobile-open .sidebar-top-row {
    flex-direction: row;
    gap: 8px;
    padding: 8px 12px;
  }

  .sidebar.mobile-open .sidebar-brand-copy,
  .sidebar.mobile-open .sidebar-nav-link span,
  .sidebar.mobile-open .sidebar-footer-item span,
  .sidebar.mobile-open .emergency-btn span {
    display: block;
  }

  .sidebar.mobile-open .sidebar-toggle {
    justify-content: center;
    margin: 0;
  }

  .sidebar.mobile-open .sidebar-nav-link {
    justify-content: flex-start;
    padding-inline: 20px;
  }

  .sidebar.mobile-open .emergency-btn {
    margin-inline: 16px;
    padding-inline: 12px;
  }

  .sidebar.mobile-open .sidebar-footer {
    flex-direction: row;
    padding-inline: 16px;
  }
}
</style>
