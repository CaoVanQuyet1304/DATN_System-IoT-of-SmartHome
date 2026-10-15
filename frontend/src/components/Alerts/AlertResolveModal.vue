<template>
  <div class="modal-overlay" @click.self="close">
    <div class="modal-container">
      <!-- Header -->
      <div class="modal-header">
        <div class="header-content">
          <div class="header-icon">
            <i class="bi bi-check-circle-fill"></i>
          </div>
          <div class="header-text">
            <h2>Xử lý cảnh báo</h2>
            <p>ID: {{ alert.id }} • {{ formatTime(alert.createdAt) }}</p>
          </div>
        </div>
        <button class="close-btn" @click="close">
          <i class="bi bi-x-lg"></i>
        </button>
      </div>

      <!-- Body -->
      <div class="modal-body">
        <!-- Alert Summary -->
        <div class="alert-summary">
          <div class="summary-item">
            <label>Thiết bị:</label>
            <span>{{ alert.device?.name || alert.deviceCode || 'N/A' }}</span>
          </div>
          <div class="summary-item">
            <label>Mức độ:</label>
            <span class="severity-badge" :class="alert.severity">
              {{ formatSeverity(alert.severity) }}
            </span>
          </div>
          <div class="summary-item full">
            <label>Nội dung:</label>
            <p class="alert-message">{{ alert.message }}</p>
          </div>
        </div>

        <!-- Resolve Form -->
        <div class="resolve-form">
          <div class="form-group">
            <label for="resolveNote">
              Kết quả xử lý / Cách thức giải quyết <span class="required">*</span>
            </label>
            <textarea
              id="resolveNote"
              v-model="note"
              placeholder="Nhập chi tiết cách bạn đã xử lý cảnh báo này hoặc kết quả kiểm tra..."
              rows="4"
              class="form-control"
              ref="noteInput"
            ></textarea>
            <small class="form-hint">Thông tin này sẽ được lưu vào nhật ký hệ thống.</small>
          </div>
        </div>
      </div>

      <!-- Footer -->
      <div class="modal-footer">
        <button class="btn btn-secondary" @click="close" :disabled="isSubmitting">
          Hủy bỏ
        </button>
        <button 
          class="btn btn-success" 
          @click="submit" 
          :disabled="!note.trim() || isSubmitting"
        >
          <i class="bi bi-check-all"></i>
          {{ isSubmitting ? 'Đang cập nhật...' : 'Cập nhật trạng thái đã xử lý' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, onMounted } from 'vue';

export default {
  name: 'AlertResolveModal',
  props: {
    alert: {
      type: Object,
      required: true
    }
  },
  emits: ['close', 'resolve'],
  setup(props, { emit }) {
    const note = ref('');
    const isSubmitting = ref(false);
    const noteInput = ref(null);

    onMounted(() => {
      noteInput.value?.focus();
    });

    function close() {
      emit('close');
    }

    async function submit() {
      if (!note.value.trim()) return;
      
      isSubmitting.value = true;
      try {
        emit('resolve', {
          alertId: props.alert.id,
          note: note.value.trim()
        });
      } finally {
        isSubmitting.value = false;
      }
    }

    function formatTime(timestamp) {
      if (!timestamp) return '';
      return new Date(timestamp).toLocaleString('vi-VN');
    }

    function formatSeverity(severity) {
      const map = {
        critical: 'Nghiêm trọng',
        warning: 'Cảnh báo',
        info: 'Thông tin'
      };
      return map[severity] || severity;
    }

    return {
      note,
      isSubmitting,
      noteInput,
      close,
      submit,
      formatTime,
      formatSeverity
    };
  }
};
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  padding: 20px;
  backdrop-filter: blur(4px);
}

.modal-container {
  background: white;
  border-radius: 16px;
  width: 100%;
  max-width: 500px;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2);
  animation: modalEnter 0.3s ease;
}

@keyframes modalEnter {
  from { opacity: 0; transform: scale(0.95) translateY(20px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px;
  border-bottom: 1px solid #edf2f7;
}

.header-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-icon {
  width: 40px;
  height: 40px;
  background: #def7ec;
  color: #057a55;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
}

.header-text h2 {
  font-size: 18px;
  font-weight: 700;
  margin: 0;
  color: #1a202c;
}

.header-text p {
  font-size: 12px;
  color: #718096;
  margin: 4px 0 0 0;
}

.close-btn {
  border: none;
  background: transparent;
  font-size: 18px;
  color: #a0aec0;
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  transition: all 0.2s;
}

.close-btn:hover {
  background: #f7fafc;
  color: #4a5568;
}

.modal-body {
  padding: 24px;
}

.alert-summary {
  background: #f8fafc;
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 24px;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.summary-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.summary-item.full {
  grid-column: span 2;
}

.summary-item label {
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.summary-item span {
  font-size: 14px;
  color: #1e293b;
  font-weight: 500;
}

.alert-message {
  font-size: 14px;
  color: #475569;
  margin: 4px 0 0 0;
  line-height: 1.5;
}

.severity-badge {
  display: inline-flex;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
}

.severity-badge.critical { background: #fee2e2; color: #dc2626; }
.severity-badge.warning { background: #fef3c7; color: #d97706; }
.severity-badge.info { background: #e0f2fe; color: #0284C7; }

.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-group label {
  font-size: 14px;
  font-weight: 600;
  color: #334155;
}

.required {
  color: #ef4444;
}

.form-control {
  padding: 12px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 14px;
  transition: border-color 0.2s, box-shadow 0.2s;
  resize: vertical;
}

.form-control:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.form-hint {
  font-size: 12px;
  color: #94a3b8;
}

.modal-footer {
  padding: 16px 24px;
  border-top: 1px solid #edf2f7;
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  background: #f8fafc;
  border-radius: 0 0 16px 16px;
}

.btn {
  padding: 10px 20px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  border: none;
  transition: all 0.2s;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.btn-secondary {
  background: white;
  color: #475569;
  border: 1px solid #cbd5e1;
}

.btn-secondary:hover:not(:disabled) {
  background: #f1f5f9;
}

.btn-success {
  background: #059669;
  color: white;
}

.btn-success:hover:not(:disabled) {
  background: #047857;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(5, 150, 105, 0.2);
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
