<template>
  <Layout>
    <div class="audit-log-page">
      <!-- Modern Header -->
      <div class="page-header">
        <div class="header-content">
          <div class="header-icon">
            <i class="bi bi-clipboard-check"></i>
          </div>
          <div class="header-text">
            <div class="section-label">KIỂM TRA & TUÂN THỦ</div>
            <h1 class="page-title">Nhật ký kiểm tra hệ thống</h1>
            <p class="page-description">
              Lịch sử chi tiết tất cả hoạt động hệ thống. Theo dõi hành động người dùng,
              thay đổi quyền hạn và sự kiện bảo mật trong hạ tầng IoT.
            </p>
          </div>
        </div>
        <div class="header-actions">
          <button class="btn btn-secondary" @click="exportLogs">
            <i class="bi bi-download"></i>
            Xuất CSV
          </button>
          <button class="btn btn-primary" @click="refreshLogs">
            <i class="bi bi-arrow-clockwise"></i>
            Làm mới
          </button>
        </div>
      </div>

      <!-- Stats Cards -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-content">
            <div class="stat-label">TỔNG SỰ KIỆN</div>
            <div class="stat-value">{{ totalEvents }}</div>
            <div class="stat-change" :class="eventsChange >= 0 ? 'positive' : 'negative'">
              <i :class="eventsChange >= 0 ? 'bi bi-arrow-up' : 'bi bi-arrow-down'"></i>
              {{ Math.abs(eventsChange) }}% so với hôm qua
            </div>
          </div>
          <div class="stat-icon" style="background: rgba(0, 163, 173, 0.1); color: #00A3AD;">
            <i class="bi bi-activity"></i>
          </div>
        </div>
        
        <div class="stat-card">
          <div class="stat-content">
            <div class="stat-label">SỰ KIỆN BẢO MẬT</div>
            <div class="stat-value">{{ securityEvents }}</div>
            <div class="stat-change" :class="securityChange >= 0 ? 'negative' : 'positive'">
              <i :class="securityChange >= 0 ? 'bi bi-arrow-up' : 'bi bi-arrow-down'"></i>
              {{ Math.abs(securityChange) }}% so với hôm qua
            </div>
          </div>
          <div class="stat-icon" style="background: rgba(239, 68, 68, 0.1); color: #EF4444;">
            <i class="bi bi-shield-exclamation"></i>
          </div>
        </div>
        
        <div class="stat-card">
          <div class="stat-content">
            <div class="stat-label">HÀNH ĐỘNG NGƯỜI DÙNG</div>
            <div class="stat-value">{{ userActions }}</div>
            <div class="stat-change" :class="userActionsChange >= 0 ? 'positive' : 'negative'">
              <i :class="userActionsChange >= 0 ? 'bi bi-arrow-up' : 'bi bi-arrow-down'"></i>
              {{ Math.abs(userActionsChange) }}% so với hôm qua
            </div>
          </div>
          <div class="stat-icon" style="background: rgba(16, 185, 129, 0.1); color: #10B981;">
            <i class="bi bi-people"></i>
          </div>
        </div>
        
        <div class="stat-card alert-card">
          <div class="stat-content">
            <div class="stat-label">CẢNH BÁO HÔM NAY</div>
            <div class="stat-value">{{ alertsToday }}</div>
            <div class="alert-breakdown">
              <span class="alert-dot critical"></span> {{ criticalAlerts }} Nghiêm trọng
              <span class="alert-dot warning" style="margin-left: 12px;"></span> {{ warningAlerts }} Cảnh báo
            </div>
          </div>
          <div class="stat-icon" style="background: rgba(245, 158, 11, 0.1); color: #F59E0B;">
            <i class="bi bi-bell"></i>
          </div>
        </div>
      </div>

      <!-- Filters -->
      <div class="filters-card">
        <div class="filter-group">
          <label>Khoảng thời gian</label>
          <div class="date-inputs">
            <input type="datetime-local" v-model="filters.dateFrom" class="filter-input">
            <span>đến</span>
            <input type="datetime-local" v-model="filters.dateTo" class="filter-input">
          </div>
        </div>

        <div class="filter-group">
          <label>Loại hành động</label>
          <select v-model="filters.actionType" class="filter-select">
            <option value="">Tất cả hành động</option>
            <option value="user_created">Tạo người dùng</option>
            <option value="user_activated">Kích hoạt người dùng</option>
            <option value="user_deactivated">Vô hiệu hóa người dùng</option>
            <option value="user_role_changed">Thay đổi vai trò</option>
            <option value="user_password_reset">Cấp lại mật khẩu</option>
            <option value="permission_granted">Cấp quyền</option>
            <option value="permission_revoked">Thu hồi quyền</option>
            <option value="device_created">Tạo thiết bị</option>
            <option value="device_updated">Cập nhật thiết bị</option>
            <option value="device_deleted">Xóa thiết bị</option>
            <option value="device_control">Điều khiển thiết bị</option>
            <option value="device_activated">Bật thiết bị</option>
            <option value="device_deactivated">Tắt thiết bị</option>
            <option value="device_connected">Kết nối thiết bị</option>
            <option value="device_disconnected">Ngắt kết nối thiết bị</option>
            <option value="rule_created">Tạo luật</option>
            <option value="rule_updated">Cập nhật luật</option>
            <option value="rule_deleted">Xóa luật</option>
            <option value="schedule_created">Tạo lịch trình</option>
            <option value="schedule_updated">Cập nhật lịch trình</option>
            <option value="schedule_deleted">Xóa lịch trình</option>
            <option value="alert_acknowledged">Xác nhận cảnh báo</option>
            <option value="alert_resolved">Giải quyết cảnh báo</option>
            <option value="password_changed">Đổi mật khẩu</option>
            <option value="login">Đăng nhập</option>
            <option value="logout">Đăng xuất</option>
          </select>
        </div>

        <div class="filter-group">
          <label>Người dùng</label>
          <select v-model="filters.userId" class="filter-select">
            <option value="">Tất cả người dùng</option>
            <option v-for="user in usersList" :key="user.id" :value="user.id">
              {{ user.fullName }}
            </option>
          </select>
        </div>
        
        <div class="filter-group">
          <label>Mức độ</label>
          <div class="severity-filters">
            <label class="severity-checkbox">
              <input type="checkbox" v-model="filters.severity.info" value="info">
              <span class="check-info">Thông tin</span>
            </label>
            <label class="severity-checkbox">
              <input type="checkbox" v-model="filters.severity.warning" value="warning">
              <span class="check-warning">Cảnh báo</span>
            </label>
            <label class="severity-checkbox">
              <input type="checkbox" v-model="filters.severity.critical" value="critical">
              <span class="check-critical">Nghiêm trọng</span>
            </label>
          </div>
        </div>

        <button class="btn btn-primary btn-filter" @click="applyFilters">
          <i class="bi bi-funnel"></i>
          Áp dụng bộ lọc
        </button>
      </div>

      <!-- Logs Table -->
      <div class="data-card">
        <div class="table-header">
          <div class="table-title">DANH SÁCH NHẬT KÝ</div>
          <div class="table-meta">
            <span class="entries-count">{{ totalLogCount }} bản ghi được tìm thấy</span>
            <div class="view-toggle">
              <button 
                class="btn-toggle" 
                :class="{ active: viewMode === 'list' }"
                @click="viewMode = 'list'"
              >
                <i class="bi bi-list"></i>
              </button>
              <button 
                class="btn-toggle" 
                :class="{ active: viewMode === 'timeline' }"
                @click="viewMode = 'timeline'"
              >
                <i class="bi bi-clock-history"></i>
              </button>
            </div>
          </div>
        </div>

        <!-- List View -->
        <div v-if="viewMode === 'list'" class="logs-table-container">
          <table class="logs-table">
            <thead>
              <tr>
                <th class="col-time">THỜI GIAN</th>
                <th class="col-user">NGƯỜI DÙNG</th>
                <th class="col-action">HÀNH ĐỘNG</th>
                <th class="col-resource">TÀI NGUYÊN</th>
                <th class="col-details">CHI TIẾT</th>
                <th class="col-severity">MỨC ĐỘ</th>
                <th class="col-ip">ĐỊA CHỈ IP</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="log in paginatedLogs" :key="log.id" :class="getSeverityClass(log.action)">
                <td class="col-time">
                  <div class="time-main">{{ formatDate(log.createdAt) }}</div>
                  <div class="time-sub">{{ formatTime(log.createdAt) }}</div>
                </td>
                <td class="col-user">
                  <div class="user-cell">
                    <div class="user-avatar-small">
                      {{ getInitials(log.user?.fullName) }}
                    </div>
                    <div class="user-info">
                      <div class="user-name">{{ log.user?.fullName || 'System' }}</div>
                      <div class="user-role">{{ log.user?.role || 'System' }}</div>
                    </div>
                  </div>
                </td>
                <td class="col-action">
                  <span class="action-badge" :class="getActionClass(log.action)">
                    {{ formatAction(log.action) }}
                  </span>
                </td>
                <td class="col-resource">
                  <span class="resource-type">{{ log.resourceType }}</span>
                  <span v-if="log.resourceId" class="resource-id">#{{ log.resourceId }}</span>
                </td>
                <td class="col-details">
                  <div class="details-text">{{ formatDetails(log) }}</div>
                </td>
                <td class="col-severity">
                  <span class="severity-badge" :class="getSeverityClass(log.action)">
                    {{ getSeverityLabel(log.action) }}
                  </span>
                </td>
                <td class="col-ip">
                  <code class="ip-address">{{ log.ipAddress || 'N/A' }}</code>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Timeline View -->
        <div v-else class="timeline-view">
          <div class="timeline">
            <div v-for="(group, date) in groupedLogs" :key="date" class="timeline-group">
              <div class="timeline-date">
                <span class="date-badge">{{ date }}</span>
              </div>
              <div class="timeline-items">
                <div 
                  v-for="log in group" 
                  :key="log.id" 
                  class="timeline-item"
                  :class="getSeverityClass(log.action)"
                >
                  <div class="timeline-marker" :class="getSeverityClass(log.action)"></div>
                  <div class="timeline-content">
                    <div class="timeline-header">
                      <span class="timeline-time">{{ formatTime(log.createdAt) }}</span>
                      <span class="action-badge" :class="getActionClass(log.action)">
                        {{ formatAction(log.action) }}
                      </span>
                    </div>
                    <div class="timeline-body">
                      <div class="user-info">
                        <span class="user-name">{{ log.user?.fullName || 'System' }}</span>
                        <span class="separator">•</span>
                        <span class="resource">{{ log.resourceType }} #{{ log.resourceId }}</span>
                      </div>
                      <p class="timeline-details">{{ formatDetails(log) }}</p>
                    </div>
                    <div class="timeline-footer">
                      <code class="ip-address">{{ log.ipAddress || 'N/A' }}</code>
                      <span class="severity-badge" :class="getSeverityClass(log.action)">
                        {{ getSeverityLabel(log.action) }}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Pagination -->
        <div class="pagination">
          <span class="pagination-info">
            Hiển thị {{ paginationStart }} - {{ paginationEnd }} của {{ totalLogCount }} bản ghi
          </span>
          <div class="pagination-controls">
            <button 
              class="btn-page" 
              :disabled="currentPage <= 1 || isLoading"
              @click="goToPage(currentPage - 1)"
            >
              <i class="bi bi-chevron-left"></i>
            </button>
            <button 
              v-for="page in visiblePages" 
              :key="page"
              class="btn-page"
              :class="{ active: page === currentPage }"
              :disabled="isLoading"
              @click="goToPage(page)"
            >
              {{ page }}
            </button>
            <button 
              class="btn-page" 
              :disabled="currentPage >= totalPages || isLoading"
              @click="goToPage(currentPage + 1)"
            >
              <i class="bi bi-chevron-right"></i>
            </button>
          </div>
          <div class="items-per-page">
            <label>Bản ghi mỗi trang:</label>
            <select v-model="itemsPerPage" @change="handlePageSizeChange">
              <option :value="20">20</option>
              <option :value="50">50</option>
              <option :value="100">100</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  </Layout>
