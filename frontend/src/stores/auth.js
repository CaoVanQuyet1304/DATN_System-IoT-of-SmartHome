// ==================== Auth Store ====================
// Global state management for authentication using Vue 3 Composition API
import { reactive, computed, readonly } from 'vue'

// Create reactive auth state
const state = reactive({
  token: null,
  user: null,
  isLoading: false,
  error: null
});

// Load from storage on init
function isLocalStorageAvailable() {
  try {
    const testKey = '__localStorage_test__';
    localStorage.setItem(testKey, '1');
    localStorage.removeItem(testKey);
    return true;
  } catch (e) {
    return false;
  }
}

function loadFromStorage() {
  const token = localStorage.getItem('token') || sessionStorage.getItem('token');
  const userJSON = localStorage.getItem('user') || sessionStorage.getItem('user');
  
  if (token && userJSON) {
    try {
      state.token = token;
      state.user = JSON.parse(userJSON);
    } catch (e) {
      console.error('Failed to parse user data:', e);
      clearAuth();
    }
  }
}

function saveToStorage(token, user, remember = true) {
  state.token = token;
  state.user = user;
  
  const canUseLocal = isLocalStorageAvailable();
  
  if (remember && canUseLocal) {
    try {
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
    } catch (e) {
      console.warn('localStorage not available, using sessionStorage only');
    }
  }
  
  // Always save to sessionStorage as fallback
  try {
    sessionStorage.setItem('token', token);
    sessionStorage.setItem('user', JSON.stringify(user));
  } catch (e) {
    console.error('sessionStorage also failed:', e);
  }
}

function clearAuth() {
  state.token = null;
  state.user = null;
  state.error = null;
  
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  sessionStorage.removeItem('token');
  sessionStorage.removeItem('user');
}

// Computed getters
const isAuthenticated = computed(() => !!(state.token && state.user));
const isAdmin = computed(() => state.user?.role === 'admin');
const currentUser = computed(() => state.user);
const authToken = computed(() => state.token);

// Actions
async function login(email, password, remember = true) {
  state.isLoading = true;
  state.error = null;
  
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    
    let data;
    try {
      data = await response.json();
    } catch (parseError) {
      // Lỗi parse JSON - server trả về HTML hoặc empty response
      if (!response.ok) {
        throw new Error('Kết nối server thất bại, vui lòng thử lại sau');
      }
      throw new Error('Phản hồi server không hợp lệ');
    }
    
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Đăng nhập thất bại');
    }
    
    saveToStorage(data.data.token, data.data.user, remember);
    return { success: true, user: data.data.user };
  } catch (error) {
    state.error = error.message;
    return { success: false, error: error.message };
  } finally {
    state.isLoading = false;
  }
}

async function register(userData) {
  state.isLoading = true;
  state.error = null;
  
  try {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData)
    });
    
    let data;
    try {
      data = await response.json();
    } catch (parseError) {
      // Lỗi parse JSON - server trả về HTML hoặc empty response
      if (!response.ok) {
        throw new Error('Kết nối server thất bại, vui lòng thử lại sau');
      }
      throw new Error('Phản hồi server không hợp lệ');
    }
    
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Đăng ký thất bại');
    }
    
    return { success: true };
  } catch (error) {
    state.error = error.message;
    return { success: false, error: error.message };
  } finally {
    state.isLoading = false;
  }
}

async function logout() {
  // Gọi API để ghi log đăng xuất trước khi xóa token
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    if (token) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
    }
  } catch (err) {
    // Bỏ qua lỗi khi gọi logout API
    console.log('Logout API call failed:', err.message);
  }
  
  clearAuth();
  window.location.href = '/login';
}

function updateUser(userData) {
  state.user = { ...state.user, ...userData };
  sessionStorage.setItem('user', JSON.stringify(state.user));
  try {
    localStorage.setItem('user', JSON.stringify(state.user));
  } catch (e) {}
}

// Initialize
loadFromStorage();

// Export store
const authStore = {
  state: readonly(state),
  isAuthenticated,
  isAdmin,
  currentUser,
  authToken,
  login,
  register,
  logout,
  updateUser,
  clearAuth
};

export default authStore;
