<template>
  <Layout>
    <div class="devices-page">
      <!-- Modern Header -->
      <div class="page-header">
        <div class="header-content">
          <div class="header-icon">
            <i class="bi bi-cpu"></i>
          </div>
          <div class="header-text">
            <div class="section-label">THIẾT BỊ IOT</div>
            <h1 class="page-title">Quản lý thiết bị</h1>
            <p class="page-description">
              Quản lý và giám sát tất cả thiết bị IoT trong hệ thống.
              Cấu hình, điều khiển và theo dõi trạng thái thiết bị.
            </p>
          </div>
        </div>
        <div class="header-actions" v-if="isAdmin">
          <button class="btn btn-primary" @click="showAddModal = true">
            <i class="bi bi-plus-lg"></i> Thêm thiết bị
          </button>
        </div>
      </div>

      <!-- Filters -->
      <div class="filters-bar">
        <div class="search-box">
          <i class="bi bi-search"></i>
          <input 
            type="text" 
            v-model="searchQuery"
            @input="handleSearch"
            placeholder="Tìm kiếm thiết bị..."
          >
        </div>
        <select v-model="statusFilter" class="filter-select">
          <option value="all">Tất cả trạng thái</option>
          <option value="online">Đang hoạt động</option>
          <option value="offline">Ngắt kết nối</option>
        </select>
        <select v-model="typeFilter" class="filter-select">
          <option value="all">Tất cả loại</option>
          <option value="sensor">Cảm biến</option>
          <option value="actuator">Thiết bị điều khiển</option>
          <option value="gateway">Gateway</option>
        </select>
        <select v-model="groupFilter" class="filter-select" @change="handleGroupFilter">
          <option value="all">Tất cả khu vực</option>
          <option v-for="group in groups" :key="group.id" :value="String(group.id)">
            {{ group.name }}
          </option>
        </select>
        <button v-if="isAdmin" class="btn btn-secondary group-manager-btn" @click="openGroupManager">
          <i class="bi bi-grid"></i> Quản lý nhóm
        </button>
        <button class="btn btn-secondary btn-refresh" @click="refreshData" title="Làm mới danh sách">
          <i class="bi bi-arrow-clockwise" :class="{ 'spin': isLoading }"></i>
        </button>
      </div>

      <!-- Devices Table -->
      <div class="devices-table-container">
        <table class="devices-table" v-if="paginatedDevices.length > 0">
          <thead>
            <tr>
              <th class="col-device-id">Mã thiết bị</th>
              <th class="col-name">Thiết bị</th>
              <th class="col-type">Loại thiết bị</th>
              <th class="col-status">Kết nối</th>
              <th class="col-active">Giám sát</th>
              <th>Nguồn / Pin</th>
              <th class="col-last-seen">Hoạt động gần nhất</th>
              <th class="col-actions">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="device in paginatedDevices"
              :key="device.id"
              class="device-row"
              :class="{ 'inactive': device.isActive === false }"
            >
              <td class="col-device-id">
                <div class="device-id">
                  <span class="device-id-tag">{{ device.deviceCode || device.id }}</span>
                </div>
              </td>
              <td class="col-name">
                <div class="device-name-cell">
                  <img
                    v-if="device.imageUrl"
                    :src="device.imageUrl"
                    :alt="`Ảnh ${device.name}`"
                    class="device-image-thumb"
                    loading="lazy"
                  >
                  <span v-else class="device-image-placeholder">
                    <i class="bi bi-cpu"></i>
                  </span>
                  <div class="device-name-cell-text">
                    <div class="device-name">{{ device.name || 'Chưa đặt tên' }}</div>
                    <div class="device-location">{{ device.location || 'Chưa cập nhật vị trí' }}</div>
                  </div>
                </div>
              </td>
              <td class="col-type">
                <span class="type-badge" :class="device.deviceType || 'unknown'">
                  {{ formatDeviceType(device.deviceType) }}
                </span>
              </td>
              <td class="col-status">
                <div class="status-cell" :class="device.isOnline ? 'online' : 'offline'">
                  <span class="status-dot"></span>
                  <span class="status-text">{{ device.isOnline ? 'Đang kết nối' : 'Ngoại tuyến' }}</span>
                </div>
              </td>
              <td class="col-active">
                <button
                  v-if="isAdmin"
                  class="btn-icon"
                  :class="device.isActive !== false ? 'active' : 'inactive'"
                  @click="toggleDeviceActive(device)"
                  :title="device.isActive !== false ? 'Tắt giám sát và xử lý dữ liệu' : 'Bật giám sát và xử lý dữ liệu'"
                >
                  <i :class="device.isActive !== false ? 'bi bi-toggle-on' : 'bi bi-toggle-off'"></i>
                </button>
                <span v-else class="active-badge" :class="device.isActive !== false ? 'active' : 'inactive'">
                  {{ device.isActive !== false ? 'Đang bật' : 'Đã tắt' }}
                </span>
              </td>
              <td class="col-power">
                <div class="battery-cell" v-if="device.batteryLevel !== null && device.batteryLevel !== undefined">
                  <div class="battery-bar">
                    <div class="battery-fill" :style="{ width: device.batteryLevel + '%' }" :class="getBatteryClass(device.batteryLevel)"></div>
                  </div>
                  <span class="battery-text">{{ device.batteryLevel }}%</span>
                </div>
                <span v-if="device.powerStatus" class="power-status">
                  <i class="bi bi-lightning-charge"></i> {{ device.powerStatus }}
                </span>
                <span v-if="(device.batteryLevel === null || device.batteryLevel === undefined) && !device.powerStatus" class="table-muted">
                  Chưa cập nhật
                </span>
              </td>
              <td class="col-last-seen">
                <span
                  class="last-seen"
                  :class="{ 'recent': device.isOnline && isRecent(device.lastSeenAt) }"
                  :title="formatDateTime(device.lastSeenAt)"
                >
                  {{ formatLastSeen(device.lastSeenAt) }}
                </span>
              </td>
              <td class="col-actions">
                <div class="action-buttons">
                  <button class="btn-icon action-view" @click="viewDevice(device)" title="Xem chi tiết">
                    <i class="bi bi-eye"></i>
                  </button>
                  <button
                    v-if="isAdmin"
                    class="btn-icon"
                    :class="['action-connection', device.isOnline ? 'online' : 'offline']"
                    @click="toggleDeviceConnection(device)"
                    :title="device.isOnline ? 'Ngắt kết nối' : 'Kết nối'"
                  >
                    <i :class="device.isOnline ? 'bi bi-wifi' : 'bi bi-wifi-off'"></i>
                  </button>
                  <button v-if="isAdmin" class="btn-icon action-edit" @click="editDevice(device)" title="Sửa">
                    <i class="bi bi-pencil"></i>
                  </button>
                  <button v-if="canControl(device) && device.isActive !== false" class="btn-icon action-control" @click="controlDevice(device)" title="Điều khiển">
                    <i class="bi bi-sliders"></i>
                  </button>
                  <button v-if="isAdmin" class="btn-icon danger action-delete" @click="confirmDelete(device)" title="Xóa">
                    <i class="bi bi-trash"></i>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
        <div v-if="paginatedDevices.length === 0" class="empty-state">
          <i class="bi bi-hdd-network"></i>
          <div>Không tìm thấy thiết bị nào</div>
        </div>
      </div>

      <!-- Pagination -->
      <div v-if="filteredDevices.length > 0" class="pagination-wrapper">
        <div class="pagination">
          <span class="pagination-info">
            Hiển thị {{ paginatedDevices.length }} / {{ filteredDevices.length }} thiết bị
            <template v-if="totalPages > 1"> | Trang {{ currentPage }} / {{ totalPages }}</template>
          </span>
          <div v-if="totalPages > 1" class="pagination-controls">
            <button class="pagination-btn" @click="prevPage" :disabled="currentPage === 1">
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
            <button class="pagination-btn" @click="nextPage" :disabled="currentPage === totalPages">
              <i class="bi bi-chevron-right"></i>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Add/Edit Device Modal -->
    <DeviceModal
      v-if="showAddModal || editingDevice"
      :device="editingDevice"
      @save="saveDevice"
      @close="closeModal"
    />

    <!-- Device Group Manager -->
    <div v-if="showGroupManager" class="modal-overlay" @click.self="closeGroupManager">
      <div class="modal-container group-manager-modal">
        <div class="modal-header">
          <h3>Phân chia nhóm thiết bị</h3>
          <button class="modal-close" @click="closeGroupManager"><i class="bi bi-x-lg"></i></button>
        </div>
        <div class="modal-body group-manager-body">
          <div class="group-form">
            <div class="group-form-row">
              <div class="form-group">
                <label>Tên khu vực / nhóm <span class="required">*</span></label>
                <input v-model="groupForm.name" class="form-input" placeholder="Ví dụ: Tầng 1 - Phòng khách">
              </div>
              <div class="form-group">
                <label>Màu đại diện</label>
                <input v-model="groupForm.color" type="color" class="color-input">
              </div>
            </div>
            <div class="group-form-row">
              <div class="form-group">
                <label>Nhóm cha</label>
                <select v-model="groupForm.parentId" class="form-select">
                  <option value="">Không có</option>
                  <option v-for="group in groups" :key="group.id" :value="String(group.id)" :disabled="editingGroupId === group.id">
                    {{ group.name }}
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>Thứ tự</label>
                <input v-model.number="groupForm.sortOrder" type="number" min="0" class="form-input">
              </div>
            </div>
            <div class="form-group">
              <label>Mô tả</label>
              <input v-model="groupForm.description" class="form-input" placeholder="Khu vực giám sát và điều khiển">
            </div>
            <div class="group-form-actions">
              <button class="btn btn-primary" :disabled="!groupForm.name.trim() || isSavingGroup" @click="saveGroup">
                <i :class="editingGroupId ? 'bi bi-check-lg' : 'bi bi-plus-lg'"></i>
                {{ editingGroupId ? 'Lưu nhóm' : 'Thêm nhóm' }}
              </button>
              <button v-if="editingGroupId" class="btn btn-secondary" @click="resetGroupForm">Hủy</button>
            </div>
          </div>

          <div class="group-list-panel">
            <div class="group-list-header">
              <span>Nhóm hiện có</span>
              <span class="group-count">{{ groups.length }}</span>
            </div>
            <div v-if="groups.length === 0" class="group-empty">Chưa có nhóm thiết bị</div>
            <button
              v-for="group in groups"
              :key="group.id"
              type="button"
              class="group-list-item"
              :class="{ active: selectedGroupId === group.id }"
              @click="selectGroup(group)"
            >
              <span class="group-color" :style="{ background: group.color || '#005B71' }"></span>
              <span class="group-name">{{ group.name }}</span>
              <span class="group-device-count">{{ group.devices?.length || 0 }}</span>
              <i class="bi bi-chevron-right"></i>
            </button>
          </div>

          <div class="group-members-panel">
            <template v-if="selectedGroupId">
              <div class="member-panel-header">
                <div>
                  <strong>{{ selectedGroup?.name }}</strong>
                  <span>Chọn thiết bị thuộc khu vực này</span>
                </div>
                <button class="icon-button" title="Sửa nhóm" @click="startEditGroup(selectedGroup)"><i class="bi bi-pencil"></i></button>
              </div>
              <input v-model="memberSearch" class="member-search" placeholder="Tìm thiết bị để phân nhóm...">
              <div class="member-list">
                <label v-for="device in filteredMemberDevices" :key="device.id" class="member-item">
                  <input type="checkbox" :value="device.id" v-model="selectedMemberIds">
                  <span class="member-device-info">
                    <strong>{{ device.name }}</strong>
                    <small>{{ device.deviceCode }} · {{ device.location || 'Chưa có vị trí' }}</small>
                  </span>
                </label>
              </div>
              <div class="member-actions">
                <button class="btn btn-danger" :disabled="isDeletingGroup" @click="deleteSelectedGroup"><i class="bi bi-trash"></i> Xóa nhóm</button>
                <button class="btn btn-primary" :disabled="isSavingMembers" @click="saveGroupMembers">Lưu phân chia</button>
              </div>
            </template>
            <div v-else class="group-empty-large">
              <i class="bi bi-grid-3x3-gap"></i>
              <span>Chọn một nhóm để phân thiết bị</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Delete Confirmation -->
    <ConfirmModal
      v-if="deletingDevice"
      title="Xác nhận xóa"
      :message="`Bạn có chắc muốn xóa thiết bị '${deletingDevice.name}'?`"
      @confirm="deleteDevice"
      @cancel="deletingDevice = null"
    />

    <!-- Notification Confirmation -->
    <ConfirmModal
      v-if="notificationDevice"
      title="Xác nhận tắt thông báo"
      :message="`Bạn có chắc muốn tắt thông báo cho thiết bị '${notificationDevice.name}'?`"
      confirm-text="Tắt thông báo"
      cancel-text="Hủy"
      @confirm="confirmToggleDeviceActive"
      @cancel="notificationDevice = null"
    />

    <!-- Connection Confirmation -->
    <ConfirmModal
      v-if="connectionDevice"
      title="Xác nhận ngắt kết nối"
      :message="`Bạn có chắc muốn ngắt kết nối thiết bị '${connectionDevice.name}'?`"
      confirm-text="Ngắt kết nối"
      cancel-text="Hủy"
      @confirm="confirmToggleDeviceConnection"
      @cancel="connectionDevice = null"
    />

    <!-- Device Detail Modal -->
    <DeviceDetailModal
      v-if="viewingDevice"
      :device="viewingDevice"
      @close="viewingDevice = null"
      @edit="editDevice(viewingDevice)"
    />
  </Layout>
