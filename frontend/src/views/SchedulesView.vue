<template>
  <Layout>
    <div class="schedules-page">
      <!-- Modern Header -->
      <div class="page-header">
        <div class="header-content">
          <div class="header-icon">
            <i class="bi bi-calendar-check"></i>
          </div>
          <div class="header-text">
            <div class="section-label">LẬP LỊCH TỰ ĐỘNG</div>
            <h1 class="page-title">Lịch trình định kỳ</h1>
            <p class="page-description">
              Cấu hình lịch tự động điều khiển thiết bị theo thời gian.
              Thiết lập các tác vụ định kỳ cho hệ thống IoT.
            </p>
          </div>
        </div>
        <div class="header-actions" v-if="isAdmin">
          <button class="btn btn-primary" @click="showAddModal = true">
            <i class="bi bi-plus-lg"></i> Thêm lịch trình
          </button>
        </div>
      </div>

      <!-- Cron Expression Helper -->
      <div class="cron-helper" v-if="showCronHelper">
        <div class="helper-header">
          <h4><i class="bi bi-info-circle"></i> Trợ giúp cú pháp Cron</h4>
          <button class="btn-icon" @click="showCronHelper = false">
            <i class="bi bi-x"></i>
          </button>
        </div>
        <div class="helper-content">
          <div class="cron-examples">
            <div class="example-item" v-for="example in cronExamples" :key="example.pattern" @click="applyCronPattern(example.pattern)">
              <code>{{ example.pattern }}</code>
              <span>{{ example.description }}</span>
            </div>
          </div>
          <div class="cron-format">
            <h5>Định dạng: Phút Giờ Ngày Tháng Thứ</h5>
            <table>
              <tbody>
                <tr><td>Phút</td><td>0-59</td></tr>
                <tr><td>Giờ</td><td>0-23</td></tr>
                <tr><td>Ngày</td><td>1-31</td></tr>
                <tr><td>Tháng</td><td>1-12</td></tr>
                <tr><td>Thứ</td><td>0-7 (0 và 7 = Chủ nhật)</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Schedules List -->
      <div class="schedules-container">
        <div v-if="loading" class="loading-state">
          <i class="bi bi-arrow-repeat spin"></i>
          <span>Đang tải...</span>
        </div>
        
        <div v-else-if="schedules.length === 0" class="empty-state">
          <i class="bi bi-calendar3"></i>
          <div>Chưa có lịch trình nào</div>
          <button v-if="isAdmin" class="btn btn-primary" @click="showAddModal = true">
            Tạo lịch trình đầu tiên
          </button>
        </div>

        <div v-else class="schedules-grid">
          <div 
            v-for="schedule in schedules" 
            :key="schedule.id" 
            class="schedule-card"
            :class="{ 'schedule-inactive': !schedule.isActive }"
          >
            <div class="schedule-header">
              <div class="schedule-status" :class="{ active: schedule.isActive }">
                <i class="bi bi-circle-fill"></i>
              </div>
              <h3 class="schedule-name">{{ schedule.name }}</h3>
              <div class="schedule-actions">
                <button class="btn-icon" @click="toggleScheduleStatus(schedule)" :title="schedule.isActive ? 'Tạm dừng' : 'Kích hoạt'">
                  <i :class="schedule.isActive ? 'bi bi-pause-circle' : 'bi bi-play-circle'"></i>
                </button>
                <button class="btn-icon" @click="editSchedule(schedule)" title="Sửa">
                  <i class="bi bi-pencil"></i>
                </button>
                <button class="btn-icon danger" @click="confirmDelete(schedule)" title="Xóa">
                  <i class="bi bi-trash"></i>
                </button>
              </div>
            </div>
            
            <p class="schedule-description">{{ schedule.description || 'Không có mô tả' }}</p>
            
            <div class="schedule-details">
              <div class="detail-item cron-expression">
                <i class="bi bi-clock"></i>
                <div>
                  <span class="detail-label">Lịch trình</span>
                  <code class="cron-code">{{ schedule.cronExpression }}</code>
                  <span class="cron-human">{{ formatCronHuman(schedule.cronExpression) }}</span>
                </div>
              </div>
              
              <div class="detail-item">
                <i class="bi bi-lightning-charge"></i>
                <div>
                  <span class="detail-label">Thiết bị</span>
                  <span class="device-name">{{ schedule.actionDevice?.name || 'Thiết bị #' + schedule.actionDeviceId }}</span>
                </div>
              </div>
              
              <div class="detail-item">
                <i class="bi bi-gear"></i>
                <div>
                  <span class="detail-label">Hành động</span>
                  <span class="action-name">{{ formatAction(schedule.actionPayload) }}</span>
                </div>
              </div>
            </div>

            <div class="schedule-footer">
              <span class="next-run" v-if="schedule.isActive">
                <i class="bi bi-arrow-right-circle"></i>
                Chạy tiếp theo: {{ getNextRun(schedule.cronExpression) }}
              </span>
              <span class="created-at" v-else>
                <i class="bi bi-pause-circle"></i>
                Đang tạm dừng
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Add/Edit Schedule Modal -->
    <div v-if="showAddModal || editingSchedule" class="modal-overlay" @click.self="closeModal">
      <div class="modal-container">
        <div class="modal-header">
          <h3>{{ editingSchedule ? 'Chỉnh sửa lịch trình' : 'Thêm lịch trình mới' }}</h3>
          <button class="close-btn" @click="closeModal">
            <i class="bi bi-x-lg"></i>
          </button>
        </div>
        <form @submit.prevent="saveSchedule">
          <div class="modal-body">
            <div class="form-group">
              <label>Tên lịch trình <span class="required">*</span></label>
              <input v-model="form.name" type="text" required placeholder="VD: Tắt đèn vào 22h hàng ngày">
            </div>
            
            <div class="form-group">
              <label>Mô tả</label>
              <textarea v-model="form.description" rows="2" placeholder="Mô tả chi tiết về lịch trình này..."></textarea>
            </div>

            <div class="form-section">
              <h4><i class="bi bi-clock"></i> Cấu hình thời gian</h4>
              
              <div class="cron-builder">
                <div class="form-row">
                  <div class="form-group">
                    <label>Giờ</label>
                    <select v-model="cronBuilder.hour" @change="updateCronExpression">
                      <option v-for="h in 24" :key="h-1" :value="h-1">{{ String(h-1).padStart(2, '0') }}</option>
                      <option value="*">Mỗi giờ</option>
                    </select>
                  </div>

                  <div class="form-group">
                    <label>Phút</label>
                    <select v-model="cronBuilder.minute" @change="updateCronExpression">
                      <option v-for="m in 60" :key="m-1" :value="m-1">{{ String(m-1).padStart(2, '0') }}</option>
                      <option value="*">Mỗi phút</option>
                    </select>
                  </div>
                </div>
                
                <div class="form-row">
                  <div class="form-group">
                    <label>Ngày trong tháng</label>
                    <select v-model="cronBuilder.day" @change="updateCronExpression">
                      <option value="*">Mỗi ngày</option>
                      <option v-for="d in 31" :key="d" :value="d">{{ d }}</option>
                    </select>
                  </div>
                  
                  <div class="form-group">
                    <label>Tháng</label>
                    <select v-model="cronBuilder.month" @change="updateCronExpression">
                      <option value="*">Mỗi tháng</option>
                      <option v-for="month in months" :key="month.value" :value="month.value">{{ month.label }}</option>
                    </select>
                  </div>
                </div>
                
                <div class="form-group">
                  <label>Thứ trong tuần</label>
                  <div class="weekday-selector">
                    <label v-for="day in weekdays" :key="day.value" class="day-chip" :class="{ active: cronBuilder.weekday === day.value }">
                      <input type="radio" :value="day.value" v-model="cronBuilder.weekday" @change="updateCronExpression">
                      {{ day.short }}
                    </label>
                  </div>
                </div>
              </div>

              <div class="form-group">
                <label>Hoặc nhập trực tiếp Cron Expression</label>
                <div class="cron-input-wrapper">
                  <input v-model="form.cronExpression" type="text" required placeholder="0 22 * * *">
                  <button type="button" class="btn-help" @click="showCronHelper = true">
                    <i class="bi bi-question-circle"></i>
                  </button>
                </div>
                <span class="cron-preview" v-if="form.cronExpression">
                  {{ formatCronHuman(form.cronExpression) }}
                </span>
              </div>
            </div>

            <div class="form-section">
              <h4><i class="bi bi-lightning-charge"></i> Hành động</h4>
              
              <div class="form-group">
                <label>Thiết bị</label>
                <select v-model="form.actionDeviceId" @change="handleActionDeviceChange" required>
                  <option value="">-- Chọn thiết bị --</option>
                  <option v-for="device in actuatorDevices" :key="device.id" :value="device.id">
                    {{ device.name }} ({{ device.deviceCode }})
                  </option>
                </select>
              </div>

              <div class="form-group">
                <label>Mẫu lệnh (tùy chọn)</label>
                <select v-model="selectedTemplateId" @change="applyCommandTemplate" :disabled="!selectedActionDevice">
                  <option value="">-- Chọn mẫu lệnh --</option>
                  <option v-for="tpl in filteredTemplates" :key="tpl.id" :value="tpl.id">
                    {{ tpl.name }}
                  </option>
                </select>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label>Hành động</label>
                  <select v-model="form.actionPayload.action" @change="handleActionChange" required :disabled="!selectedActionDevice">
                    <option value="">-- Chọn hành động --</option>
                    <option v-for="action in actionOptions" :key="action.value" :value="action.value">
                      {{ action.label }}
                    </option>
                  </select>
                </div>
                
                <div class="form-group" v-if="needsChannel">
                  <label>{{ form.actionPayload.action === 'setPWM' ? 'Kênh PWM' : 'Kênh đầu ra' }}</label>
                  <select v-model="form.actionPayload.payload.channel" required>
                    <option v-for="channel in actionChannels" :key="channel.value" :value="channel.value">
                      {{ channel.label }}
                    </option>
                  </select>
                </div>

                <div class="form-group" v-if="form.actionPayload.action === 'setOutput'">
                  <label>Trạng thái</label>
                  <select v-model="form.actionPayload.payload.state" required>
                    <option value="ON">Bật</option>
                    <option value="OFF">Tắt</option>
                  </select>
                </div>

                <div class="form-group" v-if="form.actionPayload.action === 'setPWM'">
                  <label>Giá trị (%)</label>
                  <input v-model.number="form.actionPayload.payload.value" type="number" min="0" max="100" required placeholder="0 - 100">
                </div>

                <div class="form-group" v-if="form.actionPayload.action === 'setPosition'">
                  <label>Vị trí (%)</label>
                  <input v-model.number="form.actionPayload.payload.position" type="number" min="0" max="100" required>
                </div>

                <div class="form-group" v-if="form.actionPayload.action === 'setTimer'">
                  <label>Thời gian (phút)</label>
                  <input v-model.number="form.actionPayload.payload.minutes" type="number" min="1" required>
                </div>

                <div class="form-group" v-if="form.actionPayload.action === 'setOscillate'">
                  <label>Chế độ xoay</label>
                  <select v-model="form.actionPayload.payload.enabled" required>
                    <option :value="true">Bật</option>
                    <option :value="false">Tắt</option>
                  </select>
                </div>

                <div class="form-group" v-if="form.actionPayload.action === 'setMode'">
                  <label>Chế độ</label>
                  <input v-model.trim="form.actionPayload.payload.mode" required placeholder="VD: auto">
                </div>

                <div class="form-group" v-if="form.actionPayload.action === 'setColor'">
                  <label>Màu sắc</label>
                  <input v-model.trim="form.actionPayload.payload.color" required placeholder="VD: #ffffff">
                </div>

                <div class="form-group" v-if="form.actionPayload.action === 'sendIR'">
                  <label>Mã lệnh hồng ngoại</label>
                  <input v-model.trim="form.actionPayload.payload.command" required>
                </div>
              </div>
            </div>

            <div class="form-group checkbox-group">
              <label class="checkbox-label">
                <input v-model="form.isActive" type="checkbox">
                <span>Kích hoạt lịch trình ngay lập tức</span>
              </label>
            </div>
          </div>
          
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="closeModal">Hủy</button>
            <button type="submit" class="btn btn-primary" :disabled="saving">
              {{ saving ? 'Đang lưu...' : (editingSchedule ? 'Cập nhật' : 'Thêm lịch trình') }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Delete Confirmation -->
    <ConfirmModal
      v-if="deletingSchedule"
      title="Xác nhận xóa"
      :message="`Bạn có chắc muốn xóa lịch trình '${deletingSchedule.name}'?`"
      @confirm="deleteSchedule"
      @cancel="deletingSchedule = null"
    />
  </Layout>
</template>

<script>
import { ref, computed, onMounted, watch } from 'vue';
import Layout from '../components/Layout/Layout.vue';
import ConfirmModal from '../components/Common/ConfirmModal.vue';
import authStore from '../stores/auth.js';
import { useApi } from '../composables/useApi.js';
import { useToast } from '../composables/useToast.js';
import {
  getDeviceActionOptions,
  getDeviceChannels,
  isActuatorDevice,
  normalizeActionPayload
} from '../utils/deviceActions.js';

export default {
  name: 'SchedulesView',
  components: {
    Layout,
    ConfirmModal
  },
  setup() {
    const { get, post, put, del } = useApi();
    const { success, error } = useToast();
    
    const schedules = ref([]);
    const devices = ref([]);
    const loading = ref(false);
    const saving = ref(false);
    const showAddModal = ref(false);
    const showCronHelper = ref(false);
    const editingSchedule = ref(null);
    const deletingSchedule = ref(null);
    
    const isAdmin = computed(() => authStore.isAdmin.value);
    
    const actuatorDevices = computed(() => {
      return devices.value.filter(isActuatorDevice);
    });

    const selectedActionDevice = computed(() =>
      actuatorDevices.value.find((device) => String(device.id) === String(form.value.actionDeviceId))
    );
    const actionOptions = computed(() => getDeviceActionOptions(selectedActionDevice.value));
    const needsChannel = computed(() =>
      ["setOutput", "setPWM"].includes(form.value.actionPayload.action)
    );
    const actionChannels = computed(() => getDeviceChannels(
      selectedActionDevice.value,
      form.value.actionPayload.action === "setPWM" ? "pwm" : "actuator"
    ));

    const commandTemplates = ref([]);
    const selectedTemplateId = ref('');
    const filteredTemplates = computed(() =>
      commandTemplates.value.filter((tpl) =>
        actionOptions.value.some((opt) => opt.value === tpl.action)
      )
    );
    
    const months = [
      { value: 1, label: 'Tháng 1' },
      { value: 2, label: 'Tháng 2' },
      { value: 3, label: 'Tháng 3' },
      { value: 4, label: 'Tháng 4' },
      { value: 5, label: 'Tháng 5' },
      { value: 6, label: 'Tháng 6' },
      { value: 7, label: 'Tháng 7' },
      { value: 8, label: 'Tháng 8' },
      { value: 9, label: 'Tháng 9' },
      { value: 10, label: 'Tháng 10' },
      { value: 11, label: 'Tháng 11' },
      { value: 12, label: 'Tháng 12' }
    ];
    
    const weekdays = [
      { value: '*', short: 'Mỗi ngày', label: 'Mỗi ngày' },
      { value: 1, short: 'T2', label: 'Thứ 2' },
      { value: 2, short: 'T3', label: 'Thứ 3' },
      { value: 3, short: 'T4', label: 'Thứ 4' },
      { value: 4, short: 'T5', label: 'Thứ 5' },
      { value: 5, short: 'T6', label: 'Thứ 6' },
      { value: 6, short: 'T7', label: 'Thứ 7' },
      { value: 0, short: 'CN', label: 'Chủ nhật' }
    ];
    
    const cronExamples = [
      { pattern: '0 22 * * *', description: 'Mỗi ngày lúc 22:00' },
      { pattern: '0 8 * * 1-5', description: 'Các ngày trong tuần lúc 8:00' },
      { pattern: '0 */2 * * *', description: 'Mỗi 2 giờ' },
      { pattern: '0 0 * * 0', description: 'Mỗi Chủ nhật lúc 0:00' },
      { pattern: '*/5 * * * *', description: 'Mỗi 5 phút' },
      { pattern: '0 6 1 * *', description: 'Ngày 1 hàng tháng lúc 6:00' }
    ];
    
    const defaultForm = {
      name: '',
      description: '',
      cronExpression: '0 22 * * *',
      actionDeviceId: '',
      actionPayload: {
        action: '',
        payload: {}
      },
      isActive: true
    };
    
    const form = ref({
      ...defaultForm,
      actionPayload: { action: "", payload: {} }
    });
    
    const cronBuilder = ref({
      minute: 0,
      hour: 22,
      day: '*',
      month: '*',
      weekday: '*'
    });
    
    watch(() => form.value.cronExpression, (newVal) => {
      if (newVal) {
        const parts = newVal.split(' ');
        if (parts.length === 5) {
          cronBuilder.value.minute = parts[0] === '*' ? '*' : parseInt(parts[0]);
          cronBuilder.value.hour = parts[1] === '*' ? '*' : parseInt(parts[1]);
          cronBuilder.value.day = parts[2];
          cronBuilder.value.month = parts[3] === '*' ? '*' : parseInt(parts[3]);
          cronBuilder.value.weekday = parts[4];
        }
      }
    });
    
    function updateCronExpression() {
      const { minute, hour, day, month, weekday } = cronBuilder.value;
      form.value.cronExpression = `${minute} ${hour} ${day} ${month} ${weekday}`;
    }
    
    function applyCronPattern(pattern) {
      form.value.cronExpression = pattern;
      showCronHelper.value = false;
    }
    
    async function fetchSchedules() {
      loading.value = true;
      try {
        const response = await get('/schedules');
        if (response.success) {
          schedules.value = response.data || [];
        }
      } catch (err) {
        error('Không thể tải danh sách lịch trình');
      } finally {
        loading.value = false;
      }
    }
    
    async function fetchDevices() {
      try {
        const response = await get('/devices');
        if (response.success) {
          devices.value = response.data || [];
        }
      } catch (err) {
        console.error('Error fetching devices:', err);
      }
    }
    
    function editSchedule(schedule) {
      editingSchedule.value = schedule;
      form.value = {
        name: schedule.name,
        description: schedule.description || '',
        cronExpression: schedule.cronExpression,
        actionDeviceId: schedule.actionDeviceId,
        actionPayload: normalizeActionPayload(schedule.actionPayload),
        isActive: schedule.isActive
      };
      showAddModal.value = false;
    }
    
    function closeModal() {
      showAddModal.value = false;
      editingSchedule.value = null;
      form.value = {
        ...defaultForm,
        actionPayload: { action: "", payload: {} }
      };
      cronBuilder.value = {
        minute: 0,
        hour: 22,
        day: '*',
        month: '*',
        weekday: '*'
      };
    }

    function handleActionDeviceChange() {
      selectedTemplateId.value = '';
      form.value.actionPayload = { action: "", payload: {} };
    }

    function handleActionChange() {
      selectedTemplateId.value = '';
      const defaults = {
        setOutput: { channel: actionChannels.value[0]?.value ?? 1, state: "ON" },
        setPWM: { channel: actionChannels.value[0]?.value ?? 1, value: 0 },
        setPosition: { position: 0 },
        setTimer: { minutes: 30 },
        setOscillate: { enabled: true },
        setMode: { mode: "auto" },
        setColor: { color: "#ffffff" },
        sendIR: { command: "" }
      };
      form.value.actionPayload.payload = defaults[form.value.actionPayload.action] || {};
    }

    async function fetchCommandTemplates() {
      try {
        const response = await get('/command-templates');
        if (response.success) commandTemplates.value = response.data || [];
      } catch (err) {
        // Không chặn giao diện nếu tải mẫu lệnh thất bại
      }
    }

    function applyCommandTemplate() {
      const template = commandTemplates.value.find(
        (tpl) => String(tpl.id) === String(selectedTemplateId.value)
      );
      if (!template) return;
      const payload = typeof template.payload === 'string'
        ? JSON.parse(template.payload)
        : { ...(template.payload || {}) };
      form.value.actionPayload = { action: template.action, payload };
    }
    
    async function saveSchedule() {
      saving.value = true;
      try {
        const payload = { ...form.value };
        
        if (editingSchedule.value) {
          await put(`/schedules/${editingSchedule.value.id}`, payload);
          success('Đã cập nhật lịch trình thành công');
        } else {
          await post('/schedules', payload);
          success('Đã thêm lịch trình mới thành công');
        }
        
        closeModal();
        await fetchSchedules();
      } catch (err) {
        error(err.message || 'Không thể lưu lịch trình');
      } finally {
        saving.value = false;
      }
    }
    
    async function toggleScheduleStatus(schedule) {
      try {
        await put(`/schedules/${schedule.id}`, { isActive: !schedule.isActive });
        schedule.isActive = !schedule.isActive;
        success(schedule.isActive ? 'Đã kích hoạt lịch trình' : 'Đã tạm dừng lịch trình');
      } catch (err) {
        error('Không thể thay đổi trạng thái lịch trình');
      }
    }
    
    function confirmDelete(schedule) {
      deletingSchedule.value = schedule;
    }
    
    async function deleteSchedule() {
      if (!deletingSchedule.value) return;
      
      try {
        await del(`/schedules/${deletingSchedule.value.id}`);
        success('Đã xóa lịch trình thành công');
        deletingSchedule.value = null;
        await fetchSchedules();
      } catch (err) {
        error('Không thể xóa lịch trình');
      }
    }
    
    function formatCronHuman(cron) {
      if (!cron) return '';
      const parts = cron.split(' ');
      if (parts.length !== 5) return cron;
      
      const [minute, hour, day, month, weekday] = parts;
      
      // Simple translations
      if (minute === '0' && hour === '22' && day === '*' && month === '*' && weekday === '*') {
        return 'Mỗi ngày lúc 22:00';
      }
      if (minute === '0' && hour === '8' && day === '*' && month === '*' && weekday === '1-5') {
        return 'Các ngày trong tuần lúc 8:00';
      }
      if (minute === '*/5' && hour === '*' && day === '*' && month === '*' && weekday === '*') {
        return 'Mỗi 5 phút';
      }
      if (minute === '0' && hour === '0' && day === '*' && month === '*' && weekday === '0') {
        return 'Mỗi Chủ nhật lúc 0:00';
      }
      
      // Default format
      let result = [];
      if (minute !== '*' || hour !== '*') {
        result.push(`Lúc ${hour === '*' ? 'mỗi giờ' : hour}:${minute === '*' ? '00' : String(minute).padStart(2, '0')}`);
      }
      if (weekday !== '*') {
        const dayNames = { '0': 'CN', '1': 'T2', '2': 'T3', '3': 'T4', '4': 'T5', '5': 'T6', '6': 'T7', '1-5': 'T2-T6' };
        result.push(`vào ${dayNames[weekday] || weekday}`);
      }
      if (day !== '*') {
        result.push(`ngày ${day}`);
      }
      
      return result.join(' ') || cron;
    }
    
    function formatAction(payload) {
      if (!payload || !payload.action) return 'Không xác định';
      const commandPayload = payload.payload || payload;
      const actions = {
        turn_on: 'Bật thiết bị',
        turn_off: 'Tắt thiết bị',
        set_value: `Đặt giá trị ${payload.value || ''}`,
        setOutput: `${commandPayload.state === 'OFF' ? 'Tắt' : 'Bật'} kênh ${commandPayload.channel ?? 1}`,
        setPWM: `Đặt PWM kênh ${commandPayload.channel ?? 1}: ${commandPayload.value ?? 0}%`,
        setPosition: `Đặt vị trí: ${commandPayload.position ?? 0}%`,
        setOscillate: `${commandPayload.enabled ? 'Bật' : 'Tắt'} chế độ xoay`,
        setMode: `Chế độ: ${commandPayload.mode || 'chưa đặt'}`,
        setTimer: `Hẹn giờ: ${commandPayload.minutes ?? 0} phút`,
        setColor: `Màu: ${commandPayload.color || 'chưa đặt'}`,
        sendIR: `Gửi lệnh hồng ngoại: ${commandPayload.command || ''}`,
        open: 'Mở',
        close: 'Đóng',
        stop: 'Dừng',
        lock: 'Khóa',
        unlock: 'Mở khóa',
        test: 'Kiểm tra còi / loa'
      };
      return actions[payload.action] || payload.action;
    }
    
    function getNextRun(cron) {
      // Calculates next run time from cron expression
      // For now returns placeholder - would need a cron parser library like 'cron-parser'
      if (!cron) return 'Không xác định';
      
      // Simple check for common patterns
      if (cron === '* * * * *') return 'Mỗi phút';
      if (cron.includes('0 0 * * *')) return 'Hàng ngày lúc 00:00';
      if (cron.includes('0 * * * *')) return 'Hàng giờ';
      
      return 'Sắp chạy';
    }
    
    onMounted(async () => {
      await Promise.all([fetchSchedules(), fetchDevices(), fetchCommandTemplates()]);
    });
    
    return {
      schedules,
      devices,
      actuatorDevices,
      selectedActionDevice,
      actionOptions,
      needsChannel,
      actionChannels,
      loading,
      saving,
      showAddModal,
      showCronHelper,
      editingSchedule,
      deletingSchedule,
      form,
      cronBuilder,
      months,
      weekdays,
      cronExamples,
      isAdmin,
      editSchedule,
      closeModal,
      handleActionDeviceChange,
      handleActionChange,
      commandTemplates,
      selectedTemplateId,
      filteredTemplates,
      applyCommandTemplate,
      saveSchedule,
      toggleScheduleStatus,
      confirmDelete,
      deleteSchedule,
      formatCronHuman,
      formatAction,
      getNextRun,
      updateCronExpression,
      applyCronPattern
    };
  }
};
</script>

<style scoped>
.schedules-page {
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

/* Cron Helper */
.cron-helper {
  background: var(--info-light);
  border: 1px solid var(--info-color);
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 24px;
}

.helper-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.helper-header h4 {
  margin: 0;
  font-size: 16px;
  color: var(--info-color);
  display: flex;
  align-items: center;
  gap: 8px;
}

.helper-content {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}

.cron-examples {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.example-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: white;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.example-item:hover {
  background: var(--primary-light);
}

.example-item code {
  background: var(--bg-secondary);
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 13px;
}

.example-item span {
  font-size: 13px;
  color: var(--text-secondary);
}

.cron-format h5 {
  margin: 0 0 12px;
  font-size: 14px;
}

.cron-format table {
  width: 100%;
  font-size: 13px;
}

.cron-format td {
  padding: 4px 8px;
}

.cron-format td:first-child {
  font-weight: 500;
}

/* Schedules Container */
.schedules-container {
  margin-top: 24px;
}

.loading-state,
.empty-state {
  text-align: center;
  padding: 48px;
  color: var(--text-secondary);
}

.loading-state i,
.empty-state i {
  font-size: 48px;
  margin-bottom: 16px;
  display: block;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.empty-state button {
  margin: 16px auto 0;
  width: fit-content;
}

.schedules-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 400px), 1fr));
  gap: 20px;
}

