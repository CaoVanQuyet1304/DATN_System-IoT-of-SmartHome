// ==================== useToast Composable ====================
// Toast notification system (Singleton Pattern)
import { reactive, readonly } from 'vue'

// Global state - shared across all instances
const globalState = reactive({
  toasts: []
});

let toastId = 0;

export function useToast() {
  function show(message, type = 'info', duration = 3000) {
    const id = ++toastId;
    const toast = {
      id,
      message,
      type, // 'success' | 'danger' | 'warning' | 'info'
      duration
    };
    
    globalState.toasts.push(toast);
    
    if (duration > 0) {
      setTimeout(() => {
        remove(id);
      }, duration);
    }
    
    return id;
  }
  
  function success(message, duration) {
    return show(message, 'success', duration);
  }
  
  function error(message, duration) {
    return show(message, 'danger', duration || 5000);
  }
  
  function warning(message, duration) {
    return show(message, 'warning', duration);
  }
  
  function info(message, duration) {
    return show(message, 'info', duration);
  }
  
  function remove(id) {
    const index = globalState.toasts.findIndex(t => t.id === id);
    if (index >= 0) {
      globalState.toasts.splice(index, 1);
    }
  }
  
  function clear() {
    globalState.toasts = [];
  }
  
  return {
    toasts: readonly(globalState.toasts),
    show,
    success,
    error,
    warning,
    info,
    remove,
    clear
  };
}

// Global toast instance - reuse same function
const { show, success, error, warning, info } = useToast();
export const toast = {
  show,
  success,
  error,
  warning,
  info
};

export default useToast;