</template>

<script>
import { ref, computed, onMounted } from 'vue';
import Layout from '../components/Layout/Layout.vue';
import usersStore from '../stores/users.js';
import { useToast } from '../composables/useToast.js';

export default {
  name: 'AuditLogView',
  components: {
    Layout
  },
  setup() {
    const { success, error } = useToast();
    
    // State
    const viewMode = ref('list');
    const currentPage = ref(1);
    const itemsPerPage = ref(20);
    const isLoading = computed(() => usersStore.isLoading.value);
    
    const filters = ref({
      dateFrom: '',
      dateTo: '',
      actionType: '',
      userId: '',
      severity: {
        info: true,
        warning: true,
        critical: true
      }
    });

    // Stats computed from real data
    const auditPagination = computed(() => usersStore.auditPagination.value);
    const totalLogCount = computed(() => auditPagination.value.total || 0);
    const auditStats = computed(() => usersStore.auditStats.value);
    const totalEvents = computed(() => auditStats.value.totalEvents || 0);
    const eventsChange = computed(() => auditStats.value.eventsChange || 0);
    const securityEvents = computed(() => auditStats.value.securityEvents || 0);
    const securityChange = computed(() => auditStats.value.securityChange || 0);
    const userActions = computed(() => auditStats.value.userActions || 0);
    const userActionsChange = computed(() => auditStats.value.userActionsChange || 0);
    const alertsToday = computed(() => auditStats.value.alertsToday || 0);
    const criticalAlerts = computed(() => auditStats.value.alertsCritical || 0);
    const warningAlerts = computed(() => auditStats.value.alertsWarning || 0);

    // Computed
    const logs = computed(() => usersStore.allAuditLogs.value);
    const usersList = computed(() => usersStore.allUsers.value);
    
    const filteredLogs = logs;
    
    const paginatedLogs = logs;
    
    const totalPages = computed(() => auditPagination.value.totalPages || 0);
    
    const paginationStart = computed(() => 
      totalLogCount.value === 0 ? 0 : (currentPage.value - 1) * itemsPerPage.value + 1
    );
    
    const paginationEnd = computed(() => 
      Math.min(currentPage.value * itemsPerPage.value, totalLogCount.value)
    );
    
    const visiblePages = computed(() => {
      const pages = [];
      const maxVisible = 5;
      let start = Math.max(1, currentPage.value - 2);
      let end = Math.min(totalPages.value, start + maxVisible - 1);
      
      if (end - start < maxVisible - 1) {
        start = Math.max(1, end - maxVisible + 1);
      }
      
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
      return pages;
    });
    
    const groupedLogs = computed(() => {
      const groups = {};
      paginatedLogs.value.forEach(log => {
        const date = formatDate(log.createdAt);
        if (!groups[date]) {
          groups[date] = [];
        }
        groups[date].push(log);
      });
      return groups;
    });

    // Methods
    function getInitials(name) {
      if (!name) return 'SY';
      return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    }

    function formatDate(date) {
      if (!date) return 'N/A';
      const d = new Date(date);
      return d.toLocaleDateString('vi-VN', {
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      });
    }

    function formatTime(date) {
      if (!date) return '';
      const d = new Date(date);
      return d.toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit'
      });
    }

    function formatAction(action) {
      const labels = {
        'user_created': 'TẠO NGƯỜI DÙNG',
        'user_activated': 'KÍCH HOẠT NGƯỜI DÙNG',
        'user_deactivated': 'VÔ HIỆU HÓA NGƯỜI DÙNG',
        'user_role_changed': 'THAY ĐỔI VAI TRÒ',
        'user_password_reset': 'CẤP LẠI MẬT KHẨU',
        'permission_granted': 'CẤP QUYỀN',
        'permission_revoked': 'THU HỒI QUYỀN',
        'device_created': 'TẠO THIẾT BỊ',
        'device_updated': 'CẬP NHẬT THIẾT BỊ',
        'device_deleted': 'XÓA THIẾT BỊ',
        'device_control': 'ĐIỀU KHIỂN THIẾT BỊ',
        'device_activated': 'BẬT THIẾT BỊ',
        'device_deactivated': 'TẮT THIẾT BỊ',
        'device_connected': 'KẾT NỐI THIẾT BỊ',
        'device_disconnected': 'NGẮT KẾT NỐI THIẾT BỊ',
        'rule_created': 'TẠO LUẬT',
        'rule_updated': 'CẬP NHẬT LUẬT',
        'rule_deleted': 'XÓA LUẬT',
        'schedule_created': 'TẠO LỊCH TRÌNH',
        'schedule_updated': 'CẬP NHẬT LỊCH TRÌNH',
        'schedule_deleted': 'XÓA LỊCH TRÌNH',
        'alert_acknowledged': 'XÁC NHẬN CẢNH BÁO',
        'alert_resolved': 'GIẢI QUYẾT CẢNH BÁO',
        'password_changed': 'ĐỔI MẬT KHẨU',
        'login': 'ĐĂNG NHẬP',
        'logout': 'ĐĂNG XUẤT'
      };
      return labels[action] || action.toUpperCase().replace(/_/g, ' ');
    }

    function formatDetails(log) {
      if (!log.details) return 'Không có chi tiết thêm';

      const details = log.details;
      if (details.targetUserId) {
        return `ID người dùng mục tiêu: ${details.targetUserId}`;
      }
      if (details.newRole) {
        return `Vai trò mới: ${details.newRole}`;
      }
      if (details.permission) {
        return `Quyền: ${details.permission}`;
      }

      return JSON.stringify(details);
    }

    function getActionClass(action) {
      const classes = {
        'user_created': 'action-create',
        'user_activated': 'action-success',
        'user_deactivated': 'action-warning',
        'user_role_changed': 'action-info',
        'user_password_reset': 'action-warning',
        'permission_granted': 'action-success',
        'permission_revoked': 'action-warning',
        'device_created': 'action-create',
        'device_updated': 'action-info',
        'device_deleted': 'action-danger',
        'device_control': 'action-info',
        'device_activated': 'action-success',
        'device_deactivated': 'action-warning',
        'device_connected': 'action-success',
        'device_disconnected': 'action-warning',
        'rule_created': 'action-create',
        'rule_updated': 'action-info',
        'rule_deleted': 'action-danger',
        'schedule_created': 'action-create',
        'schedule_updated': 'action-info',
        'schedule_deleted': 'action-danger',
        'alert_acknowledged': 'action-info',
        'alert_resolved': 'action-success',
        'password_changed': 'action-warning',
        'login': 'action-success',
        'logout': 'action-neutral'
      };
      return classes[action] || 'action-info';
    }

    function getSeverityClass(action) {
      const classes = {
        'user_created': 'severity-info',
        'user_activated': 'severity-success',
        'user_deactivated': 'severity-warning',
        'user_role_changed': 'severity-info',
        'user_password_reset': 'severity-warning',
        'permission_granted': 'severity-success',
        'permission_revoked': 'severity-warning',
        'device_created': 'severity-info',
        'device_updated': 'severity-info',
        'device_deleted': 'severity-critical',
        'device_control': 'severity-info',
        'device_activated': 'severity-success',
        'device_deactivated': 'severity-warning',
        'device_connected': 'severity-success',
        'device_disconnected': 'severity-warning',
        'rule_created': 'severity-info',
        'rule_updated': 'severity-info',
        'rule_deleted': 'severity-critical',
        'schedule_created': 'severity-info',
        'schedule_updated': 'severity-info',
        'schedule_deleted': 'severity-critical',
        'alert_acknowledged': 'severity-info',
        'alert_resolved': 'severity-success',
        'password_changed': 'severity-warning',
        'login': 'severity-success',
        'logout': 'severity-neutral'
      };
      return classes[action] || 'severity-info';
    }

    function getSeverityLabel(action) {
      const labels = {
        'user_created': 'THÔNG TIN',
        'user_activated': 'THÀNH CÔNG',
        'user_deactivated': 'CẢNH BÁO',
        'user_role_changed': 'THÔNG TIN',
        'user_password_reset': 'CẢNH BÁO',
        'permission_granted': 'THÀNH CÔNG',
        'permission_revoked': 'CẢNH BÁO',
        'device_created': 'THÔNG TIN',
        'device_updated': 'THÔNG TIN',
        'device_deleted': 'NGHIÊM TRỌNG',
        'device_control': 'THÔNG TIN',
        'device_activated': 'THÀNH CÔNG',
        'device_deactivated': 'CẢNH BÁO',
        'device_connected': 'THÀNH CÔNG',
        'device_disconnected': 'CẢNH BÁO',
        'rule_created': 'THÔNG TIN',
        'rule_updated': 'THÔNG TIN',
        'rule_deleted': 'NGHIÊM TRỌNG',
        'schedule_created': 'THÔNG TIN',
        'schedule_updated': 'THÔNG TIN',
        'schedule_deleted': 'NGHIÊM TRỌNG',
        'alert_acknowledged': 'THÔNG TIN',
        'alert_resolved': 'THÀNH CÔNG',
        'password_changed': 'CẢNH BÁO',
        'login': 'THÀNH CÔNG',
        'logout': 'BÌNH THƯỜNG'
      };
      return labels[action] || 'THÔNG TIN';
    }

    function getAuditFilters() {
      return {
        action: filters.value.actionType,
        userId: filters.value.userId,
        dateFrom: filters.value.dateFrom,
        dateTo: filters.value.dateTo
      };
    }

    async function loadAuditPage(page = currentPage.value) {
      await Promise.all([
        usersStore.fetchAuditLogs(page, itemsPerPage.value, getAuditFilters()),
        usersStore.fetchAuditStats().catch(() => {})
      ]);
      currentPage.value = usersStore.auditPagination.value.page || page;
    }

    async function goToPage(page) {
      if (page < 1 || page > totalPages.value || page === currentPage.value) return;
      try {
        await loadAuditPage(page);
      } catch (err) {
        error(err.message || 'Không thể tải trang nhật ký');
      }
    }

    async function handlePageSizeChange() {
      currentPage.value = 1;
      try {
        await loadAuditPage(1);
      } catch (err) {
        error(err.message || 'Không thể tải nhật ký');
      }
    }

    async function applyFilters() {
      currentPage.value = 1;
      try {
        await loadAuditPage(1);
        success('Đã áp dụng bộ lọc');
      } catch (err) {
        error(err.message || 'Không thể áp dụng bộ lọc');
      }
    }

    async function refreshLogs() {
      try {
        await loadAuditPage(currentPage.value);
        success('Đã làm mới nhật ký');
      } catch (err) {
        error(err.message || 'Không thể làm mới nhật ký');
      }
    }

    async function exportLogs() {
      let exportRows;
      try {
        exportRows = await usersStore.fetchAllAuditLogs(getAuditFilters());
      } catch (err) {
        error(err.message || 'Không thể xuất nhật ký');
        return;
      }

      // Generate CSV
      const headers = ['Thời gian', 'Người dùng', 'Hành động', 'Loại tài nguyên', 'ID tài nguyên', 'Chi tiết', 'Địa chỉ IP'];
      const rows = exportRows.map(log => [
        log.createdAt,
        log.user?.fullName || 'System',
        log.action,
        log.resourceType,
        log.resourceId,
        JSON.stringify(log.details),
        log.ipAddress || 'N/A'
      ]);
      
      const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit-logs-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      
      success('Đã xuất nhật ký');
    }

    // Lifecycle
    onMounted(async () => {
      try {
        await loadAuditPage(1);
        await usersStore.fetchUsers();
      } catch (err) {
        error('Không thể tải nhật ký kiểm tra');
      }
    });

    return {
      // State
      viewMode,
      currentPage,
      itemsPerPage,
      filters,
      isLoading,
      // Stats
      totalEvents,
      eventsChange,
      securityEvents,
      securityChange,
      userActions,
      userActionsChange,
      alertsToday,
      criticalAlerts,
      warningAlerts,
      // Computed
      filteredLogs,
      paginatedLogs,
      groupedLogs,
      usersList,
      totalPages,
      totalLogCount,
      paginationStart,
      paginationEnd,
      visiblePages,
      // Methods
      getInitials,
      formatDate,
      formatTime,
      formatAction,
      formatDetails,
      getActionClass,
      getSeverityClass,
      getSeverityLabel,
      applyFilters,
      refreshLogs,
      exportLogs,
      goToPage,
      handlePageSizeChange
    };
  }
};
</script>