.schedule-card {
  min-width: 0;
  background: white;
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
  border-left: 4px solid var(--success-color);
  transition: all 0.2s;
}

.schedule-card:hover {
  box-shadow: 0 4px 12px rgba(0,0,0,0.1);
}

.schedule-card.schedule-inactive {
  border-left-color: var(--text-secondary);
  opacity: 0.7;
}

.schedule-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.schedule-status {
  color: var(--text-secondary);
  font-size: 12px;
}

.schedule-status.active {
  color: var(--success-color);
}

.schedule-name {
  flex: 1;
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.schedule-actions {
  display: flex;
  gap: 8px;
}

.btn-icon {
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.btn-icon:hover {
  background: var(--bg-hover);
  color: var(--primary-color);
}

.btn-icon.danger:hover {
  background: var(--danger-light);
  color: var(--danger-color);
}

.schedule-description {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 16px;
}

.schedule-details {
  background: var(--bg-secondary);
  border-radius: 8px;
  padding: 16px;
}

.detail-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 12px;
}

.detail-item:last-child {
  margin-bottom: 0;
}

.detail-item > i {
  font-size: 18px;
  color: var(--primary-color);
  margin-top: 2px;
}

.detail-item > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.detail-label {
  font-size: 11px;
  color: var(--text-secondary);
  text-transform: uppercase;
}

.cron-code {
  font-family: 'SF Mono', monospace;
  font-size: 14px;
  background: white;
  padding: 4px 8px;
  border-radius: 4px;
}

.cron-human {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 4px;
}

.device-name,
.action-name {
  font-weight: 500;
  color: var(--text-primary);
}

.schedule-footer {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--border-color);
  font-size: 13px;
}

