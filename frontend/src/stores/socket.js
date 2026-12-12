// ==================== Socket Store ====================
// Global state management for Socket.IO using Vue 3 Composition API
import { reactive, computed, readonly } from 'vue'
import { io } from 'socket.io-client'
import authStore from './auth.js'

const state = reactive({
  socket: null,
  isConnected: false,
  isConnecting: false,
  connectionError: null,
  lastPing: null
});

// Event handlers storage
const handlers = {
  'telemetry:update': [],
  'device:status': [],
  'alert:new': [],
  'alert:update': [],
  'automation:trigger': [],
  'device-command:update': [],
  'connect': [],
  'disconnect': [],
  'reconnect': []
};

function initializeSocket() {
  if (state.socket || state.isConnecting) return;
  
  state.isConnecting = true;
  state.connectionError = null;
  
  try {
    state.socket = io({
      auth: { token: authStore.authToken.value }
    });

    state.socket.on('connect_error', (error) => {
      state.connectionError = error.message;
      state.isConnecting = false;
    });
    
    state.socket.on('connect', () => {
      state.isConnected = true;
      state.isConnecting = false;
      state.lastPing = Date.now();
      notifyHandlers('connect', null);
    });
    
    state.socket.on('disconnect', () => {
      state.isConnected = false;
      notifyHandlers('disconnect', null);
    });
    
    state.socket.on('reconnect', () => {
      state.isConnected = true;
      state.lastPing = Date.now();
      notifyHandlers('reconnect', null);
    });
    
    // Server events
    state.socket.on('telemetry:update', (data) => {
      state.lastPing = Date.now();
      notifyHandlers('telemetry:update', data);
    });
    
    state.socket.on('device:status', (data) => {
      notifyHandlers('device:status', data);
    });
    
    state.socket.on('alert:new', (data) => {
      notifyHandlers('alert:new', data);
    });
    
    state.socket.on('alert:update', (data) => {
      notifyHandlers('alert:update', data);
    });
    
    state.socket.on('automation:trigger', (data) => {
      notifyHandlers('automation:trigger', data);
    });
    
    state.socket.on('device-command:update', (data) => {
      notifyHandlers('device-command:update', data);
    });
    
  } catch (error) {
    state.connectionError = error.message;
    state.isConnecting = false;
    console.error('Socket initialization error:', error);
  }
}

function disconnectSocket() {
  if (state.socket) {
    state.socket.disconnect();
    state.socket = null;
    state.isConnected = false;
  }
}

function emit(event, data) {
  if (state.socket && state.isConnected) {
    state.socket.emit(event, data);
    return true;
  }
  return false;
}

function on(event, handler) {
  if (handlers[event]) {
    handlers[event].push(handler);
    // Return unsubscribe function
    return () => {
      off(event, handler);
    };
  }
  console.warn(`Unknown socket event: ${event}`);
  return () => {};
}

function off(event, handler) {
  if (handlers[event]) {
    const index = handlers[event].indexOf(handler);
    if (index >= 0) {
      handlers[event].splice(index, 1);
    }
  }
}

function notifyHandlers(event, data) {
  if (handlers[event]) {
    handlers[event].forEach(handler => {
      try {
        handler(data);
      } catch (error) {
        console.error(`Error in socket handler for ${event}:`, error);
      }
    });
  }
}

function once(event, handler) {
  const wrapper = (data) => {
    handler(data);
    off(event, wrapper);
  };
  on(event, wrapper);
}

const socketStore = {
  state: readonly(state),
  isConnected: computed(() => state.isConnected),
  isConnecting: computed(() => state.isConnecting),
  lastPing: computed(() => state.lastPing),
  initializeSocket,
  disconnectSocket,
  emit,
  on,
  off,
  once
};

export default socketStore;