<style scoped>
.audit-log-page {
  width: 100%;
  max-width: 100%;
}

/* Section Header */
.section-header {
  margin-bottom: 32px;
}

.section-label {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 1px;
  color: #64748B;
  margin-bottom: 8px;
  text-transform: uppercase;
}

.page-title {
  font-size: 32px;
  font-weight: 700;
  color: #1E293B;
  margin-bottom: 12px;
}

.page-description {
  font-size: 14px;
  color: #64748B;
  line-height: 1.6;
  max-width: 600px;
  margin-bottom: 24px;
}

.header-actions {
  display: flex;
  gap: 12px;
}

.audit-log-page .header-actions > .btn {
  border: 1px solid #0095ad;
  background: #0095ad;
  color: #fff;
  box-shadow: 0 4px 12px rgba(0, 149, 173, 0.24);
}

.audit-log-page .header-actions > .btn:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: #00839a;
  background: #00839a;
  color: #fff;
  box-shadow: 0 5px 14px rgba(0, 131, 154, 0.28);
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  border: none;
  transition: all 0.2s;
}

.btn-primary {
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

.btn-primary:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(0, 124, 154, 0.4);
  background: linear-gradient(135deg, #006880 0%, #0090ad 100%);
}

.btn-primary:active {
  transform: translateY(0);
  box-shadow: 0 2px 8px rgba(0, 124, 154, 0.3);
}

.btn-secondary {
  background: white;
  color: #1E293B;
  border: 1px solid #E2E8F0;
}

.btn-secondary:hover {
  background: #F8FAFC;
}

/* Stats Grid */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
  margin-bottom: 24px;
}

