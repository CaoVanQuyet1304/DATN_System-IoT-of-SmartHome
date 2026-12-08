<template>
  <Layout>
    <div class="history-page">
      <!-- Modern Header -->
      <div class="page-header">
        <div class="header-content">
          <div class="header-icon">
            <i class="bi bi-clock-history"></i>
          </div>
          <div class="header-text">
            <div class="section-label">LỊCH SỬ HỆ THỐNG</div>
            <h1 class="page-title">Lịch sử cảnh báo</h1>
            <p class="page-description">
              Theo dõi và phân tích tất cả sự kiện cảnh báo trong hệ thống IoT.
              Quản lý phản hồi và xuất báo cáo chi tiết.
            </p>
          </div>
        </div>
        <div class="header-actions">
          <button class="btn btn-secondary" @click="refreshData" :disabled="isLoading">
            <i class="bi bi-arrow-clockwise" :class="{ 'spin': isLoading }"></i>
            Làm mới
          </button>
          <button class="btn btn-primary" @click="exportAlerts">
            <i class="bi bi-download"></i> Xuất Excel
          </button>
        </div>
      </div>

      <!-- Enhanced Stats Cards -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon total">
            <i class="bi bi-bell"></i>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ formatNumber(totalAlerts) }}</div>
            <div class="stat-label">Tổng cảnh báo</div>
            <div class="stat-trend" :class="getTrendClass(alertsTrend)">
              <i :class="getTrendIcon(alertsTrend)"></i>
              {{ Math.abs(alertsTrend) }}% so với tuần trước
            </div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon pending">
            <i class="bi bi-hourglass-split"></i>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ formatNumber(pendingAlerts) }}</div>
            <div class="stat-label">Chưa xử lý</div>
            <div class="stat-meta">{{ pendingPercent }}% tổng số</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon critical">
            <i class="bi bi-exclamation-triangle"></i>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ formatNumber(criticalAlerts) }}</div>
            <div class="stat-label">Nghiêm trọng</div>
            <div class="stat-meta">Cần xử lý ngay</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon resolved">
            <i class="bi bi-check-circle"></i>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ formatNumber(resolvedToday) }}</div>
            <div class="stat-label">Đã xử lý hôm nay</div>
            <div class="stat-trend up">
              <i class="bi bi-arrow-up"></i>
              {{ resolveRate }}% tỷ lệ
            </div>
          </div>
        </div>
      </div>

      <!-- Enhanced Filters -->
      <div class="filters-panel">
        <div class="filters-row">
          <div class="search-box">
            <i class="bi bi-search"></i>
            <input 
              type="text" 
              v-model="searchQuery"
              placeholder="Tìm kiếm thiết bị, mã cảnh báo..."
            >
          </div>

          <select v-model="deviceFilter" class="filter-select">
            <option value="all">Tất cả thiết bị</option>
            <option v-for="device in devicesList" :key="device.id" :value="device.id">
              {{ device.name }}
            </option>
          </select>

          <select v-model="alertTypeFilter" class="filter-select">
            <option value="all">Tất cả loại cảnh báo</option>
            <option value="temperature">Nhiệt độ</option>
            <option value="humidity">Độ ẩm</option>
            <option value="pressure">Áp suất</option>
            <option value="smoke">Khói</option>
            <option value="gas">Khí gas</option>
            <option value="light">Ánh sáng</option>
            <option value="offline">Mất kết nối</option>
          </select>
        </div>

        <div class="filters-row secondary">
          <select v-model="severityFilter" class="filter-select">
            <option value="all">Tất cả mức độ</option>
            <option value="critical">🔴 Nghiêm trọng</option>
            <option value="warning">🟡 Cảnh báo</option>
            <option value="info">🔵 Thông tin</option>
          </select>

          <select v-model="statusFilter" class="filter-select">
            <option value="all">Tất cả trạng thái</option>
            <option value="new">⚪ Mới</option>
            <option value="acknowledged">🟠 Đã xác nhận</option>
            <option value="resolved">🟢 Đã xử lý</option>
          </select>

          <div class="date-range">
            <input type="date" v-model="dateFrom" class="filter-input">
            <span>đến</span>
            <input type="date" v-model="dateTo" class="filter-input">
          </div>

          <button class="btn btn-ghost" @click="clearFilters">
            <i class="bi bi-x-lg"></i> Xóa lọc
          </button>
        </div>
      </div>

      <!-- Bulk Actions Bar -->
      <div v-if="selectedAlerts.length > 0" class="bulk-actions-bar">
        <span class="selection-info">{{ selectedAlerts.length }} cảnh báo được chọn</span>
        <div class="bulk-buttons">
          <button class="btn btn-warning" @click="bulkAcknowledge">
            <i class="bi bi-check"></i> Xác nhận
          </button>
          <button class="btn btn-success" @click="bulkResolve">
            <i class="bi bi-check-all"></i> Đóng cảnh báo
          </button>
          <button class="btn btn-ghost" @click="clearSelection">
            <i class="bi bi-x-lg"></i> Bỏ chọn
          </button>
        </div>
      </div>

      <!-- Alerts Table -->
      <div class="alerts-container">
        <div v-if="isLoading" class="loading-state">
          <i class="bi bi-arrow-repeat spin"></i>
          <span>Đang tải dữ liệu...</span>
        </div>

        <div v-else-if="filteredAlerts.length === 0" class="empty-state">
          <div class="empty-illustration">
            <i class="bi bi-inbox"></i>
          </div>
          <h3>Không tìm thấy cảnh báo</h3>
          <p>Thử điều chỉnh bộ lọc hoặc tìm kiếm với từ khóa khác</p>
        </div>

        <div v-else class="alerts-table-wrapper">
          <table class="alerts-table">
            <thead>
              <tr>
                <th class="col-checkbox">
                  <input type="checkbox" :checked="isAllSelected" @change="toggleSelectAll">
                </th>
                <th class="col-severity" @click="sortBy('severity')">
                  Mức độ
                  <i class="bi" :class="getSortIcon('severity')"></i>
                </th>
                <th class="col-device">Thiết bị</th>
                <th class="col-type">Loại</th>
                <th class="col-message">Thông báo</th>
                <th class="col-time" @click="sortBy('triggeredAt')">
                  Thời gian
                  <i class="bi" :class="getSortIcon('triggeredAt')"></i>
                </th>
                <th class="col-status" @click="sortBy('status')">
                  Trạng thái
                  <i class="bi" :class="getSortIcon('status')"></i>
                </th>
                <th class="col-actions">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              <tr 
                v-for="alert in paginatedAlerts" 
                :key="alert.id"
                :class="['alert-row', alert.severity, { 'selected': isSelected(alert.id) }]"
                @click="viewAlertDetail(alert)"
              >
                <td class="col-checkbox" @click.stop>
                  <input 
                    type="checkbox" 
                    :checked="isSelected(alert.id)"
                    @change="toggleSelect(alert.id)"
                  >
                </td>
                <td class="col-severity">
                  <span class="severity-badge" :class="alert.severity">
                    <i :class="getSeverityIcon(alert.severity)"></i>
                    {{ formatSeverity(alert.severity) }}
                  </span>
                </td>
                <td class="col-device">
                  <div class="device-info">
                    <div class="device-name">{{ alert.device?.name || alert.deviceCode || 'Unknown' }}</div>
                    <div class="device-code">{{ alert.device?.deviceCode || alert.deviceId }}</div>
                  </div>
                </td>
                <td class="col-type">
                  <span class="type-tag" :class="alert.alertType">
                    {{ formatAlertType(alert.alertType) }}
                  </span>
                </td>
                <td class="col-message">
                  <div class="message-cell">
                    <div class="message-text">{{ translateAlertMessage(alert.message || formatDefaultMessage(alert)) }}</div>
                    <div v-if="alert.sensorValue" class="sensor-value">
                      {{ formatSensorValue(alert) }}
                    </div>
                  </div>
                </td>
                <td class="col-time">
                  <div class="time-cell">
                    <div class="time-ago">{{ formatTimeAgo(alert.triggeredAt || alert.createdAt) }}</div>
                    <div class="time-exact">{{ formatExactTime(alert.triggeredAt || alert.createdAt) }}</div>
                  </div>
                </td>
                <td class="col-status">
                  <span class="status-badge" :class="alert.status">
                    {{ formatStatus(alert.status) }}
                  </span>
                </td>
                <td class="col-actions" @click.stop>
                  <div class="action-buttons">
                    <button 
                      v-if="alert.status !== 'acknowledged' && alert.status !== 'resolved'"
                      class="btn-icon acknowledge"
                      @click="handleAcknowledge(alert)"
                      title="Xác nhận"
                    >
                      <i class="bi bi-check-lg"></i>
                    </button>
                    <button 
                      v-if="alert.status !== 'resolved'"
                      class="btn-icon success resolve"
                      @click="handleResolve(alert)"
                      title="Xử lý cảnh báo"
                    >
                      <i class="bi bi-check-all"></i>
                    </button>
                    <button 
                      class="btn-icon details"
                      @click="viewAlertDetail(alert)"
                      title="Xem chi tiết"
                    >
                      <i class="bi bi-eye"></i>
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Enhanced Pagination -->
      <div v-if="filteredAlerts.length > 0" class="pagination-wrapper">
        <div class="pagination-info">
          Hiển thị {{ paginationStart }}-{{ paginationEnd }} / {{ filteredAlerts.length }} cảnh báo
        </div>
        <div class="pagination-controls">
          <button class="pagination-btn" :disabled="currentPage === 1" @click="goToPage(1)">
            <i class="bi bi-chevron-double-left"></i>
          </button>
          <button class="pagination-btn" :disabled="currentPage === 1" @click="currentPage--">
            <i class="bi bi-chevron-left"></i>
          </button>
          
          <button 
            v-for="page in visiblePages" 
            :key="page"
            class="pagination-btn"
            :class="{ active: currentPage === page }"
            @click="goToPage(page)"
          >
            {{ page }}
          </button>
          
          <button class="pagination-btn" :disabled="currentPage === totalPages" @click="currentPage++">
            <i class="bi bi-chevron-right"></i>
          </button>
          <button class="pagination-btn" :disabled="currentPage === totalPages" @click="goToPage(totalPages)">
            <i class="bi bi-chevron-double-right"></i>
          </button>
        </div>
        <div class="page-size-selector">
          <select v-model="itemsPerPage" class="select-sm">
            <option :value="10">10 / trang</option>
            <option :value="25">25 / trang</option>
            <option :value="50">50 / trang</option>
            <option :value="100">100 / trang</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Alert Detail Modal -->
    <AlertDetailModal
      v-if="selectedAlert"
      :alert="selectedAlert"
      @close="selectedAlert = null"
      @acknowledge="handleAcknowledge"
      @resolve="openResolveModal"
    />

    <!-- Alert Resolve Modal -->
    <AlertResolveModal
      v-if="alertToResolve"
      :alert="alertToResolve"
      @close="alertToResolve = null"
      @resolve="handleResolveWithNote"
    />
  </Layout>
