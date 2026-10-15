<template>
  <div class="modal-overlay" @click.self="close">
    <div class="modal-container">
      <!-- Header -->
      <div class="modal-header" :class="alert.severity">
        <div class="header-content">
          <div class="severity-icon">
            <i :class="getSeverityIcon(alert.severity)"></i>
          </div>
          <div class="header-text">
            <h2>{{ getSeverityLabel(alert.severity) }}</h2>
            <p>ID: {{ alert.id }} • {{ formatTime(alert.triggeredAt || alert.createdAt) }}</p>
          </div>
        </div>
        <button class="close-btn" @click="close">
          <i class="bi bi-x-lg"></i>
        </button>
      </div>

      <!-- Body -->
      <div class="modal-body">
        <!-- Device Info Card -->
        <div class="info-card">
          <h3><i class="bi bi-hdd"></i> Thông tin thiết bị</h3>
          <div class="info-grid">
            <div class="info-item">
              <label>Tên thiết bị</label>
              <value>{{ alert.device?.name || alert.deviceName || 'Không xác định' }}</value>
            </div>
            <div class="info-item">
              <label>Mã thiết bị</label>
              <value class="code">{{ alert.device?.deviceCode || alert.deviceCode || alert.deviceId || 'Chưa cập nhật' }}</value>
            </div>
            <div class="info-item">
              <label>Vị trí</label>
              <value>{{ alert.device?.location || alert.location || 'Chưa cập nhật' }}</value>
            </div>
            <div class="info-item">
              <label>Loại cảnh báo</label>
              <value>
                <span class="type-badge" :class="alert.alertType">
                  {{ formatAlertType(alert.alertType) }}
                </span>
              </value>
            </div>
          </div>
        </div>

        <!-- Alert Details Card -->
        <div class="info-card">
          <h3><i class="bi bi-bell"></i> Chi tiết cảnh báo</h3>
          <div class="alert-message">
            <div class="message-box" :class="alert.severity">
              {{ alert.message || formatDefaultMessage(alert) }}
            </div>
          </div>
          <div v-if="alert.sensorValue" class="sensor-data">
            <div class="sensor-item">
              <label>Giá trị cảm biến</label>
              <value class="highlight">{{ alert.sensorValue }}{{ getUnit(alert.alertType) }}</value>
            </div>
            <div class="sensor-item">
              <label>Ngưỡng cảnh báo</label>
              <value>{{ alert.threshold }}{{ getUnit(alert.alertType) }}</value>
            </div>
            <div class="sensor-item">
              <label>Điều kiện</label>
              <value>{{ alert.operator || '>=' }}</value>
            </div>
          </div>
        </div>

        <!-- Status Timeline -->
        <div class="info-card">
          <h3><i class="bi bi-clock-history"></i> Trạng thái xử lý</h3>
          <div class="timeline">
            <div class="timeline-item" :class="{ active: true }">
              <div class="timeline-dot"></div>
              <div class="timeline-content">
                <div class="timeline-title">Cảnh báo phát sinh</div>
                <div class="timeline-time">{{ formatExactTime(alert.triggeredAt || alert.createdAt) }}</div>
              </div>
            </div>
            <div class="timeline-item" :class="{ active: alert.status !== 'new' }">
              <div class="timeline-dot"></div>
              <div class="timeline-content">
                <div class="timeline-title">Đã xác nhận</div>
                <div class="timeline-time" v-if="alert.acknowledgedAt">
                  {{ formatExactTime(alert.acknowledgedAt) }}
                  <div v-if="alert.acknowledgedNote" class="timeline-note">
                    <i class="bi bi-chat-left-text"></i> {{ alert.acknowledgedNote }}
                  </div>
                </div>
                <div class="timeline-time pending" v-else>Chưa xác nhận</div>
              </div>
            </div>
            <div class="timeline-item" :class="{ active: alert.status === 'resolved' }">
              <div class="timeline-dot"></div>
              <div class="timeline-content">
                <div class="timeline-title">Đã xử lý</div>
                <div class="timeline-time" v-if="alert.resolvedAt">
                  {{ formatExactTime(alert.resolvedAt) }}
                </div>
                <div class="timeline-time pending" v-else>Chưa xử lý</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Resolved Info if available -->
        <div v-if="alert.status === 'resolved' && alert.resolvedNote" class="info-card resolved-info">
          <h3><i class="bi bi-journal-check"></i> Kết quả xử lý</h3>
          <div class="note-box">
            {{ alert.resolvedNote }}
          </div>
          <div class="resolver-meta" v-if="alert.resolvedBy">
            <small>Xử lý bởi: {{ alert.resolvedByUser?.fullName || alert.resolvedBy }}</small>
          </div>
        </div>

        <!-- Actions if not resolved -->
        <div v-if="alert.status !== 'resolved'" class="action-panel">
          <div class="action-hint">
            <i class="bi bi-info-circle"></i>
            {{ showManagementLink
              ? 'Khi muốn xác nhận hoặc xử lý cảnh báo, hãy mở trang quản lý cảnh báo.'
              : getActionHint(alert.status) }}
          </div>
        </div>
      </div>

      <!-- Footer -->
      <div class="modal-footer">
        <button class="btn btn-secondary" @click="close">
          <i class="bi bi-x-lg"></i> Đóng
        </button>
        <button
          v-if="showManagementLink"
          class="btn btn-success"
          @click="$emit('manage', alert)"
        >
          <i class="bi bi-box-arrow-up-right"></i> Mở quản lý cảnh báo
        </button>
        <div class="action-group">
          <button
            v-if="!showManagementLink && alert.status === 'new'"
            class="btn btn-warning"
            @click="acknowledge"
          >
            <i class="bi bi-check-lg"></i> Xác nhận
          </button>
          <button
            v-if="!showManagementLink && alert.status !== 'resolved'"
            class="btn btn-success"
            @click="resolve"
          >
            <i class="bi bi-check-all"></i> Xử lý cảnh báo
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'AlertDetailModal',
  props: {
    alert: {
      type: Object,
      required: true
    },
    showManagementLink: {
      type: Boolean,
      default: false
    }
  },
  emits: ['close', 'acknowledge', 'resolve', 'manage'],
  setup(props, { emit }) {
    function close() {
      emit('close');
    }

    function acknowledge() {
      emit('acknowledge', props.alert);
      close();
    }

    function resolve() {
      emit('resolve', props.alert);
      // Don't close immediately, the parent will open the ResolveModal
    }

    function getSeverityIcon(severity) {
      const icons = {
        critical: 'bi bi-exclamation-octagon-fill',
        warning: 'bi bi-exclamation-triangle-fill',
        info: 'bi bi-info-circle-fill'
      };
      return icons[severity] || 'bi bi-bell';
    }

    function getSeverityLabel(severity) {
      const labels = {
        critical: 'Cảnh báo nghiêm trọng',
        warning: 'Cảnh báo',
        info: 'Thông tin'
      };
      return labels[severity] || 'Cảnh báo';
    }

    function formatTime(timestamp) {
      if (!timestamp) return '';
      const date = new Date(timestamp);
      const now = new Date();
      const diff = Math.floor((now - date) / 1000);

      if (diff < 60) return 'Vừa xong';
      if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
      if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
      return `${Math.floor(diff / 86400)} ngày trước`;
    }

    function formatExactTime(timestamp) {
      if (!timestamp) return '';
      return new Date(timestamp).toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    }

    function formatAlertType(type) {
      const map = {
        temperature: 'Nhiệt độ',
        humidity: 'Độ ẩm',
        pressure: 'Áp suất',
        smoke: 'Khói',
        gas: 'Khí gas',
        light: 'Ánh sáng',
        offline: 'Mất kết nối',
        motion: 'Chuyển động'
      };
      return map[type] || type || 'Khác';
    }

    function formatDefaultMessage(alert) {
      if (alert.sensorValue && alert.threshold) {
        return `${formatAlertType(alert.alertType)} vượt ngưỡng (${alert.sensorValue} ${alert.operator || '>='} ${alert.threshold})`;
      }
      return 'Cảnh báo từ thiết bị';
    }

    function getUnit(type) {
      const units = {
        temperature: '°C',
        humidity: '%',
        pressure: 'hPa',
        light: 'lux'
      };
      return units[type] || '';
    }

    function getActionHint(status) {
      if (status === 'new') {
        return 'Hãy xác nhận cảnh báo sau khi đã xem xét tình huống';
      } else if (status === 'acknowledged') {
        return 'Cảnh báo đã được xác nhận. Đóng khi đã xử lý xong';
      }
      return '';
    }

    return {
      close,
      acknowledge,
      resolve,
      getSeverityIcon,
      getSeverityLabel,
      formatTime,
      formatExactTime,
      formatAlertType,
      formatDefaultMessage,
      getUnit,
      getActionHint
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
  max-width: 600px;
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
}

.modal-header.critical {
  background: linear-gradient(135deg, #FEE2E2 0%, #FECACA 100%);
  border-radius: 20px 20px 0 0;
}

.modal-header.warning {
  background: linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%);
  border-radius: 20px 20px 0 0;
}

.modal-header.info {
  background: linear-gradient(135deg, #E0F2FE 0%, #BAE6FD 100%);
  border-radius: 20px 20px 0 0;
}

.header-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.severity-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.modal-header.critical .severity-icon {
  background: #DC2626;
  color: white;
}

.modal-header.warning .severity-icon {
  background: #D97706;
  color: white;
}

.modal-header.info .severity-icon {
  background: #0284C7;
  color: white;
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
  background: rgba(255, 255, 255, 0.5);
  border-radius: 10px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-primary);
  transition: all 0.2s;
}

.close-btn:hover {
  background: white;
}

/* Body */
.modal-body {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.info-card {
  background: var(--bg-secondary);
  border-radius: 16px;
  padding: 20px;
}

.info-card h3 {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0 0 16px 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.info-card h3 i {
  color: var(--primary-color);
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.info-item label {
  font-size: 12px;
  color: var(--text-secondary);
  font-weight: 500;
}

.info-item value {
  font-size: 14px;
  color: var(--text-primary);
  font-weight: 600;
}

.info-item value.code {
  font-family: 'SF Mono', monospace;
  font-size: 13px;
}

.info-item value .type-badge {
  display: inline-flex;
  padding: 4px 12px;
  background: white;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
}

.type-badge.temperature { color: #DC2626; }
.type-badge.humidity { color: #0284C7; }
.type-badge.pressure { color: #7C3AED; }
.type-badge.smoke { color: #374151; }
.type-badge.gas { color: #D97706; }
.type-badge.light { color: #F59E0B; }

/* Alert Message */
.alert-message {
  margin-bottom: 16px;
}

.message-box {
  padding: 16px;
  border-radius: 12px;
  font-size: 15px;
  line-height: 1.5;
  font-weight: 500;
}

.message-box.critical {
  background: #FEE2E2;
  color: #991B1B;
  border-left: 4px solid #DC2626;
}

.message-box.warning {
  background: #FEF3C7;
  color: #92400E;
  border-left: 4px solid #D97706;
}

.message-box.info {
  background: #E0F2FE;
  color: #075985;
  border-left: 4px solid #0284C7;
}

/* Resolved Info */
.resolved-info {
  background: #F0FDF4;
  border: 1px solid #DCFCE7;
}

.resolved-info h3 i {
  color: #059669;
}

.note-box {
  padding: 12px;
  background: white;
  border-radius: 8px;
  font-size: 14px;
  color: #374151;
  line-height: 1.6;
  border: 1px solid #E5E7EB;
}

.resolver-meta {
  margin-top: 8px;
  text-align: right;
  color: #6B7280;
}

/* Sensor Data */
.sensor-data {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.sensor-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  background: white;
  padding: 12px;
  border-radius: 10px;
}

.sensor-item label {
  font-size: 11px;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.sensor-item value {
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
}

.sensor-item value.highlight {
  color: #DC2626;
}

/* Timeline */
.timeline {
  display: flex;
  flex-direction: column;
  gap: 0;
  position: relative;
}

.timeline::before {
  content: '';
  position: absolute;
  left: 11px;
  top: 8px;
  bottom: 8px;
  width: 2px;
  background: var(--border-color);
}

.timeline-item {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 12px 0;
  position: relative;
}

.timeline-dot {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--border-color);
  border: 3px solid white;
  flex-shrink: 0;
  position: relative;
  z-index: 1;
  box-shadow: 0 0 0 2px var(--border-color);
}

.timeline-item.active .timeline-dot {
  background: var(--primary-color);
  box-shadow: 0 0 0 2px var(--primary-color);
}

.timeline-content {
  flex: 1;
  padding-top: 2px;
}

.timeline-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary);
  margin-bottom: 4px;
}

.timeline-item.active .timeline-title {
  color: var(--text-primary);
}

.timeline-time {
  font-size: 13px;
  color: var(--text-secondary);
}

.timeline-note {
  margin-top: 4px;
  font-size: 12px;
  color: #4B5563;
  background: #F3F4F6;
  padding: 4px 8px;
  border-radius: 4px;
  display: inline-block;
}

.timeline-time.pending {
  color: #D97706;
  font-style: italic;
}

/* Action Panel */
.action-panel {
  background: linear-gradient(135deg, #DBEAFE 0%, #BFDBFE 100%);
  border-radius: 12px;
  padding: 16px;
}

.action-hint {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  color: #1E40AF;
  font-weight: 500;
}

.action-hint i {
  font-size: 20px;
}

/* Footer */
.modal-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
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

.btn-warning {
  background: #F59E0B;
  color: white;
}

.btn-warning:hover {
  background: #D97706;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(245, 158, 11, 0.4);
}

.btn-success {
  background: #059669;
  color: white;
}

.btn-success:hover {
  background: #047857;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(5, 150, 105, 0.4);
}

.action-group {
  display: flex;
  gap: 10px;
}

/* Responsive */
@media (max-width: 600px) {
  .modal-overlay {
    padding: 10px;
  }

  .modal-container {
    max-height: 95vh;
  }

  .info-grid {
    grid-template-columns: 1fr;
  }

  .sensor-data {
    grid-template-columns: 1fr;
  }

  .modal-footer {
    flex-direction: column;
    gap: 12px;
  }

  .action-group {
    width: 100%;
    justify-content: stretch;
  }

  .action-group .btn {
    flex: 1;
    justify-content: center;
  }
}
</style>
