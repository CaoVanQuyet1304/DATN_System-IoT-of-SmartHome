<template>
  <Layout>
    <div class="users-management-page">
      <!-- Modern Header -->
      <div class="page-header">
        <div class="header-content">
          <div class="header-icon">
            <i class="bi bi-shield-lock"></i>
          </div>
          <div class="header-text">
            <div class="section-label">BẢO MẬT & PHÂN QUYỀN</div>
            <h1 class="page-title">Quản lý truy cập người dùng</h1>
            <p class="page-description">
              Kiểm tra và cấu hình quyền hạn trong hệ thống Monolith IoT.
              Quản lý vai trò người dùng và giao thức bảo mật từ trung tâm điều khiển.
            </p>
          </div>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary" @click="showAddUserModal = true">
            <i class="bi bi-person-plus"></i>
            Thêm người dùng
          </button>
        </div>
      </div>

      <!-- Stats Cards -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">PHIÊN HOẠT ĐỘNG</div>
          <div class="stat-value">{{ activeSessions }}</div>
          <div class="stat-icon" style="background: rgba(16, 185, 129, 0.1); color: #10B981;">
            <i class="bi bi-people"></i>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-label">YÊU CẦU CHỜ</div>
          <div class="stat-value">{{ pendingRequests }}</div>
          <div class="stat-icon" style="background: rgba(245, 158, 11, 0.1); color: #F59E0B;">
            <i class="bi bi-clock-history"></i>
          </div>
        </div>
        <div class="stat-card security-card">
          <div class="security-content">
            <div class="security-label">TRẠNG THÁI BẢO MẬT</div>
            <div class="security-status">Tất cả giao thức bình thường</div>
            <div class="security-meta">Kiểm tra cuối: {{ lastAuditTime }}</div>
          </div>
          <div class="security-icon">
            <i class="bi bi-shield-check"></i>
          </div>
        </div>
      </div>

      <!-- Users Table -->
      <div class="data-card">
        <div class="table-header">
          <div class="table-title">DANH SÁCH NGƯỜI DÙNG</div>
          <div class="table-filters">
            <input 
              type="text" 
              v-model="searchQuery" 
              placeholder="Tìm kiếm người dùng..." 
              class="search-input"
            >
            <select v-model="roleFilter" class="filter-select">
              <option value="">Tất cả vai trò</option>
              <option value="admin">Admin</option>
              <option value="user">Người dùng</option>
            </select>
            <select v-model="statusFilter" class="filter-select">
              <option value="">Tất cả trạng thái</option>
              <option value="active">Online</option>
              <option value="inactive">Offline</option>
            </select>
          </div>
        </div>

        <div class="users-table">
          <table>
            <thead>
              <tr>
                <th class="col-profile">THÔNG TIN</th>
                <th class="col-role">VAI TRÒ</th>
                <th class="col-activity">HOẠT ĐỘNG CUỐI</th>
                <th class="col-status">TRẠNG THÁI</th>
                <th class="col-actions">THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="user in filteredUsers" :key="user.id" :class="{ 'user-inactive': !user.isActive }">
                <td class="col-profile">
                  <div class="user-profile">
                    <div class="user-avatar">
                      <img v-if="user.avatar" :src="user.avatar" :alt="user.fullName">
                      <div v-else class="avatar-placeholder">
                        {{ getInitials(user.fullName) }}
                      </div>
                    </div>
                    <div class="user-info">
                      <div class="user-name">{{ user.fullName }}</div>
                      <div class="user-email">{{ user.email }}</div>
                    </div>
                  </div>
                </td>
                <td class="col-role">
                  <span class="role-badge" :class="'role-' + user.role">
                    {{ getRoleLabel(user.role) }}
                  </span>
                </td>
                <td class="col-activity">
                  <div class="activity-info">
                    <div class="activity-time">{{ formatTime(user.lastActivity) }}</div>
                    <div class="activity-location">{{ user.location || 'Không xác định' }}</div>
                  </div>
                </td>
                <td class="col-status">
                  <span class="status-badge" :class="user.isActive ? 'status-online' : 'status-offline'">
                    <i class="bi bi-circle-fill"></i>
                    {{ user.isActive ? 'ONLINE' : 'OFFLINE' }}
                  </span>
                </td>
                <td class="col-actions">
                  <div class="action-buttons">
                    <button class="btn-icon action-view" @click="viewUserDetail(user)" title="Chi tiết">
                      <i class="bi bi-eye"></i>
                    </button>
                    <button class="btn-icon action-edit" @click="editUser(user)" title="Sửa">
                      <i class="bi bi-pencil"></i>
                    </button>
                    <button class="btn-icon action-reset" @click="handleResetPassword(user)" title="Cấp lại mật khẩu" :disabled="isLoading">
                      <i class="bi bi-key"></i>
                    </button>
                    <button class="btn-icon action-toggle" @click="toggleUserStatus(user)" :title="user.isActive ? 'Vô hiệu hóa' : 'Kích hoạt'">
                      <i :class="user.isActive ? 'bi bi-pause-circle' : 'bi bi-play-circle'"></i>
                    </button>
                    <button class="btn-icon btn-delete" @click="confirmDeleteUser(user)" title="Xóa">
                      <i class="bi bi-trash"></i>
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pagination -->
        <div class="pagination">
          <span class="pagination-info">Hiển thị {{ paginationInfo }} của {{ totalUsers }} người dùng</span>
          <div class="pagination-controls">
            <button 
              class="btn-page" 
              :disabled="currentPage === 1"
              @click="changePage(currentPage - 1)"
            >
              <i class="bi bi-chevron-left"></i>
            </button>
            <button 
              v-for="page in visiblePages" 
              :key="page"
              class="btn-page"
              :class="{ active: page === currentPage }"
              @click="changePage(page)"
            >
              {{ page }}
            </button>
            <button 
              class="btn-page" 
              :disabled="currentPage === totalPages"
              @click="changePage(currentPage + 1)"
            >
              <i class="bi bi-chevron-right"></i>
            </button>
          </div>
        </div>
      </div>

      <!-- Security Audit Section -->
      <div class="audit-section">
        <div class="audit-header">
          <h3>Kiểm tra bảo mật gần đây</h3>
          <span class="audit-badge">AUDIT MODE</span>
        </div>
        <p class="audit-description">Tổng hợp log thay đổi quyền hạn người dùng.</p>
        
        <div class="audit-logs">
          <div v-for="log in recentAuditLogs" :key="log.id" class="audit-item">
            <div class="audit-indicator" :class="getAuditIndicatorClass(log.action)"></div>
            <div class="audit-content">
              <span class="audit-text">{{ formatAuditMessage(log) }}</span>
              <span class="audit-time">{{ formatTime(log.createdAt) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Helpful Links -->
      <div class="help-card">
        <div class="help-header">
          <h3>Liên kết hữu ích</h3>
          <button class="btn-add-help"><i class="bi bi-plus-lg"></i></button>
        </div>
        <div class="help-links">
          <a href="#" class="help-link">
            <i class="bi bi-file-text"></i>
            Tài liệu vai trò
          </a>
          <a href="#" class="help-link">
            <i class="bi bi-shield-lock"></i>
            Chính sách bảo mật
          </a>
          <a href="#" class="help-link">
            <i class="bi bi-clock-history"></i>
            Lịch sử kiểm tra
          </a>
        </div>
        <div class="system-load">
          <div class="load-label">TẢI HỆ THỐNG</div>
          <div class="load-bar">
            <div class="load-progress" :style="{ width: systemLoad + '%' }"></div>
          </div>
        </div>
      </div>

      <!-- Add User Modal -->
      <div v-if="showAddUserModal" class="modal-overlay" @click.self="showAddUserModal = false">
        <div class="modal-container">
          <div class="modal-header">
            <h3>Thêm người dùng mới</h3>
            <button class="btn-close" @click="showAddUserModal = false">
              <i class="bi bi-x-lg"></i>
            </button>
          </div>
          <form @submit.prevent="handleAddUser">
            <div class="modal-body">
              <div class="form-group">
                <label>Họ và tên</label>
                <input v-model="newUser.fullName" type="text" required placeholder="Nhập họ và tên">
              </div>
              <div class="form-group">
                <label>Email</label>
                <input v-model="newUser.email" type="email" required placeholder="Nhập địa chỉ email">
              </div>
              <div class="form-group">
                <label>Mật khẩu</label>
                <input v-model="newUser.password" type="password" required placeholder="Nhập mật khẩu (tối thiểu 6 ký tự)">
              </div>
              <div class="form-group">
                <label>Vai trò</label>
                <select v-model="newUser.role" required>
                  <option value="user">Người dùng</option>
                  <option value="admin">Admin (toàn quyền)</option>
                </select>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" @click="showAddUserModal = false">Hủy</button>
              <button type="submit" class="btn btn-primary" :disabled="isLoading">
                {{ isLoading ? 'Đang tạo...' : 'Tạo người dùng' }}
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- Temporary Password Modal -->
      <div v-if="passwordResetResult" class="modal-overlay" @click.self="closePasswordResetModal">
        <div class="modal-container">
          <div class="modal-header">
            <h3>Mật khẩu tạm thời</h3>
            <button class="btn-close" @click="closePasswordResetModal" aria-label="Đóng">
              <i class="bi bi-x-lg"></i>
            </button>
          </div>
          <div class="modal-body">
            <p>
              Mật khẩu mới cho <strong>{{ passwordResetResult.fullName }}</strong>
              ({{ passwordResetResult.email }}). Hãy gửi mật khẩu này cho người dùng an toàn.
              Mật khẩu chỉ hiển thị trong lần này.
            </p>
            <div class="temporary-password-value">
              <code>{{ passwordResetResult.temporaryPassword }}</code>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="closePasswordResetModal">Đóng</button>
            <button type="button" class="btn btn-primary" @click="copyTemporaryPassword">
              <i class="bi bi-clipboard"></i> Sao chép mật khẩu
            </button>
          </div>
        </div>
      </div>

      <!-- Edit Permissions Modal -->
      <div v-if="showPermissionsModal" class="modal-overlay" @click.self="showPermissionsModal = false; selectedUserForPermissions = null">
        <div class="modal-container">
          <div class="modal-header">
            <h3>Sửa quyền người dùng</h3>
            <button class="btn-close" @click="showPermissionsModal = false; selectedUserForPermissions = null">
              <i class="bi bi-x-lg"></i>
            </button>
          </div>
          <div class="modal-body">
            <!-- Dropdown chọn user - chỉ hiển thị khi không có user được chọn sẵn -->
            <div v-if="!selectedUserForPermissions?.id" class="form-group">
              <label>Chọn người dùng</label>
              <select v-model="selectedUserForPermissions" class="form-select">
                <option value="">-- Chọn người dùng --</option>
                <option v-for="user in users" :key="user.id" :value="{ ...user }">
                  {{ user.fullName }} ({{ user.email }})
                </option>
              </select>
            </div>
            <!-- Hiển thị tên user khi đã chọn -->
            <div v-else class="form-group">
              <label>Người dùng</label>
              <div class="user-info-display" style="padding: 12px; background: var(--bg-secondary); border-radius: 8px; font-weight: 500;">
                {{ selectedUserForPermissions.fullName }} ({{ selectedUserForPermissions.email }})
              </div>
            </div>
            <div v-if="selectedUserForPermissions" class="form-group">
              <label>Vai trò</label>
              <select v-model="selectedUserForPermissions.role" class="form-select">
                <option value="admin">Admin</option>
                <option value="user">Người dùng</option>
              </select>
            </div>
            <div v-if="selectedUserForPermissions" class="form-group">
              <label class="checkbox-label" style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
                <input type="checkbox" v-model="selectedUserForPermissions.isActive" style="width: 18px; height: 18px;">
                <span>Kích hoạt tài khoản</span>
              </label>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="showPermissionsModal = false; selectedUserForPermissions = null">Hủy</button>
            <button 
              type="button" 
              class="btn btn-primary" 
              :disabled="!selectedUserForPermissions || isLoading"
              @click="saveUserPermissions"
            >
              {{ isLoading ? 'Đang lưu...' : 'Lưu thay đổi' }}
            </button>
          </div>
        </div>
      </div>

      <!-- User Detail Modal -->
      <div v-if="showUserDetailModal" class="modal-overlay" @click.self="closeUserDetailModal">
        <div class="modal-container modal-large">
          <div class="modal-header">
            <h3>Chi tiết người dùng</h3>
            <button class="btn-close" @click="closeUserDetailModal">
              <i class="bi bi-x-lg"></i>
            </button>
          </div>
          <div class="modal-body" v-if="selectedUserDetail">
            <!-- User Info Section -->
            <div class="user-detail-section">
              <div class="user-detail-header">
                <div class="user-avatar-large">
                  <span v-if="!selectedUserDetail.avatar" class="avatar-placeholder-large">
                    {{ getInitials(selectedUserDetail.fullName) }}
                  </span>
                  <img v-else :src="selectedUserDetail.avatar" :alt="selectedUserDetail.fullName">
                </div>
                <div class="user-detail-info">
                  <h4>{{ selectedUserDetail.fullName }}</h4>
                  <p class="user-detail-email">{{ selectedUserDetail.email }}</p>
                  <div class="user-detail-badges">
                    <span class="role-badge" :class="'role-' + selectedUserDetail.role">
                      {{ getRoleLabel(selectedUserDetail.role) }}
                    </span>
                    <span class="status-badge" :class="selectedUserDetail.isActive ? 'status-online' : 'status-offline'">
                      <i class="bi bi-circle-fill"></i>
                      {{ selectedUserDetail.isActive ? 'Đang hoạt động' : 'Vô hiệu hóa' }}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Device Permissions Section -->
            <div class="device-permissions-section">
              <div class="section-header-flex">
                <h4>Quyền truy cập thiết bị</h4>
                <button class="btn btn-sm btn-primary" @click="openGrantPermissionModal">
                  <i class="bi bi-plus-lg"></i> Cấp quyền thiết bị
                </button>
              </div>

              <div v-if="isLoadingPermissions" class="loading-state">
                <i class="bi bi-arrow-repeat spin"></i> Đang tải...
              </div>

              <div v-else-if="!selectedUserDetail.devicePermissions || selectedUserDetail.devicePermissions.length === 0" class="empty-state">
                <i class="bi bi-shield-slash"></i>
                <p>Chưa có quyền truy cập thiết bị nào</p>
              </div>

              <div v-else class="permissions-list">
                <div v-for="perm in selectedUserDetail.devicePermissions" :key="perm.deviceId" class="permission-item">
                  <div class="permission-device">
                    <div class="device-icon">
                      <i class="bi bi-cpu"></i>
                    </div>
                    <div class="device-info">
                      <span class="device-name">{{ perm.device?.name || 'Thiết bị #' + perm.deviceId }}</span>
                      <span class="device-code">{{ perm.device?.deviceCode || '' }}</span>
                    </div>
                  </div>
                  <div class="permission-type">
                    <span class="perm-badge" :class="'perm-' + perm.permission">
                      <i class="bi" :class="getPermissionIcon(perm.permission)"></i>
                      {{ getPermissionLabel(perm.permission) }}
                    </span>
                  </div>
                  <div class="permission-meta">
                    <span class="granted-by">Cấp bởi: {{ perm.grantedBy || 'Admin' }}</span>
                    <span class="granted-at">{{ formatTime(perm.grantedAt) }}</span>
                  </div>
                  <button class="btn-icon btn-revoke" @click="revokePermission(perm.deviceId)" title="Thu hồi quyền">
                    <i class="bi bi-x-lg"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Grant Device Permission Modal -->
      <div v-if="showGrantPermissionModal" class="modal-overlay" @click.self="closeGrantPermissionModal">
        <div class="modal-container">
          <div class="modal-header">
            <h3>Cấp quyền thiết bị</h3>
            <button class="btn-close" @click="closeGrantPermissionModal">
              <i class="bi bi-x-lg"></i>
            </button>
          </div>
          <div class="modal-body">
            <div class="form-group">
              <label>Người dùng</label>
              <div class="user-info-display">
                {{ selectedUserDetail?.fullName }} ({{ selectedUserDetail?.email }})
              </div>
            </div>

            <div class="form-group">
              <label>Phạm vi cấp quyền</label>
              <div class="permission-options">
                <label class="permission-option" :class="{ active: grantForm.scope === 'device' }">
                  <input type="radio" v-model="grantForm.scope" value="device">
                  <div class="option-content"><i class="bi bi-cpu"></i><span class="option-title">Thiết bị</span></div>
                </label>
                <label class="permission-option" :class="{ active: grantForm.scope === 'group' }">
                  <input type="radio" v-model="grantForm.scope" value="group">
                  <div class="option-content"><i class="bi bi-grid"></i><span class="option-title">Nhóm khu vực</span></div>
                </label>
              </div>
            </div>

            <div v-if="grantForm.scope === 'device'" class="form-group">
              <label>Chọn thiết bị <span class="required">*</span></label>
              <select v-model="grantForm.deviceId" class="form-select" required>
                <option value="">-- Chọn thiết bị --</option>
                <option v-for="device in availableDevices" :key="device.id" :value="device.id">
                  {{ device.name }} ({{ device.deviceCode }})
                </option>
              </select>
              <div v-if="isLoadingDevices" class="loading-hint">
                <i class="bi bi-arrow-repeat spin"></i> Đang tải danh sách thiết bị...
              </div>
            </div>
            <div v-else class="form-group">
              <label>Chọn nhóm khu vực <span class="required">*</span></label>
              <select v-model="grantForm.groupId" class="form-select" required>
                <option value="">-- Chọn nhóm --</option>
                <option v-for="group in availableGroups" :key="group.id" :value="group.id">
                  {{ group.name }} ({{ group.devices?.length || 0 }} thiết bị)
                </option>
              </select>
            </div>

            <div class="form-group">
              <label>Loại quyền <span class="required">*</span></label>
              <div class="permission-options">
                <label class="permission-option" :class="{ active: grantForm.permission === 'view' }">
                  <input type="radio" v-model="grantForm.permission" value="view">
                  <div class="option-content">
                    <i class="bi bi-eye"></i>
                    <span class="option-title">Xem</span>
                    <span class="option-desc">Chỉ xem dữ liệu</span>
                  </div>
                </label>
                <label class="permission-option" :class="{ active: grantForm.permission === 'control' }">
                  <input type="radio" v-model="grantForm.permission" value="control">
                  <div class="option-content">
                    <i class="bi bi-sliders"></i>
                    <span class="option-title">Điều khiển</span>
                    <span class="option-desc">Xem và điều khiển</span>
                  </div>
                </label>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="closeGrantPermissionModal">Hủy</button>
            <button
              type="button"
              class="btn btn-primary"
              :disabled="!grantForm.permission || isGranting || (grantForm.scope === 'device' ? !grantForm.deviceId : !grantForm.groupId)"
              @click="handleGrantPermission"
            >
              <i v-if="isGranting" class="bi bi-arrow-repeat spin"></i>
              {{ isGranting ? 'Đang cấp quyền...' : 'Cấp quyền' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Delete Confirmation Modal -->
      <ConfirmModal
        v-if="userToDelete"
        title="Xác nhận xóa"
        :message="`Bạn có chắc chắn muốn xóa người dùng '${userToDelete.fullName}'? Thao tác này không thể hoàn tác.`"
        @confirm="deleteUser"
        @cancel="userToDelete = null"
      />
    </div>
  </Layout>
</template>

<script>
import { ref, computed, onMounted } from 'vue';
import Layout from '../components/Layout/Layout.vue';
import ConfirmModal from '../components/Common/ConfirmModal.vue';
import usersStore from '../stores/users.js';
import devicesStore from '../stores/devices.js';
import { useToast } from '../composables/useToast.js';

export default {
  name: 'UsersManagementView',
  components: {
    Layout,
    ConfirmModal
  },
  setup() {
    const { success, error } = useToast();
    
    // State
    const searchQuery = ref('');
    const roleFilter = ref('');
    const statusFilter = ref('');
    const currentPage = ref(1);
    const showAddUserModal = ref(false);
    const showPermissionsModal = ref(false);
    const passwordResetResult = ref(null);
    const userToDelete = ref(null);
    const isLoading = computed(() => usersStore.isLoading.value);
    
    const newUser = ref({
      fullName: '',
      email: '',
      password: '',
      role: 'user'
    });
    
    const selectedUserForPermissions = ref(null);

    // Device Permission State
    const showUserDetailModal = ref(false);
    const showGrantPermissionModal = ref(false);
    const selectedUserDetail = ref(null);
    const isLoadingPermissions = ref(false);
    const isLoadingDevices = ref(false);
    const isGranting = ref(false);
    const availableDevices = ref([]);
    const availableGroups = ref([]);
    const grantForm = ref({
      scope: 'device',
      deviceId: '',
      groupId: '',
      permission: 'view'
    });

    // Stats from real data
    const activeSessions = computed(() => usersStore.onlineUsers.value.length);
    const pendingRequests = computed(() => 
      usersStore.allUsers.value.filter(u => !u.isActive).length
    );
    const lastAuditTime = computed(() => {
      const lastLog = usersStore.allAuditLogs.value[0];
      if (!lastLog?.createdAt) return 'Chưa có dữ liệu';
      const date = new Date(lastLog.createdAt);
      const diff = Math.floor((Date.now() - date) / 60000);
      if (diff < 1) return 'Vừa xong';
      if (diff < 60) return `${diff} phút trước`;
      if (diff < 1440) return `${Math.floor(diff / 60)} giờ trước`;
      return `${Math.floor(diff / 1440)} ngày trước`;
    });
    const systemLoad = computed(() => {
      // Calculate based on active users vs total
      const total = usersStore.allUsers.value.length || 1;
      const active = usersStore.onlineUsers.value.length;
      return Math.round((active / total) * 100);
    });

    // Computed
    const users = computed(() => usersStore.allUsers.value);
    const totalUsers = computed(() => usersStore.pagination.value.total);
    const totalPages = computed(() => Math.ceil(totalUsers.value / 20));
    
    const filteredUsers = computed(() => {
      let result = users.value;
      
      if (searchQuery.value) {
        const query = searchQuery.value.toLowerCase();
        result = result.filter(u => 
          u.fullName?.toLowerCase().includes(query) ||
          u.email?.toLowerCase().includes(query)
        );
      }
      
      if (roleFilter.value) {
        result = result.filter(u => u.role === roleFilter.value);
      }
      
      if (statusFilter.value) {
        result = result.filter(u => 
          statusFilter.value === 'active' ? u.isActive : !u.isActive
        );
      }
      
      return result;
    });

    const paginationInfo = computed(() => {
      const start = (currentPage.value - 1) * 20 + 1;
      const end = Math.min(start + 19, totalUsers.value);
      return `${start} - ${end}`;
    });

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

    const recentAuditLogs = computed(() => {
      // Will be populated from store
      return usersStore.allAuditLogs.value.slice(0, 5);
    });

    // Methods
    function getInitials(name) {
      if (!name) return '?';
      return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    }

    function getRoleLabel(role) {
      const labels = {
        'admin': 'ADMIN',
        'user': 'USER'
      };
      return labels[role] || role.toUpperCase();
    }

    function formatTime(date) {
      if (!date) return 'Chưa hoạt động';
      const d = new Date(date);
      const now = new Date();
      const diff = now - d;

      const minutes = Math.floor(diff / 60000);
      const hours = Math.floor(diff / 3600000);
      const days = Math.floor(diff / 86400000);

      if (minutes < 1) return 'Vừa xong';
      if (minutes < 60) return `${minutes} phút trước`;
      if (hours < 24) return `${hours} giờ trước`;
      if (days < 7) return `${days} ngày trước`;

      return d.toLocaleDateString('vi-VN', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    }

    function getAuditIndicatorClass(action) {
      const classes = {
        'user_activated': 'indicator-success',
        'user_deactivated': 'indicator-danger',
        'user_deleted': 'indicator-danger',
        'user_password_reset': 'indicator-warning',
        'user_role_changed': 'indicator-warning',
        'permission_granted': 'indicator-info',
        'permission_revoked': 'indicator-warning'
      };
      return classes[action] || 'indicator-info';
    }

    function formatAuditMessage(log) {
      const messages = {
        'user_activated': `Đã kích hoạt: ${log.user?.fullName || 'Không xác định'}`,
        'user_deactivated': `Đã vô hiệu hóa: ${log.user?.fullName || 'Không xác định'}`,
        'user_deleted': `Đã xóa người dùng: ${log.details?.fullName || 'Không xác định'}`,
        'user_password_reset': `Đã cấp lại mật khẩu: ${log.details?.email || 'Không xác định'}`,
        'user_role_changed': `Thay đổi vai trò: ${log.user?.fullName || 'Không xác định'}`,
        'permission_granted': `Cấp quyền cho: ${log.user?.fullName || 'Không xác định'}`,
        'permission_revoked': `Thu hồi quyền từ: ${log.user?.fullName || 'Không xác định'}`
      };
      return messages[log.action] || log.action;
    }

    function getPermissionIcon(permission) {
      const icons = {
        'view': 'bi-eye',
        'control': 'bi-sliders'
      };
      return icons[permission] || 'bi-shield';
    }

    function getPermissionLabel(permission) {
      const labels = {
        'view': 'Xem',
        'control': 'Điều khiển'
      };
      return labels[permission] || permission;
    }

    // View User Detail with Device Permissions
    async function viewUserDetail(user) {
      selectedUserDetail.value = { ...user };
      showUserDetailModal.value = true;
      isLoadingPermissions.value = true;

      try {
        const userDetail = await usersStore.fetchUserDetail(user.id);
        selectedUserDetail.value = userDetail;
      } catch (err) {
        error(err.message || 'Không thể tải thông tin chi tiết');
      } finally {
        isLoadingPermissions.value = false;
      }
    }

    function closeUserDetailModal() {
      showUserDetailModal.value = false;
      selectedUserDetail.value = null;
    }

    // Grant Permission Modal
    async function openGrantPermissionModal() {
      showGrantPermissionModal.value = true;
      grantForm.value = { scope: 'device', deviceId: '', groupId: '', permission: 'view' };
      isLoadingDevices.value = true;

      try {
        const [devices, groups] = await Promise.all([devicesStore.fetchDevices(), devicesStore.fetchGroups()]);
        const existingDeviceIds = selectedUserDetail.value?.devicePermissions?.map(p => p.deviceId) || [];
        availableDevices.value = devices.filter(d => !existingDeviceIds.includes(d.id));
        availableGroups.value = groups.filter(group => (group.devices?.length || 0) > 0);
      } catch (err) {
        error('Không thể tải danh sách thiết bị hoặc nhóm');
        availableDevices.value = [];
        availableGroups.value = [];
      } finally {
        isLoadingDevices.value = false;
      }
    }

    function closeGrantPermissionModal() {
      showGrantPermissionModal.value = false;
      grantForm.value = { scope: 'device', deviceId: '', groupId: '', permission: 'view' };
    }

    async function handleGrantPermission() {
      if (!grantForm.value.permission) return;
      if (grantForm.value.scope === 'device' && !grantForm.value.deviceId) return;
      if (grantForm.value.scope === 'group' && !grantForm.value.groupId) return;

      isGranting.value = true;
      try {
        if (grantForm.value.scope === 'group') {
          await usersStore.grantDeviceGroupPermission(
            selectedUserDetail.value.id,
            Number(grantForm.value.groupId),
            grantForm.value.permission
          );
          success('Cấp quyền theo nhóm thành công');
        } else {
          await usersStore.grantDevicePermission(
            selectedUserDetail.value.id,
            grantForm.value.deviceId,
            grantForm.value.permission
          );
          success('Cấp quyền thiết bị thành công');
        }
        closeGrantPermissionModal();
        // Refresh user detail to show new permission
        const userDetail = await usersStore.fetchUserDetail(selectedUserDetail.value.id);
        selectedUserDetail.value = userDetail;
      } catch (err) {
        error(err.message || 'Không thể cấp quyền thiết bị');
      } finally {
        isGranting.value = false;
      }
    }

    async function revokePermission(deviceId) {
      if (!confirm('Bạn có chắc chắn muốn thu hồi quyền truy cập thiết bị này?')) return;

      try {
        await usersStore.revokeDevicePermission(selectedUserDetail.value.id, deviceId);
        success('Đã thu hồi quyền truy cập thiết bị');
        // Refresh user detail
        const userDetail = await usersStore.fetchUserDetail(selectedUserDetail.value.id);
        selectedUserDetail.value = userDetail;
      } catch (err) {
        error(err.message || 'Không thể thu hồi quyền');
      }
    }

    async function changePage(page) {
      currentPage.value = page;
      try {
        await usersStore.fetchUsers(page);
      } catch (err) {
        error('Không thể tải danh sách người dùng');
      }
    }

    async function handleAddUser() {
      try {
        await usersStore.createUser(newUser.value);
        success('Tạo người dùng thành công');
        showAddUserModal.value = false;
        newUser.value = { fullName: '', email: '', password: '', role: 'user' };
      } catch (err) {
        error(err.message || 'Không thể tạo người dùng');
      }
    }

    async function handleResetPassword(user) {
      if (!confirm(`Cấp lại mật khẩu cho ${user.fullName}? Mật khẩu hiện tại sẽ không còn sử dụng được.`)) return;

      try {
        const temporaryPassword = await usersStore.resetUserPassword(user.id);
        passwordResetResult.value = {
          fullName: user.fullName,
          email: user.email,
          temporaryPassword
        };
        success('Đã cấp lại mật khẩu. Hãy sao chép và gửi an toàn cho người dùng.');
      } catch (err) {
        error(err.message || 'Không thể cấp lại mật khẩu');
      }
    }

    async function copyTemporaryPassword() {
      if (!passwordResetResult.value) return;

      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error('Trình duyệt không hỗ trợ sao chép tự động');
        }
        await navigator.clipboard.writeText(passwordResetResult.value.temporaryPassword);
        success('Đã sao chép mật khẩu tạm thời');
      } catch (err) {
        error(err.message || 'Không thể sao chép mật khẩu');
      }
    }

    function closePasswordResetModal() {
      passwordResetResult.value = null;
    }

    function editUser(user) {
      selectedUserForPermissions.value = { ...user }; // Clone user object
      showPermissionsModal.value = true;
    }
    
    async function saveUserPermissions() {
      if (!selectedUserForPermissions.value) return;
      
      try {
        const user = selectedUserForPermissions.value;
        const originalUser = usersStore.allUsers.value.find(u => u.id === user.id);
        
        // Update role if changed
        if (originalUser && originalUser.role !== user.role) {
          await usersStore.updateUserRole(user.id, user.role);
        }
        
        // Update status if changed
        if (originalUser && originalUser.isActive !== user.isActive) {
          await usersStore.updateUserStatus(user.id, user.isActive);
        }
        
        success(`Đã cập nhật quyền cho ${user.fullName}`);
        showPermissionsModal.value = false;
        selectedUserForPermissions.value = null;
      } catch (err) {
        error(err.message || 'Không thể cập nhật quyền');
      }
    }

    async function toggleUserStatus(user) {
      try {
        await usersStore.updateUserStatus(user.id, !user.isActive);
        success(`${user.isActive ? 'Vô hiệu hóa' : 'Kích hoạt'} người dùng thành công`);
      } catch (err) {
        error(err.message || 'Không thể cập nhật trạng thái người dùng');
      }
    }

    function confirmDeleteUser(user) {
      userToDelete.value = user;
    }

    async function deleteUser() {
      if (!userToDelete.value) return;
      
      try {
        await usersStore.deleteUser(userToDelete.value.id);
        success('Xóa người dùng thành công');
        userToDelete.value = null;
      } catch (err) {
        error(err.message || 'Không thể xóa người dùng');
      }
    }

    // Lifecycle
    onMounted(async () => {
      try {
        await usersStore.fetchUsers();
        await usersStore.fetchAuditLogs();
      } catch (err) {
        error('Không thể tải dữ liệu');
      }
    });

    return {
      // State
      searchQuery,
      roleFilter,
      statusFilter,
      currentPage,
      showAddUserModal,
      showPermissionsModal,
      passwordResetResult,
      userToDelete,
      newUser,
      isLoading,
      selectedUserForPermissions,
      // Device Permission State
      showUserDetailModal,
      showGrantPermissionModal,
      selectedUserDetail,
      isLoadingPermissions,
      isLoadingDevices,
      isGranting,
      availableDevices,
      availableGroups,
      grantForm,
      // Stats
      activeSessions,
      pendingRequests,
      lastAuditTime,
      systemLoad,
      // Computed
      filteredUsers,
      totalUsers,
      totalPages,
      paginationInfo,
      visiblePages,
      recentAuditLogs,
      // Methods
      getInitials,
      getRoleLabel,
      formatTime,
      getAuditIndicatorClass,
      formatAuditMessage,
      changePage,
      handleAddUser,
      handleResetPassword,
      copyTemporaryPassword,
      closePasswordResetModal,
      editUser,
      saveUserPermissions,
      toggleUserStatus,
      confirmDeleteUser,
      deleteUser,
      // Device Permission Methods
      getPermissionIcon,
      getPermissionLabel,
      viewUserDetail,
      closeUserDetailModal,
      openGrantPermissionModal,
      closeGrantPermissionModal,
      handleGrantPermission,
      revokePermission
    };
  }
};
</script>

<style scoped>
.users-management-page {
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

.users-management-page .header-actions > .btn {
  border: 1px solid #0095ad;
  background: #0095ad;
  color: #fff;
  box-shadow: 0 4px 12px rgba(0, 149, 173, 0.24);
}

.users-management-page .header-actions > .btn:hover:not(:disabled) {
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
  border-radius: 8px;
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
  border-color: #dce7ea;
  background: #f1f6f7;
  color: var(--text-primary);
}

.btn-secondary:hover:not(:disabled) {
  border-color: #a9cbd1;
  background: #e4f0f2;
  color: var(--primary-dark);
}

/* Stats Grid */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
  margin-bottom: 32px;
}

.stat-card {
  background: white;
  border-radius: 12px;
  padding: 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
  position: relative;
}

.stat-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1px;
  color: #64748B;
  margin-bottom: 8px;
}

.stat-value {
  font-size: 36px;
  font-weight: 700;
  color: #1E293B;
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

.security-card {
  background: linear-gradient(135deg, #005B71 0%, #007A96 100%);
  color: white;
}

.security-content {
  flex: 1;
}

.security-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1px;
  color: rgba(255,255,255,0.7);
  margin-bottom: 8px;
}

.security-status {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 4px;
}

.security-meta {
  font-size: 12px;
  color: rgba(255,255,255,0.6);
}

.security-icon {
  font-size: 32px;
  color: rgba(255,255,255,0.3);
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

.table-filters {
  display: flex;
  gap: 12px;
}

.search-input {
  padding: 8px 16px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  font-size: 14px;
  width: 200px;
}

.filter-select {
  padding: 8px 16px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  font-size: 14px;
  background: white;
}

/* Users Table */
.users-table {
  overflow-x: auto;
}

.users-table table {
  width: 100%;
  border-collapse: collapse;
}

.users-table th {
  text-align: left;
  padding: 16px 24px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1px;
  color: #64748B;
  border-bottom: 1px solid #F1F5F9;
}

.users-table td {
  padding: 16px 24px;
  border-bottom: 1px solid #F1F5F9;
}

.users-table tr:last-child td {
  border-bottom: none;
}

.user-inactive {
  opacity: 0.6;
}

.user-profile {
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  overflow: hidden;
  background: #E2E8F0;
}

.user-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #005B71;
  color: white;
  font-size: 14px;
  font-weight: 600;
}

.user-name {
  font-weight: 600;
  color: #1E293B;
  margin-bottom: 2px;
}

.user-email {
  font-size: 13px;
  color: #64748B;
}

.role-badge {
  padding: 4px 12px;
  border-radius: 20px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.5px;
}

.role-admin {
  background: #FEE2E2;
  color: #DC2626;
}

.role-user {
  background: #FEF3C7;
  color: #D97706;
}

.activity-info {
  display: flex;
  flex-direction: column;
}

.activity-time {
  font-weight: 500;
  color: #1E293B;
}

.activity-location {
  font-size: 12px;
  color: #94A3B8;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 11px;
  font-weight: 600;
}

.status-badge i {
  font-size: 8px;
}

.status-online {
  background: #D1FAE5;
  color: #059669;
}

.status-offline {
  background: #F1F5F9;
  color: #64748B;
}

.action-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.btn-icon {
  width: 32px;
  height: 32px;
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
  transform: translateY(-1px);
  border-color: #b6d2d7;
  background: #e5f1f3;
  color: var(--primary-dark);
}

.btn-delete:hover {
  border-color: #f0b5b5;
  background: #fee9e9;
  color: #a52f2f;
}

.btn-icon.action-view {
  border-color: #c9e2e6;
  background: #edf6f7;
  color: #00677d;
}

.btn-icon.action-view:hover {
  border-color: #9dcbd2;
  background: #dceef1;
  color: #004a5c;
}

.btn-icon.action-edit {
  border-color: #d8dced;
  background: #f2f3f9;
  color: #59658c;
}

.btn-icon.action-edit:hover {
  border-color: #c3cbe3;
  background: #e7eaf4;
  color: #414d78;
}

.btn-icon.action-reset {
  border-color: #cbdcf1;
  background: #eff6ff;
  color: #315d91;
}

.btn-icon.action-reset:hover {
  border-color: #a9c5e8;
  background: #e0edff;
  color: #244a78;
}

.temporary-password-value {
  margin-top: 16px;
  padding: 14px;
  border: 1px solid #dbe5ed;
  border-radius: 8px;
  background: #f6f9fa;
  text-align: center;
  overflow-wrap: anywhere;
}

.temporary-password-value code {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 1px;
}

.btn-icon.action-toggle {
  border-color: #eadbbd;
  background: #fbf6eb;
  color: #8a641c;
}

.btn-icon.action-toggle:hover {
  border-color: #e4c98f;
  background: #f7edda;
  color: #72500f;
}

/* Pagination */
.pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-top: 1px solid #F1F5F9;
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
  background: #eaf3f5;
  border-color: #a9cbd1;
  color: var(--primary-dark);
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

/* Audit Section */
.audit-section {
  background: white;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
  margin-bottom: 24px;
}

.audit-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.audit-header h3 {
  font-size: 16px;
  font-weight: 600;
  color: #1E293B;
  margin: 0;
}

.audit-badge {
  padding: 4px 10px;
  background: #FEF3C7;
  color: #92400E;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.5px;
  border-radius: 4px;
}

.audit-description {
  font-size: 13px;
  color: #64748B;
  margin-bottom: 20px;
}

.audit-logs {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.audit-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.audit-indicator {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-top: 6px;
  flex-shrink: 0;
}

.indicator-success { background: #10B981; }
.indicator-danger { background: #EF4444; }
.indicator-warning { background: #F59E0B; }
.indicator-info { background: #00A3AD; }

.audit-content {
  flex: 1;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.audit-text {
  font-size: 13px;
  color: #1E293B;
}

.audit-time {
  font-size: 12px;
  color: #94A3B8;
}

/* Help Card */
.help-card {
  background: #1E293B;
  border-radius: 12px;
  padding: 24px;
  color: white;
}

.help-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.help-header h3 {
  font-size: 16px;
  font-weight: 600;
  margin: 0;
}

.btn-add-help {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: rgba(255,255,255,0.1);
  color: white;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.help-links {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 24px;
}

.help-link {
  display: flex;
  align-items: center;
  gap: 12px;
  color: rgba(255,255,255,0.7);
  text-decoration: none;
  font-size: 13px;
  transition: color 0.2s;
}

.help-link:hover {
  color: white;
}

.help-link i {
  color: #00A3AD;
}

.system-load {
  border-top: 1px solid rgba(255,255,255,0.1);
  padding-top: 16px;
}

.load-label {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 1px;
  color: rgba(255,255,255,0.5);
  margin-bottom: 8px;
}

.load-bar {
  height: 4px;
  background: rgba(255,255,255,0.1);
  border-radius: 2px;
  overflow: hidden;
}

.load-progress {
  height: 100%;
  background: #00A3AD;
  border-radius: 2px;
  transition: width 0.3s;
}

/* Modal */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 20px;
}

.modal-container {
  background: white;
  border-radius: 12px;
  width: 100%;
  max-width: 480px;
  max-height: 90vh;
  overflow-y: auto;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid #F1F5F9;
}

.modal-header h3 {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
}

.btn-close {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: #64748B;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-body {
  padding: 24px;
}

.form-group {
  margin-bottom: 20px;
}

.form-group label {
  display: block;
  font-size: 13px;
  font-weight: 500;
  color: #64748B;
  margin-bottom: 8px;
}

.form-group input,
.form-group select {
  width: 100%;
  padding: 12px 16px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  font-size: 14px;
  transition: border-color 0.2s;
}

.form-group input:focus,
.form-group select:focus {
  outline: none;
  border-color: #005B71;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 20px 24px;
  border-top: 1px solid #F1F5F9;
}

@media (max-width: 1024px) {
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .header-actions {
    margin-top: 16px;
  }
  
  .section-header {
    position: relative;
  }
}

@media (max-width: 768px) {
  .stats-grid {
    grid-template-columns: 1fr;
  }
  
  .table-filters {
    flex-direction: column;
  }
  
  .search-input {
    width: 100%;
  }
  
  .users-management-page {
    padding: 16px;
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

/* User Detail Modal Styles */
.modal-large {
  max-width: 700px;
}

.user-detail-section {
  margin-bottom: 24px;
}

.user-detail-header {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 16px;
  background: var(--bg-secondary, #F8FAFC);
  border-radius: 12px;
}

.user-avatar-large {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  overflow: hidden;
  background: #E2E8F0;
  flex-shrink: 0;
}

.avatar-placeholder-large {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #005B71;
  color: white;
  font-size: 24px;
  font-weight: 600;
}

.user-avatar-large img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.user-detail-info h4 {
  font-size: 20px;
  font-weight: 600;
  color: #1E293B;
  margin: 0 0 4px 0;
}

.user-detail-email {
  font-size: 14px;
  color: #64748B;
  margin: 0 0 12px 0;
}

.user-detail-badges {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

/* Device Permissions Section */
.device-permissions-section {
  border-top: 1px solid #E2E8F0;
  padding-top: 24px;
}

.section-header-flex {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.section-header-flex h4 {
  font-size: 16px;
  font-weight: 600;
  color: #1E293B;
  margin: 0;
}

.btn-sm {
  padding: 6px 14px;
  font-size: 13px;
}

.loading-state {
  text-align: center;
  padding: 40px;
  color: #64748B;
}

.loading-state i {
  font-size: 24px;
  margin-bottom: 8px;
  display: block;
}

.empty-state {
  text-align: center;
  padding: 40px;
  color: #94A3B8;
}

.empty-state i {
  font-size: 32px;
  margin-bottom: 12px;
  display: block;
}

.permissions-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.permission-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: white;
  border: 1px solid #E2E8F0;
  border-radius: 10px;
  transition: all 0.2s;
}

.permission-item:hover {
  border-color: #CBD5E1;
  box-shadow: 0 2px 8px rgba(0,0,0,0.04);
}

.permission-device {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
}

.device-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: #F1F5F9;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #005B71;
  font-size: 18px;
  flex-shrink: 0;
}

.device-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.device-name {
  font-weight: 500;
  color: #1E293B;
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.device-code {
  font-size: 12px;
  color: #94A3B8;
}

.permission-type {
  flex-shrink: 0;
}

.perm-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 500;
}

.perm-view {
  background: #DBEAFE;
  color: #1D4ED8;
}

.perm-control {
  background: #FEF3C7;
  color: #92400E;
}

.permission-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  font-size: 12px;
  color: #64748B;
  flex-shrink: 0;
}

.granted-by {
  font-weight: 500;
}

.granted-at {
  color: #94A3B8;
}

.btn-revoke:hover {
  background: #FEE2E2;
  color: #DC2626;
}

/* Grant Permission Form Styles */
.user-info-display {
  padding: 12px 16px;
  background: #F8FAFC;
  border-radius: 8px;
  font-weight: 500;
  color: #1E293B;
}

.required {
  color: #DC2626;
}

.loading-hint {
  font-size: 12px;
  color: #64748B;
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 6px;
}

.permission-options {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.permission-option {
  cursor: pointer;
  border: 2px solid #E2E8F0;
  border-radius: 10px;
  padding: 16px;
  transition: all 0.2s;
  text-align: center;
}

.permission-option:hover {
  border-color: #CBD5E1;
}

.permission-option.active {
  border-color: #005B71;
  background: #F0FDFA;
}

.permission-option input {
  display: none;
}

.option-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.option-content i {
  font-size: 20px;
  color: #64748B;
}

.permission-option.active .option-content i {
  color: #005B71;
}

.option-title {
  font-weight: 600;
  font-size: 14px;
  color: #1E293B;
}

.option-desc {
  font-size: 12px;
  color: #64748B;
}

/* Spin animation */
.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@media (max-width: 640px) {
  .permission-options {
    grid-template-columns: 1fr;
  }

  .permission-item {
    flex-wrap: wrap;
  }

  .permission-meta {
    align-items: flex-start;
    width: 100%;
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px solid #F1F5F9;
  }
}
</style>
