<template>
  <Layout>
    <div class="dashboard-page">
      <!-- Modern Header -->
      <div class="page-header">
        <div class="header-content">
          <div class="header-icon">
            <i class="bi bi-speedometer2"></i>
          </div>
          <div class="header-text">
            <div class="section-label">TỔNG QUAN HỆ THỐNG</div>
            <h1 class="page-title">Trang chủ</h1>
            <p class="page-description">
              Tổng quan hệ thống thời gian thực và phân tích dữ liệu.
              Giám sát thiết bị, cảnh báo và xu hướng dữ liệu.
            </p>
          </div>
        </div>
        <div class="header-actions">
          <button class="btn btn-secondary" @click="refreshData">
            <i class="bi bi-arrow-clockwise" :class="{ 'spin': isLoading }"></i>
            Làm mới
          </button>
        </div>
      </div>

      <!-- Summary Cards -->
      <div class="grid grid-4 mb-24">
        <MetricCard
          icon="bi-cpu"
          label="Tổng thiết bị"
          :value="deviceCount"
          :change="deviceChange"
        />
        <MetricCard
          icon="bi-wifi"
          label="Đang hoạt động"
          :value="onlineCount"
          :change="onlineChange"
          type="success"
        />
        <MetricCard
          icon="bi-exclamation-triangle"
          label="Cảnh báo hôm nay"
          :value="alertCount"
          :change="alertChange"
          type="warning"
        />
        <MetricCard
          icon="bi-activity"
          label="Trạng thái hệ thống"
          :value="activeStatus"
          :subtitle="`${onlineCount}/${deviceCount} thiết bị online`"
          showProgress
          :progress="activeProgress"
        />
      </div>

      <!-- Charts with Device Filter -->
      <div class="charts-section mb-24">
        <div class="charts-header">
          <h3 class="section-title"><i class="bi bi-graph-up mr-8"></i>Biểu đồ theo dõi thiết bị</h3>
          <div class="chart-filters">
            <select v-model="selectedDeviceForChart" class="filter-select">
              <option value="">Tất cả thiết bị</option>
              <option v-for="device in onlineDevices" :key="device.id" :value="device.id">
                {{ device.name }} ({{ device.deviceCode }})
              </option>
            </select>
            <select v-model="chartTimeRange" class="filter-select">
              <option value="1m">1 phút qua</option>
              <option value="15m">15 phút qua</option>
              <option value="1h">1 giờ qua</option>
              <option value="6h">6 giờ qua</option>
              <option value="12h">12 giờ qua</option>
              <option value="24h">24 giờ qua</option>
            </select>
          </div>
        </div>
        <div class="chart-legend-hint">
          <i class="bi bi-info-circle"></i>
          <span>Dữ liệu được tổng hợp thành giá trị trung bình theo từng khoảng thời gian để tránh chồng điểm khi cảm biến gửi nhanh. Chọn mã thiết bị trong chú giải để mở trang giám sát chi tiết (tối đa 5 thiết bị mỗi biểu đồ).</span>
        </div>
        
        <!-- Charts Row 1 -->
        <div class="grid grid-3 mb-16">
          <div class="card chart-card">
            <div class="card-header">
              <h3 class="card-title"><i class="bi bi-thermometer-half mr-8 chart-icon-temp"></i>Nhiệt độ</h3>
              <div class="chart-card-actions">
                <span class="badge badge-info">{{ chartPageInfo.temperature?.total || 0 }} thiết bị</span>
                <button class="chart-page-button" :disabled="!canChangeChartPage('temperature', -1)" aria-label="Thiết bị trước" @click="changeChartPage('temperature', -1)">‹</button>
                <span class="chart-page-label">{{ chartPageLabel('temperature') }}</span>
                <button class="chart-page-button" :disabled="!canChangeChartPage('temperature', 1)" aria-label="Thiết bị tiếp" @click="changeChartPage('temperature', 1)">›</button>
              </div>
            </div>
            <div class="chart-container sm">
              <canvas ref="tempChart"></canvas>
            </div>
          </div>
          <div class="card chart-card">
            <div class="card-header">
              <h3 class="card-title"><i class="bi bi-droplet-half mr-8 chart-icon-humidity"></i>Độ ẩm</h3>
              <div class="chart-card-actions">
                <span class="badge badge-info">{{ chartPageInfo.humidity?.total || 0 }} thiết bị</span>
                <button class="chart-page-button" :disabled="!canChangeChartPage('humidity', -1)" aria-label="Thiết bị trước" @click="changeChartPage('humidity', -1)">‹</button>
                <span class="chart-page-label">{{ chartPageLabel('humidity') }}</span>
                <button class="chart-page-button" :disabled="!canChangeChartPage('humidity', 1)" aria-label="Thiết bị tiếp" @click="changeChartPage('humidity', 1)">›</button>
              </div>
            </div>
            <div class="chart-container sm">
              <canvas ref="humidityChart"></canvas>
            </div>
          </div>
          <div class="card chart-card">
            <div class="card-header">
              <h3 class="card-title"><i class="bi bi-speedometer2 mr-8 chart-icon-pressure"></i>Áp suất</h3>
              <div class="chart-card-actions">
                <span class="badge badge-info">{{ chartPageInfo.pressure?.total || 0 }} thiết bị</span>
                <button class="chart-page-button" :disabled="!canChangeChartPage('pressure', -1)" aria-label="Thiết bị trước" @click="changeChartPage('pressure', -1)">‹</button>
                <span class="chart-page-label">{{ chartPageLabel('pressure') }}</span>
                <button class="chart-page-button" :disabled="!canChangeChartPage('pressure', 1)" aria-label="Thiết bị tiếp" @click="changeChartPage('pressure', 1)">›</button>
              </div>
            </div>
            <div class="chart-container sm">
              <canvas ref="pressureChart"></canvas>
            </div>
          </div>
        </div>

        <!-- Charts Row 2 -->
        <div class="grid grid-3">
          <div class="card chart-card">
            <div class="card-header">
              <h3 class="card-title"><i class="bi bi-wind mr-8 chart-icon-smoke"></i>Khói</h3>
              <div class="chart-card-actions">
                <span class="badge badge-info">{{ chartPageInfo.smoke?.total || 0 }} thiết bị</span>
                <button class="chart-page-button" :disabled="!canChangeChartPage('smoke', -1)" aria-label="Thiết bị trước" @click="changeChartPage('smoke', -1)">‹</button>
                <span class="chart-page-label">{{ chartPageLabel('smoke') }}</span>
                <button class="chart-page-button" :disabled="!canChangeChartPage('smoke', 1)" aria-label="Thiết bị tiếp" @click="changeChartPage('smoke', 1)">›</button>
              </div>
            </div>
            <div class="chart-container sm">
              <canvas ref="smokeChart"></canvas>
            </div>
          </div>
          <div class="card chart-card">
            <div class="card-header">
              <h3 class="card-title"><i class="bi bi-fire mr-8 chart-icon-gas"></i>Khí gas</h3>
              <div class="chart-card-actions">
                <span class="badge badge-info">{{ chartPageInfo.gas?.total || 0 }} thiết bị</span>
                <button class="chart-page-button" :disabled="!canChangeChartPage('gas', -1)" aria-label="Thiết bị trước" @click="changeChartPage('gas', -1)">‹</button>
                <span class="chart-page-label">{{ chartPageLabel('gas') }}</span>
                <button class="chart-page-button" :disabled="!canChangeChartPage('gas', 1)" aria-label="Thiết bị tiếp" @click="changeChartPage('gas', 1)">›</button>
              </div>
            </div>
            <div class="chart-container sm">
              <canvas ref="gasChart"></canvas>
            </div>
          </div>
          <div class="card chart-card">
            <div class="card-header">
              <h3 class="card-title"><i class="bi bi-sun mr-8 chart-icon-light"></i>Ánh sáng</h3>
              <div class="chart-card-actions">
                <span class="badge badge-info">{{ chartPageInfo.light?.total || 0 }} thiết bị</span>
                <button class="chart-page-button" :disabled="!canChangeChartPage('light', -1)" aria-label="Thiết bị trước" @click="changeChartPage('light', -1)">‹</button>
                <span class="chart-page-label">{{ chartPageLabel('light') }}</span>
                <button class="chart-page-button" :disabled="!canChangeChartPage('light', 1)" aria-label="Thiết bị tiếp" @click="changeChartPage('light', 1)">›</button>
              </div>
            </div>
            <div class="chart-container sm">
              <canvas ref="lightChart"></canvas>
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom Row: Device Table & Recent Alerts -->
      <div class="grid grid-2">
        <!-- Online Devices Table with Search & Filter -->
        <div class="card device-card">
          <div class="card-header">
            <h3 class="card-title"><i class="bi bi-hdd-network mr-8"></i>Thiết bị đang hoạt động</h3>
            <button class="btn btn-ghost btn-sm" @click="navigateToDevices">
              Xem tất cả <i class="bi bi-arrow-right"></i>
            </button>
          </div>
          
          <!-- Search & Filter Toolbar -->
          <div class="toolbar">
            <div class="search-box">
              <i class="bi bi-search"></i>
              <input 
                type="text" 
                v-model="deviceSearch" 
                placeholder="Tìm kiếm thiết bị..."
                class="search-input"
              >
            </div>
            <div class="filter-group">
              <select v-model="deviceTypeFilter" class="filter-select">
                <option value="">Tất cả loại</option>
                <option value="sensor">Cảm biến</option>
                <option value="actuator">Thiết bị điều khiển</option>
                <option value="gateway">Gateway</option>
              </select>
              <select v-model="deviceLocationFilter" class="filter-select">
                <option value="">Tất cả vị trí</option>
                <option v-for="loc in uniqueLocations" :key="loc" :value="loc">{{ loc }}</option>
              </select>
            </div>
          </div>
          
          <div class="table-container">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Mã thiết bị</th>
                  <th>Vị trí</th>
                  <th>Tín hiệu</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="filteredDevices.length === 0">
                  <td colspan="6" class="table-empty">Không có thiết bị phù hợp</td>
                </tr>
                <tr v-for="device in paginatedDevices" :key="device.id">
                  <td>
                    <div class="device-info">
                      <span class="device-code">{{ device.deviceCode }}</span>
                      <span class="device-name">{{ device.name || device.deviceCode }}</span>
                    </div>
                  </td>
                  <td>{{ device.location || 'Chưa cập nhật' }}</td>
                  <td>
                    <SignalBars :strength="device.signalStrength" :online="device.isOnline" />
                  </td>
                  <td>
                    <span class="badge" :class="device.isOnline ? 'badge-success' : 'badge-offline'">
                      {{ device.isOnline ? 'Trực tuyến' : 'Ngoại tuyến' }}
                    </span>
                  </td>
                  <td>
                    <div class="action-group">
                      <button class="action-btn view" @click="viewDevice(device)" title="Xem chi tiết">
                        <i class="bi bi-eye"></i>
                      </button>
                      <button class="action-btn edit" @click="editDevice(device)" title="Chỉnh sửa">
                        <i class="bi bi-pencil"></i>
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <!-- Device Pagination -->
          <div v-if="filteredDevices.length > devicePerPage" class="pagination-bar">
            <button 
              class="btn-page" 
              :disabled="devicePage === 1"
              @click="devicePage--"
            >
              <i class="bi bi-chevron-left"></i>
            </button>
            <span class="page-info">{{ devicePage }} / {{ deviceTotalPages }}</span>
            <button 
              class="btn-page" 
              :disabled="devicePage === deviceTotalPages"
              @click="devicePage++"
            >
              <i class="bi bi-chevron-right"></i>
            </button>
          </div>
        </div>

        <!-- Recent Alerts - Improved Design -->
        <div class="card alert-card">
          <div class="card-header">
            <h3 class="card-title"><i class="bi bi-bell mr-8"></i>Cảnh báo gần đây</h3>
            <button class="btn btn-ghost btn-sm" @click="navigateToHistory">
              Xem tất cả <i class="bi bi-arrow-right"></i>
            </button>
          </div>
          <div class="alert-list">
            <div v-if="paginatedAlerts.length === 0" class="empty-state">
              <i class="bi bi-check-circle"></i>
              <div>Không có cảnh báo nào</div>
            </div>
            <div 
              v-for="alert in paginatedAlerts" 
              :key="alert.id" 
              class="alert-item"
              :class="getAlertSeverityClass(alert.severity)"
              role="button"
              tabindex="0"
              @click="viewAlert(alert)"
              @keydown.enter="viewAlert(alert)"
              @keydown.space.prevent="viewAlert(alert)"
            >
              <div class="alert-icon">
                <i :class="getAlertIcon(alert.severity)"></i>
              </div>
              <div class="alert-content">
                <div class="alert-header">
                  <span class="alert-device">{{ alert.device?.name || alert.device?.deviceCode || alert.deviceName || alert.deviceCode || 'Unknown Device' }}</span>
                  <span class="alert-time">{{ formatAlertTime(alert.createdAt) }}</span>
                </div>
                <div class="alert-message">{{ formatAlertMessage(alert) }}</div>
                <div class="alert-meta">
                  <span class="alert-severity" :class="alert.severity">{{ getSeverityLabel(alert.severity) }}</span>
                  <span v-if="alert.sensorType" class="alert-sensor">{{ alert.sensorType }}: {{ alert.sensorValue }}</span>
                </div>
              </div>
              <div class="alert-action">
                <i class="bi bi-chevron-right"></i>
              </div>
            </div>
          </div>
          <!-- Alert Pagination -->
          <div v-if="dashboardAlerts.length > alertPerPage" class="pagination-bar alert-pagination">
            <button 
              class="btn-page" 
              :disabled="alertPage === 1"
              aria-label="Trang cảnh báo trước"
              @click="alertPage--"
            >
              <i class="bi bi-chevron-left"></i>
            </button>
            <span class="page-info" aria-live="polite">Trang {{ alertPage }} / {{ alertTotalPages }}</span>
            <button 
              class="btn-page" 
              :disabled="alertPage === alertTotalPages"
              aria-label="Trang cảnh báo tiếp"
              @click="alertPage++"
            >
              <i class="bi bi-chevron-right"></i>
            </button>
          </div>
        </div>
      </div>
    </div>
    
    <AlertDetailModal
      v-if="selectedAlert"
      :alert="selectedAlert"
      show-management-link
      @close="selectedAlert = null"
      @manage="openAlertManagement"
    />

    <DeviceDetailModal
      v-if="selectedDevice"
      :device="selectedDevice"
      show-management-link
      @close="selectedDevice = null"
      @manage="openDeviceManagement"
    />
  </Layout>