</template>

<script>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import Layout from '../components/Layout/Layout.vue';
import DeviceModal from '../components/Devices/DeviceModal.vue';
import DeviceDetailModal from '../components/Devices/DeviceDetailModal.vue';
import ConfirmModal from '../components/Common/ConfirmModal.vue';
import devicesStore from '../stores/devices.js';
import authStore from '../stores/auth.js';
import socketStore from '../stores/socket.js';
import { useToast } from '../composables/useToast.js';

export default {
  name: 'DevicesView',
  components: {
    Layout,
    DeviceModal,
    DeviceDetailModal,
    ConfirmModal
  },
  setup() {
    const router = useRouter();
    const { success, error } = useToast();
    
    // State
    const isLoading = ref(false);
    const editingDevice = ref(null);
    const deletingDevice = ref(null);
    const notificationDevice = ref(null);
    const connectionDevice = ref(null);
    const viewingDevice = ref(null);
    const showAddModal = ref(false);
    const searchQuery = ref('');
    const statusFilter = ref('all');
    const typeFilter = ref('all');
    const groupFilter = ref('all');
    const showGroupManager = ref(false);
    const selectedGroupId = ref(null);
    const editingGroupId = ref(null);
    const memberSearch = ref('');
    const selectedMemberIds = ref([]);
    const isSavingGroup = ref(false);
    const isSavingMembers = ref(false);
    const isDeletingGroup = ref(false);
    const groupForm = ref({ name: '', description: '', color: '#005B71', parentId: '', sortOrder: 0 });
    const currentPage = ref(1);
    const itemsPerPage = ref(12);
    
    // Computed - use store's filter system
    const devices = computed(() => devicesStore.allDevices.value);
    const isAdmin = computed(() => authStore.isAdmin.value);
    const groups = computed(() => devicesStore.groups.value);
    const filteredDevices = computed(() => devicesStore.filteredDevices.value);
    const selectedGroup = computed(() => groups.value.find(group => group.id === selectedGroupId.value) || null);
    const filteredMemberDevices = computed(() => {
      const query = memberSearch.value.trim().toLowerCase();
      if (!query) return devices.value;
      return devices.value.filter(device => `${device.name} ${device.deviceCode} ${device.location || ''}`.toLowerCase().includes(query));
    });

    // Pagination computed
    const totalPages = computed(() => Math.ceil(filteredDevices.value.length / itemsPerPage.value));
    const paginatedDevices = computed(() => {
      const start = (currentPage.value - 1) * itemsPerPage.value;
      const end = start + itemsPerPage.value;
      return filteredDevices.value.slice(start, end);
    });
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
    
    // Methods
    async function refreshData() {
      isLoading.value = true;
      try {
        await Promise.all([devicesStore.fetchDevices(), devicesStore.fetchGroups()]);
      } finally {
        isLoading.value = false;
      }
    }
    
    function handleSearch() {
      devicesStore.setFilters({ search: searchQuery.value });
    }
    
    function handleStatusFilter() {
      devicesStore.setFilters({ status: statusFilter.value });
    }
    
    function handleTypeFilter() {
      devicesStore.setFilters({ type: typeFilter.value });
    }

    function handleGroupFilter() {
      devicesStore.setFilters({ groupId: groupFilter.value });
      currentPage.value = 1;
    }

    function prevPage() {
      if (currentPage.value > 1) {
        currentPage.value--;
      }
    }

    function nextPage() {
      if (currentPage.value < totalPages.value) {
        currentPage.value++;
      }
    }

    function goToPage(page) {
      currentPage.value = page;
    }
    
    function viewDevice(device) {
      viewingDevice.value = device;
    }
    
    function editDevice(device) {
      if (!isAdmin.value) return;
      viewingDevice.value = null;
      editingDevice.value = { ...device };
      showAddModal.value = false;
    }
    
    function confirmDelete(device) {
      deletingDevice.value = device;
    }
    
    async function deleteDevice() {
      if (!deletingDevice.value) return;
      
      try {
        await devicesStore.deleteDevice(deletingDevice.value.id);
        success('Đã xóa thiết bị thành công');
        deletingDevice.value = null;
      } catch (err) {
        error('Không thể xóa thiết bị: ' + err.message);
      }
    }
    
    async function saveDevice(deviceData) {
      try {
        if (editingDevice.value) {
          await devicesStore.updateDevice(editingDevice.value.id, deviceData);
          success('Đã cập nhật thiết bị thành công');
        } else {
          await devicesStore.createDevice(deviceData);
          success('Đã thêm thiết bị mới thành công');
        }
        closeModal();
      } catch (err) {
        let errorMessage = 'Lỗi không xác định';

        if (err.name === 'TypeError' && err.message.includes('fetch')) {
          errorMessage = 'Không thể kết nối đến server. Vui lòng kiểm tra kết nối mạng và đảm bảo backend đang chạy.';
        } else if (err.message?.includes('Phiên đăng nhập hết hạn') || err.message?.includes('401')) {
          errorMessage = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
        } else if (err.message?.includes('đã tồn tại') || err.message?.includes('duplicate')) {
          errorMessage = `Mã thiết bị "${deviceData.deviceCode}" đã tồn tại trong hệ thống. Vui lòng chọn mã khác.`;
        } else if (err.message?.includes('Không tìm thấy thiết bị')) {
          errorMessage = 'Thiết bị không tồn tại hoặc đã bị xóa. Vui lòng tải lại trang.';
        } else if (err.message?.includes('Tạo thiết bị thất bại')) {
          errorMessage = 'Không thể tạo thiết bị. Vui lòng kiểm tra lại thông tin nhập vào.';
        } else if (err.message?.includes('Cập nhật thiết bị thất bại')) {
          errorMessage = 'Không thể cập nhật thiết bị. Vui lòng kiểm tra lại thông tin.';
        } else if (err.message?.includes('HTML thay vì JSON')) {
          errorMessage = 'Lỗi server: API không phản hồi đúng định dạng. Vui lòng liên hệ quản trị viên.';
        } else if (err.message) {
          errorMessage = err.message;
        }

        error(editingDevice.value ? `Lỗi cập nhật: ${errorMessage}` : `Lỗi thêm thiết bị: ${errorMessage}`);
      }
    }
    
    function closeModal() {
      showAddModal.value = false;
      editingDevice.value = null;
    }
    
    function controlDevice(device) {
      router.push({ path: '/control', query: { deviceId: device.id } });
    }

    function openGroupManager() {
      showGroupManager.value = true;
      resetGroupForm();
    }

    function closeGroupManager() {
      showGroupManager.value = false;
      resetGroupForm();
      selectedGroupId.value = null;
    }

    function resetGroupForm() {
      editingGroupId.value = null;
      groupForm.value = { name: '', description: '', color: '#005B71', parentId: '', sortOrder: 0 };
    }

    function startEditGroup(group) {
      if (!group) return;
      editingGroupId.value = group.id;
      groupForm.value = {
        name: group.name,
        description: group.description || '',
        color: group.color || '#005B71',
        parentId: group.parentId ? String(group.parentId) : '',
        sortOrder: group.sortOrder || 0
      };
    }

    async function saveGroup() {
      if (!groupForm.value.name.trim()) return;
      isSavingGroup.value = true;
      try {
        const payload = {
          ...groupForm.value,
          parentId: groupForm.value.parentId ? Number(groupForm.value.parentId) : null
        };
        if (editingGroupId.value) {
          await devicesStore.updateGroup(editingGroupId.value, payload);
          success('Đã cập nhật nhóm thiết bị');
        } else {
          const created = await devicesStore.createGroup(payload);
          selectedGroupId.value = created.id;
          success('Đã tạo nhóm thiết bị');
        }
        resetGroupForm();
      } catch (err) {
        error(err.message || 'Không thể lưu nhóm thiết bị');
      } finally {
        isSavingGroup.value = false;
      }
    }

    function selectGroup(group) {
      selectedGroupId.value = group.id;
      memberSearch.value = '';
      selectedMemberIds.value = devices.value
        .filter(device => device.groups?.some(item => item.id === group.id))
        .map(device => device.id);
    }

    async function saveGroupMembers() {
      if (!selectedGroupId.value) return;
      isSavingMembers.value = true;
      try {
        await devicesStore.setGroupMembers(selectedGroupId.value, selectedMemberIds.value);
        success('Đã phân chia thiết bị vào nhóm');
      } catch (err) {
        error(err.message || 'Không thể phân chia thiết bị');
      } finally {
        isSavingMembers.value = false;
      }
    }

    async function deleteSelectedGroup() {
      if (!selectedGroupId.value) return;
      isDeletingGroup.value = true;
      try {
        await devicesStore.deleteGroup(selectedGroupId.value);
        selectedGroupId.value = null;
        resetGroupForm();
        success('Đã xóa nhóm thiết bị');
      } catch (err) {
        error(err.message || 'Không thể xóa nhóm thiết bị');
      } finally {
        isDeletingGroup.value = false;
      }
    }

    function toggleDeviceActive(device) {
      if (device.isActive !== false) {
        notificationDevice.value = device;
        return;
      }
      confirmToggleDeviceActive(device);
    }

    async function confirmToggleDeviceActive(device = notificationDevice.value) {
      if (!device) return;
      try {
        await devicesStore.toggleDeviceActive(device.id);
        success(`Đã ${device.isActive !== false ? 'tắt' : 'bật'} thông báo cho thiết bị`);
      } catch (err) {
        error('Không thể thay đổi trạng thái: ' + err.message);
      } finally {
        notificationDevice.value = null;
      }
    }

    function toggleDeviceConnection(device) {
      if (device.isOnline) {
        connectionDevice.value = device;
        return;
      }
      confirmToggleDeviceConnection(device);
    }

    async function confirmToggleDeviceConnection(device = connectionDevice.value) {
      if (!device) return;
      try {
        const connect = !device.isOnline;
        await devicesStore.toggleDeviceConnection(device.id, connect);
        success(`Thiết bị đã ${connect ? 'kết nối' : 'ngắt kết nối'}`);
      } catch (err) {
        error('Không thể thay đổi kết nối: ' + err.message);
      } finally {
        connectionDevice.value = null;
      }
    }

    function formatDeviceType(type) {
      const types = {
        'sensor_node': 'Nút cảm biến',
        'sensor': 'Cảm biến',
        'actuator': 'Thiết bị chấp hành',
        'hybrid': 'Thiết bị lai',
        'gateway': 'Gateway',
        'camera': 'Camera',
        'utility': 'Thiết bị đo',
        'device': 'Thiết bị',
        'default': 'Thiết bị'
      };
      return types[type] || types.default;
    }

    function formatDateTime(timestamp) {
      if (!timestamp) return 'Chưa cập nhật';
      const date = new Date(timestamp);
      if (Number.isNaN(date.getTime())) return 'Chưa cập nhật';
      return date.toLocaleString('vi-VN');
    }

    function canControl(device) {
      // Check if device is controllable
      return devicesStore.canControlDevice(device.id) && (
             device.deviceType === 'actuator' ||
             device.deviceType === 'hybrid' ||
             device.actuators?.length > 0 ||
             device.pwmChannels?.length > 0);
    }

    function getBatteryClass(level) {
      if (level <= 20) return 'critical';
      if (level <= 50) return 'warning';
      return 'good';
    }

    function isRecent(timestamp) {
      if (!timestamp) return false;
      const time = new Date(timestamp).getTime();
      if (!Number.isFinite(time)) return false;
      const diff = Date.now() - time;
      return diff >= 0 && diff < 5 * 60 * 1000;
    }

    function formatLastSeen(timestamp) {
      if (!timestamp) return 'Chưa ghi nhận';
      const date = new Date(timestamp);
      if (Number.isNaN(date.getTime())) return 'Chưa ghi nhận';
      const now = new Date();
      const diffMs = now - date;
      if (diffMs < 0) return 'Vừa ghi nhận';
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);

      if (diffMins < 1) return 'Vừa xong';
      if (diffMins < 60) return `${diffMins} phút trước`;
      if (diffHours < 24) return `${diffHours} giờ trước`;
      if (diffDays < 7) return `${diffDays} ngày trước`;
      return date.toLocaleDateString('vi-VN');
    }
    
    // Socket handlers
    function handleDeviceStatus(data) {
      devicesStore.updateDeviceStatus(data.id || data.deviceId, data);
    }
    
    // Watch filter changes
    watch([searchQuery, statusFilter, typeFilter, groupFilter], () => {
      handleSearch();
      handleStatusFilter();
      handleTypeFilter();
      currentPage.value = 1; // Reset to page 1 when filters change
    });

    // Lifecycle
    onMounted(async () => {
      // Bộ lọc được lưu ở store nên tồn tại xuyên trang; khi quay lại trang phải xóa
      // bộ lọc cũ để giao diện (ô tìm kiếm trống, các select mặc định) khớp với kết quả.
      devicesStore.setFilters({ search: '', status: 'all', type: 'all', groupId: 'all' });
      currentPage.value = 1;
      await refreshData();
      socketStore.on('device:status', handleDeviceStatus);

      // Check for deviceId in query params
      const deviceId = router.currentRoute.value?.query?.deviceId;
      if (deviceId) {
        const device = devices.value.find(d => d.id == deviceId);
        if (device) {
          viewDevice(device);
        }
      }

      const editId = router.currentRoute.value?.query?.editId;
      if (editId) {
        const device = devices.value.find(d => String(d.id) === String(editId));
        if (device && isAdmin.value) {
          editDevice(device);
        }
      }
    });
    
    onUnmounted(() => {
      socketStore.off('device:status', handleDeviceStatus);
    });
    
    return {
      devices,
      isLoading,
      searchQuery,
      statusFilter,
      typeFilter,
      currentPage,
      itemsPerPage,
      totalPages,
      paginatedDevices,
      visiblePages,
      groupFilter,
      groups,
      showGroupManager,
      selectedGroupId,
      selectedGroup,
      editingGroupId,
      memberSearch,
      selectedMemberIds,
      filteredMemberDevices,
      groupForm,
      isSavingGroup,
      isSavingMembers,
      isDeletingGroup,
      showAddModal,
      editingDevice,
      deletingDevice,
      notificationDevice,
      connectionDevice,
      viewingDevice,
      isAdmin,
      filteredDevices,
      refreshData,
      handleSearch,
      handleStatusFilter,
      handleTypeFilter,
      handleGroupFilter,
      openGroupManager,
      closeGroupManager,
      resetGroupForm,
      startEditGroup,
      saveGroup,
      selectGroup,
      saveGroupMembers,
      deleteSelectedGroup,
      prevPage,
      nextPage,
      goToPage,
      viewDevice,
      editDevice,
      confirmDelete,
      deleteDevice,
      saveDevice,
      closeModal,
      controlDevice,
      toggleDeviceActive,
      confirmToggleDeviceActive,
      toggleDeviceConnection,
      confirmToggleDeviceConnection,
      formatDeviceType,
      formatDateTime,
      canControl,
      getBatteryClass,
      isRecent,
      formatLastSeen
    };
  }
};
</script>

