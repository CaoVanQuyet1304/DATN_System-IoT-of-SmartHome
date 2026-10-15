<template>
  <div class="modal-overlay" @click.self="close">
    <div class="modal-container">
      <!-- Header -->
      <div class="modal-header">
        <div class="header-content">
          <div class="header-icon">
            <i :class="isEdit ? 'bi bi-pencil-square' : 'bi bi-plus-circle'"></i>
          </div>
          <div class="header-text">
            <h2>{{ isEdit ? 'Chỉnh sửa thiết bị' : 'Thêm thiết bị mới' }}</h2>
            <p>{{ isEdit ? 'Cập nhật thông tin thiết bị' : 'Nhập thông tin thiết bị để thêm vào hệ thống' }}</p>
          </div>
        </div>
        <button class="close-btn" @click="close">
          <i class="bi bi-x-lg"></i>
        </button>
      </div>

      <!-- Body -->
      <div class="modal-body">
        <form @submit.prevent="save" class="device-form">
          <div class="form-grid">
            <!-- Basic Info -->
            <div class="form-section">
              <h3>Thông tin cơ bản</h3>

              <div class="form-group">
                <label>Tên thiết bị <span class="required">*</span></label>
                <input
                  type="text"
                  v-model="form.name"
                  placeholder="VD: Đèn phòng khách"
                  required
                >
              </div>

              <div class="form-group">
                <label>Mã thiết bị <span class="required">*</span></label>
                <input
                  type="text"
                  v-model="form.deviceCode"
                  placeholder="VD: LIGHT-01"
                  required
                  :disabled="isEdit"
                >
                <small>Mã duy nhất để nhận diện thiết bị</small>
              </div>

              <div class="form-group">
                <label>Loại thiết bị</label>
                <select v-model="form.deviceType">
                  <option value="actuator">Actuator / Thiết bị điều khiển</option>
                  <option value="sensor">Cảm biến</option>
                  <option value="gateway">Gateway</option>
                </select>
              </div>
            </div>

            <!-- Location & Config -->
            <div class="form-section">
              <h3>Vị trí & Cấu hình</h3>

              <div class="form-group">
                <label>Vị trí</label>
                <input
                  type="text"
                  v-model="form.location"
                  placeholder="VD: Phòng khách"
                >
              </div>

              <div class="form-group">
                <label>Mô tả</label>
                <textarea
                  v-model="form.description"
                  placeholder="Mô tả chi tiết về thiết bị..."
                  rows="3"
                ></textarea>
              </div>

              <div class="form-row">
                <div class="form-group checkbox">
                  <label class="checkbox-label">
                    <input type="checkbox" v-model="form.isActive">
                    <span>Thiết bị hoạt động</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          <!-- Advanced Config -->
          <div class="form-section advanced">
            <h3>Cấu hình nâng cao</h3>
            <div class="form-row">
              <div class="form-group">
                <label>Số kênh đầu ra (Actuators)</label>
                <input type="number" v-model.number="form.actuatorCount" min="0" max="8">
              </div>
              <div class="form-group">
                <label>Số kênh PWM</label>
                <input type="number" v-model.number="form.pwmCount" min="0" max="4">
              </div>
            </div>
          </div>
        </form>
      </div>

      <!-- Footer -->
      <div class="modal-footer">
        <button class="btn btn-secondary" @click="close">
          <i class="bi bi-x-lg"></i> Hủy
        </button>
        <button class="btn btn-primary" @click="save" :disabled="!isValid">
          <i :class="isEdit ? 'bi bi-check-lg' : 'bi bi-plus-lg'"></i>
          {{ isEdit ? 'Lưu thay đổi' : 'Thêm thiết bị' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted } from 'vue';

export default {
  name: 'DeviceModal',
  props: {
    device: {
      type: Object,
      default: null
    },
    isEdit: {
      type: Boolean,
      default: false
    }
  },
  emits: ['save', 'close'],
  setup(props, { emit }) {
    const form = ref({
      id: null,
      name: '',
      deviceCode: '',
      deviceType: 'actuator',
      location: '',
      description: '',
      isActive: true,
      actuatorCount: 2,
      pwmCount: 0
    });

    const isValid = computed(() => {
      return form.value.name?.trim() && form.value.deviceCode?.trim();
    });

    onMounted(() => {
      if (props.isEdit && props.device) {
        form.value = {
          ...form.value,
          ...props.device,
          actuatorCount: props.device.actuators?.length || 0,
          pwmCount: props.device.pwmChannels?.length || 0
        };
      }
    });

    function close() {
      emit('close');
    }

    function save() {
      if (!isValid.value) return;

      const deviceData = {
        ...form.value,
        actuators: Array.from({ length: form.value.actuatorCount }, (_, i) => ({
          channel: i + 1,
          label: `CH${i + 1}`,
          state: 'OFF'
        })),
        pwmChannels: Array.from({ length: form.value.pwmCount }, (_, i) => ({
          channel: i + 1,
          label: `PWM ${i + 1}`,
          value: 0
        }))
      };

      emit('save', deviceData);
    }

    return {
      form,
      isValid,
      close,
      save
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
  z-index: 1000;
  padding: 20px;
  backdrop-filter: blur(4px);
}

.modal-container {
  background: white;
  border-radius: 20px;
  width: 100%;
  max-width: 700px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 24px 48px rgba(0, 0, 0, 0.2);
  animation: modalEnter 0.3s ease;
}

@keyframes modalEnter {
  from {
    opacity: 0;
    transform: scale(0.95) translateY(20px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

/* Header */
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24px;
  border-bottom: 1px solid var(--border-color);
  background: var(--bg-secondary);
  border-radius: 20px 20px 0 0;
}

.header-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.header-icon {
  width: 48px;
  height: 48px;
  background: var(--primary-color);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 24px;
}

.header-text h2 {
  font-size: 20px;
  font-weight: 700;
  margin: 0 0 4px 0;
  color: var(--text-primary);
}

.header-text p {
  font-size: 13px;
  color: var(--text-secondary);
  margin: 0;
}

.close-btn {
  width: 36px;
  height: 36px;
  border: none;
  background: white;
  border-radius: 10px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-primary);
  transition: all 0.2s;
}

.close-btn:hover {
  background: var(--border-color);
}

/* Body */
.modal-body {
  padding: 24px;
}

.device-form {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 24px;
}

.form-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-section h3 {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0 0 8px 0;
  padding-bottom: 8px;
  border-bottom: 2px solid var(--primary-color);
}

.form-section.advanced {
  grid-column: 1 / -1;
  padding-top: 16px;
  border-top: 1px dashed var(--border-color);
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-group label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.form-group .required {
  color: #DC2626;
}

.form-group input,
.form-group select,
.form-group textarea {
  padding: 12px 14px;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  font-size: 14px;
  background: white;
  transition: all 0.2s;
}

.form-group input:focus,
.form-group select:focus,
.form-group textarea:focus {
  outline: none;
  border-color: var(--primary-color);
  box-shadow: 0 0 0 3px rgba(0, 124, 154, 0.1);
}

.form-group input:disabled {
  background: var(--bg-secondary);
  color: var(--text-secondary);
}

.form-group small {
  font-size: 12px;
  color: var(--text-secondary);
}

.form-group.checkbox {
  flex-direction: row;
  align-items: center;
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
}

.checkbox-label input {
  width: 18px;
  height: 18px;
  accent-color: var(--primary-color);
}

.form-row {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

/* Footer */
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 20px 24px;
  border-top: 1px solid var(--border-color);
  background: var(--bg-secondary);
  border-radius: 0 0 20px 20px;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  border: none;
  transition: all 0.2s;
}

.btn-secondary {
  background: white;
  color: var(--text-primary);
  border: 1px solid var(--border-color);
}

.btn-secondary:hover {
  background: var(--border-color);
}

.btn-primary {
  background: var(--primary-color);
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: var(--primary-dark);
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 124, 154, 0.3);
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Responsive */
@media (max-width: 600px) {
  .modal-overlay {
    padding: 10px;
  }

  .form-grid {
    grid-template-columns: 1fr;
  }

  .form-row {
    grid-template-columns: 1fr;
  }

  .modal-footer {
    flex-direction: column;
  }

  .modal-footer .btn {
    justify-content: center;
  }
}
</style>