</template>

<script>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import Layout from '../components/Layout/Layout.vue';
import MetricCard from '../components/Dashboard/MetricCard.vue';
import SignalBars from '../components/Dashboard/SignalBars.vue';
import AlertCard from '../components/Dashboard/AlertCard.vue';
import DeviceDetailModal from '../components/Devices/DeviceDetailModal.vue';
import AlertDetailModal from '../components/History/AlertDetailModal.vue';
import devicesStore from '../stores/devices.js';
import alertsStore from '../stores/alerts.js';
import socketStore from '../stores/socket.js';
import Chart from 'chart.js/auto';

export default {
  name: 'DashboardView',
  components: {
    Layout,
    MetricCard,
    SignalBars,
    AlertCard,
    DeviceDetailModal,
    AlertDetailModal
  },
  setup() {
    const router = useRouter();
    const tempChart = ref(null);
    const humidityChart = ref(null);
    const pressureChart = ref(null);
    const smokeChart = ref(null);
    const gasChart = ref(null);
    const lightChart = ref(null);
    const isLoading = ref(false);

    // Device counts for charts
    const tempDeviceCount = ref('--');
    const humidityDeviceCount = ref('--');
    const pressureDeviceCount = ref('--');
    const smokeDeviceCount = ref('--');
    const gasDeviceCount = ref('--');
    const lightDeviceCount = ref('--');

    // Charts instances
    let tempChartInstance = null;
    let humidityChartInstance = null;
    let pressureChartInstance = null;
    let smokeChartInstance = null;
    let gasChartInstance = null;
    let lightChartInstance = null;
    
    // Chart filters
    const selectedDeviceForChart = ref('');
    const chartTimeRange = ref('15m');
    const chartRanges = {
      '1m': { hours: 1 / 60, bucketSeconds: 5, tickMs: 5 * 1000 },
      '15m': { hours: 0.25, bucketSeconds: 60, tickMs: 60 * 1000 },
      '1h': { hours: 1, bucketSeconds: 5 * 60, tickMs: 5 * 60 * 1000 },
      '6h': { hours: 6, bucketSeconds: 30 * 60, tickMs: 30 * 60 * 1000 },
      '12h': { hours: 12, bucketSeconds: 60 * 60, tickMs: 60 * 60 * 1000 },
      '24h': { hours: 24, bucketSeconds: 2 * 60 * 60, tickMs: 2 * 60 * 60 * 1000 }
    };
    const chartPages = ref({
      temperature: 0,
      humidity: 0,
      pressure: 0,
      smoke: 0,
      gas: 0,
      light: 0
    });
    const chartPageInfo = ref({});
    const devicesPerChartPage = 5;

    function chartPageLabel(sensorType) {
      const info = chartPageInfo.value[sensorType];
      return info?.total ? `${info.start}–${info.end}` : '0';
    }

    function canChangeChartPage(sensorType, direction) {
      const info = chartPageInfo.value[sensorType];
      if (!info) return false;
      const pageCount = Math.ceil(info.total / devicesPerChartPage);
      return chartPages.value[sensorType] + direction >= 0
        && chartPages.value[sensorType] + direction < pageCount;
    }

    function changeChartPage(sensorType, direction) {
      if (!canChangeChartPage(sensorType, direction)) return;
      chartPages.value[sensorType] += direction;
      loadCharts();
    }
    
    // Device table filters
    const deviceSearch = ref('');
    const deviceTypeFilter = ref('');
    const deviceLocationFilter = ref('');
    const selectedAlert = ref(null);
    const selectedDevice = ref(null);
    
    // Pagination for devices and alerts
    const devicePage = ref(1);
    const devicePerPage = ref(5);
    const alertPage = ref(1);
    const alertPerPage = ref(5);
    
    // Computed data
    const deviceCount = computed(() => devicesStore.deviceCount.value);
    const onlineCount = computed(() => devicesStore.onlineCount.value);
    const offlineCount = computed(() => devicesStore.offlineCount.value);
    const onlineDevices = computed(() => devicesStore.onlineDevices.value);
    const dashboardAlerts = computed(() => alertsStore.allAlerts.value);
    const alertCount = computed(() => alertsStore.alertSummary.value.todayTotal);
    
    // Get unique locations for filter
    const uniqueLocations = computed(() => {
      const locations = new Set();
      devicesStore.allDevices.value?.forEach(d => {
        if (d.location) locations.add(d.location);
      });
      return Array.from(locations).sort();
    });
    
    // Filtered devices
    const filteredDevices = computed(() => {
      let devices = devicesStore.allDevices.value || [];
      
      // Search filter
      if (deviceSearch.value) {
        const search = deviceSearch.value.toLowerCase();
        devices = devices.filter(d => 
          (d.deviceCode?.toLowerCase().includes(search)) ||
          (d.name?.toLowerCase().includes(search)) ||
          (d.location?.toLowerCase().includes(search))
        );
      }
      
      // Type filter
      if (deviceTypeFilter.value) {
        devices = devices.filter(d => d.type === deviceTypeFilter.value);
      }
      
      // Location filter
      if (deviceLocationFilter.value) {
        devices = devices.filter(d => d.location === deviceLocationFilter.value);
      }
      
      return devices;
    });
    
    // Paginated devices
    const paginatedDevices = computed(() => {
      const start = (devicePage.value - 1) * devicePerPage.value;
      return filteredDevices.value.slice(start, start + devicePerPage.value);
    });
    
    const deviceTotalPages = computed(() => 
      Math.ceil(filteredDevices.value.length / devicePerPage.value)
    );
    
    // Paginated alerts
    const paginatedAlerts = computed(() => {
      const start = (alertPage.value - 1) * alertPerPage.value;
      return dashboardAlerts.value.slice(start, start + alertPerPage.value);
    });
    
    const alertTotalPages = computed(() => 
      Math.ceil(dashboardAlerts.value.length / alertPerPage.value)
    );

    watch(alertTotalPages, (totalPages) => {
      if (alertPage.value > totalPages) {
        alertPage.value = Math.max(totalPages, 1);
      }
    });
    
    // Get selected device name for charts
    const getSelectedDeviceName = computed(() => {
      if (!selectedDeviceForChart.value) return '';
      const device = onlineDevices.value.find(d => d.id === selectedDeviceForChart.value);
      return device ? device.deviceCode : '';
    });
    
    const activeStatus = computed(() => {
      if (deviceCount.value === 0) return '0%';
      return `${Math.round((onlineCount.value / deviceCount.value) * 100)}%`;
    });
    
    const activeProgress = computed(() => {
      if (deviceCount.value === 0) return 0;
      return (onlineCount.value / deviceCount.value) * 100;
    });
    
    const deviceChange = computed(() => ({
      value: deviceCount.value,
      subtitle: `${deviceCount.value} thiết bị trong hệ thống`
    }));
    
    const onlineChange = computed(() => ({
      value: onlineCount.value,
      subtitle: `${onlineCount.value} online, ${offlineCount.value} offline`
    }));
    
    const alertChange = computed(() => ({
      value: alertCount.value,
      text: 'cảnh báo phát sinh hôm nay',
      positive: false
    }));
    
    // Methods
    async function refreshData() {
      isLoading.value = true;
      try {
        await Promise.all([
          devicesStore.fetchDevices(),
          alertsStore.fetchAlerts(),
          loadCharts()
        ]);
      } finally {
        isLoading.value = false;
      }
    }
    
    function navigateToDevices() {
      router.push('/devices');
    }
    
    function navigateToHistory() {
      router.push('/history');
    }
    
    function viewDevice(device) {
      selectedDevice.value = device;
    }

    function openDeviceManagement(device) {
      selectedDevice.value = null;
      router.push({ path: '/devices', query: { editId: device.id } });
    }
    
    function viewAlert(alert) {
      selectedAlert.value = alert;
    }

    function openAlertManagement(alert) {
      selectedAlert.value = null;
      router.push({ path: '/history', query: { id: alert.id } });
    }
    
    // Device management
    function editDevice(device) {
      router.push({ path: '/devices', query: { editId: device.id } });
    }
    
    // Device type helpers
    function getDeviceTypeClass(type) {
      const classes = {
        'sensor': 'type-sensor',
        'actuator': 'type-actuator',
        'gateway': 'type-gateway'
      };
      return classes[type] || 'type-default';
    }
    
    function getDeviceTypeLabel(type) {
      const labels = {
        'sensor': 'Cảm biến',
        'actuator': 'Điều khiển',
        'gateway': 'Gateway'
      };
      return labels[type] || type || 'Không xác định';
    }
    
    // Alert helpers
    function getAlertSeverityClass(severity) {
      return `alert-${severity || 'info'}`;
    }
    
    function getAlertIcon(severity) {
      const icons = {
        'critical': 'bi bi-exclamation-octagon-fill',
        'warning': 'bi bi-exclamation-triangle-fill',
        'info': 'bi bi-info-circle-fill'
      };
      return icons[severity] || 'bi bi-bell-fill';
    }
    
    function getSeverityLabel(severity) {
      const labels = {
        'critical': 'Nghiêm trọng',
        'warning': 'Cảnh báo',
        'info': 'Thông tin'
      };
      return labels[severity] || severity;
    }
    
    function formatAlertTime(date) {
      if (!date) return '';
      const d = new Date(date);
      const now = new Date();
      const diff = now - d;
      
      const minutes = Math.floor(diff / 60000);
      const hours = Math.floor(diff / 3600000);
      
      if (minutes < 1) return 'Vừa xong';
      if (minutes < 60) return `${minutes} phút trước`;
      if (hours < 24) return `${hours} giờ trước`;
      
      return d.toLocaleDateString('vi-VN', { 
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    }
    
    function formatAlertMessage(alert) {
      if (alert.message) return alert.message;
      if (alert.alertType === 'threshold') {
        return `${alert.sensorType || 'Cảm biến'} vượt ngưỡng: ${alert.sensorValue} ${alert.unit || ''}`;
      }
      return 'Cảnh báo hệ thống';
    }
    
    // Fetch sensor data for charts - grouped by device
    async function fetchSensorDataByDevice(dataType, timeRange = '24h') {
      try {
        const token = localStorage.getItem('token') || sessionStorage.getItem('token');
        
        const range = chartRanges[timeRange] || chartRanges['24h'];
        const points = Math.ceil(range.hours * 60 * 60 / range.bucketSeconds);
        
        // Fetch data with device grouping
        const deviceIdParam = selectedDeviceForChart.value ? `&deviceId=${selectedDeviceForChart.value}` : '';
        const response = await fetch(`/api/sensor-data?dataType=${dataType}&hours=${range.hours}&points=${points}${deviceIdParam}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) {
          throw new Error(`Không tải được dữ liệu ${dataType} (HTTP ${response.status})`);
        }

        const result = await response.json();
        if (!result.success) {
          throw new Error(result.message || `Không tải được dữ liệu ${dataType}`);
        }
        
        const dataByDevice = {};
        const devices = [];
        let unit = '';

        (result.data || []).forEach(item => {
          const deviceId = String(item.deviceId || '');
          const deviceObj = (devicesStore.allDevices.value || []).find(d => String(d.id) === deviceId);
          if (!deviceObj) return;

          const configuredUnit = deviceObj.components?.sensors?.[dataType]?.unit;
          if (['smoke', 'gas'].includes(dataType) && configuredUnit && item.unit && item.unit !== configuredUnit) return;

          if (!unit) {
            unit = configuredUnit || item.unit || '';
          }

          if (!dataByDevice[deviceId]) {
            dataByDevice[deviceId] = [];
            devices.push({ 
              id: deviceObj.id,
              name: deviceObj.name,
              code: deviceObj.deviceCode
            });
          }
          dataByDevice[deviceId].push(item);
        });
        
        // Sort data by timestamp for each device
        Object.keys(dataByDevice).forEach(deviceId => {
          dataByDevice[deviceId].sort((a, b) => new Date(a.receivedAt) - new Date(b.receivedAt));
        });
        devices.sort((left, right) => left.code.localeCompare(right.code, 'vi'));
        
        // Return real data from API only (no mock data)
        return { devices, dataByDevice, unit };
      } catch (error) {
        console.error(`Error fetching ${dataType} data:`, error);
        return { devices: [], dataByDevice: {}, unit: '' };
      }
    }

    // Color palette for device lines
    const deviceColors = [
      '#e74c3c', '#3498db', '#2ecc71', '#f39c12', '#9b59b6',
      '#1abc9c', '#e67e22', '#34495e', '#16a085', '#c0392b'
    ];

    const sensorChangeThresholds = {
      temperature: 5, humidity: 10, pressure: 5, light: 100,
      smoke: 10, gas: 10, co: 5, co2: 50, voltage: 10,
      current: 1, power: 100, motion: 1, soil_moisture: 10,
      uv_index: 2, water_level: 10
    };

    // Gas và khói có thể tăng vọt rồi giảm ngay trong vài giây nên biểu đồ live
    // phải giữ lại ĐỈNH của mỗi micro-bucket; nếu lấy trung bình thì xung ngắn
    // sẽ bị các mẫu nền (thấp) làm triệt tiêu và mất sự kiện.
    const PEAK_PRESERVING_SENSORS = new Set(['gas', 'smoke']);
    function isPeakPreservingSensor(dataType) {
      return PEAK_PRESERVING_SENSORS.has(dataType);
    }

    function addLiveSample(cluster, sample) {
      cluster.sum += sample.value * sample.count;
      cluster.timeSum += sample.timestamp * sample.count;
      cluster.count += sample.count;
    }

    function liveClusterMean(cluster) {
      return cluster.sum / cluster.count;
    }

    function commitLiveMicroBucket(stats, sample, threshold) {
      let current = stats.clusters[stats.clusters.length - 1];
      if (!current) {
        current = { sum: 0, timeSum: 0, count: 0 };
        addLiveSample(current, sample);
        stats.clusters.push(current);
        return;
      }

      if (stats.pending.length) {
        const pendingCount = stats.pending.reduce((sum, item) => sum + item.count, 0);
        const pendingMean = stats.pending.reduce((sum, item) => sum + item.value * item.count, 0) / pendingCount;
        if (Math.abs(sample.value - pendingMean) <= threshold) {
          stats.pending.push(sample);
          if (stats.pending.length >= 2) {
            const confirmed = { sum: 0, timeSum: 0, count: 0 };
            stats.pending.forEach((item) => addLiveSample(confirmed, item));
            stats.pending = [];
            if (stats.clusters.length < 2) {
              stats.clusters.push(confirmed);
            } else {
              const nearest = stats.clusters.reduce((best, cluster) =>
                Math.abs(liveClusterMean(cluster) - liveClusterMean(confirmed)) <
                  Math.abs(liveClusterMean(best) - liveClusterMean(confirmed)) ? cluster : best
              );
              nearest.sum += confirmed.sum;
              nearest.timeSum += confirmed.timeSum;
              nearest.count += confirmed.count;
            }
          }
          return;
        }

        if (Math.abs(sample.value - liveClusterMean(current)) <= threshold) {
          stats.pending = [];
          addLiveSample(current, sample);
          return;
        }
        stats.pending = [sample];
        return;
      }

      if (Math.abs(sample.value - liveClusterMean(current)) <= threshold) {
        addLiveSample(current, sample);
      } else {
        stats.pending.push(sample);
      }
    }

    function finalizeLiveMicroBucket(stats, threshold) {
      if (!stats?.openMicro) return;
      if (isPeakPreservingSensor(stats.dataType)) {
        const peak = Number(stats.openMicro.maxValue) || 0;
        const timestamp = Number.isFinite(stats.openMicro.maxTimestamp)
          ? stats.openMicro.maxTimestamp
          : Number(stats.openMicro.timeSum) / Math.max(stats.openMicro.count, 1);
        stats.clusters.push({
          sum: peak,
          timeSum: timestamp,
          count: 1,
          max: peak,
          maxTimestamp: timestamp
        });
        stats.openMicro = null;
        return;
      }
      const { sum, count, timeSum } = stats.openMicro;
      commitLiveMicroBucket(stats, {
        value: sum / count,
        timestamp: timeSum / count,
        count
      }, threshold);
      stats.openMicro = null;
    }

    function finalizeLiveBucket(stats, threshold) {
      finalizeLiveMicroBucket(stats, threshold);
      stats.pending = [];
    }

    function syncLiveBucket(dataset, bucketId, stats, earliest, chart) {
      if (isPeakPreservingSensor(stats.dataType)) {
        const open = stats.openMicro?.maxValue !== undefined
          ? stats.openMicro
          : null;
        const peak = Math.max(
          0,
          ...stats.clusters.map((cluster) => Number.isFinite(cluster.max) ? cluster.max : 0),
          open?.maxValue || 0
        );
        const peakTime = open?.maxValue === peak
          ? open.maxTimestamp
          : stats.clusters.find((cluster) => cluster.max === peak)?.maxTimestamp;
        const timestamp = Number.isFinite(peakTime) ? peakTime : Date.now();
        dataset.data = dataset.data.filter(point => point.bucketId !== bucketId);
        dataset.data.push({
          x: timestamp,
          y: peak,
          bucketId,
          clusterIndex: 0,
          sampleCount: open?.count || 1
        });
        dataset.data = dataset.data
          .filter((point) => point.x >= earliest)
          .sort((left, right) => left.x - right.x)
          .slice(-600);
        chart.options.scales.x.min = earliest;
        chart.options.scales.x.max = Date.now();
        return;
      }

      const clusters = stats.clusters.map((cluster) => ({ ...cluster }));
      const open = stats.openMicro;
      if (open?.count) {
        const sample = {
          value: open.sum / open.count,
          timestamp: open.timeSum / open.count,
          count: open.count
        };
        const current = clusters[clusters.length - 1];
        const threshold = stats.threshold;
        if (!current || Math.abs(sample.value - liveClusterMean(current)) <= threshold) {
          if (current) addLiveSample(current, sample);
          else clusters.push({ sum: sample.value * sample.count, timeSum: sample.timestamp * sample.count, count: sample.count });
        } else if (stats.pending.length) {
          const pendingCount = stats.pending.reduce((sum, item) => sum + item.count, 0);
          const pendingMean = stats.pending.reduce((sum, item) => sum + item.value * item.count, 0) / pendingCount;
          if (Math.abs(sample.value - pendingMean) <= threshold) {
            const candidate = { sum: 0, timeSum: 0, count: 0 };
            stats.pending.forEach((item) => addLiveSample(candidate, item));
            addLiveSample(candidate, sample);
            if (clusters.length < 2) clusters.push(candidate);
          }
        }
      }

      const visibleClusters = clusters.slice(0, 2);
      dataset.data = dataset.data.filter(point =>
        point.bucketId !== bucketId || point.clusterIndex < visibleClusters.length
      );
      visibleClusters.forEach((cluster, clusterIndex) => {
        if (!cluster.count) return;
        const point = {
          x: cluster.timeSum / cluster.count,
          y: cluster.sum / cluster.count,
          bucketId,
          clusterIndex,
          sampleCount: cluster.count
        };
        const pointIndex = dataset.data.findIndex(existing =>
          existing.bucketId === bucketId && existing.clusterIndex === clusterIndex
        );
        if (pointIndex < 0) dataset.data.push(point);
        else dataset.data[pointIndex] = point;
      });

      dataset.data = dataset.data
        .filter((point) => point.x >= earliest)
        .sort((left, right) => left.x - right.x)
        .slice(-600);
      chart.options.scales.x.min = earliest;
      chart.options.scales.x.max = Date.now();
    }

    function updateLiveBucketChart(chart, dataset, dataType, receivedAt, sensorValue, earliest, bucketMs) {
      const bucketId = Math.floor(receivedAt / bucketMs);
      const microBucketId = Math.floor(receivedAt / 10_000);
      const threshold = bucketMs <= 60_000
        ? Number.POSITIVE_INFINITY
        : sensorChangeThresholds[dataType] || 5;
      const previousBucketId = dataset.lastLiveBucketId;
      if (previousBucketId !== undefined && previousBucketId !== bucketId) {
        const previousStats = dataset.liveBucketStats.get(previousBucketId);
        if (previousStats) {
          finalizeLiveBucket(previousStats, threshold);
          syncLiveBucket(dataset, previousBucketId, previousStats, earliest, chart);
        }
      }

      const stats = dataset.liveBucketStats.get(bucketId) || {
        clusters: [],
        pending: [],
        openMicro: null,
        threshold,
        dataType
      };
      if (isPeakPreservingSensor(dataType)) {
        if (stats.openMicro && stats.openMicro.id !== microBucketId) {
          finalizeLiveMicroBucket(stats, threshold);
        }
        if (!stats.openMicro) {
          stats.openMicro = {
            id: microBucketId,
            sum: 0,
            count: 0,
            timeSum: 0,
            maxValue: 0,
            maxTimestamp: receivedAt
          };
        }
        const positiveValue = Number(sensorValue) || 0;
        if (positiveValue > stats.openMicro.maxValue) {
          stats.openMicro.maxValue = positiveValue;
          stats.openMicro.maxTimestamp = receivedAt;
        }
        stats.openMicro.count += 1;
        stats.openMicro.timeSum += receivedAt;
        stats.openMicro.sum += positiveValue;
        stats.dataType = dataType;
        dataset.liveBucketStats.set(bucketId, stats);
        dataset.lastLiveBucketId = bucketId;
        syncLiveBucket(dataset, bucketId, stats, earliest, chart);
        chart.update('none');
        return;
      }
      if (stats.openMicro && stats.openMicro.id !== microBucketId) {
        finalizeLiveMicroBucket(stats, threshold);
      }
      if (!stats.openMicro) {
        stats.openMicro = { id: microBucketId, sum: 0, count: 0, timeSum: 0 };
      }
      stats.openMicro.sum += sensorValue;
      stats.openMicro.count += 1;
      stats.openMicro.timeSum += receivedAt;
      stats.threshold = threshold;
      dataset.liveBucketStats.set(bucketId, stats);
      dataset.lastLiveBucketId = bucketId;
      syncLiveBucket(dataset, bucketId, stats, earliest, chart);
      chart.update('none');
    }

    // Initialize device datasets against the timestamp-based x-axis.
    function initMultiDeviceChart(canvasRef, devices, dataByDevice, label, unit) {
      if (!canvasRef.value) return null;
      
      const ctx = canvasRef.value.getContext('2d');
      
      // Create datasets for each device
      const datasets = devices.map((device, index) => {
        const deviceData = dataByDevice[device.id] || [];
        const color = deviceColors[index % deviceColors.length];
        const data = deviceData
          .map(record => ({
            x: new Date(record.receivedAt).getTime(),
            y: Number(record.dataValue),
            bucketId: Number(record.bucketId),
            clusterIndex: Number(record.clusterIndex),
            sampleCount: Number(record.sampleCount) || 1
          }))
          .filter(point => Number.isFinite(point.x) && Number.isFinite(point.y));

        const liveBucketStats = new Map();
        data.forEach((point) => {
          if (!Number.isFinite(point.bucketId)) return;
          const stats = liveBucketStats.get(point.bucketId) || { clusters: [], pending: [], openMicro: null };
          stats.clusters[point.clusterIndex] = {
            sum: point.y * point.sampleCount,
            timeSum: point.x * point.sampleCount,
            count: point.sampleCount
          };
          liveBucketStats.set(point.bucketId, stats);
        });
        
        return {
          label: device.code || device.name,
          deviceId: device.id,
          data,
          borderColor: color,
          backgroundColor: color + '20',
          borderWidth: 1.5,
          fill: false,
          tension: 0,
          pointRadius: 4,
          pointHoverRadius: 8,
          pointBackgroundColor: color,
          pointBorderColor: '#fff',
          pointBorderWidth: 2,
          liveBucketStats,
          spanGaps: true
        };
      });
      
      return new Chart(ctx, {
        type: 'line',
        data: {
          datasets
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          parsing: false,
          interaction: {
            mode: 'nearest',
            intersect: false
          },
          plugins: {
            title: {
              display: false
            },
            legend: {
              display: true,
              position: 'bottom',
              labels: {
                usePointStyle: true,
                pointStyle: 'rectRot',
                padding: 8,
                font: {
                  size: 9,
                  weight: '600',
                  family: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
                },
                boxWidth: 12,
                boxHeight: 12,
                generateLabels: (chart) => {
                  const data = chart.data;
                  if (data.datasets.length) {
                    return data.datasets.map((dataset, i) => ({
                      text: dataset.label,
                      fillStyle: dataset.borderColor,
                      strokeStyle: dataset.borderColor,
                      lineWidth: 2,
                      hidden: !chart.isDatasetVisible(i),
                      index: i,
                      datasetIndex: i
                    }));
                  }

                  return [];
                }
              },
              onClick: (e, legendItem, legend) => {
                const dataset = legend.chart.data.datasets[legendItem.datasetIndex];
                if (dataset?.deviceId) {
                  router.push({ name: 'device-monitor', params: { id: dataset.deviceId } });
                }
              },
              onHover: (event) => {
                if (event.native?.target) event.native.target.style.cursor = 'pointer';
              },
              onLeave: (event) => {
                if (event.native?.target) event.native.target.style.cursor = 'default';
              }
            },
            tooltip: {
              position: 'nearest',
              xAlign: 'center',
              yAlign: 'bottom',
              caretPadding: 8,
              backgroundColor: 'rgba(0, 0, 0, 0.8)',
              titleColor: '#fff',
              bodyColor: '#fff',
              titleFont: {
                size: 13,
                weight: '600'
              },
              bodyFont: {
                size: 13
              },
              padding: 12,
              cornerRadius: 8,
              displayColors: true,
              boxPadding: 6,
              usePointStyle: true,
              callbacks: {
                title: (context) => {
                  const date = new Date(context[0].raw.x);
                  return date.toLocaleString('vi-VN', {
                    hour: '2-digit', 
                    minute: '2-digit',
                    day: '2-digit',
                    month: '2-digit'
                  });
                },
                label: (context) => {
                  const value = context.parsed.y;
                  const deviceCode = context.dataset.label || 'Thiết bị';
                  const shortCode = deviceCode.length > 18
                    ? `${deviceCode.slice(0, 15)}…`
                    : deviceCode;
                  return [
                    shortCode,
                    value === null ? 'Giá trị: —' : `Giá trị: ${Number(value).toFixed(2)} ${unit}`
                  ];
                }
              }
            }
          },
          scales: {
            x: {
              type: 'linear',
              min: Date.now() - chartRanges[chartTimeRange.value].hours * 60 * 60 * 1000,
              max: Date.now(),
              grid: {
                display: false
              },
              ticks: {
                stepSize: chartRanges[chartTimeRange.value].tickMs,
                autoSkip: false,
                minRotation: 45,
                maxRotation: 60,
                font: { size: 8 },
                callback: (value) => {
                  const date = new Date(value);
                  if (chartRanges[chartTimeRange.value].hours < 1 / 24) {
                    return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                  }
                  return chartRanges[chartTimeRange.value].hours < 24
                    ? date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
                    : date.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit' });
                }
              }
            },
            y: {
              grid: {
                color: '#f0f0f0'
              },
              ticks: {
                font: {
                  size: 10
                },
                callback: function(value) {
                  return `${Number(value).toFixed(2)} ${unit}`;
                }
              },
              title: {
                display: true,
                text: unit,
                font: {
                  size: 10
                }
              }
            }
          }
        }
      });
    }

    function initializeEmptyCharts() {
      if (tempChartInstance) { tempChartInstance.destroy(); tempChartInstance = null; }
      if (humidityChartInstance) { humidityChartInstance.destroy(); humidityChartInstance = null; }
      if (pressureChartInstance) { pressureChartInstance.destroy(); pressureChartInstance = null; }
      if (smokeChartInstance) { smokeChartInstance.destroy(); smokeChartInstance = null; }
      if (gasChartInstance) { gasChartInstance.destroy(); gasChartInstance = null; }
      if (lightChartInstance) { lightChartInstance.destroy(); lightChartInstance = null; }

      const emptyCharts = [
        { key: 'temperature', ref: tempChart, label: 'Nhiệt độ', unit: '°C' },
        { key: 'humidity', ref: humidityChart, label: 'Độ ẩm', unit: '%' },
        { key: 'pressure', ref: pressureChart, label: 'Áp suất', unit: 'hPa' },
        { key: 'smoke', ref: smokeChart, label: 'Khói', unit: 'ppm' },
        { key: 'gas', ref: gasChart, label: 'Gas', unit: 'ppm' },
        { key: 'light', ref: lightChart, label: 'Ánh sáng', unit: 'lux' }
      ];

      for (const sensor of emptyCharts) {
        const chart = initMultiDeviceChart(sensor.ref, [], {}, sensor.label, sensor.unit);
        if (sensor.key === 'temperature') tempChartInstance = chart;
        else if (sensor.key === 'humidity') humidityChartInstance = chart;
        else if (sensor.key === 'pressure') pressureChartInstance = chart;
        else if (sensor.key === 'smoke') smokeChartInstance = chart;
        else if (sensor.key === 'gas') gasChartInstance = chart;
        else if (sensor.key === 'light') lightChartInstance = chart;
      }
    }

    // Load all chart data with multi-device support
    async function loadCharts() {
      initializeEmptyCharts();

      const sensorTypes = [
        { key: 'temperature', ref: tempChart, instance: 'tempChartInstance', count: tempDeviceCount, label: 'Nhiệt độ', unit: '°C' },
        { key: 'humidity', ref: humidityChart, instance: 'humidityChartInstance', count: humidityDeviceCount, label: 'Độ ẩm', unit: '%' },
        { key: 'pressure', ref: pressureChart, instance: 'pressureChartInstance', count: pressureDeviceCount, label: 'Áp suất', unit: 'hPa' },
        { key: 'smoke', ref: smokeChart, instance: 'smokeChartInstance', count: smokeDeviceCount, label: 'Khói', unit: 'ppm' },
        { key: 'gas', ref: gasChart, instance: 'gasChartInstance', count: gasDeviceCount, label: 'Gas', unit: 'ppm' },
        { key: 'light', ref: lightChart, instance: 'lightChartInstance', count: lightDeviceCount, label: 'Ánh sáng', unit: 'lux' }
      ];

      for (const sensor of sensorTypes) {
        const { devices, dataByDevice, unit } = await fetchSensorDataByDevice(sensor.key, chartTimeRange.value);
        sensor.count.value = devices.length > 0 ? `${devices.length} thiết bị` : '0';
        const pageCount = Math.ceil(devices.length / devicesPerChartPage);
        const page = Math.min(chartPages.value[sensor.key], Math.max(0, pageCount - 1));
        chartPages.value[sensor.key] = page;
        const start = page * devicesPerChartPage;
        chartPageInfo.value[sensor.key] = {
          total: devices.length,
          start: devices.length ? start + 1 : 0,
          end: Math.min(start + devicesPerChartPage, devices.length)
        };
        const visibleDevices = devices.slice(start, start + devicesPerChartPage);
        
        if (visibleDevices.length > 0) {
          const currentChart = sensor.instance === 'tempChartInstance' ? tempChartInstance
            : sensor.instance === 'humidityChartInstance' ? humidityChartInstance
              : sensor.instance === 'pressureChartInstance' ? pressureChartInstance
                : sensor.instance === 'smokeChartInstance' ? smokeChartInstance
                  : sensor.instance === 'gasChartInstance' ? gasChartInstance
                    : lightChartInstance;
          currentChart?.destroy();
          const chart = initMultiDeviceChart(sensor.ref, visibleDevices, dataByDevice, sensor.label, unit || sensor.unit);
          if (chart) {
            if (sensor.instance === 'tempChartInstance') tempChartInstance = chart;
            else if (sensor.instance === 'humidityChartInstance') humidityChartInstance = chart;
            else if (sensor.instance === 'pressureChartInstance') pressureChartInstance = chart;
            else if (sensor.instance === 'smokeChartInstance') smokeChartInstance = chart;
            else if (sensor.instance === 'gasChartInstance') gasChartInstance = chart;
            else if (sensor.instance === 'lightChartInstance') lightChartInstance = chart;
          }
        }
      }
    }

    // Socket event handlers
    function handleTelemetry(data) {
      // Backend emits: { sensors: [SensorRecord, ...], device: {...} }
      // Mỗi SensorRecord có: dataType, dataValue, deviceId, ...
      const chartMap = {
        temperature: tempChartInstance,
        humidity: humidityChartInstance,
        pressure: pressureChartInstance,
        smoke: smokeChartInstance,
        gas: gasChartInstance,
        light: lightChartInstance
      };

      const sensors = data.sensors || [];
      const deviceInfo = data.device || {};

      for (const sensor of sensors) {
        const sType = sensor.dataType;
        const chart = chartMap[sType];
        if (!chart || sensor.dataValue === undefined || sensor.dataValue === null) continue;

        // Find or create dataset for this device
        const deviceId = (sensor.deviceId || deviceInfo.id || deviceInfo.deviceCode || 'unknown').toString();

        // Get device name with location for better identification
        const deviceFromStore = (devicesStore.allDevices.value || []).find(d =>
          d.id?.toString() === deviceId ||
          d.deviceCode === deviceId ||
          d.deviceCode?.toString() === deviceId
        );
        
        // If the user does not have permission for this device, skip it
        if (!deviceFromStore) {
          continue;
        }
        
        const deviceCode = deviceFromStore?.deviceCode || deviceInfo.deviceCode || `Thiết bị ${deviceId}`;
        
        // If device filter is active and this is not the selected device, skip
        if (selectedDeviceForChart.value && selectedDeviceForChart.value != deviceId) {
          continue;
        }
        
        // Find dataset by checking both code and full label
        let datasetIndex = chart.data.datasets.findIndex(ds => String(ds.deviceId) === deviceId);
        
        // If dataset not found, create new one
        if (datasetIndex === -1) {
          if (chart.data.datasets.length >= devicesPerChartPage) continue;
          const colorIndex = chart.data.datasets.length % deviceColors.length;
          const newDataset = {
            label: deviceCode,
            deviceId: deviceFromStore.id,
            data: [],
            borderColor: deviceColors[colorIndex],
            backgroundColor: deviceColors[colorIndex] + '20',
            borderWidth: 1.5,
            fill: false,
            tension: 0,
            pointRadius: 4,
            pointHoverRadius: 8,
            pointBackgroundColor: deviceColors[colorIndex],
            pointBorderColor: '#fff',
            pointBorderWidth: 2,
            liveBucketStats: new Map(),
            spanGaps: true
          };
          chart.data.datasets.push(newDataset);
          datasetIndex = chart.data.datasets.length - 1;
        }
        
        const receivedAt = new Date(sensor.receivedAt || Date.now()).getTime();
        const sensorValue = Number(sensor.dataValue);
        if (!Number.isFinite(receivedAt) || !Number.isFinite(sensorValue)) continue;

        const dataset = chart.data.datasets[datasetIndex];
        const range = chartRanges[chartTimeRange.value] || chartRanges['1h'];
        const earliest = Date.now() - range.hours * 60 * 60 * 1000;
        updateLiveBucketChart(
          chart,
          dataset,
          sType,
          receivedAt,
          sensorValue,
          earliest,
          range.bucketSeconds * 1000
        );

        for (const bucketId of dataset.liveBucketStats.keys()) {
          if (bucketId * range.bucketSeconds * 1000 < earliest) {
            dataset.liveBucketStats.delete(bucketId);
          }
        }
      }
    }
    
    function handleDeviceStatus(data) {
      devicesStore.updateDeviceStatus(data.id || data.deviceId, data);
    }
    
    function handleNewAlert(alert) {
      const deviceId = (alert.deviceId || alert.device?.id)?.toString();
      const deviceCode = alert.device?.deviceCode;
      
      const hasPermission = (devicesStore.allDevices.value || []).some(d => 
        d.id?.toString() === deviceId || 
        (deviceCode && d.deviceCode === deviceCode)
      );
      
      if (hasPermission) {
        alertsStore.addAlert(alert);
        alertsStore.fetchAlertSummary().catch((error) => {
          console.error('[Dashboard] Không tải được số liệu cảnh báo:', error.message);
        });
      }
    }

    function handleAlertUpdate(alert) {
      alertsStore.updateAlert(alert);
      alertsStore.fetchAlertSummary().catch((error) => {
        console.error('[Dashboard] Không tải được số liệu cảnh báo:', error.message);
      });
    }
    
    // Lifecycle
    const socketUnsubscribes = [];
    
    // Watch for chart filter changes
    watch([selectedDeviceForChart, chartTimeRange], () => {
      Object.keys(chartPages.value).forEach(key => { chartPages.value[key] = 0; });
      loadCharts();
    });
    
    onMounted(async () => {
      try {
        isLoading.value = true;
        // Load devices first to ensure device names are available for charts
        await devicesStore.fetchDevices();
        initializeEmptyCharts();
        socketUnsubscribes.push(socketStore.on('telemetry:update', handleTelemetry));
        socketUnsubscribes.push(socketStore.on('device:status', handleDeviceStatus));
        socketUnsubscribes.push(socketStore.on('alert:new', handleNewAlert));
        socketUnsubscribes.push(socketStore.on('alert:update', handleAlertUpdate));
        socketStore.initializeSocket();
        await Promise.all([
          alertsStore.fetchAlerts(),
          loadCharts()
        ]);
      } finally {
        isLoading.value = false;
      }
    });
    
    onUnmounted(() => {
      // Cleanup socket subscriptions
      socketUnsubscribes.forEach(unsub => unsub?.());
      socketUnsubscribes.length = 0;

      // Cleanup chart instances
      if (tempChartInstance) {
        tempChartInstance.destroy?.();
        tempChartInstance = null;
      }
      if (humidityChartInstance) {
        humidityChartInstance.destroy?.();
        humidityChartInstance = null;
      }
      if (pressureChartInstance) {
        pressureChartInstance.destroy?.();
        pressureChartInstance = null;
      }
      if (smokeChartInstance) {
        smokeChartInstance.destroy?.();
        smokeChartInstance = null;
      }
      if (gasChartInstance) {
        gasChartInstance.destroy?.();
        gasChartInstance = null;
      }
      if (lightChartInstance) {
        lightChartInstance.destroy?.();
        lightChartInstance = null;
      }
    });
    
    return {
      // Charts
      tempChart,
      humidityChart,
      pressureChart,
      smokeChart,
      gasChart,
      lightChart,
      tempDeviceCount,
      humidityDeviceCount,
      pressureDeviceCount,
      smokeDeviceCount,
      gasDeviceCount,
      lightDeviceCount,
      // Filters
      selectedDeviceForChart,
      chartTimeRange,
      chartPageInfo,
      chartPageLabel,
      canChangeChartPage,
      changeChartPage,
      getSelectedDeviceName,
      deviceSearch,
      deviceTypeFilter,
      deviceLocationFilter,
      uniqueLocations,
      filteredDevices,
      // Pagination
      devicePage,
      devicePerPage,
      deviceTotalPages,
      paginatedDevices,
      alertPage,
      alertPerPage,
      alertTotalPages,
      paginatedAlerts,
      // Modals
      selectedAlert,
      selectedDevice,
      // Stats
      isLoading,
      deviceCount,
      onlineCount,
      onlineDevices,
      dashboardAlerts,
      alertCount,
      activeStatus,
      activeProgress,
      deviceChange,
      onlineChange,
      alertChange,
      // Navigation
      refreshData,
      navigateToDevices,
      navigateToHistory,
      viewDevice,
      openDeviceManagement,
      viewAlert,
      openAlertManagement,
      // Device management
      editDevice,
      getDeviceTypeClass,
      getDeviceTypeLabel,
      // Alert helpers
      getAlertSeverityClass,
      getAlertIcon,
      getSeverityLabel,
      formatAlertTime,
      formatAlertMessage
    };
  }
};
</script>

<style scoped>
.dashboard-page {
  width: 100%;
  max-width: 100%;
  min-width: 0;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 24px;
}

.section-actions {
  display: flex;
  gap: 12px;
}

.grid {
  display: grid;
  gap: 24px;
}

.grid-4 {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.grid-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.grid-3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.grid > *,
.chart-card,
.charts-section {
  min-width: 0;
}

.mb-24 {
  margin-bottom: 24px;
}

@media (max-width: 1200px) {
  .grid-4,
  .grid-3 {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 768px) {
  .grid-4,
  .grid-2 {
    grid-template-columns: 1fr;
  }
}


/* ==================== GLOBAL ADD CONTROL BUTTON ==================== */
.btn-secondary {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 15px 23px;
  background: linear-gradient(135deg, #007C9A 0%, #00A3C4 100%);
  color: white;
  border: none;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 4px 14px rgba(0, 124, 154, 0.3);
  white-space: nowrap;
}

.btn-secondary:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(0, 124, 154, 0.4);
  background: linear-gradient(135deg, #006880 0%, #0090ad 100%);
}

.btn-secondary:active {
  transform: translateY(0);
  box-shadow: 0 2px 8px rgba(0, 124, 154, 0.3);
}

.btn-add-control-global i {
  font-size: 16px;
}

.card {
  background: white;
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.card-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.mr-8 {
  margin-right: 8px;
}

.chart-container {
  height: 360px;
  position: relative;
}

.chart-container.sm {
  height: 320px;
}

@media (max-width: 768px) {
  .charts-section {
    padding: 14px;
  }

  .chart-container {
    height: 280px;
  }

  .chart-container.sm {
    height: 250px;
  }
}

/* Chart legend styling helper */
.chart-legend-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--bg-secondary);
  border-radius: 8px;
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 8px;
  margin-bottom: 8px;
}

.chart-legend-hint i {
  font-size: 14px;
}

/* Chart card with legend needs extra space */
.chart-card {
  position: relative;
}

.chart-card-actions {
  display: flex;
  align-items: center;
  gap: 5px;
}

.chart-page-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 23px;
  height: 23px;
  padding: 0;
  border: 1px solid var(--border-color);
  border-radius: 5px;
  background: #fff;
  color: var(--text-primary);
  font-size: 17px;
  line-height: 1;
  cursor: pointer;
}

.chart-page-button:disabled {
  color: #a7b0b9;
  cursor: default;
}

.chart-page-label {
  min-width: 38px;
  color: var(--text-secondary);
  font-size: 10px;
  text-align: center;
  white-space: nowrap;
}

.chart-icon-temp { color: var(--chart-temp); }
.chart-icon-humidity { color: var(--chart-humidity); }
.chart-icon-pressure { color: var(--chart-pressure); }
.chart-icon-smoke { color: var(--chart-smoke); }
.chart-icon-gas { color: var(--chart-gas); }
.chart-icon-light { color: var(--chart-light); }

.badge-info {
  background: var(--secondary-light);
  color: var(--text-primary);
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
}

.table-container {
  overflow-x: auto;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
}

.data-table th,
.data-table td {
  padding: 12px;
  text-align: left;
  border-bottom: 1px solid var(--border-color);
}

.data-table th {
  font-weight: 600;
  color: var(--text-secondary);
  font-size: 12px;
  text-transform: uppercase;
}

.table-empty {
  text-align: center;
  color: var(--text-secondary);
  padding: 32px;
}

.alert-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.empty-state {
  text-align: center;
  padding: 32px;
  color: var(--text-secondary);
}

.empty-state i {
  font-size: 32px;
  margin-bottom: 8px;
  color: var(--success-color);
}

.action-btn {
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 6px;
  background: var(--bg-secondary);
  cursor: pointer;
  transition: all 0.2s;
}

.action-btn:hover {
  background: var(--primary-light);
  color: var(--primary-color);
}

.badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 500;
}

.badge-success {
  background: var(--success-light);
  color: var(--success-color);
}

.badge-offline {
  background: var(--bg-secondary);
  color: var(--text-secondary);
}

/* Charts Section */
.charts-section {
  background: white;
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
}

.charts-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.chart-filters {
  display: flex;
  gap: 12px;
}

.filter-select {
  padding: 8px 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  font-size: 13px;
  background: white;
  cursor: pointer;
}

.filter-select:focus {
  outline: none;
  border-color: var(--primary-color);
}

.mb-16 {
  margin-bottom: 16px;
}

/* Toolbar */
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 0;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--border-color);
  gap: 12px;
  flex-wrap: wrap;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 200px;
}

.search-box i {
  color: var(--text-secondary);
}

.search-input {
  flex: 1;
  padding: 8px 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  font-size: 14px;
}

.search-input:focus {
  outline: none;
  border-color: var(--primary-color);
}

.filter-group {
  display: flex;
  gap: 8px;
}

/* Device info */
.device-info {
  display: flex;
  flex-direction: column;
}

.device-code {
  font-weight: 600;
  color: var(--text-primary);
}

.device-name {
  font-size: 12px;
  color: var(--text-secondary);
}

/* Device type badges */
.device-type-badge {
  padding: 4px 10px;
  border-radius: 12px;
  font-size: 11px;
  font-weight: 500;
}

.type-sensor {
  background: #CFFAFE;
  color: #0891B2;
}

.type-actuator {
  background: #FEF3C7;
  color: #B45309;
}

.type-gateway {
  background: #DBEAFE;
  color: #1D4ED8;
}

.type-default {
  background: var(--bg-secondary);
  color: var(--text-secondary);
}

/* Action buttons */
.action-group {
  display: flex;
  gap: 4px;
}
.btn-ghost {
  background: var(--primary-color);
  color: white;
  padding: 10px 16px;
  border-radius: 6px;
  border: none;

}

.btn-ghost:hover {
  background-color: var(--primary-dark);
}
.btn-ghost {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 15px 23px;
  background: linear-gradient(135deg, #007C9A 0%, #00A3C4 100%);
  color: white;
  border: none;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 4px 14px rgba(0, 124, 154, 0.3);
  white-space: nowrap;
}

.btn-ghost:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(0, 124, 154, 0.4);
  background: linear-gradient(135deg, #006880 0%, #0090ad 100%);
}

.btn-ghost:active {
  transform: translateY(0);
  box-shadow: 0 2px 8px rgba(0, 124, 154, 0.3);
}

.btn-sm {
  font-size: 13px;
  padding: 4px 8px;
}

.btn-ghost i {
  font-size: 14px;
}

.action-btn.view:hover {
  background: #DBEAFE;
  color: #1D4ED8;
}

.action-btn.edit:hover {
  background: #FEF3C7;
  color: #B45309;
}

.action-btn.delete:hover {
  background: #FEE2E2;
  color: #DC2626;
}

/* Alert list - improved design */
.alert-card .alert-list {
  gap: 8px;
}

.alert-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  border-radius: 8px;
  background: var(--bg-secondary);
  cursor: pointer;
  transition: all 0.2s;
  border-left: 3px solid transparent;
}

.alert-item:hover {
  background: var(--primary-light);
  transform: translateX(2px);
}

.alert-item.alert-critical {
  border-left-color: #DC2626;
  background: #FEF2F2;
}

.alert-item.alert-warning {
  border-left-color: #F59E0B;
  background: #FFFBEB;
}

.alert-item.alert-info {
  border-left-color: #00A3AD;
  background: #F0FDFA;
}

.alert-icon {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  flex-shrink: 0;
}

.alert-critical .alert-icon {
  background: #FEE2E2;
  color: #DC2626;
}

.alert-warning .alert-icon {
  background: #FEF3C7;
  color: #B45309;
}

.alert-info .alert-icon {
  background: #CFFAFE;
  color: #0891B2;
}

.alert-content {
  flex: 1;
  min-width: 0;
}

.alert-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}

.alert-device {
  font-weight: 600;
  font-size: 13px;
  color: var(--text-primary);
}

.alert-time {
  font-size: 11px;
  color: var(--text-secondary);
}

.alert-message {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 6px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.alert-meta {
  display: flex;
  gap: 8px;
  align-items: center;
}

.alert-severity {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
}

.alert-severity.critical {
  background: #FEE2E2;
  color: #DC2626;
}

.alert-severity.warning {
  background: #FEF3C7;
  color: #B45309;
}

.alert-severity.info {
  background: #CFFAFE;
  color: #0891B2;
}

.alert-sensor {
  font-size: 11px;
  color: var(--text-secondary);
}

.alert-action {
  color: var(--text-secondary);
  display: flex;
  align-items: center;
}

/* Card specific styles */
.device-card,
.alert-card {
  min-height: 400px;
}

@media (max-width: 1200px) {
  .charts-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }
  
  .chart-filters {
    width: 100%;
  }
  
  .toolbar {
    flex-direction: column;
    align-items: stretch;
  }
  
  .filter-group {
    width: 100%;
  }
  
  .filter-group .filter-select {
    flex: 1;
  }
}

@media (max-width: 768px) {
  .action-group {
    flex-wrap: wrap;
  }
  
  .alert-header {
    flex-direction: column;
    align-items: flex-start;
  }
  
  .alert-meta {
    flex-wrap: wrap;
  }
}

/* Pagination Bar */
.pagination-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 12px 16px;
  border-top: 1px solid var(--border-color);
  background: white;
}

.alert-pagination {
  border-radius: 0 0 12px 12px;
}

.btn-page {
  width: 32px;
  height: 32px;
  border: 1px solid var(--border-color);
  background: white;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: var(--text-primary);
  transition: all 0.2s;
}

.btn-page:hover:not(:disabled) {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.btn-page:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.page-info {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  min-width: 50px;
  text-align: center;
}

/* ==================== PAGE HEADER ==================== */
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 28px;
  gap: 24px;
}

.header-content {
  display: flex;
  gap: 20px;
  align-items: flex-start;
}

.header-icon {
  width: 56px;
  height: 56px;
  background: linear-gradient(135deg, #007C9A 0%, #00A3C4 100%);
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 28px;
  box-shadow: 0 8px 24px rgba(0, 124, 154, 0.3);
}

.header-text {
  flex: 1;
}

.section-label {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1.5px;
  color: var(--primary-color);
  text-transform: uppercase;
  margin-bottom: 4px;
}

.page-title {
  font-size: 32px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0 0 8px 0;
  line-height: 1.2;
}

.page-description {
  font-size: 14px;
  color: var(--text-secondary);
  margin: 0;
  max-width: 500px;
  line-height: 1.5;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}
</style>
