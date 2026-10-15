// ==================== Vue Router ====================
import { createRouter, createWebHistory } from 'vue-router'
import DashboardView from './views/DashboardView.vue'
import DeviceMonitorView from './views/DeviceMonitorView.vue'
import DevicesView from './views/DevicesView.vue'
import HistoryView from './views/HistoryView.vue'
import ControlView from './views/ControlView.vue'
import SettingsView from './views/SettingsView.vue'
import LoginView from './views/LoginView.vue'
import RegisterView from './views/RegisterView.vue'
import UsersManagementView from './views/UsersManagementView.vue'
import AuditLogView from './views/AuditLogView.vue'
import RulesView from './views/RulesView.vue'
import SchedulesView from './views/SchedulesView.vue'
import authStore from './stores/auth.js'

const routes = [
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: { title: 'Đăng nhập' }
  },
  {
    path: '/register',
    name: 'register',
    component: RegisterView,
    meta: { title: 'Đăng ký' }
  },
  {
    path: '/',
    name: 'dashboard',
    component: DashboardView,
    meta: { requiresAuth: true, title: 'Trang chủ' }
  },
  {
    path: '/devices',
    name: 'devices',
    component: DevicesView,
    meta: { requiresAuth: true, title: 'Quản lý thiết bị' }
  },
  {
    path: '/devices/:id/monitor',
    name: 'device-monitor',
    component: DeviceMonitorView,
    meta: { requiresAuth: true, title: 'Giám sát thiết bị' }
  },
  {
    path: '/history',
    name: 'history',
    component: HistoryView,
    meta: { requiresAuth: true, title: 'Lịch sử cảnh báo' }
  },
  {
    path: '/control',
    name: 'control',
    component: ControlView,
    meta: { requiresAuth: true, title: 'Trung tâm điều khiển' }
  },
  {
    path: '/settings',
    name: 'settings',
    component: SettingsView,
    meta: { requiresAuth: true, title: 'Cài đặt hệ thống' }
  },
  {
    path: '/users',
    name: 'users',
    component: UsersManagementView,
    meta: { requiresAuth: true, requiresAdmin: true, title: 'Quản lý người dùng' }
  },
  {
    path: '/audit-logs',
    name: 'audit-logs',
    component: AuditLogView,
    meta: { requiresAuth: true, requiresAdmin: true, title: 'Audit Logs' }
  },
  {
    path: '/rules',
    name: 'rules',
    component: RulesView,
    meta: { requiresAuth: true, requiresAdmin: true, title: 'Luật tự động hóa' }
  },
  {
    path: '/schedules',
    name: 'schedules',
    component: SchedulesView,
    meta: { requiresAuth: true, requiresAdmin: true, title: 'Lịch trình' }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// Navigation guard
router.beforeEach((to, from, next) => {
  const token = localStorage.getItem('token') || sessionStorage.getItem('token')
  
  // Check authentication
  if (to.meta.requiresAuth && !token) {
    sessionStorage.setItem('redirectAfterLogin', to.fullPath)
    next('/login')
    return
  }
  
  // Check admin role
  if (to.meta.requiresAdmin) {
    const userStr = localStorage.getItem('user') || sessionStorage.getItem('user')
    if (!userStr) {
      next('/login')
      return
    }
    
    try {
      const user = JSON.parse(userStr)
      if (user.role !== 'admin') {
        next('/')
        return
      }
    } catch (e) {
      next('/login')
      return
    }
  }
  
  document.title = to.meta.title || 'Monolith IoT'
  next()
})

export default router
