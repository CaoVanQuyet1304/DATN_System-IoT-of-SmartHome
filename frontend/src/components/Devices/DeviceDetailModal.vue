<template>
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal-container">
      <div class="modal-header">
        <div class="device-title">
          <span class="status-badge" :class="device.isOnline ? 'online' : 'offline'">
            {{ device.isOnline ? 'Online' : 'Offline' }}
          </span>
          <h3>{{ device.name }}</h3>
          <p class="device-code">{{ device.deviceCode }}</p>
        </div>
        <button class="close-btn" @click="$emit('close')">
          <i class="bi bi-x-lg"></i>
        </button>
      </div>

      <!-- Tabs -->
      <div class="modal-tabs">
        <button 
          type="button"
          class="tab-btn" 
          :class="{ active: activeTab === 'info' }"
          @click="activeTab = 'info'"
        >
          <i class="bi bi-info-circle"></i> Thông tin
        </button>
        <button 
          type="button"
          class="tab-btn" 
          :class="{ active: activeTab === 'sensors' }"
          @click="activeTab = 'sensors'"
          v-if="hasSensors"
        >
          <i class="bi bi-activity"></i> Cảm biến & Biểu đồ
        </button>
        <button 
          type="button"
          class="tab-btn" 
          :class="{ active: activeTab === 'hardware' }"
          @click="activeTab = 'hardware'"
        >
          <i class="bi bi-cpu"></i> Phần cứng
        </button>
        <button 
          type="button"
          class="tab-btn" 
          :class="{ active: activeTab === 'network' }"
          @click="activeTab = 'network'"
        >
          <i class="bi bi-wifi"></i> Mạng
        </button>
      </div>

      <div class="modal-body">
        <!-- Tab: Info -->
        <div v-if="activeTab === 'info'" class="tab-content">
          <div class="info-section">
            <div class="info-grid">
              <div class="info-item">
                <span class="label">ID trong hệ thống</span>
                <span class="value">{{ device.id }}</span>
              </div>
              <div class="info-item">
                <span class="label">Loại thiết bị</span>
                <span class="value">{{ deviceTypeLabel }}</span>
              </div>
              <div class="info-item">
                <span class="label">Vị trí</span>
                <span class="value">{{ device.location || 'Chưa cập nhật' }}</span>
              </div>
              <div class="info-item">
                <span class="label">Thêm vào</span>
                <span class="value">{{ formatDate(device.createdAt) }}</span>
              </div>
              <div class="info-item">
                <span class="label">Cập nhật</span>
                <span class="value">{{ formatDate(device.updatedAt) }}</span>
              </div>
              <div class="info-item">
                <span class="label">Nhóm thiết bị</span>
                <span class="value">
                  {{ device.groups?.length ? device.groups.map(group => group.name).join(', ') : 'Chưa phân nhóm' }}
                </span>
              </div>
            </div>
          </div>

          <!-- Device Image -->
          <div v-if="device.imageUrl" class="image-section">
            <img :src="device.imageUrl" alt="Device" class="device-image">
          </div>

          <!-- Description -->
          <div v-if="device.description" class="description-section">
            <h4><i class="bi bi-info-circle"></i> Mô tả</h4>
            <p>{{ device.description }}</p>
          </div>

          <!-- Quick Actions -->
          <div class="quick-actions">
            <h4><i class="bi bi-lightning"></i> Thao tác nhanh</h4>
            <div class="action-buttons">
              <button 
                v-if="isActuator"
                class="btn btn-primary"
                @click="goToControl"
              >
                <i class="bi bi-sliders"></i> Điều khiển thiết bị
              </button>
              <button 
                class="btn btn-secondary"
                @click="viewHistory"
              >
                <i class="bi bi-clock-history"></i> Lịch sử dữ liệu
              </button>
              <button 
                class="btn btn-secondary"
                @click="viewAlerts"
              >
                <i class="bi bi-bell"></i> Cảnh báo
              </button>
            </div>
          </div>
        </div>

        <!-- Tab: Sensors & Charts -->
        <div v-if="activeTab === 'sensors'" class="tab-content">
          <div v-if="device.sensors?.length" class="sensors-section">
            <h4><i class="bi bi-activity"></i> Cảm biến hiện tại</h4>
            <div class="sensors-grid">
              <div v-for="sensor in device.sensors" :key="sensor.id" class="sensor-card">
                <span class="sensor-type">{{ sensor.dataType }}</span>
                <span class="sensor-value">{{ formatSensorValue(sensor) }}</span>
                <span class="sensor-time">{{ formatTime(sensor.timestamp) }}</span>
              </div>
            </div>
          </div>

          <!-- Charts -->
          <div v-if="hasSensorData" class="charts-section">
            <h4><i class="bi bi-graph-up"></i> Biểu đồ dữ liệu (24h)</h4>
            <div class="chart-container">
              <canvas ref="chartCanvas"></canvas>
            </div>
          </div>
          <div v-else class="no-data">
            <i class="bi bi-bar-chart-line"></i>
            <p>Chưa có dữ liệu biểu đồ</p>
          </div>
        </div>

        <!-- Tab: Hardware -->
        <div v-if="activeTab === 'hardware'" class="tab-content">
          <div class="hardware-section">
            <div class="info-grid">
              <div class="info-item">
                <span class="label">Firmware</span>
                <span class="value">{{ device.firmwareVersion || 'Chưa cập nhật' }}</span>
              </div>
              <div class="info-item">
                <span class="label">Mức pin</span>
                <span class="value" :class="getBatteryClass(device.batteryLevel)">
                  {{ device.batteryLevel !== null ? device.batteryLevel + '%' : 'Không có pin' }}
                </span>
              </div>
              <div class="info-item">
                <span class="label">Nguồn điện</span>
                <span class="value">{{ powerStatusLabel }}</span>
              </div>
              <div class="info-item">
                <span class="label">Trạng thái</span>
                <span class="value">{{ device.isActive ? 'Đang hoạt động' : 'Đã tắt' }}</span>
              </div>
            </div>

            <!-- Components -->
            <div v-if="hasComponents" class="components-section">
              <h4><i class="bi bi-cpu"></i> Thành phần</h4>
              
              <div v-if="device.components?.sensors?.length" class="component-group">
                <h5>Cảm biến</h5>
                <div class="component-list">
                  <div v-for="(sensor, idx) in device.components.sensors" :key="idx" class="component-tag">
                    {{ sensor.name }} ({{ sensor.type }})
                  </div>
                </div>
              </div>

              <div v-if="device.components?.actuators?.length" class="component-group">
                <h5>Thiết bị chấp hành</h5>
                <div class="component-list">
                  <div v-for="(actuator, idx) in device.components.actuators" :key="idx" class="component-tag actuator">
                    {{ actuator.name }} ({{ actuator.type }})
                  </div>
                </div>
              </div>

              <div v-if="device.components?.pwmChannels?.length" class="component-group">
                <h5>Kênh PWM</h5>
                <div class="component-list">
                  <div v-for="(pwm, idx) in device.components.pwmChannels" :key="idx" class="component-tag pwm">
                    {{ pwm.name }} ({{ pwm.minValue }}-{{ pwm.maxValue }} {{ pwm.unit }})
                  </div>
                </div>
              </div>

              <details class="component-details">
                <summary>Xem toàn bộ cấu hình thành phần</summary>
                <pre>{{ formatJson(device.components) }}</pre>
              </details>
            </div>
          </div>
        </div>

        <!-- Tab: Network -->
        <div v-if="activeTab === 'network'" class="tab-content">
          <div class="network-section">
            <div class="info-grid">
              <div class="info-item">
                <span class="label">Địa chỉ IP</span>
                <span class="value">{{ device.ipAddress || 'Chưa cập nhật' }}</span>
              </div>
              <div class="info-item">
                <span class="label">Địa chỉ MAC</span>
                <span class="value">{{ device.macAddress || 'Chưa cập nhật' }}</span>
              </div>
              <div class="info-item">
                <span class="label">Kết nối</span>
                <span class="value" :class="device.isOnline ? 'text-success' : 'text-danger'">
                  {{ device.isOnline ? 'Đang online' : 'Offline' }}
                </span>
              </div>
              <div class="info-item">
                <span class="label">Trạng thái gần nhất</span>
                <span class="value">{{ device.lastStatus || 'Chưa cập nhật' }}</span>
              </div>
              <div class="info-item">
                <span class="label">Lần cuối thấy</span>
                <span class="value">{{ formatDate(device.lastSeenAt) }}</span>
              </div>
            </div>

            <div class="network-status">
              <div class="status-item" :class="{ active: device.isOnline }">
                <i class="bi bi-wifi"></i>
                <span>{{ device.isOnline ? 'Kết nối ổn định' : 'Mất kết nối' }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="modal-footer">
        <button class="btn btn-secondary" @click="$emit('close')">Đóng</button>
        <button
          v-if="canEdit && showManagementLink"
          class="btn btn-primary"
          @click="$emit('manage', device)"
        >
          <i class="bi bi-pencil"></i> Chỉnh sửa thiết bị
        </button>
        <button v-else-if="canEdit" class="btn btn-primary" @click="$emit('edit', device)">
          <i class="bi bi-pencil"></i> Chỉnh sửa
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import { computed, ref, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import authStore from '../../stores/auth.js';

export default {
  name: 'DeviceDetailModal',
  props: { 
    device: { type: Object, required: true },
    showManagementLink: { type: Boolean, default: false }
  },
  emits: ['close', 'edit', 'manage'],
  setup(props, { emit }) {
    const router = useRouter();
    const canEdit = computed(() => authStore.isAdmin.value);
    const activeTab = ref('info');
    const chartCanvas = ref(null);
    const sensorHistory = ref([]);

    const deviceTypeLabel = computed(() => {
      const labels = { 
        sensor: 'Cảm biến', 
        actuator: 'Thiết bị điều khiển', 
        gateway: 'Gateway', 
        camera: 'Camera',
        utility: 'Đồng hồ đo',
        hybrid: 'Thiết bị lai'
      };
      return labels[props.device.deviceType] || 'Thiết bị';
    });

    const isActuator = computed(() => 
      props.device.deviceType === 'actuator' || 
      props.device.components?.actuators?.length > 0
    );

    const hasSensors = computed(() => 
      props.device.sensors?.length > 0 || 
      props.device.components?.sensors?.length > 0
    );

    const hasSensorData = computed(() => sensorHistory.value.length > 0);

    const hasComponents = computed(() => (
      props.device.components &&
      typeof props.device.components === 'object' &&
      Object.keys(props.device.components).length > 0
    ));

    const powerStatusLabel = computed(() => {
      const labels = { AC: 'Điện AC', Battery: 'Pin', Solar: 'Năng lượng mặt trời', POE: 'PoE' };
      return labels[props.device.powerStatus] || 'Chưa xác định';
    });

    function formatDate(date) {
      if (!date) return 'N/A';
      return new Date(date).toLocaleString('vi-VN');
    }

    function formatJson(value) {
      return JSON.stringify(value, null, 2);
    }

    function formatTime(timestamp) {
      if (!timestamp) return '';
      return new Date(timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    }

    function formatSensorValue(sensor) {
      const value = parseFloat(sensor.dataValue || sensor.value);
      return isNaN(value) ? '--' : `${value.toFixed(1)}${sensor.unit ? ' ' + sensor.unit : ''}`;
    }

    function getBatteryClass(level) {
      if (level === null || level === undefined) return '';
      if (level > 50) return 'text-success';
      if (level > 20) return 'text-warning';
      return 'text-danger';
    }

    function goToControl() {
      router.push(`/control?device=${props.device.id}`);
      emit('close');
    }

    function viewHistory() {
      // Mở trang giám sát/dữ liệu cảm biến chi tiết của thiết bị
      router.push({ name: 'device-monitor', params: { id: props.device.id } });
      emit('close');
    }

    function viewAlerts() {
      router.push(`/history?device=${props.device.id}&type=alerts`);
      emit('close');
    }

    async function loadSensorHistory() {
      // Load sensor history for charts
      try {
        const token = localStorage.getItem('token') || sessionStorage.getItem('token');
        const response = await fetch(`/api/sensor-data?deviceId=${props.device.id}&hours=24`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) {
          const data = await response.json();
          sensorHistory.value = data.data || [];
        }
      } catch (err) {
        console.log('No sensor history available');
      }
    }

    watch(() => props.device, () => {
      activeTab.value = 'info';
      if (hasSensors.value) {
        loadSensorHistory();
      }
    }, { immediate: true });

    return { 
      canEdit,
      activeTab,
      chartCanvas,
      deviceTypeLabel,
      isActuator,
      hasSensors,
      hasSensorData,
      hasComponents,
      powerStatusLabel,
      formatDate,
      formatJson,
      formatTime,
      formatSensorValue,
      getBatteryClass,
      goToControl,
      viewHistory,
      viewAlerts
    };
  }
};
</script>

<style scoped>
.modal-overlay { 
  position: fixed; 
  top: 0; left: 0; right: 0; bottom: 0; 
  background: rgba(0,0,0,0.5); 
  display: flex; 
  align-items: center; 
  justify-content: center; 
  z-index: 1000; 
  padding: 20px; 
}

.modal-container { 
  background: white; 
  border-radius: 16px; 
  width: 100%; 
  max-width: 700px; 
  max-height: 90vh; 
  overflow-y: auto;
  box-shadow: 0 20px 60px rgba(0,0,0,0.3);
}

.modal-header { 
  display: flex; 
  justify-content: space-between; 
  align-items: flex-start; 
  padding: 24px; 
  border-bottom: 1px solid var(--border-color); 
}

.device-title { flex: 1; }

.status-badge { 
  display: inline-block; 
  padding: 6px 14px; 
  border-radius: 20px; 
  font-size: 12px; 
  font-weight: 600; 
  margin-bottom: 12px; 
}

.status-badge.online { 
  background: #D1FAE5; 
  color: #059669; 
}

.status-badge.offline { 
  background: var(--bg-secondary); 
  color: var(--text-secondary); 
}

.device-title h3 { 
  margin: 0; 
  font-size: 22px; 
  font-weight: 700;
}

.device-code { 
  margin: 6px 0 0; 
  color: var(--text-secondary); 
  font-size: 14px;
  font-family: monospace;
  background: var(--bg-secondary);
  display: inline-block;
  padding: 4px 10px;
  border-radius: 6px;
}

.close-btn { 
  background: var(--bg-secondary); 
  border: none; 
  width: 36px;
  height: 36px;
  border-radius: 8px;
  cursor: pointer; 
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.close-btn:hover {
  background: #FEE2E2;
  color: #DC2626;
}

/* Tabs */
.modal-tabs {
  display: flex;
  gap: 4px;
  padding: 0 24px;
  border-bottom: 1px solid var(--border-color);
  background: var(--bg-secondary);
}

.tab-btn {
  padding: 14px 16px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  border-radius: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: all 0.2s;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
}

.tab-btn:hover {
  color: var(--text-primary);
}

.tab-btn.active {
  color: var(--primary-color);
  background: white;
  border-bottom-color: var(--primary-color);
}

.modal-body { 
  padding: 0; 
  min-height: 300px;
}

.tab-content {
  padding: 24px;
}

/* Info Section */
.info-section {
  margin-bottom: 24px;
}

.info-grid { 
  display: grid; 
  grid-template-columns: 1fr 1fr; 
  gap: 16px; 
}

.info-item { 
  display: flex; 
  flex-direction: column; 
  gap: 6px; 
  padding: 12px;
  background: var(--bg-secondary);
  border-radius: 8px;
}

.label { 
  font-size: 12px; 
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.value { 
  font-size: 14px; 
  font-weight: 600;
  color: var(--text-primary);
}

.text-success { color: #059669; }
.text-warning { color: #D97706; }
.text-danger { color: #DC2626; }

/* Image Section */
.image-section {
  margin-bottom: 24px;
}

.device-image {
  width: 100%;
  max-height: 200px;
  object-fit: cover;
  border-radius: 12px;
}

/* Description */
.description-section {
  margin-bottom: 24px;
}

.description-section h4 {
  font-size: 14px;
  color: var(--text-secondary);
  margin-bottom: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.description-section p {
  color: var(--text-secondary);
  line-height: 1.6;
  padding: 16px;
  background: var(--bg-secondary);
  border-radius: 8px;
}

/* Quick Actions */
.quick-actions {
  margin-top: 24px;
}

.quick-actions h4 {
  font-size: 14px;
  color: var(--text-secondary);
  margin-bottom: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.action-buttons {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

/* Sensors Section */
.sensors-section {
  margin-bottom: 24px;
}

.sensors-section h4,
.charts-section h4,
.components-section h4 {
  font-size: 15px;
  color: var(--text-primary);
  margin-bottom: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.sensors-grid { 
  display: grid; 
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); 
  gap: 12px; 
}

.sensor-card { 
  background: var(--bg-secondary); 
  padding: 16px; 
  border-radius: 12px; 
  text-align: center;
  border: 1px solid var(--border-color);
}

.sensor-type { 
  display: block; 
  font-size: 11px; 
  color: var(--text-secondary); 
  text-transform: uppercase; 
  margin-bottom: 8px;
  letter-spacing: 0.5px;
}

.sensor-value { 
  display: block; 
  font-size: 24px; 
  font-weight: 700; 
  color: var(--primary-color); 
}

.sensor-time {
  display: block;
  font-size: 11px;
  color: var(--text-secondary);
  margin-top: 4px;
}

/* Charts */
.chart-container {
  background: var(--bg-secondary);
  border-radius: 12px;
  padding: 16px;
  height: 250px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.chart-container canvas {
  width: 100% !important;
  height: 100% !important;
}

.no-data {
  text-align: center;
  padding: 40px;
  color: var(--text-secondary);
}

.no-data i {
  font-size: 48px;
  margin-bottom: 12px;
}

/* Hardware Section */
.hardware-section,
.network-section {
  padding: 8px;
}

.components-section {
  margin-top: 24px;
  padding: 20px;
  background: var(--bg-secondary);
  border-radius: 12px;
}

.component-group {
  margin-bottom: 20px;
}

.component-group:last-child {
  margin-bottom: 0;
}

.component-group h5 {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 12px;
  font-weight: 500;
}

.component-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.component-tag {
  padding: 8px 14px;
  background: white;
  border-radius: 20px;
  font-size: 13px;
  color: var(--text-primary);
  border: 1px solid var(--border-color);
}

.component-tag.actuator {
  background: #DBEAFE;
  border-color: #93C5FD;
  color: #1D4ED8;
}

.component-tag.pwm {
  background: #FEF3C7;
  border-color: #FCD34D;
  color: #D97706;
}

.component-details {
  margin-top: 16px;
  padding: 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background: white;
}

.component-details summary {
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 13px;
}

.component-details pre {
  max-height: 260px;
  margin: 12px 0 0;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: 12px;
}

/* Network Status */
.network-status {
  margin-top: 24px;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: #FEF2F2;
  border-radius: 8px;
  color: #DC2626;
}

.status-item.active {
  background: #ECFDF5;
  color: #059669;
}

.status-item i {
  font-size: 24px;
}

/* Footer */
.modal-footer { 
  display: flex; 
  justify-content: flex-end; 
  gap: 12px; 
  padding: 16px 24px; 
  border-top: 1px solid var(--border-color);
  background: var(--bg-secondary);
}

.btn { 
  padding: 10px 20px; 
  border-radius: 8px; 
  font-size: 14px; 
  font-weight: 500; 
  cursor: pointer; 
  border: none; 
  transition: all 0.2s;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.btn-primary { 
  background: var(--primary-color); 
  color: white; 
}

.btn-primary:hover {
  background: var(--primary-dark);
}

.btn-secondary { 
  background: white; 
  color: var(--text-primary); 
  border: 1px solid var(--border-color); 
}

.btn-secondary:hover {
  background: var(--bg-hover);
}

/* Responsive */
@media (max-width: 640px) {
  .modal-container {
    max-width: 100%;
    max-height: 100vh;
    border-radius: 0;
  }
  
  .modal-tabs {
    flex-wrap: wrap;
    padding: 8px;
  }
  
  .tab-btn {
    flex: 1;
    justify-content: center;
    font-size: 13px;
    padding: 10px;
  }
  
  .info-grid {
    grid-template-columns: 1fr;
  }
  
  .sensors-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .action-buttons {
    flex-direction: column;
  }
  
  .action-buttons .btn {
    width: 100%;
    justify-content: center;
  }
}
</style>