.stat-card {
  background: white;
  border-radius: 12px;
  padding: 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
}

.stat-content {
  flex: 1;
}

.stat-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1px;
  color: #64748B;
  margin-bottom: 8px;
}

.stat-value {
  font-size: 32px;
  font-weight: 700;
  color: #1E293B;
  margin-bottom: 4px;
}

.stat-change {
  font-size: 12px;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 4px;
}

.stat-change.positive {
  color: #10B981;
}

.stat-change.negative {
  color: #EF4444;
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

.alert-card .stat-value {
  margin-bottom: 8px;
}

.alert-breakdown {
  font-size: 12px;
  color: #64748B;
}

.alert-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 4px;
}

.alert-dot.critical {
  background: #EF4444;
}

.alert-dot.warning {
  background: #F59E0B;
}

/* Filters Card */
.filters-card {
  background: white;
  border-radius: 12px;
  padding: 20px 24px;
  display: flex;
  align-items: flex-end;
  gap: 20px;
  margin-bottom: 24px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
  flex-wrap: wrap;
}

.filter-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.filter-group label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: #64748B;
}

.date-inputs {
  display: flex;
  align-items: center;
  gap: 8px;
}

.date-inputs span {
  font-size: 13px;
  color: #64748B;
}

.filter-input,
.filter-select {
  padding: 10px 14px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  font-size: 14px;
  min-width: 160px;
}

