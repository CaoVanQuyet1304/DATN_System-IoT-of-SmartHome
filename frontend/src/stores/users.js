// ==================== Users Store ====================
// Global state management for user management using Vue 3 Composition API
import { reactive, computed, readonly } from 'vue'

const state = reactive({
  users: [],
  auditLogs: [],
  isLoading: false,
  error: null,
  pagination: {
    page: 1,
    limit: 20,
    total: 0
  },
  auditPagination: {
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 0
  },
  auditStats: {
    totalEvents: 0,
    eventsChange: 0,
    securityEvents: 0,
    securityChange: 0,
    userActions: 0,
    userActionsChange: 0,
    alertsToday: 0,
    alertsCritical: 0,
    alertsWarning: 0
  }
});

// Computed
const allUsers = computed(() => state.users);
const activeUsers = computed(() => state.users.filter(u => u.isActive));
const inactiveUsers = computed(() => state.users.filter(u => !u.isActive));
const adminUsers = computed(() => state.users.filter(u => u.role === 'admin'));
const onlineUsers = computed(() => state.users.filter(u => u.isActive)); // Giả định isActive = online
const userCount = computed(() => state.users.length);

const allAuditLogs = computed(() => state.auditLogs);
const auditStats = computed(() => state.auditStats);

// Actions
async function fetchUsers(page = 1, limit = 20) {
  state.isLoading = true;
  state.error = null;
  
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch(`/api/users?page=${page}&limit=${limit}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    if (!response.ok) {
      if (response.status === 401) throw new Error('Phiên đăng nhập hết hạn');
      if (response.status === 403) throw new Error('Không có quyền truy cập');
      throw new Error('Lỗi tải danh sách người dùng');
    }
    
    const data = await response.json();
    state.users = data.data || [];
    state.pagination = data.pagination || { page, limit, total: data.data?.length || 0 };
    return state.users;
  } catch (error) {
    state.error = error.message;
    throw error;
  } finally {
    state.isLoading = false;
  }
}

async function createUser(userData) {
  state.isLoading = true;
  
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch('/api/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(userData)
    });
    
    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Tạo người dùng thất bại');
    }
    
    // Refresh list
    await fetchUsers(state.pagination.page, state.pagination.limit);
    return data.data;
  } catch (error) {
    state.error = error.message;
    throw error;
  } finally {
    state.isLoading = false;
  }
}

async function resetUserPassword(userId) {
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch(`/api/users/${userId}/reset-password`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` }
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Cấp lại mật khẩu thất bại');
    }

    return data.data.temporaryPassword;
  } catch (error) {
    state.error = error.message;
    throw error;
  }
}

async function updateUserStatus(userId, isActive) {
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch(`/api/users/${userId}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ isActive })
    });
    
    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Cập nhật trạng thái thất bại');
    }
    
    // Update local state
    const index = state.users.findIndex(u => u.id === userId);
    if (index >= 0) {
      state.users[index].isActive = isActive;
    }
    
    return data.data;
  } catch (error) {
    throw error;
  }
}

async function updateUserRole(userId, role) {
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch(`/api/users/${userId}/role`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ role })
    });
    
    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Cập nhật vai trò thất bại');
    }
    
    // Update local state
    const index = state.users.findIndex(u => u.id === userId);
    if (index >= 0) {
      state.users[index].role = role;
    }
    
    return data.data;
  } catch (error) {
    throw error;
  }
}

async function deleteUser(userId) {
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch(`/api/users/${userId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Xóa người dùng thất bại');
    }
    
    // Remove from local state
    state.users = state.users.filter(u => u.id !== userId);
    return true;
  } catch (error) {
    throw error;
  }
}

function createAuditLogParams(page, limit, filters = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  const auditFilters = typeof filters === 'string' ? { action: filters } : filters;
  for (const [key, value] of Object.entries(auditFilters || {})) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  }
  return params;
}

