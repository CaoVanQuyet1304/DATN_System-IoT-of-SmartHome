// ==================== Devices Store ====================
// Global state management for devices using Vue 3 Composition API
import { reactive, computed, readonly } from 'vue'
import authStore from './auth.js'

const state = reactive({
  devices: [],
  groups: [],
  devicePermissions: {},
  selectedDevice: null,
  isLoading: false,
  error: null,
  filters: {
    search: '',
    status: 'all', // 'all' | 'online' | 'offline'
    type: 'all',
    groupId: 'all'
  }
});

function normalizeDevice(device) {
  const components = device?.components || {};
  return {
    ...device,
    actuators: Array.isArray(components.actuators)
      ? components.actuators
      : Array.isArray(device?.actuators) ? device.actuators : [],
    pwmChannels: Array.isArray(components.pwmChannels)
      ? components.pwmChannels
      : Array.isArray(device?.pwmChannels) ? device.pwmChannels : []
  };
}

// Computed
const allDevices = computed(() => state.devices);
const onlineDevices = computed(() => state.devices.filter(d => d.isOnline));
const offlineDevices = computed(() => state.devices.filter(d => !d.isOnline));
const deviceCount = computed(() => state.devices.length);
const onlineCount = computed(() => onlineDevices.value.length);
const offlineCount = computed(() => offlineDevices.value.length);

const filteredDevices = computed(() => {
  let result = state.devices;
  
  // Filter by search
  if (state.filters.search) {
    const query = state.filters.search.toLowerCase();
    result = result.filter(d => 
      d.name?.toLowerCase().includes(query) ||
      d.deviceCode?.toLowerCase().includes(query) ||
      d.location?.toLowerCase().includes(query)
    );
  }
  
  // Filter by status
  if (state.filters.status !== 'all') {
    result = result.filter(d => 
      state.filters.status === 'online' ? d.isOnline : !d.isOnline
    );
  }
  
  // Filter by type
  if (state.filters.type !== 'all') {
    result = result.filter(d => d.deviceType === state.filters.type);
  }

  // Filter by device group/location area
  if (state.filters.groupId !== 'all') {
    result = result.filter(d => d.groups?.some(group => String(group.id) === String(state.filters.groupId)));
  }
  
  return result;
});

const groups = computed(() => state.groups);
const selectedDevice = computed(() => state.selectedDevice);
const isLoading = computed(() => state.isLoading);

// Actions
async function fetchGroups() {
  const token = localStorage.getItem('token') || sessionStorage.getItem('token');
  const response = await fetch('/api/device-groups', { headers: { 'Authorization': `Bearer ${token}` } });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.message || 'Không thể tải danh sách nhóm thiết bị');
  state.groups = data.data || [];
  return state.groups;
}

async function createGroup(groupData) {
  const token = localStorage.getItem('token') || sessionStorage.getItem('token');
  const response = await fetch('/api/device-groups', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    body: JSON.stringify(groupData)
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.message || 'Không thể tạo nhóm thiết bị');
  state.groups.push(data.data);
  return data.data;
}

async function updateGroup(id, groupData) {
  const token = localStorage.getItem('token') || sessionStorage.getItem('token');
  const response = await fetch(`/api/device-groups/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    body: JSON.stringify(groupData)
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.message || 'Không thể cập nhật nhóm thiết bị');
  await fetchGroups();
  await fetchDevices();
  return data.data;
}

async function deleteGroup(id) {
  const token = localStorage.getItem('token') || sessionStorage.getItem('token');
  const response = await fetch(`/api/device-groups/${id}`, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${token}` }
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.message || 'Không thể xóa nhóm thiết bị');
  state.groups = state.groups.filter(group => group.id !== id);
  await fetchDevices();
  return true;
}

async function setGroupMembers(id, deviceIds) {
  const token = localStorage.getItem('token') || sessionStorage.getItem('token');
  const response = await fetch(`/api/device-groups/${id}/members`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    body: JSON.stringify({ deviceIds })
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.message || 'Không thể phân thiết bị vào nhóm');
  await fetchGroups();
  await fetchDevices();
  return data.data;
}

async function fetchDevices() {
  state.isLoading = true;
  state.error = null;
  
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch('/api/devices', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    if (!response.ok) {
      if (response.status === 401) throw new Error('Phiên đăng nhập hết hạn');
      throw new Error('Lỗi tải danh sách thiết bị');
    }
    
    const data = await response.json();
    state.devices = (data.data || data || []).map(normalizeDevice);

    if (authStore.isAdmin.value) {
      state.devicePermissions = {};
    } else {
      const permissionResponse = await fetch('/api/users/me/permissions', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!permissionResponse.ok) {
        throw new Error('Không thể tải quyền truy cập thiết bị');
      }
      const permissionData = await permissionResponse.json();
      state.devicePermissions = Object.fromEntries(
        (permissionData.data || []).map(({ deviceId, permission }) => [deviceId, permission])
      );
    }

    return state.devices;
  } catch (error) {
    state.error = error.message;
    throw error;
  } finally {
    state.isLoading = false;
  }
}

function canControlDevice(deviceId) {
  return authStore.isAdmin.value || state.devicePermissions[deviceId] === 'control';
}