<style scoped>
.devices-page {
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

.devices-page .header-actions > .btn,
.devices-page .filters-bar > .btn {
  border: 1px solid #0095ad;
  background: #0095ad;
  color: #fff;
  box-shadow: 0 4px 12px rgba(0, 149, 173, 0.24);
  transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
}

.devices-page .header-actions > .btn:hover:not(:disabled),
.devices-page .filters-bar > .btn:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: #00839a;
  background: #00839a;
  color: #fff;
  box-shadow: 0 5px 14px rgba(0, 131, 154, 0.28);
}

.devices-page .header-actions > .btn:disabled,
.devices-page .filters-bar > .btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  box-shadow: none;
}

.btn-refresh {
  min-width: 44px;
  justify-content: center;
}

.filters-bar {
  display: flex;
  gap: 12px;
  margin-bottom: 24px;
  align-items: center;
}

.search-box {
  position: relative;
  flex: 1;
  max-width: 400px;
}

.search-box i {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-secondary);
}

.search-box input {
  width: 100%;
  padding: 10px 12px 10px 36px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  font-size: 14px;
  background: #fff;
  color: var(--text-primary);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.filter-select {
  padding: 10px 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background: white;
  font-size: 14px;
  min-width: 150px;
  color: var(--text-primary);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.search-box input:focus,
.filter-select:focus,
.form-input:focus,
.form-select:focus,
.member-search:focus {
  outline: none;
  border-color: var(--primary-color);
  box-shadow: 0 0 0 3px rgba(0, 91, 113, 0.1);
}

.group-manager-btn {
  white-space: nowrap;
}

.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.5);
}