async function fetchAuditLogs(page = 1, limit = 50, filters = {}) {
  state.isLoading = true;

  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const params = createAuditLogParams(page, limit, filters);
    const response = await fetch(`/api/audit-logs?${params.toString()}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (!response.ok) {
      if (response.status === 401) throw new Error('Phiên đăng nhập hết hạn');
      if (response.status === 403) throw new Error('Không có quyền xem nhật ký');
      throw new Error('Lỗi tải nhật ký hoạt động');
    }

    const data = await response.json();
    state.auditLogs = data.data || [];
    state.auditPagination = data.pagination || {
      page,
      limit,
      total: data.data?.length || 0,
      totalPages: data.data?.length ? 1 : 0
    };
    return state.auditLogs;
  } catch (error) {
    state.error = error.message;
    throw error;
  } finally {
    state.isLoading = false;
  }
}

async function fetchAuditStats() {
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch('/api/audit-logs/stats', {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (!response.ok) {
      if (response.status === 401) throw new Error('Phiên đăng nhập hết hạn');
      if (response.status === 403) throw new Error('Không có quyền xem thống kê');
      throw new Error('Lỗi tải thống kê nhật ký');
    }

    const data = await response.json();
    state.auditStats = data.data || state.auditStats;
    return state.auditStats;
  } catch (error) {
    state.error = error.message;
    throw error;
  }
}

async function fetchAllAuditLogs(filters = {}) {
  state.isLoading = true;

  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const params = createAuditLogParams(1, 100, filters);
    const logs = [];
    let totalPages = 1;

    for (let page = 1; page <= totalPages; page += 1) {
      params.set('page', String(page));
      const response = await fetch(`/api/audit-logs?${params.toString()}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) {
        if (response.status === 401) throw new Error('Phiên đăng nhập hết hạn');
        if (response.status === 403) throw new Error('Không có quyền xem nhật ký');
        throw new Error('Lỗi tải nhật ký hoạt động');
      }

      const data = await response.json();
      logs.push(...(data.data || []));
      totalPages = data.pagination?.totalPages || 0;
    }

    return logs;
  } catch (error) {
    state.error = error.message;
    throw error;
  } finally {
    state.isLoading = false;
  }
}

async function fetchUserDetail(userId) {
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch(`/api/users/${userId}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (!response.ok) {
      if (response.status === 404) throw new Error('Không tìm thấy người dùng');
      throw new Error('Lỗi tải thông tin người dùng');
    }

    const data = await response.json();
    return data.data;
  } catch (error) {
    throw error;
  }
}

async function grantDevicePermission(userId, deviceId, permission) {
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch('/api/permissions/grant', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ userId, deviceId, permission })
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Cấp quyền thất bại');
    }

    return data.data;
  } catch (error) {
    throw error;
  }
}

async function grantDeviceGroupPermission(userId, groupId, permission) {
  const token = localStorage.getItem('token') || sessionStorage.getItem('token');
  const response = await fetch('/api/permissions/grant-group', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    body: JSON.stringify({ userId, groupId, permission })
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.message || 'Cấp quyền theo nhóm thất bại');
  return data;
}

async function revokeDeviceGroupPermission(userId, groupId) {
  const token = localStorage.getItem('token') || sessionStorage.getItem('token');
  const response = await fetch('/api/permissions/revoke-group', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    body: JSON.stringify({ userId, groupId })
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.message || 'Thu hồi quyền theo nhóm thất bại');
  return data;
}

async function revokeDevicePermission(userId, deviceId) {
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch('/api/permissions/revoke', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ userId, deviceId })
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Thu hồi quyền thất bại');
    }

    return true;
  } catch (error) {
    throw error;
  }
}

// Map role từ backend sang hiển thị
function getRoleDisplay(role) {
  const roleMap = {
    'admin': { label: 'ADMIN', color: 'danger', icon: 'shield' },
    'user': { label: 'USER', color: 'primary', icon: 'person' }
  };
  return roleMap[role] || { label: 'UNKNOWN', color: 'secondary', icon: 'question' };
}

// Map status sang hiển thị
function getStatusDisplay(isActive) {
  return isActive 
    ? { label: 'ONLINE', color: 'success', icon: 'circle-fill' }
    : { label: 'OFFLINE', color: 'secondary', icon: 'circle' };
}

const usersStore = {
  state: readonly(state),
  allUsers,
  activeUsers,
  inactiveUsers,
  adminUsers,
  onlineUsers,
  userCount,
  allAuditLogs,
  auditStats,
  isLoading: computed(() => state.isLoading),
  error: computed(() => state.error),
  pagination: computed(() => state.pagination),
  auditPagination: computed(() => state.auditPagination),
  fetchUsers,
  createUser,
  resetUserPassword,
  updateUserStatus,
  updateUserRole,
  deleteUser,
  fetchAuditLogs,
  fetchAuditStats,
  fetchAllAuditLogs,
  fetchUserDetail,
  grantDevicePermission,
  grantDeviceGroupPermission,
  revokeDeviceGroupPermission,
  revokeDevicePermission,
  getRoleDisplay,
  getStatusDisplay
};

export default usersStore;
