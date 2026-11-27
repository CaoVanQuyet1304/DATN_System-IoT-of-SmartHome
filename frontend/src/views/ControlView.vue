<template>
  <Layout>
    <div class="control-page">
      <!-- Modern Header -->
      <div class="page-header">
        <div class="header-content">
          <div class="header-icon">
            <i class="bi bi-controller"></i>
          </div>
          <div class="header-text">
            <div class="section-label">ĐIỀU KHIỂN THIẾT BỊ</div>
            <h1 class="page-title">Trung tâm điều khiển</h1>
            <p class="page-description">
              Gửi lệnh điều khiển và giám sát trạng thái thiết bị IoT.
              Để quản lý thông tin thiết bị (thêm/sửa/xóa), vui lòng sử dụng trang Quản lý thiết bị.
            </p>
          </div>
        </div>
        <div class="header-actions">
          <button v-if="isAdmin" class="btn-add-control-global" @click="openAddControlGlobal">
            <i class="bi bi-plus-circle"></i>
            <span>Thêm điều khiển</span>
          </button>
          <div class="connection-status" :class="{ connected: isConnected }">
            <span class="status-dot"></span>
            {{ isConnected ? 'Kết nối realtime' : 'Mất kết nối' }}
          </div>
        </div>
      </div>

      <!-- Stats Cards -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon total">
            <i class="bi bi-hdd"></i>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.total }}</div>
            <div class="stat-label">Tổng thiết bị</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon online">
            <i class="bi bi-wifi"></i>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.online }}</div>
            <div class="stat-label">Trực tuyến</div>
            <div class="stat-meta">{{ stats.onlinePercent }}% hoạt động</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon offline">
            <i class="bi bi-wifi-off"></i>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.offline }}</div>
            <div class="stat-label">Ngoại tuyến</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon actuator">
            <i class="bi bi-toggle-on"></i>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.actuators }}</div>
            <div class="stat-label">Thiết bị điều khiển</div>
          </div>
        </div>
      </div>

      <!-- Filters Panel -->
      <div class="filters-panel">
        <div class="filters-row">
          <div class="search-box">
            <i class="bi bi-search"></i>
            <input
              type="text"
              v-model="searchQuery"
              placeholder="Tìm kiếm thiết bị, mã..."
            >
          </div>
          <select v-model="typeFilter" class="filter-select">
            <option value="all">Tất cả loại</option>
            <option value="fan">Quạt / FAN</option>
            <option value="light">Đèn / LIGHT</option>
            <option value="air_conditioner">Điều hòa</option>
            <option value="thermostat">Bộ điều nhiệt</option>
            <option value="water_heater">Bình nước nóng</option>
            <option value="dehumidifier">Máy hút ẩm</option>
            <option value="socket">Ổ cắm thông minh</option>
            <option value="blind">Rèm / BLIND</option>
            <option value="pump">Máy bơm / PUMP</option>
            <option value="gate">Cổng / GATE</option>
            <option value="lock">Khóa / LOCK</option>
            <option value="sound">Còi / SOUND</option>
            <option value="ir">Hồng ngoại / IR</option>
            <option value="actuator">Actuator khác</option>
          </select>
          <select v-model="statusFilter" class="filter-select">
            <option value="all">Tất cả trạng thái</option>
            <option value="online">🟢 Trực tuyến</option>
            <option value="offline">🔴 Ngoại tuyến</option>
          </select>
          <select v-model="sortBy" class="filter-select">
            <option value="name">Sắp xếp: Tên</option>
            <option value="status">Sắp xếp: Trạng thái</option>
            <option value="type">Sắp xếp: Loại</option>
            <option value="recent">Sắp xếp: Hoạt động gần đây</option>
          </select>
          <button class="btn btn-ghost" @click="clearFilters">
            <i class="bi bi-x-lg"></i> Xóa lọc
          </button>
        </div>
      </div>

      <!-- Device Grid -->
      <div class="control-grid">
        <div
          v-for="device in paginatedDevices"
          :key="device.id"
          :data-device-id="device.id"
          class="control-card"
          :class="{ offline: !device.isOnline, highlight: selectedDeviceId === device.id }"
        >
          <!-- Card Header -->
          <div class="control-header">
            <div class="device-info">
              <div class="device-icon" :class="getDeviceTypeClass(device)">
                <i :class="deviceIcon(device)"></i>
              </div>
              <div class="device-meta">
                <h4 class="device-name">{{ device.name }}</h4>
                <span class="device-code">{{ device.deviceCode }}</span>
                <span class="device-type-badge">{{ getDeviceTypeLabel(device) }}</span>
              </div>
            </div>
            <div class="header-actions-group">
              <div class="device-status-badge" :class="device.isOnline ? 'online' : 'offline'">
                {{ device.isOnline ? 'Trực tuyến' : 'Ngoại tuyến' }}
              </div>
              <button v-if="isAdmin" class="btn-icon" @click="openAddControl(device)" title="Thêm điều khiển">
                <i class="bi bi-plus-circle"></i>
              </button>
              <button v-if="isAdmin" class="btn-icon" @click="openControlConfig(device)" title="Chỉnh sửa điều khiển">
                <i class="bi bi-pencil-square"></i>
              </button>
            </div>
          </div>

          <!-- Device Details -->
          <div class="device-details" v-if="device.isOnline">
            <div class="detail-item" v-if="device.location">
              <i class="bi bi-geo-alt"></i>
              <span>{{ device.location }}</span>
            </div>
            <div class="detail-item" v-if="device.lastSeen">
              <i class="bi bi-clock"></i>
              <span>{{ formatLastSeen(device.lastSeen) }}</span>
            </div>
          </div>

          <!-- Fallback: No controls configured (always visible regardless of online/offline) -->
          <div v-if="getDeviceControls(device).length === 0" class="no-controls-message">
            <i class="bi bi-info-circle"></i>
            <p>Chưa cấu hình điều khiển</p>
            <button v-if="isAdmin" class="btn btn-secondary btn-sm" @click="openAddControl(device)">
              <i class="bi bi-plus-circle"></i> Thêm điều khiển
            </button>
          </div>

          <!-- Device-Specific Control Panel -->
          <div class="control-panel" v-if="device.isOnline && canControlDevice(device.id) && getDeviceControls(device).length > 0">
            <!-- Render all controls for the device -->
            <template v-for="(control, index) in getDeviceControls(device)" :key="index">
              <!-- FAN Controls -->
              <FanControls
                v-if="control.type === 'fan'"
                :device="device"
                :control="control"
                :control-index="index"
                @toggle="toggleActuator"
                @speed="updatePWM"
                @oscillate="toggleOscillate"
                @timer="setTimer"
              />

              <!-- LIGHT Controls -->
              <LightControls
                v-else-if="control.type === 'light'"
                :device="device"
                :control="control"
                :control-index="index"
                @toggle="toggleActuator"
                @brightness="updatePWM"
                @color="setColor"
                @mode="setLightMode"
              />

              <ClimateControls
                v-else-if="['air_conditioner', 'thermostat', 'water_heater', 'dehumidifier'].includes(control.type)"
                :device="device"
                :control="control"
                @toggle="toggleActuator"
                @temperature="setClimateTemperature"
                @humidity="setClimateHumidity"
                @mode="setClimateMode"
                @fan-speed="setClimateFanSpeed"
              />

              <!-- BLIND/CURTAIN Controls -->
              <BlindControls
                v-else-if="control.type === 'blind'"
                :device="device"
                :control-index="index"
                @open="openBlind"
                @close="closeBlind"
                @stop="stopBlind"
                @position="setBlindPosition"
              />

              <!-- PUMP Controls -->
              <PumpControls
                v-else-if="control.type === 'pump'"
                :device="device"
                :control-index="index"
                @toggle="toggleActuator"
                @speed="updatePWM"
                @mode="setPumpMode"
              />

              <!-- GATE Controls -->
              <GateControls
                v-else-if="control.type === 'gate'"
                :device="device"
                :control-index="index"
                @open="openGate"
                @close="closeGate"
                @stop="stopGate"
              />

              <!-- LOCK Controls -->
              <LockControls
                v-else-if="control.type === 'lock'"
                :device="device"
                :control-index="index"
                @lock="lockDevice"
                @unlock="unlockDevice"
              />

              <!-- SOUND/ALARM Controls -->
              <SoundControls
                v-else-if="control.type === 'sound'"
                :device="device"
                :control-index="index"
                @toggle="toggleActuator"
                @test="testSound"
              />

              <!-- IR Controls -->
              <IRControls
                v-else-if="control.type === 'ir'"
                :device="device"
                :control-index="index"
                @send="sendIRCommand"
              />

              <!-- Generic Controls (Fallback) -->
              <GenericControls
                v-else
                :device="device"
                :control-index="index"
                @toggle="toggleActuator"
                @pwm="updatePWM"
              />
            </template>

            <!-- Quick Actions -->
            <div class="control-section quick-actions-section">
              <h5 class="section-label">Thao tác nhanh</h5>
              <div class="quick-actions">
                <button class="btn btn-secondary" @click="sendCommand(device, 'refresh')">
                  <i class="bi bi-arrow-repeat"></i> Làm mới
                </button>
                <button class="btn btn-secondary" @click="sendCommand(device, 'restart')">
                  <i class="bi bi-arrow-clockwise"></i> Khởi động lại
                </button>
                <button class="btn btn-secondary" @click="viewDeviceLogs(device)">
                  <i class="bi bi-journal-text"></i> Xem log
                </button>
              </div>
            </div>
          </div>

          <!-- Offline Message (only when device has controls but is offline) -->
          <div v-else-if="!device.isOnline && getDeviceControls(device).length > 0" class="offline-message">
            <i class="bi bi-wifi-off"></i>
            <p>Thiết bị đang ngoại tuyến</p>
            <span class="last-seen">Lần cuối: {{ formatLastSeen(device.lastSeen) }}</span>
            <button class="btn btn-secondary" @click="retryConnection(device)">
              <i class="bi bi-arrow-clockwise"></i> Thử kết nối lại
            </button>
          </div>
          <div v-if="device.isOnline && !canControlDevice(device.id) && getDeviceControls(device).length > 0" class="no-controls-message">
            <i class="bi bi-eye"></i>
            <p>Tài khoản chỉ có quyền xem thiết bị</p>
          </div>
        </div>

        <!-- Empty State -->
        <div v-if="filteredDevices.length === 0" class="empty-state">
          <div class="empty-illustration">
            <i class="bi bi-hdd-network"></i>
          </div>
          <h3>Không tìm thấy thiết bị</h3>
          <p>Thử điều chỉnh bộ lọc hoặc thêm thiết bị từ trang Quản lý thiết bị</p>
        </div>
      </div>

      <!-- Pagination -->
      <div v-if="filteredDevices.length > 0" class="pagination-wrapper">
        <div class="pagination-info">
          Hiển thị {{ paginationStart }}-{{ paginationEnd }} / {{ filteredDevices.length }} thiết bị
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
            <option :value="8">8 / trang</option>
            <option :value="12">12 / trang</option>
            <option :value="16">16 / trang</option>
            <option :value="24">24 / trang</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Control Configuration Modal -->
    <div v-if="showControlConfigModal" class="modal-overlay" @click.self="closeControlConfig">
      <div class="modal-container">
        <div class="modal-header">
          <h2>{{ isAddingControl ? 'Thêm điều khiển mới' : isEditingControl ? 'Chỉnh sửa điều khiển' : 'Quản lý điều khiển' }} cho {{ configDevice?.name }}</h2>
          <button class="close-btn" @click="closeControlConfig">
            <i class="bi bi-x-lg"></i>
          </button>
        </div>
        <div class="modal-body">
          <div v-if="isAddingControl || isEditingControl" class="control-form">
            <div class="form-section">
              <label>Loại điều khiển</label>
              <select v-model="controlConfig.type" @change="resetControlFeatures">
                <option value="generic">Tổng quát (Toggle + PWM)</option>
                <option value="fan">Quạt (Bật/tắt và các chức năng tùy chọn)</option>
                <option value="light">Đèn (Bật/tắt và các chức năng tùy chọn)</option>
                <option value="air_conditioner">Điều hòa</option>
                <option value="thermostat">Bộ điều nhiệt</option>
                <option value="water_heater">Bình nước nóng</option>
                <option value="dehumidifier">Máy hút ẩm</option>
                <option value="socket">Ổ cắm thông minh</option>
                <option value="blind">Rèm/Màn (Mở/Đóng/Vị trí)</option>
                <option value="pump">Máy bơm (Toggle + Tốc độ)</option>
                <option value="gate">Cổng (Mở/Đóng)</option>
                <option value="lock">Khóa (Khóa/Mở)</option>
                <option value="sound">Còi/Loa (Toggle + Test)</option>
                <option value="ir">Hồng ngoại (Gửi lệnh IR)</option>
              </select>
            </div>

            <div class="form-section" v-if="['generic', 'fan', 'light', 'pump', 'air_conditioner', 'thermostat', 'water_heater', 'dehumidifier', 'socket'].includes(controlConfig.type)">
              <label>Số kênh đầu ra (Actuators)</label>
              <input type="number" v-model.number="controlConfig.actuatorCount" min="1" max="8">
            </div>

            <div class="form-section" v-if="controlConfig.type === 'generic' || controlConfig.type === 'fan' || controlConfig.type === 'light' || controlConfig.type === 'pump'">
              <label>Số kênh PWM</label>
              <input type="number" v-model.number="controlConfig.pwmCount" min="0" max="4">
            </div>

            <div v-if="controlConfig.type === 'fan'" class="form-section feature-section">
              <label>Thành phần hiển thị trên panel quạt</label>
              <label class="feature-option">
                <input
                  type="checkbox"
                  v-model="controlConfig.features.speed"
                  :disabled="!hasPwmChannels(configDevice) && !controlConfig.features.speed"
                >
                <span>Điều chỉnh tốc độ</span>
              </label>
              <small v-if="!hasPwmChannels(configDevice)">Tốc độ chỉ dùng được khi thiết bị có ít nhất một kênh PWM.</small>
              <label class="feature-option">
                <input type="checkbox" v-model="controlConfig.features.oscillate">
                <span>Điều khiển xoay</span>
              </label>
              <label class="feature-option">
                <input type="checkbox" v-model="controlConfig.features.timer">
                <span>Hẹn giờ</span>
              </label>
            </div>

            <div v-if="controlConfig.type === 'light'" class="form-section feature-section">
              <label>Thành phần hiển thị trên panel đèn</label>
              <label class="feature-option">
                <input
                  type="checkbox"
                  v-model="controlConfig.features.brightness"
                  :disabled="!hasPwmChannels(configDevice) && !controlConfig.features.brightness"
                >
                <span>Điều chỉnh độ sáng</span>
              </label>
              <small v-if="!hasPwmChannels(configDevice)">Độ sáng chỉ dùng được khi thiết bị có ít nhất một kênh PWM.</small>
              <label class="feature-option">
                <input type="checkbox" v-model="controlConfig.features.color">
                <span>Chọn màu</span>
              </label>
              <label class="feature-option">
                <input type="checkbox" v-model="controlConfig.features.modes">
                <span>Chọn chế độ</span>
              </label>
            </div>

            <div v-if="['air_conditioner', 'thermostat', 'water_heater', 'dehumidifier'].includes(controlConfig.type)" class="form-section feature-section">
              <label>Thành phần hiển thị trên panel</label>
              <label class="feature-option">
                <input type="checkbox" v-model="controlConfig.features.modes">
                <span>Chọn chế độ hoạt động</span>
              </label>
              <label v-if="controlConfig.type === 'air_conditioner'" class="feature-option">
                <input type="checkbox" v-model="controlConfig.features.fanSpeed">
                <span>Chọn tốc độ quạt</span>
              </label>
              <small>Thiết bị và firmware phải hỗ trợ các lệnh tương ứng.</small>
            </div>

            <div class="form-section">
              <button class="btn btn-secondary" @click="autoDetectControlType">
                <i class="bi bi-magic"></i> Phát hiện tự động
              </button>
            </div>
          </div>

          <!-- List of existing controls -->
          <div v-else class="controls-list">
            <div class="section-label">Điều khiển hiện tại</div>
            <div v-if="getDeviceControls(configDevice).length === 0" class="empty-controls">
              Chưa có điều khiển nào. Bấm "Thêm điều khiển" để thêm.
            </div>
            <div v-else class="control-items">
              <div v-for="(control, index) in getDeviceControls(configDevice)" :key="index" class="control-item">
                <div class="control-info">
                  <span class="control-type">{{ getControlTypeLabel(control.type) }}</span>
                  <span class="control-details">
                    {{ control.actuatorCount || 0 }} kênh, {{ control.pwmCount || 0 }} PWM
                    <span v-if="getConfiguredFeatureLabels(control).length">
                      · {{ getConfiguredFeatureLabels(control).join(', ') }}
                    </span>
                  </span>
                </div>
                <div class="control-item-actions">
                  <button class="btn-icon" @click="editControl(index)" title="Chỉnh sửa điều khiển">
                    <i class="bi bi-pencil-square"></i>
                  </button>
                  <button class="btn-icon danger" @click="removeControl(index)" title="Xóa điều khiển">
                    <i class="bi bi-trash"></i>
                  </button>
                </div>
              </div>
            </div>
            <button class="btn btn-primary" @click="switchToAddMode">
              <i class="bi bi-plus-circle"></i> Thêm điều khiển mới
            </button>
          </div>
        </div>
        <div class="modal-footer">
          <button v-if="!isAddingControl && !isEditingControl" class="btn btn-secondary" @click="closeControlConfig">Đóng</button>
          <button v-if="isAddingControl || isEditingControl" class="btn btn-secondary" @click="switchToManageMode">Hủy</button>
          <button v-if="isAddingControl || isEditingControl" class="btn btn-primary" @click="saveControlConfig">
            {{ isEditingControl ? 'Lưu thay đổi' : 'Thêm điều khiển' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Global Add Control Modal (Device Picker) -->
    <div v-if="showDevicePickerModal" class="modal-overlay" @click.self="closeDevicePicker">
      <div class="modal-container device-picker-modal">
        <div class="modal-header">
          <h2><i class="bi bi-plus-circle"></i> Thêm điều khiển mới</h2>
          <button class="close-btn" @click="closeDevicePicker">
            <i class="bi bi-x-lg"></i>
          </button>
        </div>
        <div class="modal-body">
          <!-- Step 1: Choose device -->
          <div v-if="!pickerSelectedDevice" class="picker-step">
            <div class="picker-step-label">
              <span class="step-number">1</span>
              <span>Chọn thiết bị cần thêm điều khiển</span>
            </div>
            <div class="picker-search">
              <i class="bi bi-search"></i>
              <input
                type="text"
                v-model="pickerSearchQuery"
                placeholder="Tìm kiếm thiết bị..."
                ref="pickerSearchInput"
              >
            </div>
            <div class="picker-device-list">
              <div
                v-for="device in pickerFilteredDevices"
                :key="device.id"
                class="picker-device-item"
                :class="{ offline: !device.isOnline }"
                @click="selectDeviceForPicker(device)"
              >
                <div class="picker-device-icon" :class="getDeviceTypeClass(device)">
                  <i :class="deviceIcon(device)"></i>
                </div>
                <div class="picker-device-info">
                  <span class="picker-device-name">{{ device.name }}</span>
                  <span class="picker-device-code">{{ device.deviceCode }}</span>
                </div>
                <div class="picker-device-status">
                  <span class="picker-status-dot" :class="device.isOnline ? 'online' : 'offline'"></span>
                  <span class="picker-controls-count">
                    {{ getDeviceControls(device).length }} điều khiển
                  </span>
                </div>
                <i class="bi bi-chevron-right picker-chevron"></i>
              </div>
              <div v-if="pickerFilteredDevices.length === 0" class="picker-empty">
                <i class="bi bi-search"></i>
                <p>Không tìm thấy thiết bị phù hợp</p>
              </div>
            </div>
          </div>

          <!-- Step 2: Configure control -->
          <div v-else class="picker-step">
            <div class="picker-step-label">
              <span class="step-number">2</span>
              <span>Cấu hình điều khiển cho <strong>{{ pickerSelectedDevice.name }}</strong></span>
            </div>
            <button class="btn-back" @click="pickerSelectedDevice = null">
              <i class="bi bi-arrow-left"></i> Chọn thiết bị khác
            </button>
            <div class="control-form">
              <div class="form-section">
                <label>Loại điều khiển</label>
                <select v-model="pickerControlConfig.type">
                  <option value="generic">Tổng quát (Toggle + PWM)</option>
                  <option value="fan">Quạt (Toggle + Tốc độ + Xoay)</option>
                  <option value="light">Đèn (Toggle + Độ sáng + Màu)</option>
                  <option value="air_conditioner">Điều hòa</option>
                  <option value="thermostat">Bộ điều nhiệt</option>
                  <option value="water_heater">Bình nước nóng</option>
                  <option value="dehumidifier">Máy hút ẩm</option>
                  <option value="socket">Ổ cắm thông minh</option>
                  <option value="blind">Rèm/Màn (Mở/Đóng/Vị trí)</option>
                  <option value="pump">Máy bơm (Toggle + Tốc độ)</option>
                  <option value="gate">Cổng (Mở/Đóng)</option>
                  <option value="lock">Khóa (Khóa/Mở)</option>
                  <option value="sound">Còi/Loa (Toggle + Test)</option>
                  <option value="ir">Hồng ngoại (Gửi lệnh IR)</option>
                </select>
              </div>
              <div class="form-section" v-if="['generic','fan','light','pump','air_conditioner','thermostat','water_heater','dehumidifier','socket'].includes(pickerControlConfig.type)">
                <label>Số kênh đầu ra (Actuators)</label>
                <input type="number" v-model.number="pickerControlConfig.actuatorCount" min="1" max="8">
              </div>
              <div class="form-section" v-if="['generic','fan','light','pump'].includes(pickerControlConfig.type)">
                <label>Số kênh PWM</label>
                <input type="number" v-model.number="pickerControlConfig.pwmCount" min="0" max="4">
              </div>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="closeDevicePicker">Hủy</button>
          <button
            v-if="pickerSelectedDevice"
            class="btn btn-primary"
            @click="addControlFromPicker"
          >
            <i class="bi bi-plus-circle"></i> Thêm điều khiển
          </button>
        </div>
      </div>
    </div>

  </Layout>
</template>

<script>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import Layout from '../components/Layout/Layout.vue';
import FanControls from '../components/Control/FanControls.vue';
import LightControls from '../components/Control/LightControls.vue';
import ClimateControls from '../components/Control/ClimateControls.vue';
import BlindControls from '../components/Control/BlindControls.vue';
import PumpControls from '../components/Control/PumpControls.vue';
import GateControls from '../components/Control/GateControls.vue';
import LockControls from '../components/Control/LockControls.vue';
import SoundControls from '../components/Control/SoundControls.vue';
import IRControls from '../components/Control/IRControls.vue';
import GenericControls from '../components/Control/GenericControls.vue';
import devicesStore from '../stores/devices.js';
import socketStore from '../stores/socket.js';
import authStore from '../stores/auth.js';
import { useApi } from '../composables/useApi.js';
import { useToast } from '../composables/useToast.js';

export default {
  name: 'ControlView',
  components: {
    Layout,
    FanControls,
    LightControls,
    ClimateControls,
    BlindControls,
    PumpControls,
    GateControls,
    LockControls,
    SoundControls,
    IRControls,
    GenericControls
  },
  setup() {
    const { get, post, put } = useApi();
    const { success, error } = useToast();

    const pendingCommands = ref(new Set());
    const searchQuery = ref('');
    const typeFilter = ref('all');
    const statusFilter = ref('all');
    const sortBy = ref('name');
    const currentPage = ref(1);
    const itemsPerPage = ref(12);

    // Control Config Modal
    const showControlConfigModal = ref(false);
    const configDevice = ref(null);
    const controlConfig = ref({
      type: 'generic',
      actuatorCount: 2,
      pwmCount: 0,
      features: {}
    });
    const isAddingControl = ref(false);
    const isEditingControl = ref(false);
    const editingControlIndex = ref(null);

    // Global Add Control (Device Picker) Modal
    const showDevicePickerModal = ref(false);
    const pickerSelectedDevice = ref(null);
    const pickerSearchQuery = ref('');
    const pickerControlConfig = ref({
      type: 'generic',
      actuatorCount: 2,
      pwmCount: 0
    });
    const pickerSearchInput = ref(null);

    // Computed
    const isConnected = computed(() => socketStore.isConnected.value);
    const isAdmin = computed(() => authStore.isAdmin.value);
    const canControlDevice = (deviceId) => devicesStore.canControlDevice(deviceId);

    const allDevices = computed(() => devicesStore.allDevices.value || []);

    const filteredDevices = computed(() => {
      let devices = allDevices.value.filter(d =>
        d.deviceType === 'actuator' ||
        d.actuators?.length > 0 ||
        d.pwmChannels?.length > 0 ||
        // Cấu trúc mới: controls trong components
        d.components?.controls?.length > 0 ||
        d.components?.controlType
      );

      // Search filter
      if (searchQuery.value) {
        const query = searchQuery.value.toLowerCase();
        devices = devices.filter(d =>
          d.name?.toLowerCase().includes(query) ||
          d.deviceCode?.toLowerCase().includes(query) ||
          d.location?.toLowerCase().includes(query)
        );
      }

      // Type filter
      if (typeFilter.value !== 'all') {
        devices = devices.filter(d => isDeviceType(d, typeFilter.value));
      }

      // Status filter
      if (statusFilter.value !== 'all') {
        devices = devices.filter(d =>
          statusFilter.value === 'online' ? d.isOnline : !d.isOnline
        );
      }

      // Sorting
      devices.sort((a, b) => {
        switch (sortBy.value) {
          case 'name':
            return (a.name || '').localeCompare(b.name || '');
          case 'status':
            return (b.isOnline === a.isOnline) ? 0 : b.isOnline ? 1 : -1;
          case 'type':
            return (a.deviceType || '').localeCompare(b.deviceType || '');
          case 'recent':
            return new Date(b.lastSeen || 0) - new Date(a.lastSeen || 0);
          default:
            return 0;
        }
      });

      return devices;
    });

    const paginatedDevices = computed(() => {
      const start = (currentPage.value - 1) * itemsPerPage.value;
      const end = start + itemsPerPage.value;
      return filteredDevices.value.slice(start, end);
    });

    const totalPages = computed(() =>
      Math.ceil(filteredDevices.value.length / itemsPerPage.value) || 1
    );

    const paginationStart = computed(() =>
      (currentPage.value - 1) * itemsPerPage.value + 1
    );

    const paginationEnd = computed(() =>
      Math.min(currentPage.value * itemsPerPage.value, filteredDevices.value.length)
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
    const stats = computed(() => {
      const total = allDevices.value.length;
      const online = allDevices.value.filter(d => d.isOnline).length;
      const actuators = allDevices.value.filter(d =>
        d.deviceType === 'actuator' ||
        d.actuators?.length > 0 ||
        // Cấu trúc mới
        d.components?.controls?.length > 0 ||
        d.components?.controlType
      ).length;

      return {
        total,
        online,
        offline: total - online,
        actuators,
        onlinePercent: total > 0 ? Math.round((online / total) * 100) : 0
      };
    });

    // Device type helpers
    function isDeviceType(device, type) {
      // Kiểm tra 'actuator' - bất kỳ thiết bị có điều khiển nào
      if (type === 'actuator') {
        return device.deviceType === 'actuator' ||
               device.actuators?.length > 0 ||
               device.components?.controls?.length > 0 ||
               device.components?.controlType;
      }

      // Check if device has controls array and any control matches the type
      if (device.components?.controls && Array.isArray(device.components.controls)) {
        return device.components.controls.some(control => control.type === type);
      }

      // Fallback to old controlType field
      if (device.components?.controlType) {
        return device.components.controlType === type;
      }

      // Fallback to name/code detection
      const code = device.deviceCode?.toLowerCase() || '';
      const name = device.name?.toLowerCase() || '';

      // Map English types to Vietnamese keywords
      const typeMap = {
        'fan': ['fan', 'quạt'],
        'light': ['light', 'đèn', 'den'],
        'air_conditioner': ['air conditioner', 'hvac', 'điều hòa', 'điều hoà', 'máy lạnh'],
        'thermostat': ['thermostat', 'bộ điều nhiệt'],
        'water_heater': ['water heater', 'bình nóng lạnh', 'bình nước nóng'],
        'dehumidifier': ['dehumidifier', 'máy hút ẩm', 'hút ẩm'],
        'socket': ['socket', 'smart plug', 'ổ cắm', 'ổ điện'],
        'blind': ['blind', 'rèm', 'màn', 'curtain'],
        'pump': ['pump', 'bơm', 'bom'],
        'gate': ['gate', 'cổng', 'cong', 'door'],
        'lock': ['lock', 'khóa', 'khoa'],
        'sound': ['sound', 'còi', 'speaker', 'alarm'],
        'ir': ['ir', 'hồng ngoại', 'infrared']
      };

      const keywords = typeMap[type] || [type];
      return keywords.some(keyword =>
        code.includes(keyword) || name.includes(keyword)
      );
    }

    function getDeviceControls(device) {
      // Return all controls for the device
      if (device.components?.controls && Array.isArray(device.components.controls)) {
        return device.components.controls;
      }
      // Fallback to single controlType
      if (device.components?.controlType) {
        return [{ type: device.components.controlType }];
      }
      return [];
    }

    function detectControlType(device) {
      const code = device?.deviceCode?.toLowerCase() || '';
      const name = device?.name?.toLowerCase() || '';
      const typeMap = {
        air_conditioner: ['air conditioner', 'hvac', 'điều hòa', 'điều hoà', 'máy lạnh'],
        water_heater: ['water heater', 'bình nóng lạnh', 'bình nước nóng'],
        dehumidifier: ['dehumidifier', 'máy hút ẩm', 'hút ẩm'],
        thermostat: ['thermostat', 'bộ điều nhiệt'],
        socket: ['smart plug', 'socket', 'ổ cắm', 'ổ điện'],
        fan: ['fan', 'quạt'],
        light: ['light', 'đèn', 'den'],
        blind: ['blind', 'rèm', 'màn', 'curtain'],
        pump: ['pump', 'bơm', 'bom'],
        gate: ['gate', 'cổng', 'cong', 'door'],
        lock: ['lock', 'khóa', 'khoa'],
        sound: ['sound', 'còi', 'speaker', 'alarm'],
        ir: ['ir', 'hồng ngoại', 'infrared']
      };

      for (const [type, keywords] of Object.entries(typeMap)) {
        if (keywords.some(keyword => code.includes(keyword) || name.includes(keyword))) {
          return type;
        }
      }

      return 'generic';
    }

    function hasPwmChannels(device) {
      const channels = device?.pwmChannels ?? device?.components?.pwmChannels;
      return Array.isArray(channels)
        ? channels.length > 0
        : Boolean(channels && typeof channels === 'object' && Object.keys(channels).length > 0);
    }

    function getControlFeatures(type, device, features = {}) {
      if (type === 'fan') {
        return {
          speed: features.speed ?? hasPwmChannels(device),
          oscillate: features.oscillate ?? true,
          timer: features.timer ?? true
        };
      }

      if (type === 'light') {
        return {
          brightness: features.brightness ?? hasPwmChannels(device),
          color: features.color ?? true,
          modes: features.modes ?? true
        };
      }

      if (['air_conditioner', 'thermostat', 'water_heater', 'dehumidifier'].includes(type)) {
        return {
          modes: features.modes ?? true,
          fanSpeed: type === 'air_conditioner' ? features.fanSpeed ?? true : false
        };
      }

      return {};
    }

    function createControlConfig(type, device, control = {}) {
      return {
        type,
        actuatorCount: control.actuatorCount ?? control.actuators?.length ?? 2,
        pwmCount: control.pwmCount ?? control.pwmChannels?.length ?? 0,
        features: getControlFeatures(type, device, control.features || {})
      };
    }

    function resetControlFeatures() {
      controlConfig.value.features = getControlFeatures(
        controlConfig.value.type,
        configDevice.value
      );
    }

    function getConfiguredFeatureLabels(control) {
      const featureLabels = {
        fan: [
          ['speed', 'Tốc độ'],
          ['oscillate', 'Xoay'],
          ['timer', 'Hẹn giờ']
        ],
        light: [
          ['brightness', 'Độ sáng'],
          ['color', 'Màu'],
          ['modes', 'Chế độ']
        ],
        air_conditioner: [
          ['modes', 'Chế độ'],
          ['fanSpeed', 'Tốc độ quạt']
        ],
        thermostat: [['modes', 'Chế độ']],
        water_heater: [['modes', 'Chế độ']],
        dehumidifier: [['modes', 'Chế độ']]
      };
      return (featureLabels[control?.type] || [])
        .filter(([feature]) =>
          control.features?.[feature] !== false &&
          (!['speed', 'brightness'].includes(feature) || hasPwmChannels(configDevice.value))
        )
        .map(([, label]) => label);
    }

    function resizeControlChannels(channels, count, createChannel) {
      const currentChannels = Array.isArray(channels) ? channels : [];
      const channelCount = Math.max(0, Math.floor(Number(count) || 0));
      return Array.from(
        { length: channelCount },
        (_, index) => currentChannels[index] ?? createChannel(index)
      );
    }

    function getDeviceTypeClass(device) {
      if (isDeviceType(device, 'fan')) return 'fan';
      if (isDeviceType(device, 'light')) return 'light';
      if (['air_conditioner', 'thermostat', 'water_heater', 'dehumidifier'].some(type => isDeviceType(device, type))) return 'climate';
      if (isDeviceType(device, 'socket')) return 'socket';
      if (isDeviceType(device, 'blind')) return 'blind';
      if (isDeviceType(device, 'pump')) return 'pump';
      if (isDeviceType(device, 'gate')) return 'gate';
      if (isDeviceType(device, 'lock')) return 'lock';
      if (isDeviceType(device, 'sound')) return 'sound';
      if (isDeviceType(device, 'ir')) return 'ir';
      return 'generic';
    }

    function getDeviceTypeLabel(device) {
      if (isDeviceType(device, 'fan')) return 'Quạt';
      if (isDeviceType(device, 'light')) return 'Đèn';
      if (isDeviceType(device, 'air_conditioner')) return 'Điều hòa';
      if (isDeviceType(device, 'thermostat')) return 'Bộ điều nhiệt';
      if (isDeviceType(device, 'water_heater')) return 'Bình nước nóng';
      if (isDeviceType(device, 'dehumidifier')) return 'Máy hút ẩm';
      if (isDeviceType(device, 'socket')) return 'Ổ cắm thông minh';
      if (isDeviceType(device, 'blind')) return 'Rèm';
      if (isDeviceType(device, 'pump')) return 'Máy bơm';
      if (isDeviceType(device, 'gate')) return 'Cổng';
      if (isDeviceType(device, 'lock')) return 'Khóa';
      if (isDeviceType(device, 'sound')) return 'Còi';
      if (isDeviceType(device, 'ir')) return 'Hồng ngoại';
      return 'Actuator';
    }

    function deviceIcon(device) {
      if (isDeviceType(device, 'fan')) return 'bi bi-fan';
      if (isDeviceType(device, 'light')) return 'bi bi-lightbulb';
      if (isDeviceType(device, 'air_conditioner')) return 'bi bi-snow';
      if (isDeviceType(device, 'thermostat')) return 'bi bi-thermometer-half';
      if (isDeviceType(device, 'water_heater')) return 'bi bi-droplet-half';
      if (isDeviceType(device, 'dehumidifier')) return 'bi bi-moisture';
      if (isDeviceType(device, 'socket')) return 'bi bi-plug';
      if (isDeviceType(device, 'blind')) return 'bi bi-window';
      if (isDeviceType(device, 'pump')) return 'bi bi-droplet';
      if (isDeviceType(device, 'gate')) return 'bi bi-door-closed';
      if (isDeviceType(device, 'lock')) return 'bi bi-lock';
      if (isDeviceType(device, 'sound')) return 'bi bi-volume-up';
      if (isDeviceType(device, 'ir')) return 'bi bi-broadcast';
      return 'bi bi-toggle-on';
    }

    function formatLastSeen(timestamp) {
      if (!timestamp) return 'Chưa có dữ liệu';
      const date = new Date(timestamp);
      const now = new Date();
      const diff = Math.floor((now - date) / 1000);

      if (diff < 60) return 'Vừa xong';
      if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
      if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
      return `${Math.floor(diff / 86400)} ngày trước`;
    }

    function clearFilters() {
      searchQuery.value = '';
      typeFilter.value = 'all';
      statusFilter.value = 'all';
      sortBy.value = 'name';
      currentPage.value = 1;
    }

    function goToPage(page) {
      currentPage.value = page;
    }

    function isPending(deviceId, channel) {
      return pendingCommands.value.has(`${deviceId}-${channel}`);
    }

    // Control Commands
    async function toggleActuator(device, actuator) {
      const commandKey = `${device.id}-${actuator.channel}`;
      pendingCommands.value.add(commandKey);

      const newState = actuator.state === 'ON' ? 'OFF' : 'ON';

      try {
        const response = await post(`/devices/${device.id}/control`, {
          action: 'setOutput',
          payload: {
            channel: actuator.channel,
            state: newState
          }
        });

        if (response.success) {
          success(`Đã ${newState === 'ON' ? 'bật' : 'tắt'} ${actuator.label || actuator.channel} - Thiết bị: ${device.name || device.deviceCode}`);
          actuator.state = newState;
        } else {
          error(response.message || `Không thể ${newState === 'ON' ? 'bật' : 'tắt'} ${actuator.label || actuator.channel} - Thiết bị: ${device.name || device.deviceCode}`);
        }
      } catch (err) {
        error(`Lỗi điều khiển ${actuator.label || actuator.channel}: ${err.message}`);
      } finally {
        pendingCommands.value.delete(commandKey);
      }
    }

    async function updatePWM(device, channel, value) {
      try {
        const response = await post(`/devices/${device.id}/control`, {
          action: 'setPWM',
          payload: {
            channel: channel.id || channel.channel,
            value: parseInt(value)
          }
        });

        if (response.success) {
          success(`Đã cập nhật ${channel.label || 'PWM'}: ${value}% - Thiết bị: ${device.name || device.deviceCode}`);
          channel.value = parseInt(value);
        } else {
          error(response.message || `Không thể điều chỉnh ${channel.label || 'PWM'} - Thiết bị: ${device.name || device.deviceCode}`);
        }
      } catch (err) {
        error(`Lỗi điều chỉnh ${channel.label || 'PWM'}: ${err.message}`);
      }
    }

    async function sendCommand(device, command) {
      const commandNames = {
        restart: 'khởi động lại',
        refresh: 'làm mới'
      };

      if (command === 'restart') {
        if (!confirm(`Bạn có chắc muốn ${commandNames[command]} thiết bị "${device.name}"?`)) {
          return;
        }
      }

      try {
        const response = await post(`/devices/${device.id}/control`, {
          action: command,
          payload: {}
        });

        if (response.success) {
          success(`Đã gửi lệnh ${commandNames[command]} thiết bị ${device.name || device.deviceCode}`);
        } else {
          error(response.message || `Gửi lệnh ${commandNames[command]} thất bại - Thiết bị: ${device.name || device.deviceCode}`);
        }
      } catch (err) {
        error(`Không thể gửi lệnh ${commandNames[command]}: ${err.message}`);
      }
    }

    // Device-specific controls
    async function toggleOscillate(device, enabled) {
      try {
        const response = await post(`/devices/${device.id}/control`, {
          action: 'setOscillate',
          payload: { enabled }
        });
        if (response.success) success(`Đã ${enabled ? 'bật' : 'tắt'} chế độ xoay - Thiết bị: ${device.name || device.deviceCode}`);
      } catch (err) {
        error(`Không thể thay đổi chế độ xoay: ${err.message}`);
      }
    }

    async function setTimer(device, minutes) {
      try {
        const response = await post(`/devices/${device.id}/control`, {
          action: 'setTimer',
          payload: { minutes }
        });
        if (response.success) success(`Đã đặt hẹn giờ ${minutes} phút - Thiết bị: ${device.name || device.deviceCode}`);
      } catch (err) {
        error(`Không thể đặt hẹn giờ: ${err.message}`);
      }
    }

    async function setColor(device, color) {
      try {
        const response = await post(`/devices/${device.id}/control`, {
          action: 'setColor',
          payload: { color }
        });
        if (response.success) success(`Đã đổi màu đèn - Thiết bị: ${device.name || device.deviceCode}`);
      } catch (err) {
        error(`Không thể đổi màu: ${err.message}`);
      }
    }

    async function setLightMode(device, mode) {
      try {
        const response = await post(`/devices/${device.id}/control`, {
          action: 'setMode',
          payload: { mode }
        });
        if (response.success) success(`Đã chuyển chế độ sang ${mode} - Thiết bị: ${device.name || device.deviceCode}`);
      } catch (err) {
        error(`Không thể chuyển chế độ: ${err.message}`);
      }
    }

    async function setBoilerMode(device, mode) {
      try {
        const response = await post(`/devices/${device.id}/control`, {
          action: 'setMode',
          payload: { mode }
        });
        if (response.success) success(`Đã chuyển chế độ nồi hơi sang ${mode} - Thiết bị: ${device.name || device.deviceCode}`);
      } catch (err) {
        error(`Không thể chuyển chế độ nồi hơi: ${err.message}`);
      }
    }

    async function setBoilerTemperature(device, temp) {
      try {
        const response = await post(`/devices/${device.id}/control`, {
          action: 'setTemperature',
          payload: { temp }
        });
        if (response.success) success(`Đã đặt nhiệt độ nồi hơi thành ${temp} - Thiết bị: ${device.name || device.deviceCode}`);
      } catch (err) {
        error(`Không thể đặt nhiệt độ nồi hơi: ${err.message}`);
      }
    }

    async function openBlind(device) {
      await sendSpecificCommand(device, 'open', 'Mở rèm');
    }

    async function closeBlind(device) {
      await sendSpecificCommand(device, 'close', 'Đóng rèm');
    }

    async function stopBlind(device) {
      await sendSpecificCommand(device, 'stop', 'Dừng rèm');
    }

    async function setBlindPosition(device, position) {
      try {
        const response = await post(`/devices/${device.id}/control`, {
          action: 'setPosition',
          payload: { position }
        });
        if (response.success) success(`Đã điều chỉnh rèm về vị trí ${position}% - Thiết bị: ${device.name || device.deviceCode}`);
      } catch (err) {
        error(`Không thể điều chỉnh rèm: ${err.message}`);
      }
    }

    async function setPumpMode(device, mode) {
      try {
        const response = await post(`/devices/${device.id}/control`, {
          action: 'setMode',
          payload: { mode }
        });
        if (response.success) success(`Đã chuyển chế độ bơm sang ${mode} - Thiết bị: ${device.name || device.deviceCode}`);
      } catch (err) {
        error(`Không thể chuyển chế độ bơm: ${err.message}`);
      }
    }

    async function sendClimateCommand(device, action, payload, description) {
      try {
        const response = await post(`/devices/${device.id}/control`, { action, payload });
        if (response.success) {
          success(`${description} - Thiết bị: ${device.name || device.deviceCode}`);
        } else {
          error(response.message || `Không thể ${description.toLowerCase()}`);
        }
      } catch (err) {
        error(`Không thể ${description.toLowerCase()}: ${err.message}`);
      }
    }

    function setClimateTemperature(device, type, temperature) {
      if (type === 'air_conditioner') {
        return sendClimateCommand(
          device,
          'set_temperature',
          { target_temp: Number(temperature) },
          `Đã đặt nhiệt độ ${temperature}°C`
        );
      }
      return sendClimateCommand(
        device,
        'setTemperature',
        { temp: Number(temperature) },
        `Đã đặt nhiệt độ ${temperature}°C`
      );
    }

    function setClimateHumidity(device, type, humidity) {
      return sendClimateCommand(
        device,
        'setHumidity',
        { humidity: Number(humidity) },
        `Đã đặt độ ẩm mục tiêu ${humidity}%`
      );
    }

    function setClimateMode(device, mode) {
      return sendClimateCommand(device, 'setMode', { mode }, `Đã chuyển chế độ sang ${mode}`);
    }

    function setClimateFanSpeed(device, speed) {
      return sendClimateCommand(
        device,
        'set_fan_speed',
        { fan_speed: Number(speed) },
        `Đã đặt tốc độ quạt mức ${speed}`
      );
    }

    async function openGate(device) {
      await sendSpecificCommand(device, 'open', 'Mở cổng');
    }

    async function closeGate(device) {
      await sendSpecificCommand(device, 'close', 'Đóng cổng');
    }

    async function stopGate(device) {
      await sendSpecificCommand(device, 'stop', 'Dừng cổng');
    }

    async function lockDevice(device) {
      await sendSpecificCommand(device, 'lock', 'Khóa');
    }

    async function unlockDevice(device) {
      await sendSpecificCommand(device, 'unlock', 'Mở khóa');
    }

    async function testSound(device) {
      await sendSpecificCommand(device, 'test', 'Kiểm tra còi');
    }

    async function sendIRCommand(device, command) {
      try {
        const response = await post(`/devices/${device.id}/control`, {
          action: 'sendIR',
          payload: { command }
        });
        if (response.success) success(`Đã đặt lại thiết bị ${device.name || device.deviceCode}`);
      } catch (err) {
        error(`Không thể đặt lại thiết bị ${device.name || device.deviceCode}: ${err.message}`);
      }
    }

    async function sendSpecificCommand(device, action, successMsg) {
      try {
        const response = await post(`/devices/${device.id}/control`, {
          action,
          payload: {}
        });
        if (response.success) success(successMsg);
      } catch (err) {
        error(`Không thể thực hiện lệnh: ${err.message}`);
      }
    }

    async function retryConnection(device) {
      try {
        await devicesStore.fetchDevices();
        success('Đã làm mới trạng thái');
      } catch (err) {
        error('Không thể kết nối lại');
      }
    }

    function viewDeviceLogs(device) {
      router.push({ path: '/audit-logs', query: { device: device.id } });
    }

    function getControlTypeLabel(type) {
      const labels = {
        'generic': 'Tổng quát',
        'fan': 'Quạt',
        'light': 'Đèn',
        'air_conditioner': 'Điều hòa',
        'thermostat': 'Bộ điều nhiệt',
        'water_heater': 'Bình nước nóng',
        'dehumidifier': 'Máy hút ẩm',
        'socket': 'Ổ cắm thông minh',
        'blind': 'Rèm/Màn',
        'pump': 'Máy bơm',
        'gate': 'Cổng',
        'lock': 'Khóa',
        'sound': 'Còi/Loa',
        'ir': 'Hồng ngoại'
      };
      return labels[type] || type;
    }

    // Control Configuration Functions
    function openAddControl(device) {
      configDevice.value = device;
      controlConfig.value = createControlConfig('generic', device);
      isAddingControl.value = true;
      isEditingControl.value = false;
      editingControlIndex.value = null;
      showControlConfigModal.value = true;
    }

    function openControlConfig(device) {
      configDevice.value = device;
      isAddingControl.value = false;
      isEditingControl.value = false;
      editingControlIndex.value = null;
      showControlConfigModal.value = true;
    }

    function closeControlConfig() {
      showControlConfigModal.value = false;
      configDevice.value = null;
      isAddingControl.value = false;
      isEditingControl.value = false;
      editingControlIndex.value = null;
    }

    function switchToAddMode() {
      controlConfig.value = createControlConfig('generic', configDevice.value);
      isAddingControl.value = true;
      isEditingControl.value = false;
      editingControlIndex.value = null;
    }

    function switchToManageMode() {
      isAddingControl.value = false;
      isEditingControl.value = false;
      editingControlIndex.value = null;
    }

    function editControl(index) {
      const control = getDeviceControls(configDevice.value)[index];
      if (!control) return;

      editingControlIndex.value = index;
      controlConfig.value = createControlConfig(control.type, configDevice.value, control);
      isAddingControl.value = false;
      isEditingControl.value = true;
    }

    async function refreshConfigDevice() {
      const deviceId = configDevice.value?.id;
      await devicesStore.fetchDevices();
      configDevice.value = devicesStore.allDevices.value.find(
        device => String(device.id) === String(deviceId)
      ) || configDevice.value;
    }

    // Global Add Control (Device Picker) Functions
    const pickerFilteredDevices = computed(() => {
      // Hiện TẤT CẢ thiết bị (không lọc theo loại) để người dùng có thể thêm điều khiển cho bất kỳ thiết bị nào
      let devices = [...(allDevices.value || [])];

      if (pickerSearchQuery.value) {
        const query = pickerSearchQuery.value.toLowerCase();
        devices = devices.filter(d =>
          d.name?.toLowerCase().includes(query) ||
          d.deviceCode?.toLowerCase().includes(query) ||
          d.location?.toLowerCase().includes(query)
        );
      }

      return devices;
    });

    function openAddControlGlobal() {
      pickerSelectedDevice.value = null;
      pickerSearchQuery.value = '';
      pickerControlConfig.value = {
        type: 'generic',
        actuatorCount: 2,
        pwmCount: 0
      };
      showDevicePickerModal.value = true;
      // Focus search input after modal opens
      setTimeout(() => {
        pickerSearchInput.value?.focus();
      }, 100);
    }

    function selectDeviceForPicker(device) {
      pickerSelectedDevice.value = device;
      pickerControlConfig.value.type = detectControlType(device);
    }

    function closeDevicePicker() {
      showDevicePickerModal.value = false;
      pickerSelectedDevice.value = null;
      pickerSearchQuery.value = '';
    }

    async function addControlFromPicker() {
      if (!pickerSelectedDevice.value) return;

      // Reuse the existing addControl logic by setting configDevice
      configDevice.value = pickerSelectedDevice.value;
      controlConfig.value = { ...pickerControlConfig.value };

      try {
        const currentControls = getDeviceControls(configDevice.value);
        const newControls = [...currentControls, { ...controlConfig.value }];

        const response = await put(`/devices/${configDevice.value.id}`, {
          components: {
            ...configDevice.value.components,
            controls: newControls
          }
        });

        if (response.success || response.data) {
          success(`Đã thêm điều khiển ${getControlTypeLabel(controlConfig.value.type)} cho ${configDevice.value.name}`);
          await devicesStore.fetchDevices();
          closeDevicePicker();
        } else {
          error(response.message || 'Không thể thêm điều khiển');
        }
      } catch (err) {
        error(`Lỗi thêm điều khiển: ${err.message}`);
      }
    }

    async function saveControlConfig() {
      if (!configDevice.value) return;

      try {
        const currentControls = getDeviceControls(configDevice.value);
        const updatedControls = [...currentControls];
        const updatedControl = {
          ...(isEditingControl.value ? currentControls[editingControlIndex.value] : {}),
          ...controlConfig.value,
          features: { ...controlConfig.value.features },
          actuators: resizeControlChannels(
            isEditingControl.value ? currentControls[editingControlIndex.value]?.actuators : [],
            controlConfig.value.actuatorCount,
            index => ({ channel: index + 1, label: `CH${index + 1}`, state: 'OFF' })
          ),
          pwmChannels: resizeControlChannels(
            isEditingControl.value ? currentControls[editingControlIndex.value]?.pwmChannels : [],
            controlConfig.value.pwmCount,
            index => ({ channel: index + 1, label: `PWM ${index + 1}`, value: 0 })
          )
        };

        if (isEditingControl.value) {
          updatedControls[editingControlIndex.value] = updatedControl;
        } else {
          updatedControls.push(updatedControl);
        }

        // Giữ nguyên toàn bộ components hiện tại, chỉ cập nhật controls
        const currentComponents = configDevice.value.components || {};
        const response = await put(`/devices/${configDevice.value.id}`, {
          components: {
            ...currentComponents,
            controls: updatedControls
          }
        });

        if (response.success) {
          success(isEditingControl.value ? 'Đã cập nhật điều khiển thành công' : 'Đã thêm điều khiển thành công');
          await refreshConfigDevice();
          switchToManageMode();
        } else {
          error(response.message || (isEditingControl.value ? 'Không thể cập nhật điều khiển' : 'Không thể thêm điều khiển'));
        }
      } catch (err) {
        error(`Lỗi lưu điều khiển: ${err.message}`);
      }
    }

    async function removeControl(index) {
      if (!configDevice.value) return;

      try {
        const currentControls = getDeviceControls(configDevice.value);
        const updatedControls = currentControls.filter((_, i) => i !== index);

        // Giữ nguyên toàn bộ components hiện tại, chỉ cập nhật controls
        const currentComponents = configDevice.value.components || {};
        const response = await put(`/devices/${configDevice.value.id}`, {
          components: {
            ...currentComponents,
            controls: updatedControls
          }
        });

        if (response.success) {
          success('Đã xóa điều khiển thành công');
          await refreshConfigDevice();
        } else {
          error(response.message || 'Không thể xóa điều khiển');
        }
      } catch (err) {
        error(`Lỗi xóa điều khiển: ${err.message}`);
      }
    }

    function autoDetectControlType() {
      if (!configDevice.value) return;

      controlConfig.value.type = detectControlType(configDevice.value);
      resetControlFeatures();
      success(`Đã phát hiện loại điều khiển: ${controlConfig.value.type}`);
    }

    // Socket handlers
    function handleCommandUpdate(data) {
      if (data.deviceId && data.state) {
        const device = devicesStore.allDevices.value.find(d => d.id === data.deviceId);
        if (device && device.actuators) {
          const actuator = device.actuators.find(a => a.channel === data.channel);
          if (actuator) {
            actuator.state = data.state;
          }
        }
      }
    }

    // Router
    const route = useRoute();
    const router = useRouter();
    const selectedDeviceId = ref(null);

    // Handle device query param
    function handleDeviceQuery() {
      const deviceId = route.query.device;
      if (deviceId) {
        selectedDeviceId.value = parseInt(deviceId);
        // Find and scroll to device or open its controls
        const device = devicesStore.allDevices.value.find(d => d.id === parseInt(deviceId));
        if (device) {
          // Scroll to the device card
          setTimeout(() => {
            const element = document.querySelector(`[data-device-id="${deviceId}"]`);
            if (element) {
              element.scrollIntoView({ behavior: 'smooth', block: 'center' });
              element.classList.add('highlight');
              setTimeout(() => element.classList.remove('highlight'), 2000);
            }
          }, 500);
        }
      }
    }

    // Lifecycle
    const socketUnsubscribes = [];

    onMounted(async () => {
      try {
        await devicesStore.fetchDevices();
        handleDeviceQuery();
      } catch (err) {
        console.error('Failed to load devices:', err);
      }

      socketStore.initializeSocket();
      socketUnsubscribes.push(socketStore.on('device-command:update', handleCommandUpdate));
    });

    watch(() => route.query.device, handleDeviceQuery);

    onUnmounted(() => {
      socketUnsubscribes.forEach(unsub => unsub?.());
      socketUnsubscribes.length = 0;
    });

    return {
      // State
      isConnected,
      isAdmin,
      canControlDevice,
      selectedDeviceId,
      searchQuery,
      typeFilter,
      statusFilter,
      sortBy,
      currentPage,
      itemsPerPage,
      showControlConfigModal,
      configDevice,
      controlConfig,
      isAddingControl,
      isEditingControl,

      // Computed
      allDevices,
      filteredDevices,
      paginatedDevices,
      totalPages,
      paginationStart,
      paginationEnd,
      visiblePages,
      stats,

      // Methods
      isDeviceType,
      getDeviceTypeClass,
      getDeviceTypeLabel,
      deviceIcon,
      formatLastSeen,
      clearFilters,
      goToPage,
      getDeviceControls,
      getControlTypeLabel,
      getConfiguredFeatureLabels,
      hasPwmChannels,

      // Control Config
      openAddControl,
      openControlConfig,
      closeControlConfig,
      switchToAddMode,
      switchToManageMode,
      editControl,
      resetControlFeatures,
      saveControlConfig,
      removeControl,
      autoDetectControlType,

      // Global Add Control (Device Picker)
      showDevicePickerModal,
      pickerSelectedDevice,
      pickerSearchQuery,
      pickerControlConfig,
      pickerFilteredDevices,
      pickerSearchInput,
      openAddControlGlobal,
      selectDeviceForPicker,
      closeDevicePicker,
      addControlFromPicker,

      // Controls
      isPending,
      toggleActuator,
      updatePWM,
      sendCommand,
      toggleOscillate,
      setTimer,
      setColor,
      setLightMode,
      openBlind,
      closeBlind,
      stopBlind,
      setBlindPosition,
      setPumpMode,
      setClimateTemperature,
      setClimateHumidity,
      setClimateMode,
      setClimateFanSpeed,
      openGate,
      closeGate,
      stopGate,
      lockDevice,
      unlockDevice,
      testSound,
      sendIRCommand,
      retryConnection,
      viewDeviceLogs
    };
  }
};
</script>

<style scoped>
.control-page {
  width: 100%;
  max-width: 100%;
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

.connection-status {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  background: var(--bg-secondary);
  border-radius: 20px;
  font-size: 13px;
  color: var(--text-secondary);
  font-weight: 500;
  border: 1px solid var(--border-color);
}

.connection-status.connected {
  background: #D1FAE5;
  color: #059669;
  border-color: #A7F3D0;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #DC2626;
}

.connection-status.connected .status-dot {
  background: #059669;
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

/* ==================== STATS GRID ==================== */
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

.stat-icon.online {
  background: linear-gradient(135deg, #D1FAE5 0%, #A7F3D0 100%);
  color: #059669;
}

.stat-icon.offline {
  background: linear-gradient(135deg, #FEE2E2 0%, #FECACA 100%);
  color: #DC2626;
}

.stat-icon.actuator {
  background: linear-gradient(135deg, #F3E8FF 0%, #E9D5FF 100%);
  color: #7C3AED;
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

.stat-meta {
  font-size: 12px;
  color: var(--text-secondary);
}

/* ==================== FILTERS PANEL ==================== */
.filters-panel {
  background: white;
  border-radius: 16px;
  padding: 20px;
  margin-bottom: 24px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.06);
  border: 1px solid var(--border-color);
}

.filters-row {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
}

.search-box {
  position: relative;
  flex: 1;
  min-width: 250px;
  max-width: 350px;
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

.filter-select {
  padding: 12px 14px;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  background: white;
  font-size: 14px;
  min-width: 160px;
  cursor: pointer;
  transition: all 0.2s;
}

.filter-select:focus {
  outline: none;
  border-color: var(--primary-color);
  box-shadow: 0 0 0 3px rgba(0, 124, 154, 0.1);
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
  border: none;
  transition: all 0.2s;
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

.btn-secondary {
  background: var(--bg-secondary);
  color: var(--text-primary);
  border: 1px solid var(--border-color);
}

.btn-secondary:hover:not(:disabled) {
  background: var(--border-color);
}

.btn-ghost {
  background: transparent;
  color: var(--text-secondary);
}

.btn-ghost:hover {
  background: var(--bg-secondary);
  color: var(--text-primary);
}

.btn-icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

/* ==================== CONTROL GRID ==================== */
.control-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(400px, 1fr));
  gap: 20px;
  margin-bottom: 24px;
}

.control-card {
  background: white;
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.06);
  border: 1px solid var(--border-color);
  transition: all 0.2s;
}

.control-card:hover {
  box-shadow: 0 8px 24px rgba(0,0,0,0.1);
}

.control-card.offline {
  opacity: 0.7;
  background: var(--bg-secondary);
}

.control-card.highlight {
  animation: highlight-pulse 2s ease-in-out;
  border-color: var(--primary-color);
  box-shadow: 0 0 0 4px rgba(0, 163, 173, 0.2);
}

@keyframes highlight-pulse {
  0%, 100% { 
    box-shadow: 0 0 0 4px rgba(0, 163, 173, 0.2);
    transform: scale(1);
  }
  50% { 
    box-shadow: 0 0 0 8px rgba(0, 163, 173, 0.1);
    transform: scale(1.01);
  }
}

/* Card Header */
.control-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 16px;
}

.device-info {
  display: flex;
  align-items: center;
  gap: 14px;
}

.device-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  color: white;
}

.device-icon.fan { background: linear-gradient(135deg, #E0F2FE, #BAE6FD); color: #0284C7; }
.device-icon.light { background: linear-gradient(135deg, #FEF3C7, #FDE68A); color: #D97706; }
.device-icon.blind { background: linear-gradient(135deg, #F3E8FF, #E9D5FF); color: #7C3AED; }
.device-icon.pump { background: linear-gradient(135deg, #DBEAFE, #BFDBFE); color: #2563EB; }
.device-icon.gate { background: linear-gradient(135deg, #D1FAE5, #A7F3D0); color: #059669; }
.device-icon.lock { background: linear-gradient(135deg, #FEE2E2, #FECACA); color: #DC2626; }
.device-icon.sound { background: linear-gradient(135deg, #FCE7F3, #FBCFE8); color: #DB2777; }
.device-icon.ir { background: linear-gradient(135deg, #E5E7EB, #D1D5DB); color: #4B5563; }
.device-icon.generic { background: linear-gradient(135deg, var(--primary-light), var(--primary-lighter)); color: var(--primary-color); }

.device-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.device-name {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
}

.device-code {
  font-size: 12px;
  color: var(--text-secondary);
  font-family: 'SF Mono', monospace;
}

.device-type-badge {
  font-size: 11px;
  padding: 2px 8px;
  background: var(--bg-secondary);
  border-radius: 4px;
  color: var(--text-secondary);
  font-weight: 600;
  width: fit-content;
}

.header-actions-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.device-status-badge {
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
}

.device-status-badge.online {
  background: #D1FAE5;
  color: #059669;
}

.device-status-badge.offline {
  background: #F3F4F6;
  color: #6B7280;
}

/* Device Details */
.device-details {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
  padding: 12px;
  background: var(--bg-secondary);
  border-radius: 10px;
}

.detail-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-secondary);
}

.detail-item i {
  font-size: 14px;
  color: var(--primary-color);
}

/* Control Panel */
.control-panel {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.control-section {
  border-top: 1px dashed var(--border-color);
  padding-top: 16px;
}

.control-section:first-child {
  border-top: none;
  padding-top: 0;
}

.section-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin: 0 0 12px 0;
}

.quick-actions-section {
  margin-top: 8px;
}

.quick-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.quick-actions .btn {
  padding: 8px 14px;
  font-size: 12px;
}

/* Offline Message */
.offline-message {
  text-align: center;
  padding: 32px;
  color: var(--text-secondary);
}

.offline-message i {
  font-size: 32px;
  margin-bottom: 12px;
  display: block;
  color: #DC2626;
}

.offline-message p {
  font-weight: 600;
  margin-bottom: 8px;
}

.last-seen {
  font-size: 13px;
  display: block;
  margin-bottom: 16px;
}

.offline-message .btn {
  margin-top: 8px;
}

/* Empty State */
.empty-state {
  grid-column: 1 / -1;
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
  margin: 0 0 20px 0;
}

/* ==================== PAGINATION ==================== */
.pagination-wrapper {
  display: flex;
  justify-content: space-between;
  align-items: center;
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

  .control-grid {
    grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
  }
}

@media (max-width: 768px) {
  .page-header {
    flex-direction: column;
    gap: 16px;
  }

  .header-actions {
    width: 100%;
    flex-wrap: wrap;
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

  .control-grid {
    grid-template-columns: 1fr;
  }

  .device-details {
    flex-direction: column;
    gap: 8px;
  }

  .quick-actions {
    justify-content: stretch;
  }

  .quick-actions .btn {
    flex: 1;
    justify-content: center;
  }

  .pagination-wrapper {
    flex-direction: column;
    gap: 16px;
    text-align: center;
  }

  .header-actions-group .btn-icon {
    width: 32px;
    height: 32px;
  }
}

/* ==================== CONTROL CONFIG MODAL ==================== */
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
  max-width: 500px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 24px 48px rgba(0, 0, 0, 0.2);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24px;
  border-bottom: 1px solid var(--border-color);
  background: var(--bg-secondary);
  border-radius: 20px 20px 0 0;
}

.modal-header h2 {
  font-size: 20px;
  font-weight: 700;
  margin: 0;
  color: var(--text-primary);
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

.modal-body {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.control-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.control-form .form-section {
  margin: 0;
}

.control-form .form-section:last-child {
  margin-top: 6px;
}

.form-section label {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.form-section select,
.form-section input {
  padding: 12px 14px;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  font-size: 14px;
  background: white;
  transition: all 0.2s;
}

.form-section select:focus,
.form-section input:focus {
  outline: none;
  border-color: var(--primary-color);
  box-shadow: 0 0 0 3px rgba(0, 124, 154, 0.1);
}

.feature-section {
  padding: 14px;
  background: var(--bg-secondary);
  border-radius: 10px;
}

.feature-option {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 500 !important;
}

.feature-option input {
  width: 16px;
  height: 16px;
  margin: 0;
  padding: 0;
  accent-color: var(--primary-color);
}

.feature-option input:disabled {
  cursor: not-allowed;
}

.feature-section small {
  color: var(--text-secondary);
  font-size: 12px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 20px 24px;
  border-top: 1px solid var(--border-color);
  background: var(--bg-secondary);
  border-radius: 0 0 20px 20px;
}

.controls-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.section-label {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-primary);
  margin-bottom: 8px;
}

.empty-controls {
  padding: 24px;
  text-align: center;
  color: var(--text-secondary);
  background: var(--bg-secondary);
  border-radius: 10px;
}

.control-items {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.control-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: var(--bg-secondary);
  border-radius: 10px;
  border: 1px solid var(--border-color);
}

.control-item-actions {
  display: flex;
  gap: 6px;
}

.control-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.control-type {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.control-details {
  font-size: 12px;
  color: var(--text-secondary);
}

.btn-icon.danger {
  color: #DC2626;
}

.btn-icon.danger:hover {
  background: #FEE2E2;
}

.no-controls-message {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 32px;
  text-align: center;
  color: var(--text-secondary);
  background: var(--bg-secondary);
  border-radius: 10px;
  border: 1px dashed var(--border-color);
}

.no-controls-message i {
  font-size: 32px;
  color: var(--primary-color);
}

.no-controls-message p {
  margin: 0;
  font-size: 14px;
}

/* ==================== GLOBAL ADD CONTROL BUTTON ==================== */
.btn-add-control-global {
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

.btn-add-control-global:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(0, 124, 154, 0.4);
  background: linear-gradient(135deg, #006880 0%, #0090ad 100%);
}

.btn-add-control-global:active {
  transform: translateY(0);
  box-shadow: 0 2px 8px rgba(0, 124, 154, 0.3);
}

.btn-add-control-global i {
  font-size: 16px;
}

/* ==================== DEVICE PICKER MODAL ==================== */
.device-picker-modal {
  max-width: 560px;
}

.picker-step {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.picker-step-label {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 15px;
  font-weight: 500;
  color: var(--text-primary);
}

.step-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: linear-gradient(135deg, #007C9A 0%, #00A3C4 100%);
  color: white;
  font-size: 13px;
  font-weight: 700;
  flex-shrink: 0;
}

.picker-search {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 10px;
  transition: border-color 0.2s;
}

.picker-search:focus-within {
  border-color: var(--primary-color);
  box-shadow: 0 0 0 3px rgba(0, 124, 154, 0.1);
}

.picker-search i {
  color: var(--text-secondary);
  font-size: 14px;
}

.picker-search input {
  flex: 1;
  border: none;
  background: transparent;
  outline: none;
  font-size: 14px;
  color: var(--text-primary);
}

.picker-device-list {
  max-height: 340px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-right: 4px;
}

.picker-device-list::-webkit-scrollbar {
  width: 5px;
}

.picker-device-list::-webkit-scrollbar-thumb {
  background: var(--border-color);
  border-radius: 10px;
}

.picker-device-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  background: var(--bg-primary);
  border: 1px solid var(--border-color);
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.picker-device-item:hover {
  border-color: var(--primary-color);
  background: var(--bg-secondary);
  transform: translateX(2px);
}

.picker-device-item.offline {
  opacity: 0.65;
}

.picker-device-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  color: white;
  background: linear-gradient(135deg, #007C9A 0%, #00A3C4 100%);
  flex-shrink: 0;
}

.picker-device-icon.fan { background: linear-gradient(135deg, #3B82F6, #60A5FA); }
.picker-device-icon.light { background: linear-gradient(135deg, #F59E0B, #FBBF24); }
.picker-device-icon.blind { background: linear-gradient(135deg, #8B5CF6, #A78BFA); }
.picker-device-icon.pump { background: linear-gradient(135deg, #06B6D4, #22D3EE); }
.picker-device-icon.gate { background: linear-gradient(135deg, #6366F1, #818CF8); }
.picker-device-icon.lock { background: linear-gradient(135deg, #EF4444, #F87171); }
.picker-device-icon.sound { background: linear-gradient(135deg, #EC4899, #F472B6); }
.picker-device-icon.ir { background: linear-gradient(135deg, #10B981, #34D399); }

.picker-device-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.picker-device-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.picker-device-code {
  font-size: 12px;
  color: var(--text-secondary);
  font-family: 'SF Mono', 'Fira Code', monospace;
}

.picker-device-status {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  flex-shrink: 0;
}

.picker-status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.picker-status-dot.online {
  background: #10B981;
  box-shadow: 0 0 6px rgba(16, 185, 129, 0.4);
}

.picker-status-dot.offline {
  background: #EF4444;
}

.picker-controls-count {
  font-size: 11px;
  color: var(--text-secondary);
  white-space: nowrap;
}

.picker-chevron {
  color: var(--text-secondary);
  font-size: 14px;
  transition: transform 0.2s;
  flex-shrink: 0;
}

.picker-device-item:hover .picker-chevron {
  transform: translateX(3px);
  color: var(--primary-color);
}

.picker-empty {
  padding: 40px 20px;
  text-align: center;
  color: var(--text-secondary);
}

.picker-empty i {
  font-size: 32px;
  opacity: 0.4;
  margin-bottom: 8px;
  display: block;
}

.picker-empty p {
  margin: 0;
  font-size: 14px;
}

.btn-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  font-size: 13px;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.2s;
  align-self: flex-start;
}

.btn-back:hover {
  background: var(--bg-primary);
  color: var(--text-primary);
  border-color: var(--primary-color);
}

@media (max-width: 768px) {
  .btn-add-control-global span {
    display: none;
  }

  .btn-add-control-global {
    padding: 10px 12px;
    border-radius: 10px;
  }

  .device-picker-modal {
    max-width: 95vw;
  }

  .modal-overlay {
    padding: 8px;
  }

  .modal-container {
    max-height: calc(100dvh - 16px);
  }

  .modal-header,
  .modal-footer {
    padding: 16px;
  }

  .modal-header h2 {
    font-size: 17px;
  }

  .modal-body {
    padding: 16px;
  }
}
</style>