async function fetchDeviceById(id) {
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch(`/api/devices/${id}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    if (!response.ok) throw new Error('Không tìm thấy thiết bị');
    
    const data = await response.json();
    return data.data || data;
  } catch (error) {
    console.error('Fetch device error:', error);
    throw error;
  }
}

async function createDevice(deviceData) {
  try {
    console.log('[DeviceStore] Creating device with data:', JSON.stringify(deviceData, null, 2));
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch('/api/devices', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(deviceData)
    });

    const data = await response.json();
    console.log('[DeviceStore] Create response:', response.status, data);
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Tạo thiết bị thất bại');
    }

    // Add to local state
    const device = normalizeDevice(data.data);
    state.devices.unshift(device);
    return device;
  } catch (error) {
    console.error('[DeviceStore] Create error:', error.message);
    throw error;
  }
}

async function updateDevice(id, deviceData) {
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    console.log('[DeviceStore] Updating device:', id, deviceData);
    const response = await fetch(`/api/devices/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(deviceData)
    });

    // Check if response is HTML (error page)
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('text/html')) {
      const text = await response.text();
      console.error('[DeviceStore] Received HTML instead of JSON:', text.substring(0, 200));
      throw new Error(`API lỗi: Server trả về HTML thay vì JSON.`);
    }

    const data = await response.json();
    console.log('[DeviceStore] Update response:', data);
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Cập nhật thiết bị thất bại');
    }
    
    // Update local state
    const index = state.devices.findIndex(d => d.id === id);
    if (index >= 0) {
      state.devices[index] = normalizeDevice({ ...state.devices[index], ...data.data });
    }
    
    return data.data;
  } catch (error) {
    throw error;
  }
}

async function deleteDevice(id) {
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    const response = await fetch(`/api/devices/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Xóa thiết bị thất bại');
    }
    
    // Remove from local state
    state.devices = state.devices.filter(d => d.id !== id);
    return true;
  } catch (error) {
    throw error;
  }
}

async function toggleDeviceActive(id) {
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    console.log(`[DeviceStore] Toggling active status for device ${id}`);
    const response = await fetch(`/api/devices/${id}/toggle-active`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` }
    });

    // Check if response is HTML (error page)
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('text/html')) {
      const text = await response.text();
      console.error('[DeviceStore] Received HTML instead of JSON:', text.substring(0, 200));
      throw new Error(`API lỗi: Server trả về HTML thay vì JSON. Có thể server cần được restart hoặc route chưa được đăng ký.`);
    }

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Thay đổi trạng thái thất bại');
    }

    // Update local state
    const index = state.devices.findIndex(d => d.id === id);
    if (index >= 0) {
      state.devices[index] = { ...state.devices[index], isActive: data.data.isActive };
    }

    return data.data;
  } catch (error) {
    throw error;
  }
}

async function toggleDeviceConnection(id, connect) {
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    console.log(`[DeviceStore] Toggling connection for device ${id}, connect=${connect}`);
    const response = await fetch(`/api/devices/${id}/toggle-connection`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ connect })
    });

    // Check if response is HTML (error page)
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('text/html')) {
      const text = await response.text();
      console.error('[DeviceStore] Received HTML instead of JSON:', text.substring(0, 200));
      throw new Error(`API lỗi: Server trả về HTML thay vì JSON. Có thể server cần được restart hoặc route chưa được đăng ký.`);
    }

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Thay đổi kết nối thất bại');
    }

    // Update local state
    const index = state.devices.findIndex(d => d.id === id);
    if (index >= 0) {
      state.devices[index] = normalizeDevice({
        ...state.devices[index],
        isActive: data.data.isActive,
        isOnline: data.data.isOnline,
        lastStatus: data.data.lastStatus
      });
    }

    return data.data;
  } catch (error) {
    throw error;
  }
}

function selectDevice(device) {
  state.selectedDevice = device;
}

function clearSelectedDevice() {
  state.selectedDevice = null;
}

function setFilters(filters) {
  state.filters = { ...state.filters, ...filters };
}

function updateDeviceStatus(deviceId, status) {
  const index = state.devices.findIndex(d => d.id === deviceId);
  if (index >= 0) {
    state.devices[index] = normalizeDevice({
      ...state.devices[index], 
      ...status,
      isOnline: status.isOnline ?? status.lastStatus === 'online'
    });
  }
}

function updateDeviceSensors(deviceId, sensors) {
  const index = state.devices.findIndex(d => d.id === deviceId);
  if (index >= 0 && state.devices[index].sensors) {
    sensors.forEach(sensor => {
      const sensorIndex = state.devices[index].sensors.findIndex(s => s.dataType === sensor.dataType);
      if (sensorIndex >= 0) {
        state.devices[index].sensors[sensorIndex].dataValue = sensor.dataValue;
        state.devices[index].sensors[sensorIndex].lastUpdated = new Date().toISOString();
      }
    });
  }
}

const devicesStore = {
  state: readonly(state),
  allDevices,
  onlineDevices,
  offlineDevices,
  deviceCount,
  onlineCount,
  offlineCount,
  groups,
  filteredDevices,
  selectedDevice,
  isLoading,
  fetchDevices,
  fetchGroups,
  createGroup,
  updateGroup,
  deleteGroup,
  setGroupMembers,
  canControlDevice,
  fetchDeviceById,
  createDevice,
  updateDevice,
  deleteDevice,
  toggleDeviceActive,
  toggleDeviceConnection,
  selectDevice,
  clearSelectedDevice,
  setFilters,
  updateDeviceStatus,
  updateDeviceSensors
};

export default devicesStore;