.modal-container {
  width: 100%;
  max-height: 90vh;
  overflow: hidden;
  background: white;
  border: 1px solid var(--border-color);
  border-radius: 12px;
  box-shadow: var(--shadow-lg);
}

.group-manager-modal { max-width: 980px; max-height: calc(100vh - 40px); }
.modal-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-bottom: 1px solid var(--border-color); }
.modal-header h3 { margin: 0; font-size: 18px; }
.modal-close { width: 34px; height: 34px; border: 0; border-radius: 7px; background: transparent; cursor: pointer; color: var(--text-secondary); transition: background-color 0.2s ease, color 0.2s ease; }
.modal-close:hover { background: var(--bg-secondary); color: var(--primary-color); }
.modal-body { padding: 20px; }
.group-manager-body { display: grid; grid-template-columns: minmax(220px, 0.9fr) 180px minmax(280px, 1.3fr); gap: 16px; height: min(620px, calc(100vh - 140px)); min-height: 420px; overflow-y: auto; }
.group-form, .group-list-panel, .group-members-panel { border: 1px solid var(--border-color); border-radius: 8px; min-height: 0; }
.group-form { padding: 16px; overflow-y: auto; }
.group-list-panel, .group-members-panel { overflow-y: auto; }
.group-form-row { display: grid; grid-template-columns: 1fr 110px; gap: 12px; }
.form-group { margin-bottom: 14px; }
.form-group label { display: block; margin-bottom: 6px; font-size: 13px; font-weight: 600; }
.form-input, .form-select, .member-search { width: 100%; box-sizing: border-box; padding: 9px 10px; border: 1px solid var(--border-color); border-radius: 6px; }
.color-input { width: 100%; height: 38px; padding: 4px; border: 1px solid var(--border-color); border-radius: 6px; background: white; }
.required { color: var(--danger-color); }
.group-form-actions { display: flex; gap: 8px; }
.group-list-panel { overflow: hidden; }
.group-list-header, .member-panel-header { min-height: 48px; display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; border-bottom: 1px solid var(--border-color); }
.group-count { min-width: 24px; text-align: center; padding: 3px 6px; border-radius: 12px; background: var(--bg-secondary); font-size: 12px; }
.group-list-item { width: 100%; min-height: 44px; display: grid; grid-template-columns: 10px 1fr 24px 12px; align-items: center; gap: 7px; border: 0; border-bottom: 1px solid var(--border-color); background: white; text-align: left; cursor: pointer; padding: 8px 10px; }
.group-list-item { transition: background-color 0.2s ease; }
.group-list-item:hover, .group-list-item.active { background: #edf5f6; }
.group-color { width: 10px; height: 10px; border-radius: 50%; }
.group-name { font-size: 13px; font-weight: 600; white-space: normal; }
.group-device-count { text-align: center; font-size: 12px; }
.group-empty { padding: 20px 12px; color: var(--text-secondary); text-align: center; font-size: 13px; }
.group-members-panel { min-width: 0; display: flex; flex-direction: column; }
.member-panel-header span { display: block; margin-top: 3px; color: var(--text-secondary); font-size: 12px; }
.icon-button { width: 32px; height: 32px; border: 1px solid var(--border-color); border-radius: 6px; background: white; cursor: pointer; }
.member-search { margin: 12px; width: calc(100% - 24px); }
.member-list { flex: 1; overflow-y: auto; border-top: 1px solid var(--border-color); }
.member-item { min-height: 52px; display: flex; align-items: center; gap: 10px; padding: 9px 12px; border-bottom: 1px solid var(--border-color); cursor: pointer; transition: background-color 0.2s ease; }
.member-item:hover { background: #f5f9fa; }
.member-item input { width: 16px; height: 16px; }
.member-device-info { min-width: 0; }
.member-device-info strong, .member-device-info small { display: block; }
.member-device-info small { margin-top: 2px; color: var(--text-secondary); }
.member-actions { display: flex; justify-content: space-between; gap: 8px; padding: 12px; border-top: 1px solid var(--border-color); }
.group-empty-large { min-height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; color: var(--text-secondary); }
.group-empty-large i { font-size: 28px; }

.devices-table-container {
  background: white;
  border-radius: 12px;
  border: 1px solid var(--border-color);
  box-shadow: var(--shadow-sm);
  overflow-x: auto;
  min-width: 0;
}

.devices-table {
  width: 100%;
  min-width: 1180px;
  border-collapse: collapse;
  font-size: 14px;
}

.devices-table thead {
  background: var(--bg-secondary);
}

.devices-table th {
  padding: 14px 16px;
  text-align: left;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--text-secondary);
  text-transform: uppercase;
  border-bottom: 1px solid var(--border-color);
  white-space: nowrap;
}

.devices-table td {
  padding: 14px 16px;
  border-bottom: 1px solid var(--border-color);
  vertical-align: middle;
  white-space: nowrap;
}

.device-row {
  transition: background-color 0.16s ease;
}

.device-row:hover {
  background: #f3f8f9;
}

.devices-table tbody tr:last-child td {
  border-bottom: 0;
}

/* Device ID */
.device-id-tag {
  font-family: 'SF Mono', monospace;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  background: var(--bg-secondary);
  padding: 4px 8px;
  border-radius: 4px;
}

.col-device-id {
  min-width: 130px;
}

.col-name {
  min-width: 210px;
}

.device-name-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 180px;
}

