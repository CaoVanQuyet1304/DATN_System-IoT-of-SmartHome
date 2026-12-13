<template>
  <Layout>
    <div class="settings-page">
      <!-- Modern Header for all tabs -->
      <div class="page-header">
        <div class="header-content">
          <div class="header-icon">
            <i class="bi bi-gear"></i>
          </div>
          <div class="header-text">
            <div class="section-label">CÀI ĐẶT HỆ THỐNG</div>
            <h1 class="page-title">Cài đặt hệ thống</h1>
            <p class="page-description">Quản lý cấu hình và tùy chỉnh cho hệ thống giám sát IoT</p>
          </div>
        </div>
        <div class="header-actions">
          <!-- Nút lưu đã được chuyển xuống từng tab -->
        </div>
      </div>

      <!-- Settings Stats Cards -->
      <div class="settings-stats" v-if="isAdmin">
        <div class="stat-card">
          <div class="stat-icon system">
            <i class="bi bi-gear"></i>
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ systemStatus }}</span>
            <span class="stat-label">Trạng thái hệ thống</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon storage">
            <i class="bi bi-hdd"></i>
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ systemForm.storageUsage || 'Chưa có dữ liệu' }}</span>
            <span class="stat-label">Dung lượng sử dụng</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon backup">
            <i class="bi bi-clock-history"></i>
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ lastBackup }}</span>
            <span class="stat-label">Sao lưu gần nhất</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon version">
            <i class="bi bi-tag"></i>
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ systemVersion }}</span>
            <span class="stat-label">Phiên bản</span>
          </div>
        </div>
      </div>

      <!-- Settings Tabs -->
      <div class="settings-container">
        <div class="settings-tabs">
          <button 
            v-for="tab in tabs" 
            :key="tab.id"
            class="tab-btn"
            :class="{ active: activeTab === tab.id }"
            @click="activeTab = tab.id"
          >
            <i :class="tab.icon"></i>
            <span>{{ tab.label }}</span>
          </button>
        </div>

        <!-- Tab Content -->
        <div class="tab-content">
          <!-- Profile Tab -->
          <div v-if="activeTab === 'profile'" class="settings-panel">
            <div class="panel-content">
              <div class="profile-toolbar">
                <p v-if="profileLoading" class="profile-loading">Đang tải thông tin tài khoản...</p>
                <p v-else-if="!profileEditing" class="profile-loading">Thông tin tài khoản ở chế độ chỉ xem.</p>
                <div class="profile-actions">
                  <button
                    v-if="!profileEditing"
                    class="btn btn-primary"
                    type="button"
                    @click="beginProfileEdit"
                    :disabled="profileLoading"
                  >
                    <i class="bi bi-pencil-square"></i>
                    Chỉnh sửa
                  </button>
                  <template v-else>
                    <button class="btn btn-secondary" type="button" @click="cancelProfileEdit" :disabled="saving">
                      Hủy
                    </button>
                    <button class="btn btn-primary" type="button" @click="saveProfile" :disabled="saving || profileLoading">
                      <i class="bi bi-save"></i>
                      {{ saving ? 'Đang lưu...' : 'Lưu chỉnh sửa' }}
                    </button>
                  </template>
                </div>
              </div>

              <!-- Avatar Section -->
              <div class="profile-section">
                <div class="avatar-section">
                  <div class="avatar-wrapper">
                    <div class="avatar">
                      <span v-if="!profileForm.avatar">{{ getInitials }}</span>
                      <img v-else :src="profileForm.avatar" alt="Avatar">
                    </div>
                  </div>
                  <div class="avatar-info">
                    <h4>{{ profileForm.fullName || 'Người dùng' }}</h4>
                    <p>{{ currentUser?.role === 'admin' ? 'Quản trị viên' : 'Người dùng' }}</p>
                    <span class="user-badge" :class="currentUser?.role">
                      {{ currentUser?.role === 'admin' ? 'ADMIN' : 'USER' }}
                    </span>
                  </div>
                </div>
              </div>

              <!-- Form Section -->
              <div class="profile-form">
                <div class="form-section-title">
                  <i class="bi bi-person-lines-fill"></i>
                  Thông tin hồ sơ
                </div>
                <fieldset class="profile-fields" :disabled="!profileEditing || saving || profileLoading">
                  <div class="form-grid modern">
                  <div class="form-group floating">
                    <label>Họ và tên</label>
                    <div class="input-wrapper">
                      <i class="bi bi-person"></i>
                      <input type="text" v-model="profileForm.fullName" placeholder="Nhập họ tên" maxlength="100" :aria-invalid="Boolean(profileErrors.fullName)" @input="clearProfileError('fullName')">
                    </div>
                    <small v-if="profileErrors.fullName" class="profile-field-error">{{ profileErrors.fullName }}</small>
                  </div>
                  <div class="form-group floating">
                    <label>Email</label>
                    <div class="input-wrapper">
                      <i class="bi bi-envelope"></i>
                      <input type="email" v-model="profileForm.email" placeholder="Nhập email" maxlength="100" :aria-invalid="Boolean(profileErrors.email)" @input="clearProfileError('email')">
                    </div>
                    <small v-if="profileErrors.email" class="profile-field-error">{{ profileErrors.email }}</small>
                  </div>
                  <div class="form-group floating">
                    <label>Số điện thoại</label>
                    <div class="input-wrapper">
                      <i class="bi bi-telephone"></i>
                      <input type="tel" v-model="profileForm.phone" placeholder="Nhập số điện thoại" maxlength="20" :aria-invalid="Boolean(profileErrors.phone)" @input="clearProfileError('phone')">
                    </div>
                    <small v-if="profileErrors.phone" class="profile-field-error">{{ profileErrors.phone }}</small>
                  </div>
                  <div class="form-group floating profile-avatar-field">
                    <label>Ảnh đại diện (không bắt buộc)</label>
                    <div class="input-wrapper">
                      <i class="bi bi-image"></i>
                      <input type="text" v-model="profileForm.avatar" placeholder="Dán URL ảnh hoặc chọn ảnh từ máy" maxlength="255" :aria-invalid="Boolean(profileErrors.avatar)" @input="clearProfileError('avatar')">
                    </div>
                    <div class="avatar-pick-row">
                      <button type="button" class="btn btn-secondary avatar-pick-btn" :disabled="avatarUploading" @click="triggerAvatarPick">
                        <i class="bi bi-upload"></i>
                        {{ avatarUploading ? 'Đang tải...' : 'Chọn ảnh từ máy' }}
                      </button>
                      <input ref="avatarFileInput" type="file" accept="image/*" class="hidden-file-input" @change="handleAvatarFile">
                    </div>
                    <small v-if="profileErrors.avatar" class="profile-field-error">{{ profileErrors.avatar }}</small>
                  </div>
                  </div>
                </fieldset>

                <div class="form-section-title">
                  <i class="bi bi-shield-check"></i>
                  Thông tin tài khoản
                </div>
                <div class="account-details">
                  <div class="account-detail">
                    <span class="info-label">Mã tài khoản</span>
                    <strong>{{ currentUser?.id ?? '—' }}</strong>
                  </div>
                  <div class="account-detail">
                    <span class="info-label">Vai trò</span>
                    <strong>{{ currentUser?.role === 'admin' ? 'Quản trị viên (admin)' : currentUser?.role === 'user' ? 'Người dùng (user)' : '—' }}</strong>
                  </div>
                  <div class="account-detail">
                    <span class="info-label">Trạng thái</span>
                    <strong>{{ currentUser?.isActive === false || currentUser?.isActive === 0 ? 'Đã vô hiệu hóa' : currentUser?.isActive === true || currentUser?.isActive === 1 ? 'Đang hoạt động' : '—' }}</strong>
                  </div>
                  <div class="account-detail">
                    <span class="info-label">Ngày tạo</span>
                    <strong>{{ formatProfileDate(currentUser?.createdAt) }}</strong>
                  </div>
                  <div class="account-detail">
                    <span class="info-label">Hoạt động gần nhất</span>
                    <strong>{{ formatProfileDate(currentUser?.lastActivity) }}</strong>
                  </div>
                  <div class="account-detail">
                    <span class="info-label">Đăng nhập gần nhất</span>
                    <strong>{{ formatProfileDate(currentUser?.lastLoginAt) }}</strong>
                  </div>
                  <div class="account-detail">
                    <span class="info-label">IP đăng nhập gần nhất</span>
                    <strong>{{ currentUser?.lastLoginIp || 'Chưa ghi nhận' }}</strong>
                  </div>
                  <div class="account-detail">
                    <span class="info-label">Cập nhật lần cuối</span>
                    <strong>{{ formatProfileDate(currentUser?.updatedAt) }}</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Password Tab -->
          <div v-if="activeTab === 'password'" class="settings-panel">
            <div class="panel-content">
              <!-- Password Requirements -->
              <div class="password-requirements">
                <h4>Yêu cầu mật khẩu</h4>
                <ul class="requirement-list">
                  <li :class="{ met: passwordReqs.length }">
                    <i :class="passwordReqs.length ? 'bi bi-check-circle-fill' : 'bi bi-circle'"></i>
                    Ít nhất 8 ký tự
                  </li>
                  <li :class="{ met: passwordReqs.uppercase }">
                    <i :class="passwordReqs.uppercase ? 'bi bi-check-circle-fill' : 'bi bi-circle'"></i>
                    Chữ hoa (A-Z)
                  </li>
                  <li :class="{ met: passwordReqs.lowercase }">
                    <i :class="passwordReqs.lowercase ? 'bi bi-check-circle-fill' : 'bi bi-circle'"></i>
                    Chữ thường (a-z)
                  </li>
                  <li :class="{ met: passwordReqs.number }">
                    <i :class="passwordReqs.number ? 'bi bi-check-circle-fill' : 'bi bi-circle'"></i>
                    Số (0-9)
                  </li>
                  <li :class="{ met: passwordReqs.special }">
                    <i :class="passwordReqs.special ? 'bi bi-check-circle-fill' : 'bi bi-circle'"></i>
                    Ký tự đặc biệt (!@#$%^&*)
                  </li>
                </ul>
              </div>

              <!-- Password Form -->
              <div class="password-form">
                <div class="form-group floating">
                  <label>Mật khẩu hiện tại</label>
                  <div class="input-wrapper">
                    <i class="bi bi-lock"></i>
                    <input 
                      :type="showPassword.current ? 'text' : 'password'" 
                      v-model="passwordForm.current" 
                      placeholder="Nhập mật khẩu hiện tại"
                    >
                    <button class="toggle-password" @click="showPassword.current = !showPassword.current">
                      <i :class="showPassword.current ? 'bi bi-eye-slash' : 'bi bi-eye'"></i>
                    </button>
                  </div>
                </div>

                <div class="form-group floating">
                  <label>Mật khẩu mới</label>
                  <div class="input-wrapper">
                    <i class="bi bi-key"></i>
                    <input 
                      :type="showPassword.new ? 'text' : 'password'" 
                      v-model="passwordForm.new" 
                      placeholder="Nhập mật khẩu mới"
                      @input="checkPasswordStrength"
                    >
                    <button class="toggle-password" @click="showPassword.new = !showPassword.new">
                      <i :class="showPassword.new ? 'bi bi-eye-slash' : 'bi bi-eye'"></i>
                    </button>
                  </div>
                  <!-- Strength Meter -->
                  <div class="strength-meter" v-if="passwordForm.new">
                    <div class="strength-bar">
                      <div class="strength-fill" :class="passwordStrength.class" :style="{ width: passwordStrength.percent + '%' }"></div>
                    </div>
                    <span class="strength-text" :class="passwordStrength.class">{{ passwordStrength.text }}</span>
                  </div>
                </div>

                <div class="form-group floating">
                  <label>Xác nhận mật khẩu mới</label>
                  <div class="input-wrapper">
                    <i class="bi bi-check-circle"></i>
                    <input 
                      :type="showPassword.confirm ? 'text' : 'password'" 
                      v-model="passwordForm.confirm" 
                      placeholder="Nhập lại mật khẩu mới"
                    >
                    <button class="toggle-password" @click="showPassword.confirm = !showPassword.confirm">
                      <i :class="showPassword.confirm ? 'bi bi-eye-slash' : 'bi bi-eye'"></i>
                    </button>
                  </div>
                  <div class="match-indicator" :class="{ match: passwordsMatch }">
                    <i :class="passwordsMatch ? 'bi bi-check-circle-fill' : 'bi bi-x-circle-fill'"></i>
                    {{ passwordsMatch ? 'Mật khẩu khớp' : 'Mật khẩu không khớp' }}
                  </div>
                </div>
              </div>

              <!-- Password Tips -->
              <div class="password-tips">
                <div class="tip-card">
                  <i class="bi bi-lightbulb"></i>
                  <div>
                    <strong>Mẹo bảo mật</strong>
                    <p>Sử dụng cụm từ dễ nhớ nhưng khó đoán. VD: "IoT@MyHome2024!"</p>
                  </div>
                </div>
              </div>
            </div>
            
            <!-- Password Save Button -->
            <div class="panel-footer">
              <button class="btn btn-primary" @click="changePassword" :disabled="saving">
                <i class="bi bi-save"></i>
                {{ saving ? 'Đang lưu...' : 'Đổi mật khẩu' }}
              </button>
            </div>
          </div>

          <!-- System Tab (Admin only) -->
          <div v-if="activeTab === 'system' && isAdmin" class="settings-panel">
            <div class="panel-content">
              <!-- System Config Cards -->
              <div class="config-grid">
                <!-- General Settings Card -->
                <div class="config-card">
                  <div class="card-header">
                    <div class="card-icon general">
                      <i class="bi bi-sliders"></i>
                    </div>
                    <h4>Cài đặt chung</h4>
                  </div>
                  <div class="card-body">
                    <div class="form-group floating">
                      <label>Tên hệ thống</label>
                      <div class="input-wrapper">
                        <i class="bi bi-globe"></i>
                        <input type="text" v-model="systemForm.systemName" placeholder="Tên hệ thống">
                      </div>
                    </div>
                    <div class="form-row">
                      <div class="form-group floating">
                        <label>Múi giờ</label>
                        <div class="input-wrapper">
                          <i class="bi bi-clock"></i>
                          <select v-model="systemForm.timezone">
                            <option value="Asia/Ho_Chi_Minh">Asia/Ho_Chi_Minh (GMT+7)</option>
                            <option value="Asia/Bangkok">Asia/Bangkok (GMT+7)</option>
                            <option value="Asia/Singapore">Asia/Singapore (GMT+8)</option>
                          </select>
                        </div>
                      </div>
                      <div class="form-group floating">
                        <label>Ngôn ngữ</label>
                        <div class="input-wrapper">
                          <i class="bi bi-translate"></i>
                          <select v-model="systemForm.language">
                            <option value="vi">Tiếng Việt</option>
                            <option value="en">English</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- MQTT Config Card -->
                <div class="config-card">
                  <div class="card-header">
                    <div class="card-icon mqtt">
                      <i class="bi bi-wifi"></i>
                    </div>
                    <h4>MQTT Broker</h4>
                    <span class="status-badge" :class="{ active: mqttConnected }">{{ mqttConnected ? 'Đã kết nối' : 'Ngắt kết nối' }}</span>
                  </div>
                  <div class="card-body">
                    <div class="form-row">
                      <div class="form-group floating">
                        <label>Server Host</label>
                        <div class="input-wrapper">
                          <i class="bi bi-server"></i>
                          <input type="text" v-model="systemForm.mqttHost" placeholder="localhost">
                        </div>
                      </div>
                      <div class="form-group floating">
                        <label>Port</label>
                        <div class="input-wrapper">
                          <i class="bi bi-plug"></i>
                          <input type="number" v-model="systemForm.mqttPort" placeholder="1883">
                        </div>
                      </div>
                    </div>
                    <div class="form-row">
                      <div class="form-group floating">
                        <label>Username</label>
                        <div class="input-wrapper">
                          <i class="bi bi-person"></i>
                          <input type="text" v-model="systemForm.mqttUsername">
                        </div>
                      </div>
                      <div class="form-group floating">
                        <label>Password</label>
                        <div class="input-wrapper">
                          <i class="bi bi-key"></i>
                          <input
                            type="password"
                            v-model="systemForm.mqttPassword"
                            :placeholder="mqttPasswordConfigured ? 'Đã cấu hình (để trống để giữ nguyên)' : 'Nhập mật khẩu MQTT'"
                          >
                        </div>
                      </div>
                    </div>
                    <div class="form-row">
                      <div class="form-group floating">
                        <label>Topic Prefix</label>
                        <div class="input-wrapper">
                          <i class="bi bi-hash"></i>
                          <input type="text" v-model="systemForm.mqttTopicPrefix" placeholder="monolith">
                        </div>
                      </div>
                      <div class="form-group floating">
                        <label>QoS Level</label>
                        <div class="input-wrapper">
                          <i class="bi bi-layers"></i>
                          <select v-model="systemForm.mqttQoS">
                            <option value="0">0 - At most once</option>
                            <option value="1">1 - At least once</option>
                            <option value="2">2 - Exactly once</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- WebSocket Config Card -->
                <div class="config-card">
                  <div class="card-header">
                    <div class="card-icon websocket">
                      <i class="bi bi-globe"></i>
                    </div>
                    <h4>WebSocket</h4>
                  </div>
                  <div class="card-body">
                    <div class="form-row">
                      <div class="form-group floating">
                        <label>Cổng ứng dụng & WebSocket (cần khởi động lại)</label>
                        <div class="input-wrapper">
                          <i class="bi bi-ethernet"></i>
                          <input type="number" v-model.number="systemForm.wsPort" placeholder="4001" min="1" max="65535">
                        </div>
                      </div>
                      <div class="form-group floating">
                        <label>Heartbeat (giây)</label>
                        <div class="input-wrapper">
                          <i class="bi bi-heart-pulse"></i>
                          <input type="number" v-model="systemForm.heartbeatInterval" placeholder="30">
                        </div>
                      </div>
                    </div>
                    <div class="toggle-modern">
                      <div class="toggle-info">
                        <div class="toggle-title">Bật SSL/TLS</div>
                        <div class="toggle-desc">TLS cần được cấu hình tại reverse proxy; ứng dụng hiện không tạo HTTPS listener trực tiếp.</div>
                      </div>
                      <label class="switch-modern">
                        <input type="checkbox" v-model="systemForm.wsSSL" disabled>
                        <span class="slider-modern"></span>
                      </label>
                    </div>
                  </div>
                </div>

                <!-- Storage Config Card -->
                <div class="config-card">
                  <div class="card-header">
                    <div class="card-icon storage">
                      <i class="bi bi-hdd-stack"></i>
                    </div>
                    <h4>Lưu trữ & Sao lưu</h4>
                  </div>
                  <div class="card-body">
                    <div class="form-row">
                      <div class="form-group floating">
                        <label>Thời gian lưu trữ (ngày)</label>
                        <div class="input-wrapper">
                          <i class="bi bi-calendar"></i>
                          <input type="number" v-model="systemForm.retentionDays" min="1" max="365">
                        </div>
                      </div>
                      <div class="form-group floating">
                        <label>Tần suất backup</label>
                        <div class="input-wrapper">
                          <i class="bi bi-arrow-repeat"></i>
                          <select v-model="systemForm.backupFrequency">
                            <option value="hourly">Hàng giờ</option>
                            <option value="daily">Hàng ngày</option>
                            <option value="weekly">Hàng tuần</option>
                          </select>
                        </div>
                      </div>
                    </div>
                    <div class="form-group floating">
                      <label>Đường dẫn lưu trữ backup</label>
                      <div class="input-wrapper">
                        <i class="bi bi-folder"></i>
                        <input type="text" v-model="systemForm.backupPath" placeholder="/backups">
                      </div>
                    </div>
                    <p class="profile-loading">Lịch backup được lưu làm cấu hình; dịch vụ tạo file backup chưa được triển khai.</p>
                    <div class="storage-widget">
                      <div class="storage-header">
                        <span><i class="bi bi-pie-chart"></i> Dung lượng sử dụng</span>
                        <span class="storage-value">{{ systemForm.storageUsage || 'Chưa có dữ liệu' }}</span>
                      </div>
                      <div class="storage-bar">
                        <div class="storage-fill" :style="{ width: systemForm.storageUsage || '0%', background: getStorageColor() }"></div>
                      </div>
                      <div class="storage-actions">
                        <button class="btn-text" @click="runBackup" disabled title="Backend chưa có dịch vụ sao lưu">
                          <i class="bi bi-cloud-arrow-up"></i> Sao lưu ngay
                        </button>
                        <button class="btn-text" @click="cleanupStorage">
                          <i class="bi bi-trash"></i> Dọn dẹp
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            <p class="profile-loading">Thay đổi MQTT, cổng ứng dụng, thời gian lưu trữ và heartbeat được áp dụng sau khi khởi động lại backend. TLS phải được cấu hình tại reverse proxy.</p>

            <!-- System Save Button -->
            <div class="panel-footer">
              <button class="btn btn-primary" @click="saveSystem" :disabled="saving">
                <i class="bi bi-save"></i>
                {{ saving ? 'Đang lưu...' : 'Lưu cấu hình' }}
              </button>
            </div>
          </div>

          <!-- Notifications Tab -->
          <div v-if="activeTab === 'notifications'" class="settings-panel">
            <div class="panel-content">
              <!-- Notification Settings Grid -->
              <div class="notifications-grid">
                <!-- Push Notifications Card -->
                <div class="notification-card">
                  <div class="card-header">
                    <div class="card-icon push">
                      <i class="bi bi-phone"></i>
                    </div>
                    <h4>Thông báo đẩy</h4>
                  </div>
                  <div class="card-body">
                    <div class="toggle-modern">
                      <div class="toggle-info">
                        <div class="toggle-title">Cảnh báo mới</div>
                        <div class="toggle-desc">Nhận thông báo khi có cảnh báo mới</div>
                      </div>
                      <label class="switch-modern">
                        <input type="checkbox" v-model="notificationForm.alertNew">
                        <span class="slider-modern"></span>
                      </label>
                    </div>
                    <div class="toggle-modern">
                      <div class="toggle-info">
                        <div class="toggle-title">Thiết bị offline</div>
                        <div class="toggle-desc">Nhận thông báo khi thiết bị ngừng hoạt động</div>
                      </div>
                      <label class="switch-modern">
                        <input type="checkbox" v-model="notificationForm.deviceOffline">
                        <span class="slider-modern"></span>
                      </label>
                    </div>
                    <div class="toggle-modern">
                      <div class="toggle-info">
                        <div class="toggle-title">Thiết bị online</div>
                        <div class="toggle-desc">Nhận thông báo khi thiết bị hoạt động lại</div>
                      </div>
                      <label class="switch-modern">
                        <input type="checkbox" v-model="notificationForm.deviceOnline">
                        <span class="slider-modern"></span>
                      </label>
                    </div>
                  </div>
                </div>

                <!-- Email Settings Card -->
                <div class="notification-card">
                  <div class="card-header">
                    <div class="card-icon email">
                      <i class="bi bi-envelope"></i>
                    </div>
                    <h4>Email</h4>
                  </div>
                  <div class="card-body">
                    <div class="toggle-modern">
                      <div class="toggle-info">
                        <div class="toggle-title">Bật thông báo email</div>
                        <div class="toggle-desc">Gửi thông báo qua email</div>
                      </div>
                      <label class="switch-modern">
                        <input type="checkbox" v-model="notificationForm.emailEnabled">
                        <span class="slider-modern"></span>
                      </label>
                    </div>
                    <div v-if="notificationForm.emailEnabled" class="email-config">
                      <div class="form-group floating">
                        <label>Email nhận thông báo</label>
                        <div class="input-wrapper">
                          <i class="bi bi-envelope"></i>
                          <input type="email" v-model="notificationForm.emailAddress" placeholder="notification@example.com">
                        </div>
                      </div>
                      <div class="form-row">
                        <div class="form-group floating">
                          <label>Tần suất gửi</label>
                          <div class="input-wrapper">
                            <i class="bi bi-clock"></i>
                            <select v-model="notificationForm.emailFrequency">
                              <option value="immediate">Ngay lập tức</option>
                              <option value="hourly">Hàng giờ</option>
                              <option value="daily">Hàng ngày</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Telegram Settings Card -->
                <div class="notification-card telegram-card">
                  <div class="card-header">
                    <div class="card-icon telegram">
                      <i class="bi bi-telegram"></i>
                    </div>
                    <h4>Telegram Bot</h4>
                    <span class="status-badge" :class="{ active: telegramConnected }">
                      {{ telegramConnected ? 'Đã kết nối' : 'Chưa kết nối' }}
                    </span>
                  </div>
                  <div class="card-body">
                    <!-- Telegram Enable Toggle -->
                    <div class="toggle-modern" style="margin-bottom: 16px;">
                      <div class="toggle-info">
                        <div class="toggle-title">Bật thông báo Telegram</div>
                        <div class="toggle-desc">Gửi cảnh báo qua Telegram Bot</div>
                      </div>
                      <label class="switch-modern">
                        <input type="checkbox" v-model="notificationForm.telegramEnabled">
                        <span class="slider-modern"></span>
                      </label>
                    </div>
                    
                    <div class="form-group floating">
                      <label>Bot Token</label>
                      <div class="input-wrapper">
                        <i class="bi bi-key"></i>
                        <input type="password" v-model="notificationForm.telegramToken" placeholder="Nhập Bot Token" :disabled="!notificationForm.telegramEnabled">
                      </div>
                    </div>
                    <div class="form-group floating">
                      <label>Chat ID</label>
                      <div class="input-wrapper">
                        <i class="bi bi-chat"></i>
                        <input type="text" v-model="notificationForm.telegramChatId" placeholder="Nhập Chat ID" :disabled="!notificationForm.telegramEnabled">
                      </div>
                    </div>
                    
                    <!-- Test Telegram Section -->
                    <div class="telegram-test" :class="{ disabled: !notificationForm.telegramEnabled }">
                      <h5><i class="bi bi-send"></i> Kiểm tra cấu hình</h5>
                      <div class="test-form-row">
                        <select v-model="telegramTest.deviceId" class="form-select" :disabled="!notificationForm.telegramEnabled">
                          <option value="">Thiết bị đầu tiên</option>
                          <option v-for="device in devices" :key="device.id" :value="device.id">
                            {{ device.name }}
                          </option>
                        </select>
                        <select v-model="telegramTest.sensorType" class="form-select" :disabled="!notificationForm.telegramEnabled">
                          <option value="temperature">Nhiệt độ</option>
                          <option value="humidity">Độ ẩm</option>
                          <option value="pressure">Áp suất</option>
                          <option value="smoke">Khói</option>
                          <option value="gas">Khí gas</option>
                        </select>
                        <button
                          class="btn btn-telegram"
                          @click="testTelegram"
                          :disabled="testingTelegram || !notificationForm.telegramEnabled"
                        >
                          <i class="bi bi-send"></i>
                          {{ testingTelegram ? '...' : 'Test' }}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Quiet Hours Card -->
                <div class="notification-card">
                  <div class="card-header">
                    <div class="card-icon quiet">
                      <i class="bi bi-moon"></i>
                    </div>
                    <h4>Giờ yên tĩnh</h4>
                  </div>
                  <div class="card-body">
                    <div class="toggle-modern">
                      <div class="toggle-info">
                        <div class="toggle-title">Bật giờ yên tĩnh</div>
                        <div class="toggle-desc">Tắt thông báo trong khung giờ nhất định</div>
                      </div>
                      <label class="switch-modern">
                        <input type="checkbox" v-model="notificationForm.quietHoursEnabled">
                        <span class="slider-modern"></span>
                      </label>
                    </div>
                    <div v-if="notificationForm.quietHoursEnabled" class="quiet-hours-config">
                      <div class="time-row">
                        <div class="time-input">
                          <label>Từ</label>
                          <input type="time" v-model="notificationForm.quietHoursStart">
                        </div>
                        <div class="time-separator">→</div>
                        <div class="time-input">
                          <label>Đến</label>
                          <input type="time" v-model="notificationForm.quietHoursEnd">
                        </div>
                      </div>
                      <div class="days-selector">
                        <label v-for="day in weekDays" :key="day.value" class="day-chip" :class="{ active: notificationForm.quietDays?.includes(day.value) }">
                          <input type="checkbox" :value="day.value" v-model="notificationForm.quietDays" style="display: none">
                          {{ day.label }}
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            <!-- Notifications Save Button -->
            <div class="panel-footer">
              <button class="btn btn-primary" @click="saveNotifications" :disabled="saving">
                <i class="bi bi-save"></i>
                {{ saving ? 'Đang lưu...' : 'Lưu thông báo' }}
              </button>
            </div>
          </div>

          <!-- Thresholds Tab (Admin only) - Enhanced Design -->
          <div v-if="activeTab === 'thresholds' && isAdmin" class="thresholds-panel">
            <!-- Toolbar -->
            <div class="thresholds-toolbar">
              <div class="toolbar-left">
                <div class="asset-selector">
                  <label>Thiết bị:</label>
                  <select v-model="selectedAsset" class="form-select" :disabled="!devices.length || thresholdLoading">
                    <option v-for="device in devices" :key="device.id" :value="device.id">
                      {{ device.name }} ({{ device.deviceCode }})
                    </option>
                  </select>
                </div>
                <button class="btn btn-secondary btn-sm" @click="copyToAllGroups" :disabled="!devices.length || thresholdSaving" title="Áp dụng ngưỡng hiện tại cho tất cả thiết bị">
                  <i class="bi bi-copy"></i> Áp dụng cho tất cả thiết bị
                </button>
              </div>
              <div class="toolbar-right">
                <button class="btn btn-ghost btn-sm" @click="exportConfig">
                  <i class="bi bi-download"></i> Xuất cấu hình
                </button>
                <button class="btn btn-ghost btn-sm" @click="triggerImport">
                  <i class="bi bi-upload"></i> Nhập cấu hình
                </button>
                <input type="file" ref="importFile" accept=".json" @change="importConfig" style="display: none">
                <button class="btn btn-ghost btn-sm" @click="resetToDefaults">
                  <i class="bi bi-arrow-counterclockwise"></i> Mặc định
                </button>
              </div>
            </div>

            <!-- Global Settings Card -->
            <div class="global-settings-card">
              <div class="global-header">
                <div class="global-title">
                  <i class="bi bi-sliders"></i>
                  <span>Cài đặt chung</span>
                </div>
                <label class="switch-modern">
                  <input type="checkbox" v-model="globalMute">
                  <span class="slider-modern"></span>
                  <span class="switch-label">Tắt cảnh báo không nghiêm trọng</span>
                </label>
              </div>
              <div class="global-body">
                <div class="delay-control">
                  <div class="delay-label">
                    <i class="bi bi-clock-history"></i>
                    <div>
                      <span class="label-text">Độ trễ kích hoạt</span>
                      <span class="label-desc">Thời gian xác nhận trước khi gửi cảnh báo</span>
                    </div>
                  </div>
                  <div class="delay-slider">
                    <input type="range" min="0" max="5000" step="100" v-model="triggerDelay" class="range-input">
                    <div class="delay-value">
                      <span class="value">{{ triggerDelay }}</span>
                      <span class="unit">ms</span>
                    </div>
                  </div>
                </div>
                <div class="logic-control">
                  <div class="logic-label">
                    <i class="bi bi-cpu"></i>
                    <div>
                      <span class="label-text">Logic Engine</span>
                      <span class="label-desc">{{ logicEngine === 'or' ? 'OR - Kích hoạt khi bất kỳ cảm biến trong bản tin vượt ngưỡng' : 'AND - Kích hoạt khi tất cả cảm biến có trong cùng bản tin vượt ngưỡng' }}</span>
                    </div>
                  </div>
                  <div class="logic-toggle">
                    <button class="logic-btn" :class="{ active: logicEngine === 'or' }" @click="logicEngine = 'or'">OR</button>
                    <button class="logic-btn" :class="{ active: logicEngine === 'and' }" @click="logicEngine = 'and'">AND</button>
                  </div>
                </div>
              </div>
            </div>

            <!-- Sensor Thresholds Grid -->
            <p v-if="!devices.length" class="profile-loading">Chưa có thiết bị để cấu hình ngưỡng.</p>
            <p v-else-if="thresholdLoading" class="profile-loading">Đang tải ngưỡng thiết bị...</p>
            <p v-else-if="!sensorConfigs.some(sensor => sensor.available)" class="profile-loading">Thiết bị chưa khai báo cảm biến nào có thể cấu hình ngưỡng.</p>
            <div v-else class="thresholds-grid">
              <div v-for="sensor in sensorConfigs.filter(item => item.available)" :key="sensor.type" class="threshold-card">
                <div class="threshold-header">
                  <div class="sensor-title">
                    <div class="sensor-icon" :class="sensor.iconClass">
                      <i :class="sensor.icon"></i>
                    </div>
                    <div class="sensor-info">
                      <span class="sensor-name">{{ sensor.name }}</span>
                      <span class="sensor-unit">{{ sensor.description }} · {{ sensor.unit || 'Chưa khai báo đơn vị' }}</span>
                    </div>
                  </div>
                  <div class="sensor-actions">
                    <button class="btn-icon" @click="testThreshold(sensor)" title="Kiểm tra ngưỡng">
                      <i class="bi bi-play-circle"></i>
                    </button>
                    <button class="btn-icon" @click="resetSensor(sensor)" title="Đặt lại mặc định">
                      <i class="bi bi-arrow-counterclockwise"></i>
                    </button>
                  </div>
                </div>

                <div class="threshold-gauge">
                  <div class="gauge-labels threshold-order-labels">
                    <span class="label-normal">Bình thường</span>
                    <span class="label-warning">Cảnh báo</span>
                    <span class="label-critical">Nguy hiểm</span>
                  </div>
                </div>

                <div class="threshold-inputs">
                  <div class="input-group warning-group">
                    <label class="input-label">
                      <i class="bi bi-exclamation-triangle-fill"></i>
                      Bắt đầu cảnh báo
                    </label>
                    <div class="input-wrap">
                      <input
                        type="number"
                        v-model.number="sensor.warningThreshold"
                        :disabled="!sensor.unit"
                        class="threshold-input warning"
                        :class="{ invalid: !validateThreshold(sensor).valid }"
                      >
                      <span class="input-hint">≥ {{ sensor.warningThreshold }} {{ sensor.unit || '(chưa rõ đơn vị)' }}: cảnh báo</span>
                    </div>
                  </div>

                  <div class="input-group critical-group">
                    <label class="input-label">
                      <i class="bi bi-exclamation-octagon-fill"></i>
                      Ngưỡng nguy hiểm
                    </label>
                    <div class="input-wrap">
                      <input
                        type="number"
                        v-model.number="sensor.criticalThreshold"
                        :disabled="!sensor.unit"
                        class="threshold-input critical"
                        :class="{ invalid: !validateThreshold(sensor).valid }"
                      >
                      <span class="input-hint">&gt; {{ sensor.criticalThreshold }} {{ sensor.unit || '(chưa rõ đơn vị)' }}: nguy hiểm</span>
                    </div>
                  </div>
                </div>

                <!-- Notification Channels -->
                <div class="notification-channels">
                  <span class="channels-label">Thông báo qua:</span>
                  <div class="channel-buttons">
                    <button 
                      class="channel-btn" 
                      :class="{ active: sensor.notifyEmail }"
                      @click="toggleNotify(sensor, 'notifyEmail')"
                      title="Email"
                    >
                      <i class="bi bi-envelope-fill"></i>
                      <span>Email</span>
                    </button>
                    <button 
                      class="channel-btn" 
                      :class="{ active: sensor.notifyTelegram }"
                      @click="toggleNotify(sensor, 'notifyTelegram')"
                      title="Telegram"
                    >
                      <i class="bi bi-telegram"></i>
                      <span>Telegram</span>
                    </button>
                  </div>
                </div>

                <!-- Validation Messages -->
                <div v-if="!validateThreshold(sensor).valid" class="validation-messages">
                  <div v-for="(msg, idx) in validateThreshold(sensor).messages" :key="idx" class="msg-item">
                    <i class="bi bi-exclamation-circle"></i>
                    {{ msg }}
                  </div>
                </div>
              </div>
            </div>

            <!-- Audit Info -->
            <div class="audit-info-bar">
              <div class="audit-item">
                <i class="bi bi-clock"></i>
                <span>Cập nhật cuối: <strong>{{ lastConfigChange }}</strong> bởi <strong>{{ lastConfigUser }}</strong></span>
              </div>
              <button class="btn-text" @click="viewHistory">
                <i class="bi bi-journal-text"></i> Xem lịch sử thay đổi
              </button>
            </div>

            <!-- Thresholds Save Button -->
            <div class="panel-footer">
              <button class="btn btn-primary" @click="saveThresholds" :disabled="saving || !selectedAsset || thresholdLoading || !sensorConfigs.some(sensor => sensor.available) || sensorConfigs.some(sensor => sensor.available && !sensor.unit)">
                <i class="bi bi-save"></i>
                {{ saving ? 'Đang lưu...' : 'Lưu ngưỡng cảnh báo' }}
              </button>
            </div>
            
            <!-- Test Modal -->
            <div v-if="testModal.show" class="modal-overlay" @click.self="testModal.show = false">
              <div class="modal-container test-modal">
                <div class="modal-header">
                  <h4><i class="bi bi-play-circle"></i> Kiểm tra ngưỡng - {{ testModal.sensor?.name }}</h4>
                  <button class="btn-close" @click="testModal.show = false"><i class="bi bi-x-lg"></i></button>
                </div>
                <div class="modal-body">
                  <div class="test-input-group">
                    <label>Nhập giá trị cảm biến để kiểm tra:</label>
                    <div class="test-input-wrap">
                      <input type="number" v-model.number="testModal.value" class="test-input" placeholder="Nhập giá trị...">
                      <span class="test-unit">{{ testModal.sensor?.unit || '' }}</span>
                    </div>
                  </div>
                  <div v-if="testModal.result" class="test-result" :class="testModal.result.type">
                    <div class="result-icon">
                      <i :class="testModal.result.icon"></i>
                    </div>
                    <div class="result-content">
                      <span class="result-title">{{ testModal.result.title }}</span>
                      <span class="result-desc">{{ testModal.result.message }}</span>
                    </div>
                  </div>
                </div>
                <div class="modal-footer">
                  <button class="btn btn-secondary" @click="testModal.show = false">Đóng</button>
                  <button class="btn btn-primary" @click="runTest">Kiểm tra</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Layout>
</template>

<script>
import { ref, computed, onMounted, watch } from 'vue';
import Layout from '../components/Layout/Layout.vue';
import authStore from '../stores/auth.js';
import socketStore from '../stores/socket.js';
import usersStore from '../stores/users.js';
import { useApi } from '../composables/useApi.js';
import { useToast } from '../composables/useToast.js';

// Helper function for formatting time
function formatTimeAgo(timestamp) {
  if (!timestamp) return 'Không có dữ liệu';
  const date = new Date(timestamp);
  const now = new Date();
  const diff = Math.floor((now - date) / 1000);
  
  if (diff < 60) return 'Vừa xong';
  if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
  return `${Math.floor(diff / 86400)} ngày trước`;
}

function formatProfileDate(value) {
  if (!value) return 'Chưa ghi nhận';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Dữ liệu không hợp lệ';
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

export default {
  name: 'SettingsView',
  components: {
    Layout
  },
  setup() {
    const { get, post, put, uploadFile } = useApi();
    const { success, error } = useToast();
    
    const isAdmin = computed(() => authStore.isAdmin.value);
    const currentUser = computed(() => authStore.currentUser.value);
    
    const activeTab = ref('profile');
    const saving = ref(false);
    const profileLoading = ref(false);
    const profileEditing = ref(false);
    const profileErrors = ref({});
    const avatarUploading = ref(false);
    const avatarFileInput = ref(null);
    
    const tabs = computed(() => [
      { id: 'profile', label: 'Thông tin cá nhân', icon: 'bi bi-person' },
      { id: 'password', label: 'Đổi mật khẩu', icon: 'bi bi-shield-lock' },
      ...(isAdmin.value ? [
        { id: 'system', label: 'Hệ thống', icon: 'bi bi-gear-wide-connected' },
        { id: 'thresholds', label: 'Ngưỡng cảnh báo', icon: 'bi bi-thermometer-half' }
      ] : []),
      { id: 'notifications', label: 'Thông báo', icon: 'bi bi-bell' }
    ]);
    
    // Forms
    const profileForm = ref({
      fullName: '',
      email: '',
      phone: '',
      avatar: ''
    });
    
    const passwordForm = ref({
      current: '',
      new: '',
      confirm: ''
    });
    
    const systemForm = ref({
      systemName: 'Monolith IoT',
      timezone: 'Asia/Ho_Chi_Minh',
      language: 'vi',
      retentionDays: 30,
      backupFrequency: 'daily',
      backupPath: '/backups',
      storageUsage: '',
      mqttHost: 'localhost',
      mqttPort: 1883,
      mqttUsername: '',
      mqttPassword: '',
      mqttTopicPrefix: 'iot-monitor',
      mqttQoS: 1,
      wsPort: 4001,
      heartbeatInterval: 30,
      wsSSL: false
    });
    const mqttPasswordConfigured = ref(false);
    
    const notificationForm = ref({
      alertNew: true,
      deviceOffline: true,
      deviceOnline: false,
      emailEnabled: false,
      emailAddress: '',
      emailFrequency: 'immediate',
      telegramEnabled: true,
      telegramToken: '',
      telegramChatId: '',
      quietHoursEnabled: false,
      quietHoursStart: '22:00',
      quietHoursEnd: '07:00',
      quietDays: ['mon', 'tue', 'wed', 'thu', 'fri']
    });

    const telegramTest = ref({
      deviceId: '',
      sensorType: 'temperature'
    });

    const testingTelegram = ref(false);
    const mqttConnected = ref(false);
    const telegramConnected = ref(false); // Would be fetched from Telegram bot status API
    const systemStatus = computed(() => socketStore.isConnected.value ? 'Hoạt động' : 'Mất kết nối');
    const lastBackup = computed(() => {
      // Would be fetched from backup API
      const last = systemForm.value.lastBackupTime;
      if (!last) return 'Chưa sao lưu';
      return formatTimeAgo(last);
    });
    const systemVersion = ref(''); // Would be fetched from /api/system/version
    const devices = ref([]);
    
    // Password visibility toggles
    const showPassword = ref({
      current: false,
      new: false,
      confirm: false
    });
    
    // Password strength
    const passwordStrength = ref({
      percent: 0,
      text: '',
      class: ''
    });
    
    const passwordReqs = ref({
      length: false,
      uppercase: false,
      lowercase: false,
      number: false,
      special: false
    });
    
    const weekDays = [
      { value: 'mon', label: 'T2' },
      { value: 'tue', label: 'T3' },
      { value: 'wed', label: 'T4' },
      { value: 'thu', label: 'T5' },
      { value: 'fri', label: 'T6' },
      { value: 'sat', label: 'T7' },
      { value: 'sun', label: 'CN' }
    ];
    
    // New Thresholds Design Data
    const selectedAsset = ref(null);
    const thresholdLoading = ref(false);
    const thresholdSaving = ref(false);
    let thresholdLoadId = 0;
    const globalMute = ref(false);
    const triggerDelay = ref(500);
    const logicEngine = ref('or');
    const lastConfigChange = computed(() => {
      // Get from audit logs
      const lastLog = usersStore.allAuditLogs.value.find(l => 
        l.action?.includes('threshold') || l.action?.includes('config')
      );
      return lastLog ? formatTimeAgo(lastLog.createdAt) : 'Chưa có thay đổi';
    });
    const lastConfigUser = computed(() => {
      const lastLog = usersStore.allAuditLogs.value.find(l => 
        l.action?.includes('threshold') || l.action?.includes('config')
      );
      return lastLog?.userName || 'Không xác định';
    });
    const importFile = ref(null);
    
    const testModal = ref({
      show: false,
      sensor: null,
      value: null,
      result: null
    });
    
    // Default configs for reset
    const defaultConfigs = {
      temperature: { warningThreshold: 36, criticalThreshold: 40 },
      pressure: { warningThreshold: 120, criticalThreshold: 150 },
      humidity: { warningThreshold: 60, criticalThreshold: 80 },
      voltage: { warningThreshold: 240, criticalThreshold: 260 },
      smoke: { warningThreshold: 30, criticalThreshold: 60 },
      gas: { warningThreshold: 100, criticalThreshold: 200 }
    };
    
    const sensorConfigs = ref([
      {
        type: 'temperature',
        name: 'Nhiệt độ',
        description: 'Nhiệt độ lõi',
        unit: '',
        available: false,
        icon: 'bi bi-thermometer',
        iconClass: 'icon-temp',
        warningThreshold: 36,
        criticalThreshold: 40,
        notifyEmail: true,
        notifyTelegram: false
      },
      {
        type: 'pressure',
        name: 'Áp suất',
        description: 'Áp suất đường ống',
        unit: '',
        available: false,
        icon: 'bi bi-speedometer2',
        iconClass: 'icon-pressure',
        warningThreshold: 120,
        criticalThreshold: 150,
        notifyEmail: true,
        notifyTelegram: true
      },
      {
        type: 'humidity',
        name: 'Độ ẩm',
        description: 'Độ ẩm không khí',
        unit: '',
        available: false,
        icon: 'bi bi-droplet',
        iconClass: 'icon-humidity',
        warningThreshold: 60,
        criticalThreshold: 80,
        notifyEmail: true,
        notifyTelegram: false
      },
      {
        type: 'voltage',
        name: 'Điện áp',
        description: 'Nguồn phụ trợ',
        unit: '',
        available: false,
        icon: 'bi bi-lightning-charge',
        iconClass: 'icon-voltage',
        warningThreshold: 240,
        criticalThreshold: 260,
        notifyEmail: true,
        notifyTelegram: true
      },
      {
        type: 'smoke',
        name: 'Khói',
        description: 'Nồng độ khói',
        unit: '',
        available: false,
        icon: 'bi bi-cloud-fog2',
        iconClass: 'icon-smoke',
        warningThreshold: 30,
        criticalThreshold: 60,
        notifyEmail: true,
        notifyTelegram: true
      },
      {
        type: 'gas',
        name: 'Khí gas',
        description: 'Nồng độ khí gas',
        unit: '',
        available: false,
        icon: 'bi bi-wind',
        iconClass: 'icon-gas',
        warningThreshold: 100,
        criticalThreshold: 200,
        notifyEmail: true,
        notifyTelegram: true
      }
    ]);
    
    function setProfileForm(user = {}) {
      profileForm.value = {
        fullName: user.fullName || '',
        email: user.email || '',
        phone: user.phone || '',
        avatar: user.avatar || ''
      };
    }

    async function loadProfile() {
      profileLoading.value = true;
      try {
        const response = await get('/auth/profile');
        if (!response.success || !response.data) {
          throw new Error(response.message || 'Không tải được thông tin tài khoản');
        }
        authStore.updateUser(response.data);
        setProfileForm(response.data);
      } catch (err) {
        error(`Không thể tải thông tin tài khoản: ${err.message}`);
      } finally {
        profileLoading.value = false;
      }
    }

    function beginProfileEdit() {
      setProfileForm(currentUser.value);
      profileErrors.value = {};
      profileEditing.value = true;
    }

    function cancelProfileEdit() {
      setProfileForm(currentUser.value);
      profileErrors.value = {};
      profileEditing.value = false;
    }

    function clearProfileError(field) {
      if (!profileErrors.value[field]) return;
      const nextErrors = { ...profileErrors.value };
      delete nextErrors[field];
      profileErrors.value = nextErrors;
    }

    function triggerAvatarPick() {
      avatarFileInput.value?.click();
    }

    async function handleAvatarFile(event) {
      const file = event.target.files?.[0];
      if (!file) return;
      if (!profileEditing.value) {
        error('Vui lòng bấm "Chỉnh sửa" trước khi thay đổi ảnh đại diện.');
        event.target.value = '';
        return;
      }
      avatarUploading.value = true;
      try {
        const response = await uploadFile('/uploads/avatar', file);
        profileForm.value.avatar = response.data.url;
        clearProfileError('avatar');
        success('Tải ảnh đại diện lên thành công');
      } catch (err) {
        error('Tải ảnh đại diện thất bại: ' + err.message);
      } finally {
        avatarUploading.value = false;
        event.target.value = '';
      }
    }

    function validateProfile() {
      const values = {
        fullName: profileForm.value.fullName.trim(),
        email: profileForm.value.email.trim(),
        phone: profileForm.value.phone.trim(),
        avatar: profileForm.value.avatar.trim()
      };
      const errors = {};

      if (values.fullName.length < 2) errors.fullName = 'Họ tên phải có ít nhất 2 ký tự.';
      else if (values.fullName.length > 100) errors.fullName = 'Họ tên không được vượt quá 100 ký tự.';

      if (!values.email) errors.email = 'Vui lòng nhập email.';
      else if (values.email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
        errors.email = 'Email không hợp lệ (tối đa 100 ký tự).';
      }

      if (values.phone && (values.phone.length > 20 || !/^\+?[0-9\s().-]{7,20}$/.test(values.phone))) {
        errors.phone = 'Số điện thoại phải có 7–20 ký tự số và định dạng hợp lệ.';
      }

      if (values.avatar.length > 255) errors.avatar = 'Đường dẫn ảnh không được vượt quá 255 ký tự.';
      else if (values.avatar && !/^\/uploads\/[A-Za-z0-9._/-]+$/.test(values.avatar)) {
        try {
          const parsed = new URL(values.avatar);
          if (!['http:', 'https:'].includes(parsed.protocol)) {
            errors.avatar = 'Đường dẫn ảnh phải bắt đầu bằng http:// hoặc https://.';
          }
        } catch {
          errors.avatar = 'Vui lòng nhập URL ảnh hợp lệ (http:// hoặc https://) hoặc chọn ảnh từ máy.';
        }
      }

      profileErrors.value = errors;
      if (Object.keys(errors).length) {
        error(Object.values(errors)[0]);
        return null;
      }
      return values;
    }

    // Load data
    onMounted(async () => {
      setProfileForm(currentUser.value);
      await loadProfile();

      const savedNotifications = localStorage.getItem('notificationSettings');
      if (savedNotifications) {
        try {
          Object.assign(notificationForm.value, JSON.parse(savedNotifications));
        } catch (e) { console.log('Invalid notification settings'); }
      }

      try {
        const response = await get('/settings');
        if (response.success && response.data) {
          const data = response.data;
          if (data.telegramEnabled !== undefined) {
            notificationForm.value.telegramEnabled = data.telegramEnabled;
          }
        }
      } catch (err) {
        error(`Không tải được cài đặt cảnh báo: ${err.message}`);
      }

      await loadDevices();
      if (isAdmin.value) {
        await loadSystemSettings();
        await loadHealth();
      }
    });
    
    // Methods
    async function saveProfile() {
      if (!profileEditing.value) return;
      const values = validateProfile();
      if (!values) return;

      saving.value = true;
      try {
        const response = await put('/auth/profile', values);
        if (!response.success || !response.data) {
          throw new Error(response.message || 'Cập nhật thông tin thất bại.');
        }
        authStore.updateUser(response.data);
        setProfileForm(response.data);
        profileErrors.value = {};
        profileEditing.value = false;
        success(response.message || 'Đã cập nhật thông tin tài khoản.');
      } catch (err) {
        error('Lỗi cập nhật: ' + err.message);
      } finally {
        saving.value = false;
      }
    }
    
    async function changePassword() {
      if (passwordForm.value.new !== passwordForm.value.confirm) {
        error('Mật khẩu xác nhận không khớp');
        return;
      }

      saving.value = true;
      try {
        const response = await post('/auth/change-password', {
          currentPassword: passwordForm.value.current,
          newPassword: passwordForm.value.new
        });
        
        if (response.success) {
          success('Đã đổi mật khẩu thành công');
          passwordForm.value = { current: '', new: '', confirm: '' };
        } else {
          error(response.message || 'Đổi mật khẩu không thành công');
        }
      } catch (err) {
        error('Lỗi đổi mật khẩu: ' + err.message);
      } finally {
        saving.value = false;
      }
    }
    
    async function loadSystemSettings() {
      try {
        const response = await get('/settings/system');
        if (!response.success || !response.data) {
          throw new Error(response.message || 'Không tải được cấu hình hệ thống');
        }
        const { mqttPasswordConfigured: passwordConfigured, ...config } = response.data;
        Object.assign(systemForm.value, config);
        mqttPasswordConfigured.value = Boolean(passwordConfigured);
      } catch (err) {
        error(`Không tải được cấu hình hệ thống: ${err.message}`);
      }
    }

    async function loadHealth() {
      try {
        const response = await get('/health');
        mqttConnected.value = Boolean(response.data?.mqttConnected);
      } catch (err) {
        mqttConnected.value = false;
        error(`Không tải được trạng thái MQTT: ${err.message}`);
      }
    }

    async function saveSystem() {
      saving.value = true;
      try {
        const { storageUsage, ...payload } = systemForm.value;
        if (!payload.mqttPassword) delete payload.mqttPassword;
        const response = await put('/settings/system', payload);
        if (!response.success || !response.data) {
          throw new Error(response.message || 'Lưu cấu hình hệ thống thất bại');
        }
        mqttPasswordConfigured.value = Boolean(response.data.mqttPasswordConfigured);
        systemForm.value.mqttPassword = '';
        success(response.message || 'Đã lưu cấu hình hệ thống');
      } catch (err) {
        error('Lỗi lưu cấu hình: ' + err.message);
      } finally {
        saving.value = false;
      }
    }
    
    async function saveNotifications() {
      saving.value = true;
      try {
        // Lưu vào localStorage
        localStorage.setItem('notificationSettings', JSON.stringify(notificationForm.value));
        
        // Gửi telegramEnabled lên backend nếu có
        const payload = {
          telegramEnabled: notificationForm.value.telegramEnabled ?? true
        };
        await put('/settings', payload);
        
        success('Đã lưu cài đặt thông báo');
      } catch (err) {
        error('Lỗi lưu cài đặt thông báo: ' + err.message);
      } finally {
        saving.value = false;
      }
    }

    async function loadDevices() {
      try {
        const response = await get('/devices');
        if (response.success && response.data) {
          devices.value = response.data;
          if (!devices.value.some((device) => Number(device.id) === Number(selectedAsset.value))) {
            selectedAsset.value = devices.value.length ? devices.value[0].id : null;
          }
        }
      } catch (err) {
        error(`Lỗi tải danh sách thiết bị: ${err.message}`);
      }
    }

    function getConfiguredSensor(device, sensorType) {
      const sensors = device?.components?.sensors;
      if (Array.isArray(sensors)) {
        return sensors.find((item) =>
          [item.id, item.type, item.sensorType].includes(sensorType)
        ) || null;
      }
      if (!sensors || typeof sensors !== 'object') return null;

      const directSensor = sensors[sensorType] || (sensorType === 'light' ? sensors.lux : null);
      if (directSensor) return directSensor;

      const sensor = Object.entries(sensors).find(([id, config]) =>
        [id, config?.type, config?.sensorType].includes(sensorType)
      );
      return sensor?.[1] || null;
    }

    async function loadDeviceThresholds() {
      if (!selectedAsset.value) return;
      const requestId = ++thresholdLoadId;
      thresholdLoading.value = true;
      try {
        const selectedDevice = devices.value.find((device) =>
          Number(device.id) === Number(selectedAsset.value)
        );
        for (const sensor of sensorConfigs.value) {
          const configuredSensor = getConfiguredSensor(selectedDevice, sensor.type);
          sensor.available = Boolean(configuredSensor);
          sensor.unit = configuredSensor?.unit || '';
        }

        const [response, summaryResponse] = await Promise.all([
          get(`/devices/${selectedAsset.value}/thresholds`),
          get(`/devices/${selectedAsset.value}/sensor-summary?hours=168`).catch((err) => {
            error(`Không tải được đơn vị cảm biến từ dữ liệu thiết bị: ${err.message}`);
            return null;
          })
        ]);
        if (!response.success || !response.data) {
          throw new Error(response.message || 'Không tải được ngưỡng thiết bị');
        }
        if (requestId !== thresholdLoadId) return;
        if (summaryResponse?.success && Array.isArray(summaryResponse.data)) {
          for (const stat of summaryResponse.data) {
            const sensor = sensorConfigs.value.find((item) => item.type === stat.dataType);
            if (sensor) {
              sensor.available = true;
              if (stat.unit) sensor.unit = stat.unit;
            }
          }
        }
        for (const saved of response.data.sensors || []) {
          const sensor = sensorConfigs.value.find((item) => item.type === saved.type);
          if (sensor) {
            if (saved.warningThreshold !== undefined && saved.criticalThreshold !== undefined) {
              Object.assign(sensor, saved);
            } else {
              // Convert configs saved by the previous four-boundary UI.
              sensor.warningThreshold = saved.warningMax ?? sensor.warningThreshold;
              sensor.criticalThreshold = saved.criticalMax ?? sensor.criticalThreshold;
            }
          }
        }
        const options = response.data.options || {};
        globalMute.value = Boolean(options.globalMute);
        triggerDelay.value = options.triggerDelay ?? 500;
        logicEngine.value = options.logicEngine || 'or';
        for (const sensor of sensorConfigs.value) {
          const channels = options.channels?.[sensor.type];
          if (channels) {
            sensor.notifyEmail = channels.email;
            sensor.notifyTelegram = channels.telegram;
          }
        }
      } catch (err) {
        if (requestId === thresholdLoadId) error(`Lỗi tải ngưỡng cảnh báo: ${err.message}`);
      } finally {
        if (requestId === thresholdLoadId) thresholdLoading.value = false;
      }
    }

    async function testTelegram() {
      testingTelegram.value = true;
      try {
        const response = await post('/test-telegram', {
          deviceId: telegramTest.value.deviceId || undefined,
          sensorType: telegramTest.value.sensorType
        });
        if (response.success) {
          success(response.message || 'Đã gửi tin nhắn test thành công');
        } else {
          error(response.message || 'Gửi tin nhắn test thất bại');
        }
      } catch (err) {
        error('Lỗi gửi test: ' + err.message);
      } finally {
        testingTelegram.value = false;
      }
    }

    async function saveThresholds() {
      if (!selectedAsset.value) {
        error('Vui lòng chọn thiết bị để lưu ngưỡng');
        return;
      }
      const invalid = sensorConfigs.value.find((sensor) => !validateThreshold(sensor).valid);
      if (invalid) {
        error(`Vui lòng kiểm tra lại ngưỡng của ${invalid.name}`);
        return;
      }
      const missingUnit = sensorConfigs.value.find((sensor) => sensor.available && !sensor.unit);
      if (missingUnit) {
        error(`Chưa khai báo đơn vị của cảm biến ${missingUnit.name}. Hãy cấu hình đơn vị trong thông tin thiết bị trước.`);
        return;
      }

      saving.value = true;
      thresholdSaving.value = true;
      try {
        const payload = {
          sensors: sensorConfigs.value.filter(sensor => sensor.available).map(({ type, warningThreshold, criticalThreshold }) => ({
            type, warningThreshold, criticalThreshold
          })),
          options: {
            globalMute: globalMute.value,
            triggerDelay: Number(triggerDelay.value),
            logicEngine: logicEngine.value,
            channels: Object.fromEntries(sensorConfigs.value.map((sensor) => [
              sensor.type,
              { email: sensor.notifyEmail, telegram: sensor.notifyTelegram }
            ]))
          }
        };
        const response = await put(`/devices/${selectedAsset.value}/thresholds`, payload);
        if (response.success) {
          success('Đã lưu ngưỡng cảnh báo');
        } else {
          error(response.message || 'Lưu ngưỡng cảnh báo thất bại');
        }
      } catch (err) {
        error('Lỗi lưu ngưỡng cảnh báo: ' + err.message);
      } finally {
        saving.value = false;
        thresholdSaving.value = false;
      }
    }

    watch(selectedAsset, () => {
      if (isAdmin.value) loadDeviceThresholds();
    });
    
    // Threshold Management Functions
    function copyToAllGroups() {
      if (!confirm('Áp dụng ngưỡng hiện tại cho tất cả thiết bị?')) return;
      const invalid = sensorConfigs.value.find((sensor) => !validateThreshold(sensor).valid);
      if (invalid) {
        error(`Vui lòng kiểm tra lại ngưỡng của ${invalid.name}`);
        return;
      }
      const missingUnit = sensorConfigs.value.find((sensor) => sensor.available && !sensor.unit);
      if (missingUnit) {
        error(`Chưa khai báo đơn vị của cảm biến ${missingUnit.name}. Hãy cấu hình đơn vị trong thông tin thiết bị trước.`);
        return;
      }
      const payload = {
        sensors: sensorConfigs.value.filter(sensor => sensor.available).map(({ type, warningThreshold, criticalThreshold }) => ({
          type, warningThreshold, criticalThreshold
        })),
        options: {
          globalMute: globalMute.value,
          triggerDelay: Number(triggerDelay.value),
          logicEngine: logicEngine.value,
          channels: Object.fromEntries(sensorConfigs.value.map((sensor) => [
            sensor.type,
            { email: sensor.notifyEmail, telegram: sensor.notifyTelegram }
          ]))
        }
      };
      thresholdSaving.value = true;
      Promise.allSettled(devices.value.map((device) =>
        put(`/devices/${device.id}/thresholds`, payload)
      )).then((results) => {
        const failures = results.filter((result) => result.status === 'rejected');
        if (failures.length) {
          error(`Đã áp dụng cho ${results.length - failures.length}/${results.length} thiết bị; ${failures.length} thiết bị bị lỗi.`);
          return;
        }
        success('Đã áp dụng ngưỡng cho tất cả thiết bị');
      }).finally(() => {
        thresholdSaving.value = false;
      });
    }
    
    function exportConfig() {
      const config = {
        assetId: selectedAsset.value,
        globalSettings: { globalMute: globalMute.value, triggerDelay: triggerDelay.value, logicEngine: logicEngine.value },
        sensors: sensorConfigs.value
      };
      const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `threshold-config-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      success('Đã xuất cấu hình');
    }
    
    function triggerImport() {
      importFile.value?.click();
    }
    
    function importConfig(event) {
      const file = event.target.files[0];
      if (!file) return;
      
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const config = JSON.parse(e.target.result);
          if (config.sensors) {
            sensorConfigs.value = config.sensors;
            if (config.globalSettings) {
              globalMute.value = config.globalSettings.globalMute ?? globalMute.value;
              triggerDelay.value = config.globalSettings.triggerDelay ?? triggerDelay.value;
              logicEngine.value = config.globalSettings.logicEngine ?? logicEngine.value;
            }
            success('Đã nhập cấu hình thành công');
          }
        } catch (err) {
          error('File cấu hình không hợp lệ');
        }
      };
      reader.readAsText(file);
      event.target.value = '';
    }
    
    function resetToDefaults() {
      if (!confirm('Khôi phục tất cả ngưỡng về mặc định?')) return;
      sensorConfigs.value.forEach(sensor => {
        const defaults = defaultConfigs[sensor.type];
        if (defaults) {
          Object.assign(sensor, defaults);
        }
      });
      triggerDelay.value = 500;
      logicEngine.value = 'or';
      globalMute.value = false;
      success('Đã khôi phục cấu hình mặc định');
    }
    
    function resetSensor(sensor) {
      if (!confirm(`Đặt lại ${sensor.name} về mặc định?`)) return;
      const defaults = defaultConfigs[sensor.type];
      if (defaults) {
        Object.assign(sensor, defaults);
        success(`Đã đặt lại ${sensor.name}`);
      }
    }
    
    function toggleNotify(sensor, field) {
      sensor[field] = !sensor[field];
    }
    
    function testThreshold(sensor) {
      if (!sensor.unit) {
        error(`Chưa khai báo đơn vị của cảm biến ${sensor.name}`);
        return;
      }
      testModal.value = {
        show: true,
        sensor: sensor,
        value: null,
        result: null
      };
    }
    
    function runTest() {
      const sensor = testModal.value.sensor;
      const value = testModal.value.value;
      if (value === null || value === '') {
        error('Vui lòng nhập giá trị');
        return;
      }
      
      let type, icon, title, message;
      
      if (value > sensor.criticalThreshold) {
        type = 'critical';
        icon = 'bi bi-exclamation-octagon-fill';
        title = 'Nguy hiểm!';
        message = `Giá trị ${value} vượt ngưỡng nguy hiểm (${sensor.criticalThreshold})`;
      } else if (value >= sensor.warningThreshold) {
        type = 'warning';
        icon = 'bi bi-exclamation-triangle-fill';
        title = 'Cảnh báo';
        message = `Giá trị ${value} nằm trong vùng cảnh báo (${sensor.warningThreshold} - ${sensor.criticalThreshold})`;
      } else {
        type = 'success';
        icon = 'bi bi-check-circle-fill';
        title = 'Bình thường';
        message = `Giá trị ${value} nằm trong khoảng an toàn`;
      }
      
      testModal.value.result = { type, icon, title, message };
    }
    
    function validateThreshold(sensor) {
      const valid = Number.isFinite(sensor.warningThreshold) &&
        Number.isFinite(sensor.criticalThreshold) &&
        sensor.warningThreshold < sensor.criticalThreshold;
      const messages = valid ? [] : ['Ngưỡng cảnh báo phải nhỏ hơn ngưỡng nguy hiểm'];
      return { valid, messages };
    }
    
    function viewHistory() {
      // Navigate to audit log with threshold filter
      window.open('/audit-logs?category=threshold', '_blank');
    }
    
    function getStorageColor() {
      const usage = parseInt(systemForm.value.storageUsage) || 0;
      if (usage < 60) return 'var(--success-color)';
      if (usage < 80) return 'var(--warning-color)';
      return 'var(--danger-color)';
    }

    // Computed properties
    const getInitials = computed(() => {
      const name = profileForm.value.fullName || currentUser.value?.fullName || 'User';
      return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    });

    const passwordsMatch = computed(() => {
      return passwordForm.value.new && passwordForm.value.confirm && 
             passwordForm.value.new === passwordForm.value.confirm;
    });

    // Methods
    function checkPasswordStrength() {
      const pwd = passwordForm.value.new;
      passwordReqs.value.length = pwd.length >= 8;
      passwordReqs.value.uppercase = /[A-Z]/.test(pwd);
      passwordReqs.value.lowercase = /[a-z]/.test(pwd);
      passwordReqs.value.number = /[0-9]/.test(pwd);
      passwordReqs.value.special = /[!@#$%^&*(),.?":{}|<>]/.test(pwd);

      let score = 0;
      if (passwordReqs.value.length) score++;
      if (passwordReqs.value.uppercase) score++;
      if (passwordReqs.value.lowercase) score++;
      if (passwordReqs.value.number) score++;
      if (passwordReqs.value.special) score++;

      const strengthMap = [
        { text: 'Rất yếu', class: 'very-weak' },
        { text: 'Yếu', class: 'weak' },
        { text: 'Trung bình', class: 'medium' },
        { text: 'Khá', class: 'fair' },
        { text: 'Mạnh', class: 'strong' },
        { text: 'Rất mạnh', class: 'very-strong' }
      ];

      passwordStrength.value = {
        percent: (score / 5) * 100,
        text: strengthMap[score].text,
        class: strengthMap[score].class
      };
    }

    async function runBackup() {
      error('Backend chưa triển khai dịch vụ sao lưu; không có bản sao lưu nào được tạo.');
    }

    async function cleanupStorage() {
      try {
        saving.value = true;
        if (!confirm('Dọn dữ liệu cảm biến, cảnh báo và nhật ký đã quá thời hạn lưu trữ?')) return;
        const response = await post('/settings/cleanup');
        if (!response.success || !response.data) {
          throw new Error(response.message || 'Dọn dẹp dữ liệu thất bại');
        }
        success(`Đã dọn dẹp: ${response.data.sensorData} dữ liệu cảm biến, ${response.data.alerts} cảnh báo, ${response.data.auditLogs} nhật ký`);
      } catch (err) {
        error('Lỗi dọn dẹp: ' + err.message);
      } finally {
        saving.value = false;
      }
    }

    return {
      // Tabs
      activeTab,
      tabs,
      isAdmin,
      saving,
      currentUser,
      // Forms
      profileForm,
      passwordForm,
      systemForm,
      mqttPasswordConfigured,
      notificationForm,
      telegramTest,
      testingTelegram,
      devices,
      // System status
      mqttConnected,
      telegramConnected,
      systemStatus,
      lastBackup,
      systemVersion,
      profileLoading,
      profileEditing,
      profileErrors,
      avatarUploading,
      avatarFileInput,
      triggerAvatarPick,
      handleAvatarFile,
      formatProfileDate,
      // Password
      showPassword,
      passwordStrength,
      passwordReqs,
      passwordsMatch,
      weekDays,
      // New Thresholds Design
      selectedAsset,
      thresholdLoading,
      thresholdSaving,
      globalMute,
      logicEngine,
      sensorConfigs,
      triggerDelay,
      lastConfigChange,
      lastConfigUser,
      importFile,
      testModal,
      // Threshold Methods
      copyToAllGroups,
      exportConfig,
      triggerImport,
      importConfig,
      resetToDefaults,
      resetSensor,
      toggleNotify,
      testThreshold,
      runTest,
      validateThreshold,
      viewHistory,
      // Computed
      getInitials,
      // Methods
      beginProfileEdit,
      cancelProfileEdit,
      clearProfileError,
      saveProfile,
      changePassword,
      saveSystem,
      saveNotifications,
      saveThresholds,
      loadDevices,
      testTelegram,
      checkPasswordStrength,
      runBackup,
      cleanupStorage,
      getStorageColor
    };
  }
};
</script>

<style scoped>
.profile-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
}

.profile-loading {
  margin: 0;
  color: var(--text-secondary);
  font-size: 13px;
}

.profile-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-left: auto;
}

.profile-fields {
  min-width: 0;
  margin: 0 0 28px;
  padding: 0;
  border: 0;
}

.profile-fields:disabled {
  opacity: 1;
}

.profile-fields:disabled input {
  background: #f7f9fb;
  color: #475569;
  cursor: default;
}

.profile-fields input[aria-invalid="true"] {
  border-color: #dc2626;
}

.profile-field-error {
  display: block;
  margin: 5px 0 0;
  color: #b91c1c;
  font-size: 12px;
}

.profile-avatar-field {
  grid-column: 1 / -1;
}

.avatar-pick-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
}

.avatar-pick-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.hidden-file-input {
  display: none;
}

.account-details {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.account-detail {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 14px 16px;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  background: #fbfcfd;
}

.account-detail strong {
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

@media (max-width: 640px) {
  .profile-toolbar {
    align-items: flex-start;
    flex-direction: column;
  }

  .profile-actions {
    width: 100%;
    margin-left: 0;
  }

  .profile-actions .btn {
    flex: 1;
    justify-content: center;
  }

  .account-details {
    grid-template-columns: 1fr;
  }
}

.settings-page {
  max-width: 100%;
  padding-bottom: 40px;
}

/* ===== HEADER STYLES ===== */
.settings-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 24px;
  flex-wrap: wrap;
  gap: 16px;
}

.header-left {
  flex: 1;
}

.section-label {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1px;
  color: var(--text-secondary);
  text-transform: uppercase;
  margin-bottom: 8px;
}

.page-title {
  font-size: 28px;
  font-weight: 700;
  color: var(--text-primary);
  margin-bottom: 8px;
}

.page-description {
  font-size: 14px;
  color: var(--text-secondary);
  max-width: 600px;
}

.header-actions {
  display: flex;
  gap: 12px;
}

/* ===== STATS CARDS ===== */
.settings-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 24px;
}

.stat-card {
  background: white;
  border-radius: 12px;
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.08);
  border: 1px solid var(--border-color);
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
}

.stat-icon.system { background: #E0F2FE; color: #0284C7; }
.stat-icon.storage { background: #F3E8FF; color: #7C3AED; }
.stat-icon.backup { background: #D1FAE5; color: #059669; }
.stat-icon.version { background: #FEF3C7; color: #D97706; }

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
}

.stat-label {
  font-size: 12px;
  color: var(--text-secondary);
}

/* ===== TABS ===== */
.settings-container {
  background: white;
  border-radius: 16px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
  display: flex;
  min-height: 500px;
  overflow: hidden;
}

.settings-tabs {
  width: 260px;
  background: var(--bg-secondary);
  padding: 20px 0;
  border-right: 1px solid var(--border-color);
}

.tab-btn {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px 20px;
  border: none;
  background: none;
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  text-align: left;
  margin: 2px 0;
}

.tab-btn:hover {
  background: rgba(0,0,0,0.03);
  color: var(--text-primary);
}

.tab-btn.active {
  background: white;
  color: var(--primary-color);
  border-right: 3px solid var(--primary-color);
}

.tab-content {
  flex: 1;
  padding: 24px;
  overflow-y: auto;
}

/* ===== PANEL CONTENT ===== */
.panel-content {
  max-width: 800px;
}

/* ===== PANEL FOOTER - Save Button ===== */
.panel-footer {
  display: flex;
  justify-content: center;
  margin-top: 32px;
  margin-bottom: 24px;
  padding-top: 24px;
  border-top: 1px solid var(--border-color);
}

/* ===== PROFILE TAB ===== */
.profile-section {
  margin-bottom: 32px;
}

.avatar-section {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 24px;
  background: var(--bg-secondary);
  border-radius: 16px;
}

.avatar-wrapper {
  position: relative;
}

.avatar {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--primary-color), var(--primary-dark));
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  font-weight: 700;
  color: white;
  overflow: hidden;
}

.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-upload-btn {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 28px;
  height: 28px;
  background: white;
  border: 2px solid var(--border-color);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 12px;
  color: var(--text-secondary);
  transition: all 0.2s;
}

.avatar-upload-btn:hover {
  background: var(--primary-color);
  color: white;
  border-color: var(--primary-color);
}

.avatar-info h4 {
  font-size: 18px;
  font-weight: 600;
  margin: 0 0 4px;
}

.avatar-info p {
  font-size: 14px;
  color: var(--text-secondary);
  margin: 0 0 8px;
}

.user-badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
}

.user-badge.admin {
  background: #FEE2E2;
  color: #DC2626;
}

.user-badge.user,
.user-badge.user {
  background: #E0F2FE;
  color: #0284C7;
}

/* ===== FORM STYLES ===== */
.form-section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.form-section-title i {
  color: var(--primary-color);
}

.form-grid {
  display: grid;
  gap: 16px;
  margin-bottom: 24px;
}

.form-grid.modern {
  grid-template-columns: repeat(2, 1fr);
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-group.floating label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.input-wrapper > i:first-child {
  position: absolute;
  left: 12px;
  color: var(--text-secondary);
  font-size: 16px;
}

.input-wrapper input,
.input-wrapper select {
  width: 100%;
  padding: 12px 12px 12px 40px;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  font-size: 14px;
  background: white;
  transition: all 0.2s;
}

.input-wrapper input:focus,
.input-wrapper select:focus {
  outline: none;
  border-color: var(--primary-color);
  box-shadow: 0 0 0 3px rgba(0, 124, 154, 0.1);
}

/* ===== SECURITY INFO ===== */
.security-info {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--bg-secondary);
  border-radius: 10px;
}

.info-icon {
  width: 40px;
  height: 40px;
  background: white;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--primary-color);
}

.info-content {
  display: flex;
  flex-direction: column;
}

.info-label {
  font-size: 12px;
  color: var(--text-secondary);
}

.info-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

/* ===== PASSWORD TAB ===== */
.password-requirements {
  background: var(--bg-secondary);
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 24px;
}

.password-requirements h4 {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 16px;
}

.requirement-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.requirement-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-secondary);
  transition: all 0.2s;
}

.requirement-list li.met {
  color: #059669;
}

.requirement-list li i {
  font-size: 16px;
}

/* Password Form */
.password-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
  margin-bottom: 24px;
}

.toggle-password {
  position: absolute;
  right: 12px;
  background: none;
  border: none;
  color: var(--text-secondary);
  cursor: pointer;
  padding: 4px;
}

.toggle-password:hover {
  color: var(--text-primary);
}

/* Strength Meter */
.strength-meter {
  margin-top: 8px;
}

.strength-bar {
  height: 4px;
  background: var(--border-color);
  border-radius: 2px;
  overflow: hidden;
  margin-bottom: 6px;
}

.strength-fill {
  height: 100%;
  border-radius: 2px;
  transition: all 0.3s;
}

.strength-fill.very-weak { background: #DC2626; width: 20%; }
.strength-fill.weak { background: #EA580C; width: 40%; }
.strength-fill.medium { background: #D97706; width: 60%; }
.strength-fill.fair { background: #65A30D; width: 80%; }
.strength-fill.strong { background: #059669; width: 100%; }
.strength-fill.very-strong { background: #047857; width: 100%; }

.strength-text {
  font-size: 12px;
  font-weight: 500;
}

.strength-text.very-weak { color: #DC2626; }
.strength-text.weak { color: #EA580C; }
.strength-text.medium { color: #D97706; }
.strength-text.fair { color: #65A30D; }
.strength-text.strong { color: #059669; }
.strength-text.very-strong { color: #047857; }

/* Match Indicator */
.match-indicator {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #DC2626;
  margin-top: 6px;
}

.match-indicator.match {
  color: #059669;
}

/* Password Tips */
.password-tips {
  margin-top: 16px;
}

.tip-card {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  background: #FEF3C7;
  border-radius: 10px;
}

.tip-card i {
  font-size: 20px;
  color: #D97706;
}

.tip-card strong {
  display: block;
  font-size: 13px;
  color: #92400E;
  margin-bottom: 4px;
}

.tip-card p {
  font-size: 12px;
  color: #A16207;
  margin: 0;
}

/* ===== SYSTEM TAB - CONFIG CARDS ===== */
.config-grid {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.config-card {
  background: var(--bg-secondary);
  border-radius: 16px;
  overflow: hidden;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  background: white;
  border-bottom: 1px solid var(--border-color);
}

.card-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
}

.card-icon.general { background: #E0F2FE; color: #0284C7; }
.card-icon.mqtt { background: #D1FAE5; color: #059669; }
.card-icon.websocket { background: #F3E8FF; color: #7C3AED; }
.card-icon.storage { background: #FEF3C7; color: #D97706; }
.card-icon.push { background: #E0F2FE; color: #0284C7; }
.card-icon.email { background: #FEE2E2; color: #DC2626; }
.card-icon.telegram { background: #E0F2FE; color: #0088cc; }
.card-icon.quiet { background: #F3E8FF; color: #7C3AED; }

.card-header h4 {
  flex: 1;
  font-size: 15px;
  font-weight: 600;
  margin: 0;
}

.status-badge {
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 11px;
  font-weight: 600;
  background: var(--border-color);
  color: var(--text-secondary);
}

.status-badge.active {
  background: #D1FAE5;
  color: #059669;
}

.card-body {
  padding: 20px;
}
.checkbox-label span {
  margin-left: 4px;
}

/* ===== TOGGLE MODERN ===== */
.toggle-modern {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 0;
  border-bottom: 1px solid var(--border-color);
}

.toggle-modern:last-child {
  border-bottom: none;
}

.toggle-info {
  flex: 1;
  min-width: 0;
  margin-right: 16px;
  overflow: hidden;
}

.toggle-info .toggle-title {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary);
  margin-bottom: 2px;
}

.toggle-info .toggle-desc {
  font-size: 12px;
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.switch-modern {
  position: relative;
  width: 52px;
  height: 28px;
  cursor: pointer;
}

.switch-modern input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider-modern {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--border-color);
  border-radius: 28px;
  transition: 0.3s;
}

.slider-modern:before {
  content: '';
  position: absolute;
  height: 22px;
  width: 22px;
  left: 3px;
  bottom: 3px;
  background: white;
  border-radius: 50%;
  transition: 0.3s;
  box-shadow: 0 2px 4px rgba(0,0,0,0.2);
}

.switch-modern input:checked + .slider-modern {
  background: var(--primary-color);
}

.switch-modern input:checked + .slider-modern:before {
  transform: translateX(24px);
}

/* ===== STORAGE WIDGET ===== */
.storage-widget {
  margin-top: 20px;
  padding: 16px;
  background: white;
  border-radius: 12px;
}

.storage-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  font-size: 13px;
}

.storage-value {
  font-weight: 700;
  color: var(--text-primary);
}

.storage-bar {
  height: 8px;
  background: var(--border-color);
  border-radius: 4px;
  overflow: hidden;
  margin-bottom: 12px;
}

.storage-fill {
  height: 100%;
  border-radius: 4px;
  transition: all 0.3s;
}

.storage-actions {
  display: flex;
  gap: 12px;
}

.btn-text {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border: none;
  background: var(--bg-secondary);
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 500;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-text:hover {
  background: var(--primary-color);
  color: white;
}

/* ===== NOTIFICATIONS TAB ===== */
.notifications-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px;
}

.notification-card {
  background: var(--bg-secondary);
  border-radius: 16px;
  overflow: hidden;
}

.notification-card.telegram-card {
  grid-column: 1 / -1;
}

.email-config {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--border-color);
}

/* Telegram Test */
.telegram-test {
  margin-top: 20px;
  padding: 16px;
  background: white;
  border-radius: 12px;
}

.telegram-test h5 {
  font-size: 13px;
  font-weight: 600;
  margin: 0 0 12px;
  color: var(--text-primary);
}

.telegram-test h5 i {
  color: #0088cc;
}

.test-form-row {
  display: grid;
  grid-template-columns: 1fr 1fr auto;
  gap: 10px;
  align-items: flex-end;
}

.form-select {
  padding: 10px 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  font-size: 13px;
  background: white;
}

.btn-telegram {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 16px;
  background: #0088cc;
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  height: fit-content;
}

.btn-telegram:hover:not(:disabled) {
  background: #006699;
}

/* Quiet Hours */
.quiet-hours-config {
  margin-top: 16px;
  padding: 16px;
  background: white;
  border-radius: 12px;
}

.time-row {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
}

.time-input {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
}

.time-input label {
  font-size: 12px;
  color: var(--text-secondary);
}

.time-input input {
  padding: 10px 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  font-size: 14px;
}

.time-separator {
  font-size: 20px;
  color: var(--text-secondary);
  padding-top: 20px;
}

.days-selector {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.day-chip {
  padding: 8px 14px;
  background: white;
  border: 1px solid var(--border-color);
  border-radius: 20px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.day-chip.active {
  background: var(--primary-color);
  color: white;
  border-color: var(--primary-color);
}

/* ===== BUTTONS ===== */
.btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  border-radius: 10px;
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

/* ===== RESPONSIVE ===== */
@media (max-width: 1200px) {
  .settings-stats {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .notifications-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .settings-page {
    padding: 16px;
  }
  
  .settings-header {
    flex-direction: column;
  }
  
  .page-title {
    font-size: 22px;
  }
  
  .settings-stats {
    grid-template-columns: 1fr;
  }
  
  .settings-container {
    flex-direction: column;
  }
  
  .settings-tabs {
    width: 100%;
    border-right: none;
    border-bottom: 1px solid var(--border-color);
    display: flex;
    overflow-x: auto;
    padding: 10px 0;
  }
  
  .tab-btn {
    white-space: nowrap;
    padding: 10px 16px;
  }
  
  .tab-btn.active {
    border-right: none;
    border-bottom: 3px solid var(--primary-color);
  }
  
  .tab-content {
    padding: 16px;
  }
  
  .form-grid.modern {
    grid-template-columns: 1fr;
  }
  
  .form-row {
    grid-template-columns: 1fr;
  }
  
  .requirement-list {
    grid-template-columns: 1fr;
  }
  
  .test-form-row {
    grid-template-columns: 1fr;
  }
  
  .time-row {
    flex-direction: column;
    align-items: stretch;
  }
  
  .time-separator {
    display: none;
  }
  
  .storage-actions {
    flex-direction: column;
  }
}

/* ===== THRESHOLDS PANEL - ENHANCED ===== */
.thresholds-panel {
  padding: 0;
}

/* Toolbar */
.thresholds-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 24px;
  background: white;
  border-bottom: 1px solid var(--border-color);
  gap: 16px;
  flex-wrap: wrap;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.asset-selector {
  display: flex;
  align-items: center;
  gap: 8px;
}

.asset-selector label {
  font-size: 14px;
  color: var(--text-secondary);
  font-weight: 500;
}

.form-select {
  padding: 10px 14px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  font-size: 14px;
  background: white;
  min-width: 200px;
}

.btn-sm {
  padding: 8px 14px;
  font-size: 13px;
}

.btn-ghost {
  background: transparent;
  color: var(--text-secondary);
  border: 1px solid var(--border-color);
}

.btn-ghost:hover {
  background: var(--bg-secondary);
  color: var(--text-primary);
}

.btn-secondary {
  background: var(--bg-secondary);
  color: var(--text-primary);
  border: 1px solid var(--border-color);
}

.btn-secondary:hover {
  background: var(--border-color);
}

/* Global Settings Card */
.global-settings-card {
  background: white;
  border-bottom: 1px solid var(--border-color);
}

.global-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 24px;
  border-bottom: 1px dashed var(--border-color);
  gap: 16px;
}

.global-header .switch-modern {
  width: auto;
  min-width: 0;
}

.global-header .switch-label {
  white-space: nowrap;
  flex-shrink: 0;
}

.global-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  flex: 1;
  min-width: 0;
}

.global-title i {
  color: var(--primary-color);
  font-size: 20px;
}

.switch-modern {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
}

.switch-modern input {
  display: none;
}

.slider-modern {
  width: 48px;
  height: 26px;
  background: var(--border-color);
  border-radius: 13px;
  position: relative;
  transition: all 0.3s;
}

.slider-modern:before {
  content: '';
  position: absolute;
  width: 22px;
  height: 22px;
  background: white;
  border-radius: 50%;
  top: 2px;
  left: 2px;
  transition: all 0.3s;
  box-shadow: 0 2px 4px rgba(0,0,0,0.2);
}

.switch-modern input:checked + .slider-modern {
  background: var(--primary-color);
}

.switch-modern input:checked + .slider-modern:before {
  transform: translateX(22px);
}

.switch-label {
  font-size: 14px;
  color: var(--text-secondary);
  white-space: nowrap;
  flex-shrink: 0;
}

.global-body {
  display: flex;
  gap: 32px;
  padding: 20px 24px;
  flex-wrap: wrap;
}

.delay-control,
.logic-control {
  display: flex;
  align-items: center;
  gap: 20px;
  flex: 1;
  min-width: 300px;
}

.delay-label,
.logic-label {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.delay-label i,
.logic-label i {
  font-size: 24px;
  color: var(--primary-color);
  margin-top: 4px;
}

.label-text {
  display: block;
  font-weight: 600;
  color: var(--text-primary);
  font-size: 14px;
}

.label-desc {
  display: block;
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 2px;
}

.delay-slider {
  display: flex;
  align-items: center;
  gap: 16px;
  flex: 1;
}

.range-input {
  flex: 1;
  height: 6px;
  -webkit-appearance: none;
  appearance: none;
  background: var(--border-color);
  border-radius: 3px;
  outline: none;
}

.range-input::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 18px;
  height: 18px;
  background: var(--primary-color);
  border-radius: 50%;
  cursor: pointer;
  box-shadow: 0 2px 4px rgba(0,0,0,0.2);
}

.delay-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
  min-width: 70px;
}

.delay-value .value {
  font-size: 24px;
  font-weight: 700;
  color: var(--primary-color);
}

.delay-value .unit {
  font-size: 12px;
  color: var(--text-secondary);
}

.logic-toggle {
  display: flex;
  gap: 8px;
}

.logic-btn {
  padding: 10px 20px;
  border: 1px solid var(--border-color);
  background: white;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.logic-btn.active {
  background: var(--primary-color);
  color: white;
  border-color: var(--primary-color);
}

/* Thresholds Grid */
.thresholds-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px;
  padding: 24px;
  background: var(--bg-secondary);
}

.threshold-card {
  background: white;
  border-radius: 16px;
  padding: 20px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.06);
  border: 1px solid var(--border-color);
  transition: all 0.2s;
}

.threshold-card:hover {
  box-shadow: 0 4px 16px rgba(0,0,0,0.1);
}

.threshold-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.sensor-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.sensor-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.sensor-icon.icon-temp { background: #FEE2E2; color: #DC2626; }
.sensor-icon.icon-pressure { background: #CFFAFE; color: #0891B2; }
.sensor-icon.icon-humidity { background: #DBEAFE; color: #2563EB; }
.sensor-icon.icon-voltage { background: #FEF3C7; color: #D97706; }

.sensor-info {
  display: flex;
  flex-direction: column;
}

.sensor-name {
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
}

.sensor-unit {
  font-size: 12px;
  color: var(--text-secondary);
}

.sensor-actions {
  display: flex;
  gap: 8px;
}

.btn-icon {
  width: 36px;
  height: 36px;
  border: none;
  background: var(--bg-secondary);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.2s;
}

.btn-icon:hover {
  background: var(--primary-color);
  color: white;
}

/* Visual Gauge */
.threshold-gauge {
  margin-bottom: 20px;
}

.gauge-bar {
  display: flex;
  height: 12px;
  border-radius: 6px;
  overflow: hidden;
  margin-bottom: 8px;
}

.gauge-segment {
  transition: all 0.3s;
}

.gauge-segment.critical-low,
.gauge-segment.critical-high { background: #DC2626; }
.gauge-segment.warning-low,
.gauge-segment.warning-high { background: #D97706; }
.gauge-segment.normal { background: #059669; }

.gauge-labels {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  text-transform: uppercase;
  font-weight: 600;
  letter-spacing: 0.5px;
}

.label-critical { color: #DC2626; }
.label-warning { color: #D97706; }
.label-normal { color: #059669; }

/* Input Groups */
.threshold-inputs {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 20px;
}

.input-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.input-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
}

.input-label i {
  font-size: 14px;
}

.critical-group .input-label { color: #DC2626; }
.warning-group .input-label { color: #D97706; }

.range-inputs {
  display: flex;
  align-items: center;
  gap: 12px;
}

.input-wrap {
  display: flex;
  flex-direction: column;
  flex: 1;
}

.threshold-input {
  padding: 12px;
  border: 2px solid var(--border-color);
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  text-align: center;
  transition: all 0.2s;
  width: 100%;
}

.threshold-input:focus {
  outline: none;
  border-color: var(--primary-color);
}

.threshold-input.critical {
  border-color: #FCA5A5;
  color: #DC2626;
}

.threshold-input.critical:focus {
  border-color: #DC2626;
}

.threshold-input.warning {
  border-color: #FCD34D;
  color: #D97706;
}

.threshold-input.warning:focus {
  border-color: #D97706;
}

.threshold-input.invalid {
  border-color: #DC2626;
  background: #FEF2F2;
}

.input-hint {
  font-size: 11px;
  color: var(--text-secondary);
  text-align: center;
  margin-top: 4px;
}

.separator {
  color: var(--text-secondary);
  font-weight: 600;
}

/* Notification Channels */
.notification-channels {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 16px;
  border-top: 1px dashed var(--border-color);
}

.channels-label {
  font-size: 12px;
  color: var(--text-secondary);
  font-weight: 500;
}

.channel-buttons {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.channel-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border: 1px solid var(--border-color);
  background: white;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.2s;
}

.channel-btn i {
  font-size: 14px;
}

.channel-btn:hover {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.channel-btn.active {
  background: var(--primary-color);
  border-color: var(--primary-color);
  color: white;
}

.channel-btn.push.active {
  background: #7C3AED;
  border-color: #7C3AED;
}

.channel-btn.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Validation Messages */
.validation-messages {
  margin-top: 12px;
  padding: 12px;
  background: #FEF2F2;
  border-radius: 8px;
  border-left: 3px solid #DC2626;
}

.msg-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #DC2626;
}

.msg-item i {
  font-size: 14px;
}

/* Audit Info Bar */
.audit-info-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 24px;
  background: white;
  border-top: 1px solid var(--border-color);
}

.audit-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-secondary);
}

.audit-item i {
  color: var(--primary-color);
}

/* Test Modal */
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
  border-radius: 16px;
  width: 100%;
  max-width: 480px;
  box-shadow: 0 20px 60px rgba(0,0,0,0.3);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px;
  border-bottom: 1px solid var(--border-color);
}

.modal-header h4 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 10px;
}

.modal-header h4 i {
  color: var(--primary-color);
}

.btn-close {
  width: 36px;
  height: 36px;
  border: none;
  background: var(--bg-secondary);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.2s;
}

.btn-close:hover {
  background: #FEE2E2;
  color: #DC2626;
}

.modal-body {
  padding: 24px;
}

.test-input-group {
  margin-bottom: 20px;
}

.test-input-group label {
  display: block;
  font-size: 14px;
  color: var(--text-secondary);
  margin-bottom: 8px;
}

.test-input-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.test-input {
  flex: 1;
  padding: 14px;
  border: 2px solid var(--border-color);
  border-radius: 10px;
  font-size: 18px;
  font-weight: 600;
  text-align: center;
}

.test-input:focus {
  outline: none;
  border-color: var(--primary-color);
}

.test-unit {
  font-size: 14px;
  color: var(--text-secondary);
  font-weight: 500;
}

.test-result {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  border-radius: 12px;
}

.test-result.critical {
  background: #FEF2F2;
  border: 1px solid #FECACA;
}

.test-result.warning {
  background: #FFFBEB;
  border: 1px solid #FCD34D;
}

.test-result.success {
  background: #ECFDF5;
  border: 1px solid #A7F3D0;
}

.result-icon {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
}

.test-result.critical .result-icon {
  background: #FEE2E2;
  color: #DC2626;
}

.test-result.warning .result-icon {
  background: #FEF3C7;
  color: #D97706;
}

.test-result.success .result-icon {
  background: #D1FAE5;
  color: #059669;
}

.result-content {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.result-title {
  font-weight: 700;
  font-size: 16px;
}

.test-result.critical .result-title { color: #DC2626; }
.test-result.warning .result-title { color: #D97706; }
.test-result.success .result-title { color: #059669; }

.result-desc {
  font-size: 13px;
  color: var(--text-secondary);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 16px 24px;
  border-top: 1px solid var(--border-color);
}

/* Responsive for Thresholds */
@media (max-width: 1200px) {
  .thresholds-grid {
    grid-template-columns: 1fr;
  }
  
  .global-body {
    flex-direction: column;
    gap: 20px;
  }
}

@media (max-width: 768px) {
  .thresholds-toolbar {
    flex-direction: column;
    align-items: stretch;
  }
  
  .toolbar-left,
  .toolbar-right {
    flex-direction: column;
    width: 100%;
  }
  
  .asset-selector {
    flex-direction: column;
    align-items: stretch;
  }
  
  .form-select {
    width: 100%;
  }
  
  .global-header {
    flex-direction: column;
    gap: 16px;
    align-items: flex-start;
  }
  
  .global-header .switch-modern {
    width: 100%;
    justify-content: space-between;
  }
  
  .global-header .switch-label {
    white-space: normal;
    text-align: left;
    max-width: calc(100% - 60px);
  }
  
  .delay-control,
  .logic-control {
    flex-direction: column;
    align-items: flex-start;
  }
  
  .delay-slider {
    width: 100%;
  }
  
  .channel-buttons {
    flex-wrap: wrap;
  }
  
  .audit-info-bar {
    flex-direction: column;
    gap: 12px;
    text-align: center;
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
