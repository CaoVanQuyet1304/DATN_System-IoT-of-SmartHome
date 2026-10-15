// ==================== Alerts Store ====================
// Global state management for alerts using Vue 3 Composition API
import { reactive, computed, readonly } from 'vue'

const state = reactive({
  alerts: [],
  unreadCount: 0,
  isLoading: false,
  error: null,
  filters: {
    severity: 'all', // 'all' | 'critical' | 'warning' | 'info'
    status: 'all',   // 'all' | 'new' | 'acknowledged' | 'resolved'
    deviceId: null
  }
});

// Computed
const allAlerts = computed(() => state.alerts);
const criticalAlerts = computed(() => state.alerts.filter(a => a.severity === 'critical'));
const warningAlerts = computed(() => state.alerts.filter(a => a.severity === 'warning'));
const newAlerts = computed(() => state.alerts.filter(a => a.status === 'new'));

const filteredAlerts = computed(() => {
  let result = state.alerts;
  
  if (state.filters.severity !== 'all') {
    result = result.filter(a => a.severity === state.filters.severity);
  }
  
  if (state.filters.status !== 'all') {
    result = result.filter(a => a.status === state.filters.status);
  }
  
  if (state.filters.deviceId) {
    result = result.filter(a => a.deviceId === state.filters.deviceId);
  }
  
  return result;
});

const recentAlerts = computed(() => state.alerts.slice(0, 5));

// Actions
async function fetchAlerts() {
  state.isLoading = true;
  state.error = null;
  
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch('/api/alerts', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    if (!response.ok) {
      if (response.status === 401) throw new Error('Phiên đăng nhập hết hạn');
      throw new Error('Lỗi tải danh sách cảnh báo');
    }
    
    const data = await response.json();
    state.alerts = data.data || data || [];
    updateUnreadCount();
    return state.alerts;
  } catch (error) {
    state.error = error.message;
    throw error;
  } finally {
    state.isLoading = false;
  }
}

async function acknowledgeAlert(alertId, note = null) {
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch(`/api/alerts/${alertId}/ack`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ note })
    });
    
    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Xác nhận cảnh báo thất bại');
    }
    
    updateAlertInState(alertId, data.data);
    return data.data;
  } catch (error) {
    throw error;
  }
}

async function resolveAlert(alertId, note = null) {
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch(`/api/alerts/${alertId}/resolve`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ note })
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Đóng cảnh báo thất bại');
    }

    updateAlertInState(alertId, data.data);
    return data.data;
  } catch (error) {
    throw error;
  }
}

async function controlDeviceFromAlert(deviceId, action, payload = {}) {
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch(`/api/devices/${deviceId}/control`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ action, payload })
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Điều khiển thiết bị thất bại');
    }

    return data.data;
  } catch (error) {
    throw error;
  }
}

async function markAllAsRead() {
  const unreadAlerts = state.alerts.filter(a => a.status === 'new');
  for (const alert of unreadAlerts) {
    await acknowledgeAlert(alert.id, 'Đánh dấu đã đọc hàng loạt');
  }
}

function addAlert(alert) {
  state.alerts.unshift(alert);
  if (state.alerts.length > 200) {
    state.alerts = state.alerts.slice(0, 200);
  }
  updateUnreadCount();
}

function updateAlert(updatedAlert) {
  updateAlertInState(updatedAlert.id, updatedAlert);
}

function updateAlertInState(alertId, newData) {
  const index = state.alerts.findIndex(a => a.id === alertId);
  if (index >= 0) {
    state.alerts[index] = { ...state.alerts[index], ...newData };
  }
  updateUnreadCount();
}

function updateUnreadCount() {
  state.unreadCount = state.alerts.filter(a => a.status === 'new').length;
}

function setFilters(filters) {
  state.filters = { ...state.filters, ...filters };
}

function clearFilters() {
  state.filters = {
    severity: 'all',
    status: 'all',
    deviceId: null
  };
}

const alertsStore = {
  state: readonly(state),
  allAlerts,
  criticalAlerts,
  warningAlerts,
  newAlerts,
  filteredAlerts,
  recentAlerts,
  unreadCount: computed(() => state.unreadCount),
  isLoading: computed(() => state.isLoading),
  fetchAlerts,
  acknowledgeAlert,
  resolveAlert,
  controlDeviceFromAlert,
  markAllAsRead,
  addAlert,
  updateAlert,
  setFilters,
  clearFilters
};

export default alertsStore;