</template>

<script>
import { ref, computed, onMounted, onUnmounted, inject, watch } from 'vue';
  import Layout from '../components/Layout/Layout.vue';
import AlertDetailModal from '../components/History/AlertDetailModal.vue';
import AlertResolveModal from '../components/Alerts/AlertResolveModal.vue';
import alertsStore from '../stores/alerts.js';
import devicesStore from '../stores/devices.js';
import socketStore from '../stores/socket.js';
import { useToast } from '../composables/useToast.js';

export default {
  name: 'HistoryView',
  components: {
    Layout,
    AlertDetailModal,
    AlertResolveModal
  },
  setup() {
    const { success, error } = useToast();

    // State
    const isLoading = ref(false);
    const searchQuery = ref('');
    const deviceFilter = ref('all');
    const alertTypeFilter = ref('all');
    const severityFilter = ref('all');
    const statusFilter = ref('all');
    const dateFrom = ref('');
    const dateTo = ref('');
    const currentPage = ref(1);
    const itemsPerPage = ref(10);
    const historyAlerts = ref([]);
    const historyPagination = ref({ page: 1, limit: 10, total: 0, totalPages: 0 });
    const selectedAlerts = ref([]);
    const selectedAlert = ref(null);
    const alertToResolve = ref(null);
    const sortField = ref('triggeredAt');
    const sortOrder = ref('desc');

    const alertsTrend = computed(() => {
      const { thisWeek, lastWeek } = alertsStore.alertSummary.value;
      if (lastWeek === 0) return thisWeek > 0 ? 100 : 0;
      return Math.round(((thisWeek - lastWeek) / lastWeek) * 100);
    });

    // Computed
    const allAlerts = computed(() => historyAlerts.value);
    const devicesList = computed(() => devicesStore.allDevices.value || []);

    const filteredAlerts = computed(() => allAlerts.value);

    const paginatedAlerts = computed(() => {
      return filteredAlerts.value;
    });

    const totalPages = computed(() => Math.max(1, historyPagination.value.totalPages || 1));

    const paginationStart = computed(() => historyPagination.value.total === 0
      ? 0
      : (currentPage.value - 1) * itemsPerPage.value + 1);

    const paginationEnd = computed(() =>
      Math.min(currentPage.value * itemsPerPage.value, historyPagination.value.total)
    );

    const visiblePages = computed(() => {
      const pages = [];
      const maxVisible = 5;
      let startPage = Math.max(1, currentPage.value - Math.floor(maxVisible / 2));
      let endPage = Math.min(totalPages.value, startPage + maxVisible - 1);

      if (endPage - startPage + 1 < maxVisible) {
        startPage = Math.max(1, endPage - maxVisible + 1);
      }

      for (let i = startPage; i <= endPage; i++) {
        pages.push(i);
      }
      return pages;
    });

    // Stats
    const totalAlerts = computed(() => alertsStore.alertSummary.value.total);
    const pendingAlerts = computed(() => alertsStore.alertSummary.value.pending);

    const pendingPercent = computed(() =>
      totalAlerts.value > 0 ? Math.round((pendingAlerts.value / totalAlerts.value) * 100) : 0
    );

    const criticalAlerts = computed(() => alertsStore.alertSummary.value.criticalPending);
    const resolvedToday = computed(() => alertsStore.alertSummary.value.resolvedToday);

    const resolveRate = computed(() => {
      const { todayTotal, todayResolved } = alertsStore.alertSummary.value;
      if (todayTotal === 0) return 100;
      return Math.round((todayResolved / todayTotal) * 100);
    });

    // Selection
    const isAllSelected = computed(() =>
      paginatedAlerts.value.length > 0 &&
      paginatedAlerts.value.every(a => selectedAlerts.value.includes(a.id))
    );

    const isSelected = (id) => selectedAlerts.value.includes(id);

    function toggleSelect(id) {
      const index = selectedAlerts.value.indexOf(id);
      if (index > -1) {
        selectedAlerts.value.splice(index, 1);
      } else {
        selectedAlerts.value.push(id);
      }
    }

    function toggleSelectAll() {
      if (isAllSelected.value) {
        paginatedAlerts.value.forEach(a => {
          const index = selectedAlerts.value.indexOf(a.id);
          if (index > -1) selectedAlerts.value.splice(index, 1);
        });
      } else {
        paginatedAlerts.value.forEach(a => {
          if (!selectedAlerts.value.includes(a.id)) {
            selectedAlerts.value.push(a.id);
          }
        });
      }
    }

    function clearSelection() {
      selectedAlerts.value = [];
    }

    // Sorting
    function sortBy(field) {
      if (sortField.value === field) {
        sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
      } else {
        sortField.value = field;
        sortOrder.value = 'desc';
      }
    }

    function getSortIcon(field) {
      if (sortField.value !== field) return 'bi-arrow-down-up';
      return sortOrder.value === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down';
    }

    // Methods
    async function loadAlertsPage() {
      isLoading.value = true;
      try {
        let requestedPage = currentPage.value;
        let result;

        while (true) {
          const query = new URLSearchParams({
            page: String(requestedPage),
            limit: String(itemsPerPage.value),
            sortField: sortField.value,
            sortOrder: sortOrder.value
          });
          const filters = {
            search: searchQuery.value.trim(),
            deviceId: deviceFilter.value,
            alertType: alertTypeFilter.value,
            severity: severityFilter.value,
            status: statusFilter.value,
            dateFrom: dateFrom.value,
            dateTo: dateTo.value
          };
          Object.entries(filters).forEach(([key, value]) => {
            if (value && value !== 'all') query.set(key, value);
          });

          const token = localStorage.getItem('token') || sessionStorage.getItem('token');
          const response = await fetch(`/api/alerts?${query}`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          const data = await response.json();
          if (!response.ok || !data.success) {
            throw new Error(data.message || 'Lỗi tải danh sách cảnh báo');
          }

          result = data;
          const lastPage = data.pagination?.totalPages || 0;
          if (requestedPage > lastPage && requestedPage !== Math.max(1, lastPage)) {
            requestedPage = Math.max(1, lastPage);
            currentPage.value = requestedPage;
            continue;
          }
          break;
        }

        historyAlerts.value = result.data || [];
        historyPagination.value = result.pagination || {
          page: currentPage.value,
          limit: itemsPerPage.value,
          total: historyAlerts.value.length,
          totalPages: 1
        };
      } catch (err) {
        error('Không tải được danh sách cảnh báo: ' + err.message);
      } finally {
        isLoading.value = false;
      }
    }

    async function refreshData() {
      try {
        await Promise.all([
          loadAlertsPage(),
          devicesStore.fetchDevices(),
          alertsStore.fetchAlertSummary()
        ]);
      } catch (err) {
        error('Không thể làm mới dữ liệu: ' + err.message);
      }
    }

    function clearFilters() {
      searchQuery.value = '';
      deviceFilter.value = 'all';
      alertTypeFilter.value = 'all';
      severityFilter.value = 'all';
      statusFilter.value = 'all';
      dateFrom.value = '';
      dateTo.value = '';
      currentPage.value = 1;
    }

    function goToPage(page) {
      if (page >= 1 && page <= totalPages.value && page !== currentPage.value) {
        currentPage.value = page;
      }
    }

    let searchDebounce;
    watch(searchQuery, () => {
      clearTimeout(searchDebounce);
      if (currentPage.value !== 1) {
        currentPage.value = 1;
        return;
      }
      searchDebounce = setTimeout(() => loadAlertsPage(), 300);
    });

    watch(
      [
        currentPage,
        itemsPerPage,
        sortField,
        sortOrder,
        deviceFilter,
        alertTypeFilter,
        severityFilter,
        statusFilter,
        dateFrom,
        dateTo
      ],
      (next, previous) => {
        if (next.slice(1).some((value, index) => value !== previous[index + 1])) {
          if (currentPage.value !== 1) {
            currentPage.value = 1;
            return;
          }
          clearSelection();
        }
        loadAlertsPage();
      }
    );

    async function handleAcknowledge(alert) {
      try {
        await alertsStore.acknowledgeAlert(alert.id);
        success('Đã xác nhận cảnh báo');
        await loadAlertsPage();
      } catch (err) {
        error('Xác nhận cảnh báo thất bại: ' + err.message);
      }
    }

    function openResolveModal(alert) {
      alertToResolve.value = alert;
      selectedAlert.value = null; // Close detail modal if open
    }

    async function handleResolveWithNote({ alertId, note }) {
      try {
        await alertsStore.resolveAlert(alertId, note);
        success('Đã xử lý cảnh báo thành công');
        alertToResolve.value = null;
        await loadAlertsPage();
      } catch (err) {
        error('Xử lý cảnh báo thất bại: ' + err.message);
      }
    }

    async function handleResolve(alert) {
      openResolveModal(alert);
    }

    async function bulkAcknowledge() {
      try {
        await Promise.all(selectedAlerts.value.map(id =>
          alertsStore.acknowledgeAlert(id)
        ));
        success(`Đã xác nhận ${selectedAlerts.value.length} cảnh báo`);
        clearSelection();
        await loadAlertsPage();
      } catch (err) {
        error('Xác nhận hàng loạt thất bại: ' + err.message);
      }
    }

    async function bulkResolve() {
      try {
        await Promise.all(selectedAlerts.value.map(id =>
          alertsStore.resolveAlert(id)
        ));
        success(`Đã đóng ${selectedAlerts.value.length} cảnh báo`);
        clearSelection();
        await loadAlertsPage();
      } catch (err) {
        error('Đóng hàng loạt thất bại: ' + err.message);
      }
    }

    function viewAlertDetail(alert) {
      selectedAlert.value = alert;
    }

    async function openAlertFromQuery(alertId) {
      if (alertId == null || alertId === '') return;

      // Ưu tiên cảnh báo đã có sẵn trong danh sách đang tải
      const found = allAlerts.value.find(a => String(a.id) === String(alertId));
      if (found) {
        viewAlertDetail(found);
        return;
      }

      // Nếu chưa có (nằm ngoài trang hiện tại), tải trực tiếp theo ID
      try {
        const token = localStorage.getItem('token') || sessionStorage.getItem('token');
        const response = await fetch(`/api/alerts/${alertId}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await response.json();
        if (response.ok && data.success && data.data) {
          viewAlertDetail(data.data);
        }
      } catch (err) {
        console.error('Không tải được chi tiết cảnh báo:', err.message);
      }
    }

    // Format helpers
    function formatNumber(num) {
      if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
      return num.toString();
    }

    function formatSeverity(severity) {
      const map = { critical: 'Nghiêm trọng', warning: 'Cảnh báo', info: 'Thông tin' };
      return map[severity] || severity;
    }

    function translateAlertMessage(message) {
      if (!message) return message;
      let translated = message;

      // Translate severity levels
      translated = translated.replace(/\[CRITICAL\]/gi, '[Nghiêm trọng]');
      translated = translated.replace(/\[WARNING\]/gi, '[Cảnh báo]');
      translated = translated.replace(/\[INFO\]/gi, '[Thông tin]');

      // Translate sensor types
      translated = translated.replace(/temperature/gi, 'nhiệt độ');
      translated = translated.replace(/humidity/gi, 'độ ẩm');
      translated = translated.replace(/pressure/gi, 'áp suất');
      translated = translated.replace(/smoke/gi, 'khói');
      translated = translated.replace(/gas/gi, 'khí gas');
      translated = translated.replace(/light/gi, 'ánh sáng');
      translated = translated.replace(/motion/gi, 'chuyển động');

      return translated;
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

    function formatStatus(status) {
      const map = {
        new: 'Mới',
        acknowledged: 'Đã xác nhận',
        resolved: 'Đã xử lý'
      };
      return map[status] || status;
    }

    function formatTimeAgo(timestamp) {
      if (!timestamp) return 'N/A';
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
        day: '2-digit',
        month: '2-digit'
      });
    }

    function formatDefaultMessage(alert) {
      if (alert.sensorValue && alert.threshold) {
        return `${alert.alertType} vượt ngưỡng (${alert.sensorValue} ${alert.operator || '>='} ${alert.threshold})`;
      }
      return 'Cảnh báo từ thiết bị';
    }

    function formatSensorValue(alert) {
      const units = {
        temperature: '°C',
        humidity: '%',
        pressure: 'hPa',
        light: 'lux'
      };
      const unit = units[alert.alertType] || '';
      return `${alert.sensorValue}${unit} / Ngưỡng: ${alert.threshold}${unit}`;
    }

    function getSeverityIcon(severity) {
      const icons = {
        critical: 'bi bi-exclamation-octagon-fill',
        warning: 'bi bi-exclamation-triangle-fill',
        info: 'bi bi-info-circle-fill'
      };
      return icons[severity] || 'bi bi-bell';
    }

    function getTrendClass(trend) {
      return trend < 0 ? 'down' : trend > 0 ? 'up' : 'neutral';
    }

    function getTrendIcon(trend) {
      return trend < 0 ? 'bi bi-arrow-down' : trend > 0 ? 'bi bi-arrow-up' : 'bi bi-dash';
    }

    function exportAlerts() {
      const headers = ['ID', 'Thiết bị', 'Mã thiết bị', 'Loại', 'Mức độ', 'Trạng thái', 'Giá trị', 'Ngưỡng', 'Thông báo', 'Thời gian'];
      const rows = filteredAlerts.value.map(a => [
        a.id,
        a.device?.name || '',
        a.device?.deviceCode || a.deviceCode || '',
        formatAlertType(a.alertType),
        formatSeverity(a.severity),
        formatStatus(a.status),
        a.sensorValue || '',
        a.threshold || '',
        a.message || formatDefaultMessage(a),
        new Date(a.createdAt).toLocaleString('vi-VN')
      ]);

      const csvContent = [headers.join(','), ...rows.map(r =>
        r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      )].join('\n');

      const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `alerts-export-${new Date().toISOString().split('T')[0]}.csv`;
      link.click();
      window.URL.revokeObjectURL(url);

      success('Đã xuất báo cáo thành công');
    }

    // Socket handlers
    function handleNewAlert(alert) {
      alertsStore.addAlert(alert);
      loadAlertsPage();
      alertsStore.fetchAlertSummary().catch((error) => {
        console.error('[History] Không tải được số liệu cảnh báo:', error.message);
      });
    }

    function handleAlertUpdate(alert) {
      alertsStore.updateAlert(alert);
      loadAlertsPage();
      alertsStore.fetchAlertSummary().catch((error) => {
        console.error('[History] Không tải được số liệu cảnh báo:', error.message);
      });
    }

    const router = inject('router');

    // Mở chi tiết cảnh báo khi điều hướng tới với query ?id=<alertId>
    watch(
      () => router.currentRoute.value?.query?.id,
      (id) => {
        if (id) openAlertFromQuery(id);
      }
    );

    // Lifecycle
    const socketUnsubscribes = [];

    onMounted(async () => {
      await refreshData();
      socketStore.initializeSocket();
      socketUnsubscribes.push(socketStore.on('alert:new', handleNewAlert));
      socketUnsubscribes.push(socketStore.on('alert:update', handleAlertUpdate));

      // Check for alert ID in query params
      openAlertFromQuery(router.currentRoute.value?.query?.id);
    });

    onUnmounted(() => {
      clearTimeout(searchDebounce);
      socketUnsubscribes.forEach(unsub => unsub?.());
      socketUnsubscribes.length = 0;
    });

    return {
      isLoading,
      searchQuery,
      deviceFilter,
      alertTypeFilter,
      severityFilter,
      statusFilter,
      dateFrom,
      dateTo,
      currentPage,
      itemsPerPage,
      selectedAlerts,
      selectedAlert,
      alertToResolve,
      devicesList,
      filteredAlerts,
      paginatedAlerts,
      totalPages,
      paginationStart,
      paginationEnd,
      visiblePages,
      totalAlerts,
      pendingAlerts,
      pendingPercent,
      criticalAlerts,
      resolvedToday,
      resolveRate,
      alertsTrend,
      isAllSelected,
      isSelected,
      toggleSelect,
      toggleSelectAll,
      clearSelection,
      sortBy,
      getSortIcon,
      refreshData,
      clearFilters,
      goToPage,
      handleAcknowledge,
      handleResolve,
      openResolveModal,
      handleResolveWithNote,
      bulkAcknowledge,
      bulkResolve,
      viewAlertDetail,
      formatNumber,
      formatSeverity,
      translateAlertMessage,
      formatAlertType,
      formatStatus,
      formatTimeAgo,
      formatExactTime,
      formatDefaultMessage,
      formatSensorValue,
      getSeverityIcon,
      getTrendClass,
      getTrendIcon,
      exportAlerts
    };
  }
};
</script>

<style scoped>
/* ==================== PAGE LAYOUT ==================== */
.history-page {
  width: 100%;
  max-width: 100%;
}

/* ==================== MODERN HEADER ==================== */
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
  background: linear-gradient(135deg, var(--primary-color) 0%, var(--primary-dark) 100%);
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
  gap: 12px;
}

.history-page .header-actions > .btn {
  border: 1px solid #0095ad;
  background: #0095ad;
  color: #fff;
  box-shadow: 0 4px 12px rgba(0, 149, 173, 0.24);
}

.history-page .header-actions > .btn:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: #00839a;
  background: #00839a;
  color: #fff;
  box-shadow: 0 5px 14px rgba(0, 131, 154, 0.28);
}

/* ==================== ENHANCED STATS GRID ==================== */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
  margin-bottom: 28px;
}

.stat-card {
  background: white;
  border-radius: 16px;
  padding: 24px;
  display: flex;
  align-items: flex-start;
  gap: 16px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.06);
  border: 1px solid var(--border-color);
  transition: transform 0.2s, box-shadow 0.2s;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(0,0,0,0.1);
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.stat-icon.total {
  background: linear-gradient(135deg, #E0F2FE 0%, #BAE6FD 100%);
  color: #0284C7;
}

.stat-icon.pending {
  background: linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%);
  color: #D97706;
}

.stat-icon.critical {
  background: linear-gradient(135deg, #FEE2E2 0%, #FECACA 100%);
  color: #DC2626;
}

.stat-icon.resolved {
  background: linear-gradient(135deg, #D1FAE5 0%, #A7F3D0 100%);
  color: #059669;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 28px;
  font-weight: 800;
  color: var(--text-primary);
  margin-bottom: 4px;
  line-height: 1;
}

.stat-label {
  font-size: 13px;
  color: var(--text-secondary);
  font-weight: 500;
  margin-bottom: 8px;
}

.stat-trend {
  font-size: 12px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 4px;
}

.stat-trend.up {
  color: #059669;
}

.stat-trend.down {
  color: #DC2626;
}

.stat-trend.neutral {
  color: #6B7280;
}

.stat-meta {
  font-size: 12px;
  color: var(--text-secondary);
}

/* ==================== FILTERS PANEL ==================== */
.filters-panel {
  background: white;
  border-radius: 16px;
  padding: 20px;
  margin-bottom: 20px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.06);
  border: 1px solid var(--border-color);
}

.filters-row {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
}

.filters-row.secondary {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed var(--border-color);
}

.search-box {
  position: relative;
  flex: 1;
  min-width: 250px;
  max-width: 400px;
}

.search-box i {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-secondary);
  font-size: 16px;
}

.search-box input {
  width: 100%;
  padding: 12px 14px 12px 42px;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  font-size: 14px;
  background: var(--bg-secondary);
  transition: all 0.2s;
}

.search-box input:focus {
  outline: none;
  border-color: var(--primary-color);
  background: white;
  box-shadow: 0 0 0 3px rgba(0, 124, 154, 0.1);
}

.filter-select, .filter-input {
  padding: 12px 14px;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  background: white;
  font-size: 14px;
  min-width: 160px;
  cursor: pointer;
  transition: all 0.2s;
}

.filter-select:focus, .filter-input:focus {
  outline: none;
  border-color: var(--primary-color);
  box-shadow: 0 0 0 3px rgba(0, 124, 154, 0.1);
}

.date-range {
  display: flex;
  align-items: center;
  gap: 8px;
}

.date-range span {
  font-size: 13px;
  color: var(--text-secondary);
}

/* ==================== BULK ACTIONS BAR ==================== */
.bulk-actions-bar {
  background: linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%);
  border: 1px solid #F59E0B;
  border-radius: 12px;
  padding: 14px 20px;
  margin-bottom: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.selection-info {
  font-size: 14px;
  font-weight: 600;
  color: #92400E;
}

.bulk-buttons {
  display: flex;
  gap: 10px;
}

/* ==================== BUTTONS ==================== */
.btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
  transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
}

.btn-primary {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 15px 23px;
  background: var(--primary-color);
  color: white;
  border: none;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
  box-shadow: 0 2px 6px rgba(0, 61, 77, 0.14);
  white-space: nowrap;
}

.btn-primary:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 10px rgba(0, 61, 77, 0.2);
  background: var(--primary-dark);
}

.btn-primary:active:not(:disabled) {
  transform: translateY(0);
  box-shadow: 0 1px 3px rgba(0, 61, 77, 0.18);
}

.btn-secondary {
  background: #f1f6f7;
  color: var(--text-primary);
  border-color: #dce7ea;
}

.btn-secondary:hover:not(:disabled) {
  border-color: #a9cbd1;
  background: #e4f0f2;
  color: var(--primary-dark);
}

.btn-warning {
  border-color: #ead7ad;
  background: #fbf5e9;
  color: #805b16;
}

.btn-warning:hover:not(:disabled) {
  border-color: #dfc181;
  background: #f5e9ce;
  color: #68460c;
}

.btn-success {
  border-color: #bfe0ce;
  background: #edf7f1;
  color: #176b45;
}

.btn-success:hover:not(:disabled) {
  border-color: #9dcfb2;
  background: #ddf0e5;
  color: #125638;
}

.btn-ghost {
  border-color: #e1eaed;
  background: transparent;
  color: var(--text-secondary);
}

.btn-ghost:hover:not(:disabled) {
  border-color: #c9dfe3;
  background: #edf6f7;
  color: var(--primary-dark);
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  border: 1px solid #e1eaed;
  background: #f6f9fa;
  color: #526579;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, transform 0.2s ease;
}

.btn-icon:hover {
  border-color: #b6d2d7;
  background: #e5f1f3;
  color: var(--primary-color);
}

.btn-icon.acknowledge {
  border-color: #ead7ad;
  background: #fbf5e9;
  color: #805b16;
}

.btn-icon.acknowledge:hover {
  border-color: #dfc181;
  background: #f5e9ce;
  color: #68460c;
}

.btn-icon.success,
.btn-icon.resolve {
  border-color: #bfe0ce;
  background: #edf7f1;
  color: #176b45;
}

.btn-icon.success:hover,
.btn-icon.resolve:hover {
  border-color: #9dcfb2;
  background: #ddf0e5;
  color: #125638;
}

.btn-icon.details {
  border-color: #c9e2e6;
  background: #edf6f7;
  color: #00677d;
}

.btn-icon.details:hover {
  border-color: #9dcbd2;
  background: #dceef1;
  color: #004a5c;
}

/* ==================== ALERTS TABLE ==================== */
.alerts-container {
  background: white;
  border-radius: 16px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.06);
  border: 1px solid var(--border-color);
  overflow: hidden;
}

.loading-state, .empty-state {
  text-align: center;
  padding: 60px 20px;
  color: var(--text-secondary);
}

.empty-illustration {
  width: 80px;
  height: 80px;
  background: var(--bg-secondary);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 20px;
}

.empty-illustration i {
  font-size: 40px;
  color: var(--text-secondary);
}

.empty-state h3 {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0 0 8px 0;
}

.empty-state p {
  font-size: 14px;
  color: var(--text-secondary);
  margin: 0;
}

.loading-state i {
  font-size: 32px;
  margin-bottom: 16px;
  display: block;
}

.alerts-table-wrapper {
  overflow-x: auto;
}

.alerts-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.alerts-table thead {
  background: var(--bg-secondary);
  border-bottom: 2px solid var(--border-color);
}

.alerts-table th {
  padding: 16px;
  text-align: left;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: var(--text-secondary);
  text-transform: uppercase;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  transition: color 0.2s;
}

.alerts-table th:hover {
  color: var(--text-primary);
}

.alerts-table th i {
  margin-left: 6px;
  font-size: 12px;
}

.alerts-table td {
  padding: 16px;
  border-bottom: 1px solid var(--border-color);
  vertical-align: middle;
}

.alert-row {
  cursor: pointer;
  transition: all 0.15s;
}

.alert-row:hover {
  background: var(--bg-secondary);
}

.alert-row.selected {
  background: #DBEAFE;
}

.alert-row.critical {
  border-left: 3px solid #DC2626;
}

.alert-row.warning {
  border-left: 3px solid #D97706;
}

.alert-row.info {
  border-left: 3px solid #0284C7;
}

/* Table Columns */
.col-checkbox {
  width: 48px;
  text-align: center;
}

.col-checkbox input[type="checkbox"] {
  width: 18px;
  height: 18px;
  cursor: pointer;
  accent-color: var(--primary-color);
}

.col-severity {
  width: 110px;
}

.col-device {
  min-width: 180px;
}

.col-type {
  width: 100px;
}

.col-message {
  min-width: 250px;
  max-width: 350px;
}

.col-time {
  width: 140px;
}

.col-status {
  width: 120px;
}

.col-actions {
  width: 140px;
}

/* Severity Badge */
.severity-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  white-space: nowrap;
}

.severity-badge.critical {
  background: #FEE2E2;
  color: #DC2626;
}

.severity-badge.warning {
  background: #FEF3C7;
  color: #D97706;
}

.severity-badge.info {
  background: #E0F2FE;
  color: #0284C7;
}

.severity-badge i {
  font-size: 10px;
}

/* Device Info */
.device-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.device-name {
  font-weight: 600;
  color: var(--text-primary);
}

.device-code {
  font-size: 12px;
  color: var(--text-secondary);
  font-family: 'SF Mono', monospace;
}

/* Type Tag */
.type-tag {
  display: inline-flex;
  padding: 4px 10px;
  background: var(--bg-secondary);
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
}

/* Message Cell */
.message-cell {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.message-text {
  font-weight: 500;
  color: var(--text-primary);
  line-height: 1.4;
}

.sensor-value {
  font-size: 12px;
  color: var(--text-secondary);
}

/* Time Cell */
.time-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.time-ago {
  font-weight: 600;
  color: var(--text-primary);
}

.time-exact {
  font-size: 12px;
  color: var(--text-secondary);
}

/* Status Badge */
.status-badge {
  display: inline-flex;
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.status-badge.new {
  background: #F3F4F6;
  color: #6B7280;
}

.status-badge.acknowledged {
  background: #FEF3C7;
  color: #D97706;
}

.status-badge.resolved {
  background: #D1FAE5;
  color: #059669;
}

/* Action Buttons */
.action-buttons {
  display: flex;
  gap: 6px;
}

/* ==================== PAGINATION ==================== */
.pagination-wrapper {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 20px;
  padding: 16px 20px;
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.06);
  border: 1px solid var(--border-color);
}

.pagination-info {
  font-size: 14px;
  color: var(--text-secondary);
  font-weight: 500;
}

.pagination-controls {
  display: flex;
  gap: 6px;
}

.pagination-btn {
  min-width: 36px;
  height: 36px;
  padding: 0 10px;
  border: 1px solid var(--border-color);
  background: white;
  color: var(--text-primary);
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.pagination-btn:hover:not(:disabled):not(.active) {
  background: var(--bg-secondary);
  border-color: var(--text-secondary);
}

.pagination-btn.active {
  background: var(--primary-color);
  color: white;
  border-color: var(--primary-color);
}

.pagination-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.page-size-selector .select-sm {
  padding: 8px 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background: white;
  font-size: 13px;
  cursor: pointer;
}

/* ==================== ANIMATIONS ==================== */
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.spin {
  animation: spin 1s linear infinite;
}

/* ==================== RESPONSIVE ==================== */
@media (max-width: 1200px) {
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .alerts-table th,
  .alerts-table td {
    padding: 12px;
  }
}

@media (max-width: 768px) {
  .page-header {
    flex-direction: column;
    gap: 16px;
  }

  .header-actions {
    width: 100%;
  }

  .stats-grid {
    grid-template-columns: 1fr;
  }

  .filters-row {
    flex-direction: column;
    align-items: stretch;
  }

  .search-box {
    max-width: 100%;
  }

  .date-range {
    flex-wrap: wrap;
  }

  .alerts-table {
    font-size: 13px;
  }

  .alerts-table th,
  .alerts-table td {
    padding: 10px 8px;
  }

  .col-device,
  .col-type {
    display: none;
  }

  .pagination-wrapper {
    flex-direction: column;
    gap: 16px;
    text-align: center;
  }
}
</style>