.device-name-cell-text {
  min-width: 0;
}

.device-name-cell .device-name {
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
}

.device-name-cell .device-location {
  margin-top: 3px;
  color: var(--text-secondary);
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.device-image-thumb,
.device-image-placeholder {
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  border-radius: 7px;
}

.device-image-thumb {
  object-fit: cover;
  border: 1px solid var(--border-color);
}

.device-image-placeholder {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-secondary);
  color: var(--text-secondary);
  font-size: 17px;
}

.table-muted {
  color: var(--text-secondary);
  font-size: 12px;
}

.col-power {
  min-width: 130px;
}

/* Type Badge */
.col-type {
  min-width: 120px;
  width: 120px;
}

.col-status {
  min-width: 145px;
}

.col-last-seen {
  min-width: 155px;
}

.col-actions {
  min-width: 170px;
}

.type-badge {
  padding: 4px 12px;
  border-radius: 12px;
  font-size: 11px;
  font-weight: 500;
  text-transform: uppercase;
  background: #e9ecef;
  color: #6c757d;
  white-space: nowrap;
}

.type-badge.sensor,
.type-badge.sensor_node {
  background: var(--info-light);
  color: var(--info-color);
}

.type-badge.actuator,
.type-badge.hybrid {
  background: var(--warning-light);
  color: var(--warning-color);
}

