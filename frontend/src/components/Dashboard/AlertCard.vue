<template>
  <div 
    class="alert-card"
    :class="[`severity-${alert.severity || 'info'}`, { compact }]"
    @click="$emit('click', alert)"
  >
    <div class="alert-icon" :class="`severity-${alert.severity || 'info'}`">
      <i :class="`bi bi-${icon}-fill`"></i>
    </div>
    <div class="alert-content">
      <div class="alert-header">
        <span class="alert-title">{{ alert.message || 'Cảnh báo hệ thống' }}</span>
        <div class="alert-badges">
          <span 
            class="badge"
            :class="statusClass"
          >
            {{ statusText }}
          </span>
          <span v-if="!compact" class="alert-time">{{ formattedTime }}</span>
        </div>
      </div>
      <div class="alert-message">
        {{ alert.device?.name || alert.deviceCode || 'Thiết bị không xác định' }}
      </div>
      <div v-if="!compact" class="alert-actions">
        <span class="alert-tag">
          <i class="bi bi-cpu"></i>
          {{ alert.device?.deviceCode || 'NODE' }}
        </span>
        <button class="btn btn-ghost btn-sm" @click.stop="viewDevice">
          Xem dữ liệu
        </button>
        <template v-if="alert.status !== 'resolved'">
          <button
            v-if="alert.status === 'new'"
            class="btn btn-primary btn-sm"
            @click.stop="acknowledge"
          >
            <i class="bi bi-check-circle"></i> Xác nhận
          </button>
          <button
            v-if="canControlDevice"
            class="btn btn-warning btn-sm"
            @click.stop="stopDevice"
            title="Tắt thiết bị để dừng cảnh báo"
          >
            <i class="bi bi-power"></i> Tắt thiết bị
          </button>
          <button
            class="btn btn-success btn-sm"
            @click.stop="resolve"
          >
            <i class="bi bi-check-all"></i> Xử lý
          </button>
        </template>
      </div>
    </div>
  </div>
</template>

<script>
import { computed, inject } from 'vue';
import alertsStore from '../../stores/alerts.js';
import { useToast } from '../../composables/useToast.js';

export default {
  name: 'AlertCard',
  props: {
    alert: {
      type: Object,
      required: true
    },
    compact: {
      type: Boolean,
      default: false
    }
  },
  emits: ['click', 'acknowledge', 'resolve'],
  setup(props, { emit }) {
    const router = inject('router');
    const { success, error } = useToast();
    
    const icon = computed(() => {
      const icons = {
        critical: 'exclamation-circle',
        warning: 'exclamation-triangle',
        info: 'info-circle'
      };
      return icons[props.alert.severity] || 'info-circle';
    });
    
    const statusText = computed(() => {
      const texts = {
        resolved: 'Đã xử lý',
        acknowledged: 'Đã xác nhận',
        new: 'Mới'
      };
      return texts[props.alert.status] || 'Mới';
    });
    
    const statusClass = computed(() => {
      const classes = {
        resolved: 'badge-success',
        acknowledged: 'badge-info',
        new: 'badge-danger'
      };
      return classes[props.alert.status] || 'badge-danger';
    });
    
    const formattedTime = computed(() => {
      const timestamp = props.alert.triggeredAt || props.alert.createdAt;
      if (!timestamp) return 'N/A';
      return new Date(timestamp).toLocaleString('vi-VN');
    });

    const canControlDevice = computed(() => {
      // Kiểm tra nếu thiết bị có thể điều khiển (có actuators hoặc là actuator)
      return props.alert.device && (
        props.alert.device.deviceType === 'actuator' ||
        props.alert.device.actuators?.length > 0 ||
        props.alert.device.pwmChannels?.length > 0
      );
    });

    function viewDevice() {
      if (props.alert.deviceId) {
        router.navigateTo('/devices', { deviceId: props.alert.deviceId });
      }
    }

    async function stopDevice() {
      if (!confirm(`Bạn có chắc muốn TẮT thiết bị "${props.alert.device?.name || 'này'}" để dừng cảnh báo?`)) {
        return;
      }

      try {
        // Tắt tất cả actuator của thiết bị
        const device = props.alert.device;
        if (device.actuators && device.actuators.length > 0) {
          for (const actuator of device.actuators) {
            if (actuator.state === 'ON') {
              await alertsStore.controlDeviceFromAlert(device.id, 'setOutput', {
                channel: actuator.channel,
                state: 'OFF'
              });
            }
          }
        }

        // Hoặc gửi lệnh emergency stop
        await alertsStore.controlDeviceFromAlert(device.id, 'emergencyStop', {});

        success('Đã tắt thiết bị để dừng cảnh báo');
        emit('resolve', props.alert);
      } catch (err) {
        error('Không thể tắt thiết bị: ' + err.message);
      }
    }
    
    async function acknowledge() {
      try {
        await alertsStore.acknowledgeAlert(props.alert.id);
        success('Đã xác nhận cảnh báo');
        emit('acknowledge', props.alert);
      } catch (err) {
        error('Xác nhận thất bại: ' + err.message);
      }
    }
    
    function resolve() {
      emit('resolve', props.alert);
    }
    
    return {
      icon,
      statusText,
      statusClass,
      formattedTime,
      canControlDevice,
      viewDevice,
      acknowledge,
      stopDevice,
      resolve
    };
  }
};
</script>

<style scoped>
.alert-card {
  display: flex;
  gap: 12px;
  padding: 16px;
  background: white;
  border-radius: 8px;
  border-left: 4px solid var(--info-color);
  transition: all 0.2s;
  cursor: pointer;
}

.alert-card:hover {
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.alert-card.compact {
  padding: 12px;
}

.alert-card.severity-critical {
  border-left-color: var(--danger-color);
  background: var(--danger-light);
}

.alert-card.severity-warning {
  border-left-color: var(--warning-color);
  background: var(--warning-light);
}

.alert-card.severity-info {
  border-left-color: var(--info-color);
  background: var(--info-light);
}

.alert-icon {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  flex-shrink: 0;
}

.alert-icon.severity-critical {
  background: var(--danger-color);
  color: white;
}

.alert-icon.severity-warning {
  background: var(--warning-color);
  color: white;
}

.alert-icon.severity-info {
  background: var(--info-color);
  color: white;
}

.alert-content {
  flex: 1;
  min-width: 0;
}

.alert-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 4px;
}

.alert-title {
  font-weight: 500;
  color: var(--text-primary);
  word-break: break-word;
}

.alert-badges {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.badge {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
}

.badge-success {
  background: var(--success-light);
  color: var(--success-color);
}

.badge-info {
  background: var(--info-light);
  color: var(--info-color);
}

.badge-danger {
  background: var(--danger-light);
  color: var(--danger-color);
}

.alert-time {
  font-size: 12px;
  color: var(--text-secondary);
}

.alert-message {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 8px;
}

.alert-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.alert-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  background: var(--bg-secondary);
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-secondary);
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  border: none;
  transition: all 0.2s;
}

.btn-ghost {
  background: transparent;
  color: var(--text-secondary);
}

.btn-ghost:hover {
  background: var(--bg-hover);
}

.btn-primary {
  background: var(--primary-color);
  color: white;
}

.btn-primary:hover {
  background: var(--primary-dark);
}

.btn-danger {
  background: var(--danger-color);
  color: white;
}

.btn-danger:hover {
  background: var(--danger-dark);
}

.btn-warning {
  background: var(--warning-color);
  color: white;
}

.btn-warning:hover {
  background: var(--warning-dark);
}

.btn-sm {
  padding: 4px 8px;
  font-size: 11px;
}
</style>
