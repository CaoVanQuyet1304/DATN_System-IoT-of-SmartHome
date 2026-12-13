// ==================== useApi Composable ====================
// Reusable API client with auth handling
import { ref } from 'vue'

export function useApi() {
  const isLoading = ref(false);
  const error = ref(null);
  
  const API_BASE_URL = '/api';
  
  function getToken() {
    return localStorage.getItem('token') || sessionStorage.getItem('token');
  }
  
  function handleAuthError() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
    window.location.href = '/login';
  }
  
  async function fetchAPI(endpoint, options = {}) {
    isLoading.value = true;
    error.value = null;
    
    const token = getToken();
    if (!token) {
      handleAuthError();
      throw new Error('Chưa đăng nhập');
    }
    
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      ...(options.headers || {})
    };
    
    const config = {
      method: options.method || 'GET',
      headers
    };
    
    if (options.body !== undefined) {
      config.body = JSON.stringify(options.body);
    }
    
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, config);
      
      if (response.status === 401) {
        handleAuthError();
        throw new Error('Phiên đăng nhập hết hạn');
      }
      
      if (response.status === 403) {
        throw new Error('Không có quyền thực hiện thao tác này');
      }
      
      if (response.status >= 500) {
        throw new Error(`Lỗi server (${response.status})`);
      }
      
      const data = await response.json();
      return data;
    } catch (err) {
      error.value = err.message;
      throw err;
    } finally {
      isLoading.value = false;
    }
  }
  
  // Tải tệp (multipart/form-data) lên server
  async function uploadFile(endpoint, file) {
    isLoading.value = true;
    error.value = null;

    const token = getToken();
    if (!token) {
      handleAuthError();
      throw new Error('Chưa đăng nhập');
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });

      if (response.status === 401) {
        handleAuthError();
        throw new Error('Phiên đăng nhập hết hạn');
      }

      if (response.status === 403) {
        throw new Error('Không có quyền thực hiện thao tác này');
      }

      const data = await response.json().catch(() => null);
      if (!response.ok || !data || !data.success) {
        throw new Error((data && data.message) || `Tải tệp thất bại (${response.status})`);
      }
      return data;
    } catch (err) {
      error.value = err.message;
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  // Convenience methods
  const get = (endpoint) => fetchAPI(endpoint, { method: 'GET' });
  const post = (endpoint, data) => fetchAPI(endpoint, { method: 'POST', body: data });
  const put = (endpoint, data) => fetchAPI(endpoint, { method: 'PUT', body: data });
  const patch = (endpoint, data) => fetchAPI(endpoint, { method: 'PATCH', body: data });
  const del = (endpoint) => fetchAPI(endpoint, { method: 'DELETE' });
  
  return {
    isLoading,
    error,
    fetchAPI,
    uploadFile,
    get,
    post,
    put,
    patch,
    del
  };
}

export default useApi;