.type-badge.gateway,
.type-badge.camera {
  background: var(--success-light);
  color: var(--success-color);
}

.type-badge.utility,
.type-badge.device,
.type-badge.unknown,
.type-badge.default {
  background: var(--secondary-light, #e9ecef);
  color: var(--text-secondary, #6c757d);
}

/* Status Cell */
.status-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.status-cell.online .status-dot {
  background: var(--success-color);
}

.status-cell.offline .status-dot {
  background: var(--danger-color);
}

.status-cell.online .status-text {
  color: var(--success-color);
  font-weight: 500;
}

.status-cell.offline .status-text {
  color: var(--text-secondary);
}

/* Battery */
.battery-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.battery-bar {
  width: 40px;
  height: 6px;
  background: var(--border-color);
  border-radius: 3px;
  overflow: hidden;
}

.battery-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 0.3s;
}

.battery-fill.critical {
  background: var(--danger-color);
}

.battery-fill.warning {
  background: var(--warning-color);
}

.battery-fill.good {
  background: var(--success-color);
}

.battery-text {
  font-size: 12px;
  color: var(--text-secondary);
  min-width: 30px;
}

.power-status {
  font-size: 12px;
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  gap: 4px;
}

/* Last Seen */
.last-seen {
  font-size: 13px;
  color: var(--text-secondary);
}

.last-seen.recent {
  color: var(--success-color);
  font-weight: 500;
}

/* Action Buttons */
.action-buttons {
  display: flex;
  gap: 8px;
}

.btn-icon {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  border: none;
  border: 1px solid #e1eaed;
  background: #f6f9fa;
  color: #526579;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.2s ease, color 0.2s ease, transform 0.2s ease;
}

.btn-icon:hover {
  border-color: #b6d2d7;
  background: #e5f1f3;
  color: var(--primary-color);
}

.btn-icon:hover:not(:disabled) {
  transform: translateY(-1px);
}

.btn-icon:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-icon.danger:hover {
  border-color: #fecaca;
  background: var(--danger-light);
  color: var(--danger-color);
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

.btn-icon.action-control {
  border-color: #eadbbd;
  background: #fbf6eb;
  color: #8a641c;
}

.btn-icon.action-control:hover {
  border-color: #e4c98f;
  background: #f7edda;
  color: #72500f;
}

.btn-icon.action-connection.online {
  border-color: #c4e5d5;
  background: #eef8f2;
  color: #18734b;
}

.btn-icon.action-connection.online:hover {
  border-color: #a5d6bd;
  background: #ddf1e5;
  color: #125c3b;
}

.btn-icon.action-connection.offline {
  border-color: #d8e0e6;
  background: #f2f5f7;
  color: #5b6878;
}

.btn-icon.action-connection.offline:hover {
  border-color: #b6d2d7;
  background: #e5f1f3;
  color: var(--primary-dark);
}

.btn-icon.action-delete {
  border-color: #f2d1d1;
  background: #fff5f5;
  color: #b54747;
}

.btn-icon.action-delete:hover {
  border-color: #f0b5b5;
  background: #fee9e9;
  color: #a52f2f;
}

.empty-state {
  text-align: center;
  padding: 48px;
  color: var(--text-secondary);
}

.empty-state i {
  font-size: 48px;
  margin-bottom: 16px;
  display: block;
}

.pagination-wrapper {
  margin-top: 24px;
  background: white;
  border-radius: 12px;
  border: 1px solid var(--border-color);
  box-shadow: var(--shadow-sm);
}

.pagination {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 24px;
}

.pagination-info {
  color: var(--text-secondary);
  font-size: 14px;
}

.pagination-controls {
  display: flex;
  gap: 4px;
}

.pagination-btn {
  min-width: 36px;
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--border-color);
  background: white;
  color: var(--text-primary);
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.pagination-btn:hover:not(:disabled) {
  background: #eaf3f5;
  color: var(--primary-dark);
  border-color: var(--primary-color);
}

.pagination-btn.active {
  background: var(--primary-color);
  color: white;
  border-color: var(--primary-color);
}

.pagination-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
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
  background: var(--primary-color);
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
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

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  box-shadow: none;
}

.devices-page button:focus-visible,
.devices-page a:focus-visible {
  outline: 3px solid rgba(0, 91, 113, 0.28);
  outline-offset: 2px;
}

@media (max-width: 1200px) {
  .devices-table th,
  .devices-table td {
    padding: 12px;
  }

}

@media (max-width: 960px) {
  .page-header {
    flex-wrap: wrap;
  }

  .header-actions {
    margin-left: 76px;
  }

  .group-manager-body {
    grid-template-columns: minmax(0, 1fr) minmax(140px, 0.7fr);
    height: auto;
    max-height: calc(100vh - 180px);
    min-height: 0;
  }

  .group-members-panel {
    grid-column: 1 / -1;
    min-height: 260px;
  }
}

@media (max-width: 768px) {
  .section-header {
    flex-direction: column;
    gap: 16px;
  }

  .section-actions,
  .header-actions {
    width: 100%;
    flex-wrap: wrap;
    margin-left: 0;
  }

  .page-title {
    font-size: 26px;
  }

  .filters-bar {
    flex-wrap: wrap;
  }

  .search-box {
    max-width: 100%;
    width: 100%;
  }

  .devices-table th,
  .devices-table td {
    padding: 10px 8px;
  }

  .type-badge {
    padding: 2px 8px;
    font-size: 10px;
  }

  .action-buttons {
    flex-wrap: wrap;
    gap: 4px;
  }

  .btn-icon {
    width: 28px;
    height: 28px;
  }

  .pagination {
    align-items: flex-start;
    flex-direction: column;
    gap: 12px;
    padding: 14px 16px;
  }

  .pagination-controls {
    flex-wrap: wrap;
  }

  .group-manager-body {
    grid-template-columns: 1fr;
  }

  .group-members-panel {
    grid-column: auto;
  }

  .group-form-row {
    grid-template-columns: minmax(0, 1fr) 90px;
  }
}

/* Active Toggle Styles */
.col-active {
  text-align: center;
}

.btn-icon.active {
  color: var(--success-color);
}

.btn-icon.active:hover {
  background: var(--success-light, #dcfce7);
  color: var(--success-color);
}

.btn-icon.inactive {
  color: var(--text-secondary);
  opacity: 0.5;
}

.btn-icon.inactive:hover {
  opacity: 1;
  background: var(--bg-hover);
  color: var(--success-color);
}

.active-badge {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 4px;
  font-weight: 500;
}

.active-badge.active {
  background: var(--success-light, #dcfce7);
  color: var(--success-color);
}

.active-badge.inactive {
  background: var(--bg-hover);
  color: var(--text-secondary);
}

/* Connection Toggle Styles */
.btn-icon.online {
  color: var(--success-color);
}

.btn-icon.online:hover {
  background: var(--success-light, #dcfce7);
}

.btn-icon.offline {
  color: var(--text-secondary);
}

.btn-icon.offline:hover {
  background: var(--primary-light);
  color: var(--primary-color);
}

/* Device row inactive state */
.device-row.inactive {
  opacity: 0.6;
  background: var(--bg-hover);
}

.device-row.inactive:hover {
  opacity: 1;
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
  background: #eaf3f5;
  border: 1px solid rgba(0, 91, 113, 0.12);
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--primary-color);
  font-size: 28px;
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