.filter-input:focus,
.filter-select:focus {
  outline: none;
  border-color: #005B71;
}

.severity-filters {
  display: flex;
  gap: 16px;
}

.severity-checkbox {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  font-size: 13px;
}

.severity-checkbox input {
  width: 16px;
  height: 16px;
  accent-color: #005B71;
}

.check-info { color: #00A3AD; }
.check-warning { color: #F59E0B; }
.check-critical { color: #EF4444; }

.btn-filter {
  margin-left: auto;
}

/* Data Card */
.data-card {
  background: white;
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
  margin-bottom: 24px;
}

.table-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid #F1F5F9;
}

.table-title {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1px;
  color: #64748B;
}

.table-meta {
  display: flex;
  align-items: center;
  gap: 20px;
}

.entries-count {
  font-size: 13px;
  color: #64748B;
}

.view-toggle {
  display: flex;
  gap: 4px;
  background: #F1F5F9;
  padding: 4px;
  border-radius: 8px;
}

.btn-toggle {
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  color: #64748B;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.btn-toggle.active {
  background: white;
  color: #005B71;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
}

/* Table */
.logs-table-container {
  overflow-x: auto;
}

.logs-table {
  width: 100%;
  border-collapse: collapse;
}

.logs-table th {
  text-align: left;
  padding: 14px 20px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: #64748B;
  background: #F8FAFC;
  border-bottom: 1px solid #E2E8F0;
}

.logs-table td {
  padding: 16px 20px;
  border-bottom: 1px solid #F1F5F9;
  font-size: 13px;
}

.logs-table tr:last-child td {
  border-bottom: none;
}

.col-time { width: 140px; }
.col-user { width: 180px; }
.col-action { width: 140px; }
.col-resource { width: 120px; }
.col-details { min-width: 120px; }
.col-severity { width: 150px; }
.col-ip { width: 120px; }

.time-main {
  font-weight: 500;
  color: #1E293B;
}

.time-sub {
  font-size: 12px;
  color: #94A3B8;
}

.user-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.user-avatar-small {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #005B71;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
}

.user-info .user-name {
  font-weight: 500;
  color: #1E293B;
}

.user-info .user-role {
  font-size: 11px;
  color: #94A3B8;
  text-transform: capitalize;
}

.action-badge {
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.5px;
}

.action-create { background: #DBEAFE; color: #1D4ED8; }
.action-success { background: #D1FAE5; color: #059669; }
.action-warning { background: #FEF3C7; color: #B45309; }
.action-danger { background: #FEE2E2; color: #DC2626; }
.action-info { background: #CFFAFE; color: #0891B2; }
.action-neutral { background: #F1F5F9; color: #64748B; }

.resource-type {
  font-weight: 500;
  color: #1E293B;
}

.resource-id {
  font-size: 11px;
  color: #94A3B8;
  margin-left: 4px;
}

.details-text {
  color: #64748B;
  max-width: 250px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.severity-badge {
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.5px;
}

.severity-success { background: #D1FAE5; color: #059669; }
.severity-warning { background: #FEF3C7; color: #B45309; }
.severity-critical { background: #FEE2E2; color: #DC2626; }
.severity-info { background: #CFFAFE; color: #0891B2; }
.severity-neutral { background: #F1F5F9; color: #64748B; }

.ip-address {
  font-family: 'Courier New', monospace;
  font-size: 12px;
  color: #64748B;
  background: #F1F5F9;
  padding: 4px 8px;
  border-radius: 4px;
}

/* Timeline View */
.timeline-view {
  padding: 24px;
}

.timeline {
  position: relative;
}

.timeline-group {
  margin-bottom: 32px;
}

.timeline-date {
  margin-bottom: 16px;
}

.date-badge {
  display: inline-block;
  padding: 6px 12px;
  background: #F1F5F9;
  color: #64748B;
  font-size: 12px;
  font-weight: 600;
  border-radius: 20px;
}

.timeline-items {
  position: relative;
  padding-left: 24px;
}

.timeline-items::before {
  content: '';
  position: absolute;
  left: 7px;
  top: 0;
  bottom: 0;
  width: 2px;
  background: #E2E8F0;
}

.timeline-item {
  position: relative;
  padding: 16px 0;
}

.timeline-marker {
  position: absolute;
  left: -20px;
  top: 20px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid white;
  box-shadow: 0 0 0 2px currentColor;
}

.timeline-marker.severity-success { color: #10B981; background: #10B981; }
.timeline-marker.severity-warning { color: #F59E0B; background: #F59E0B; }
.timeline-marker.severity-critical { color: #EF4444; background: #EF4444; }
.timeline-marker.severity-info { color: #00A3AD; background: #00A3AD; }
.timeline-marker.severity-neutral { color: #94A3B8; background: #94A3B8; }

.timeline-content {
  background: #F8FAFC;
  border-radius: 8px;
  padding: 16px;
}

.timeline-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.timeline-time {
  font-size: 12px;
  color: #94A3B8;
  font-weight: 500;
}

.timeline-body {
  margin-bottom: 12px;
}

.timeline-body .user-info {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.timeline-body .separator {
  color: #94A3B8;
}

.timeline-body .resource {
  color: #64748B;
  font-size: 13px;
}

.timeline-details {
  font-size: 13px;
  color: #64748B;
  margin: 0;
}

.timeline-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

/* Pagination */
.pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-top: 1px solid #F1F5F9;
  flex-wrap: wrap;
  gap: 16px;
}

.pagination-info {
  font-size: 13px;
  color: #64748B;
}

.pagination-controls {
  display: flex;
  gap: 4px;
}

.btn-page {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: 1px solid #E2E8F0;
  background: white;
  color: #64748B;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  transition: all 0.2s;
}

.btn-page:hover:not(:disabled) {
  background: #F8FAFC;
  border-color: #CBD5E1;
}

.btn-page.active {
  background: #005B71;
  color: white;
  border-color: #005B71;
}

.btn-page:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.items-per-page {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #64748B;
}

.items-per-page select {
  padding: 6px 12px;
  border: 1px solid #E2E8F0;
  border-radius: 6px;
  font-size: 13px;
}

@media (max-width: 1200px) {
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 768px) {
  .stats-grid {
    grid-template-columns: 1fr;
  }
  
  .header-actions {
    position: static;
    margin-top: 16px;
  }
  
  .section-header {
    position: relative;
  }
  
  .filters-card {
    flex-direction: column;
    align-items: stretch;
  }
  
  .filter-group {
    width: 100%;
  }
  
  .date-inputs {
    flex-direction: column;
    align-items: stretch;
  }
  
  .btn-filter {
    margin-left: 0;
    width: 100%;
    justify-content: center;
  }
  
  .pagination {
    flex-direction: column;
    align-items: stretch;
  }
  
  .pagination-controls {
    justify-content: center;
  }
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