.next-run,
.created-at {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-secondary);
}

.next-run i {
  color: var(--success-color);
}

.created-at i {
  color: var(--warning-color);
}

/* Modal Styles */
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
  max-width: 600px;
  max-height: min(90vh, 900px);
  max-height: min(90dvh, 900px);
  overflow: auto;
  overscroll-behavior: contain;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px;
  border-bottom: 1px solid var(--border-color);
}

.modal-header h3 {
  margin: 0;
  font-size: 18px;
}

.close-btn {
  background: none;
  border: none;
  font-size: 20px;
  cursor: pointer;
  color: var(--text-secondary);
}

.modal-body {
  padding: 24px;
}

.form-section {
  margin-top: 20px;
  padding: 16px;
  background: var(--bg-secondary);
  border-radius: 8px;
}

.form-section h4 {
  margin: 0 0 16px;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-primary);
}

.cron-builder {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.weekday-selector {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.day-chip {
  padding: 8px 12px;
  background: white;
  border: 1px solid var(--border-color);
  border-radius: 20px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
}

.day-chip input {
  display: none;
}

.day-chip.active {
  background: var(--primary-color);
  color: white;
  border-color: var(--primary-color);
}

.cron-input-wrapper {
  display: flex;
  gap: 8px;
}

.cron-input-wrapper input {
  flex: 1;
}

.btn-help {
  padding: 10px 12px;
  border: 1px solid var(--border-color);
  background: white;
  border-radius: 8px;
  cursor: pointer;
  color: var(--text-secondary);
}

.btn-help:hover {
  background: var(--bg-hover);
}

.cron-preview {
  display: block;
  margin-top: 8px;
  font-size: 13px;
  color: var(--text-secondary);
  font-style: italic;
}

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  margin-bottom: 6px;
}

.required {
  color: var(--danger-color);
}

.form-group input,
.form-group select,
.form-group textarea {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  font-size: 14px;
}

.form-group input:focus,
.form-group select:focus,
.form-group textarea:focus {
  outline: none;
  border-color: var(--primary-color);
  box-shadow: 0 0 0 3px rgba(0, 124, 154, 0.1);
}

.form-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.checkbox-group {
  margin-top: 16px;
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}
.checkbox-label span {
  margin-left: 4px;
}

.checkbox-label input[type="checkbox"] {
  width: 18px;
  height: 18px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 16px 24px;
  border-top: 1px solid var(--border-color);
  background: var(--bg-secondary);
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
  color: var(--text-primary);
  border: 1px solid var(--border-color);
}

.btn-secondary:hover {
  background: var(--bg-hover);
}

@media (max-width: 768px) {
  .page-header {
    flex-direction: column;
    gap: 16px;
  }

  .header-content {
    gap: 12px;
  }

  .header-icon {
    flex: 0 0 44px;
    width: 44px;
    height: 44px;
    font-size: 22px;
  }

  .page-title {
    font-size: clamp(24px, 7vw, 32px);
  }

  .header-actions,
  .header-actions .btn {
    width: 100%;
  }

  .helper-content {
    grid-template-columns: 1fr;
  }
  
  .schedules-grid {
    grid-template-columns: 1fr;
  }
  
  .form-row {
    grid-template-columns: 1fr;
  }

  .modal-overlay {
    align-items: flex-end;
    padding: 8px;
  }

  .modal-container {
    max-height: calc(100dvh - 16px);
    border-radius: 16px;
  }

  .modal-body {
    padding: 16px;
  }

  .schedule-header {
    flex-wrap: wrap;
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

@media (max-width: 768px) {
  .page-header {
    flex-direction: column;
    gap: 16px;
  }

  .header-content {
    gap: 12px;
  }

  .header-icon {
    flex: 0 0 44px;
    width: 44px;
    height: 44px;
    font-size: 22px;
  }

  .page-title {
    font-size: clamp(24px, 7vw, 32px);
  }
}
</style>
