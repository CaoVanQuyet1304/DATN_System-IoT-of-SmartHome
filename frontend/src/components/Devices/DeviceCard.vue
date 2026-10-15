<template>
  <div 
    class="device-card"
    :class="{ online: device.isOnline, offline: !device.isOnline }"
    :data-device-id="device.id"
  >
    <div class="device-header">
      <div class="device-status" :class="device.isOnline ? 'online' : 'offline'">
        <span class="status-dot"></span>
        {{ device.isOnline ? 'Trực tuyến' : 'Ngoại tuyến' }}
      </div>
      <div class="device-actions" v-if="isAdmin">
        <button class="action-btn" @click.stop="$emit('edit', device)">
          <i class="bi bi-pencil"></i>
        </button>
        <button class="action-btn danger" @click.stop="$emit('delete', device)">
          <i class="bi bi-trash"></i>
        </button>
      </div>
    </div>
    
    <div class="device-body" @click="$emit('view', device)">
      <div class="device-icon">
        <i :class="deviceIcon"></i>
      </div>
      <h3 class="device-name">{{ device.name }}</h3>
      <p class="device-code">{{ device.deviceCode }}</p>
      <p class="device-location">
        <i class="bi bi-geo-alt"></i> {{ device.location || 'Chưa cài đặt' }}
      </p>
    </div>
    
    <div class="device-sensors" v-if="device.sensors && device.sensors.length > 0">
      <div 
        v-for="sensor in device.sensors.slice(0, 3)" 
        :key="sensor.id"
        class="sensor-item"
      >
        <span class="sensor-label">{{ sensor.dataType }}</span>
        <span 
          class="sensor-value"
          :data-device-id="device.id"
          :data-sensor-type="sensor.dataType"
        >
          {{ formatSensorValue(sensor) }}
        </span>
      </div>
    </div>
    
    <div class="device-footer">
      <span class="device-type">{{ deviceTypeLabel }}</span>
      <button class="btn-control" @click.stop="$emit('control', device)">
        <i class="bi bi-sliders"></i> Điều khiển
      </button>
    </div>
  </div>
</template>

<script>
import { computed } from 'vue';

export default {
  name: 'DeviceCard',
  props: {
    device: {
      type: Object,
      required: true
    },
    isAdmin: {
      type: Boolean,
      default: false
    }
  },
  emits: ['view', 'edit', 'delete', 'control'],
  setup(props) {
    const deviceIcon = computed(() => {
      const icons = {
        sensor: 'bi bi-thermometer',
        actuator: 'bi bi-toggle-on',
        gateway: 'bi bi-router',
        camera: 'bi bi-camera-video',
        default: 'bi bi-cpu'
      };
      return icons[props.device.deviceType] || icons.default;
    });
    
    const deviceTypeLabel = computed(() => {
      const labels = {
        sensor: 'Cảm biến',
        actuator: 'Thiết bị điều khiển',
        gateway: 'Gateway',
        camera: 'Camera',
        default: 'Thiết bị'
      };
      return labels[props.device.deviceType] || labels.default;
    });
    
    function formatSensorValue(sensor) {
      if (!sensor || !sensor.dataValue) return '--';
      const value = parseFloat(sensor.dataValue);
      if (isNaN(value)) return '--';
      return `${value.toFixed(1)}${sensor.unit ? ' ' + sensor.unit : ''}`;
    }
    
    return {
      deviceIcon,
      deviceTypeLabel,
      formatSensorValue
    };
  }
};
</script>

<style scoped>
.device-card {
  background: white;
  border-radius: 12px;
  padding: 16px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
  transition: all 0.2s;
  position: relative;
  overflow: hidden;
}

.device-card:hover {
  box-shadow: 0 4px 12px rgba(0,0,0,0.1);
  transform: translateY(-2px);
}

.device-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 4px;
  height: 100%;
  background: var(--danger-color);
}

.device-card.online::before {
  background: var(--success-color);
}

.device-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.device-status {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 500;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--danger-color);
}

.device-status.online .status-dot {
  background: var(--success-color);
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

.device-actions {
  display: flex;
  gap: 4px;
}

.action-btn {
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 6px;
  background: var(--bg-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.action-btn:hover {
  background: var(--primary-light);
  color: var(--primary-color);
}

.action-btn.danger:hover {
  background: var(--danger-light);
  color: var(--danger-color);
}

.device-body {
  text-align: center;
  cursor: pointer;
  padding: 8px 0;
}

.device-icon {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--bg-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 12px;
  font-size: 24px;
  color: var(--primary-color);
}

.device-name {
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 4px;
  color: var(--text-primary);
}

.device-code {
  font-size: 12px;
  color: var(--text-secondary);
  margin: 0 0 8px;
}

.device-location {
  font-size: 12px;
  color: var(--text-secondary);
  margin: 0;
}

.device-location i {
  margin-right: 4px;
}

.device-sensors {
  display: flex;
  gap: 8px;
  margin: 16px 0;
  padding: 12px;
  background: var(--bg-secondary);
  border-radius: 8px;
}

.sensor-item {
  flex: 1;
  text-align: center;
}

.sensor-label {
  display: block;
  font-size: 10px;
  color: var(--text-secondary);
  text-transform: uppercase;
  margin-bottom: 4px;
}

.sensor-value {
  display: block;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.device-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 12px;
  border-top: 1px solid var(--border-color);
}

.device-type {
  font-size: 12px;
  color: var(--text-secondary);
  background: var(--bg-secondary);
  padding: 4px 8px;
  border-radius: 4px;
}

.btn-control {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  background: var(--primary-color);
  color: white;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.2s;
}

.btn-control:hover {
  background: var(--primary-dark);
}
</style>
