<template>
  <Layout>
    <div class="rules-page">
      <!-- Modern Header -->
      <div class="page-header">
        <div class="header-content">
          <div class="header-icon">
            <i class="bi bi-diagram-3"></i>
          </div>
          <div class="header-text">
            <div class="section-label">TỰ ĐỘNG HÓA</div>
            <h1 class="page-title">Luật tự động hóa</h1>
            <p class="page-description">
              Cấu hình luật tự động điều khiển thiết bị dựa trên điều kiện.
              Thiết lập các kịch bản phản hồi tự động cho sự kiện trong hệ thống IoT.
            </p>
          </div>
        </div>
        <div class="header-actions" v-if="isAdmin">
          <button class="btn btn-primary" @click="showAddModal = true">
            <i class="bi bi-plus-lg"></i> Thêm luật
          </button>
        </div>
      </div>

      <!-- Rules List -->
      <div class="rules-container">
        <div v-if="loading" class="loading-state">
          <i class="bi bi-arrow-repeat spin"></i>
          <span>Đang tải...</span>
        </div>
        
        <div v-else-if="rules.length === 0" class="empty-state">
          <i class="bi bi-diagram-2"></i>
          <div>Chưa có luật tự động hóa nào</div>
          <button v-if="isAdmin" class="btn btn-primary" @click="showAddModal = true">
            Tạo luật đầu tiên
          </button>
        </div>

        <div v-else class="rules-grid">
          <div 
            v-for="rule in rules" 
            :key="rule.id" 
            class="rule-card"
            :class="{ 'rule-inactive': !rule.isActive }"
          >
            <div class="rule-header">
              <div class="rule-status" :class="{ active: rule.isActive }">
                <i class="bi bi-circle-fill"></i>
              </div>
              <h3 class="rule-name">{{ rule.name }}</h3>
              <div class="rule-actions">
                <button class="btn-icon" @click="toggleRuleStatus(rule)" :title="rule.isActive ? 'Tạm dừng' : 'Kích hoạt'">
                  <i :class="rule.isActive ? 'bi bi-pause-circle' : 'bi bi-play-circle'"></i>
                </button>
                <button class="btn-icon" @click="editRule(rule)" title="Sửa">
                  <i class="bi bi-pencil"></i>
                </button>
                <button class="btn-icon danger" @click="confirmDelete(rule)" title="Xóa">
                  <i class="bi bi-trash"></i>
                </button>
              </div>
            </div>
            
            <p class="rule-description">{{ rule.description || 'Không có mô tả' }}</p>
            
            <div class="rule-flow">
              <div class="rule-node trigger">
                <div class="node-icon">
                  <i class="bi bi-bell"></i>
                </div>
                <div class="node-content">
                  <span class="node-label">Khi</span>
                  <span class="node-device">{{ rule.triggerDevice?.name || 'Thiết bị #' + rule.triggerDeviceId }}</span>
                  <span class="node-condition">
                    {{ formatDataType(rule.triggerDataType) }} {{ formatCondition(rule.conditionOp) }} {{ rule.threshold }}
                  </span>
                </div>
              </div>
              
              <div class="flow-arrow">
                <i class="bi bi-arrow-down"></i>
              </div>
              
              <div class="rule-node action">
                <div class="node-icon">
                  <i class="bi bi-lightning-charge"></i>
                </div>
                <div class="node-content">
                  <span class="node-label">Thì</span>
                  <span class="node-device">{{ rule.actionDevice?.name || 'Thiết bị #' + rule.actionDeviceId }}</span>
                  <span class="node-action">{{ formatActionPayload(rule.actionPayload) }}</span>
                </div>
              </div>
            </div>

            <div class="rule-stats" v-if="rule.executionCount > 0">
              <span><i class="bi bi-check-circle"></i> Đã chạy {{ rule.executionCount }} lần</span>
              <span v-if="rule.lastExecutedAt"><i class="bi bi-clock"></i> Lần cuối: {{ formatTime(rule.lastExecutedAt) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Add/Edit Rule Modal -->
    <div v-if="showAddModal || editingRule" class="modal-overlay" @click.self="closeModal">
      <div class="modal-container">
        <div class="modal-header">
          <h3>{{ editingRule ? 'Chỉnh sửa luật' : 'Thêm luật mới' }}</h3>
          <button class="close-btn" @click="closeModal">
            <i class="bi bi-x-lg"></i>
          </button>
        </div>
        <form @submit.prevent="saveRule">
          <div class="modal-body">
            <div class="form-group">
              <label>Tên luật <span class="required">*</span></label>
              <input v-model="form.name" type="text" required placeholder="VD: Tự động bật quạt khi nhiệt độ cao">
            </div>
            
            <div class="form-group">
              <label>Mô tả</label>
              <textarea v-model="form.description" rows="2" placeholder="Mô tả chi tiết về luật này..."></textarea>
            </div>

            <div class="form-section">
              <h4><i class="bi bi-bell"></i> Điều kiện kích hoạt (WHEN)</h4>
              <p class="form-help">
                Luật được kiểm tra mỗi khi cảm biến gửi dữ liệu và chỉ kích hoạt một lần khi điều kiện chuyển từ sai sang đúng.
                Ví dụ: cảm biến khói vượt ngưỡng → bật còi; cảm biến chuyển động → bật đèn. Muốn điều khiển theo giờ cố định, hãy tạo lịch tại trang Lịch trình.
              </p>
              
              <div class="form-row">
                <div class="form-group">
                  <label>Thiết bị cảm biến kích hoạt</label>
                  <select v-model="form.triggerDeviceId" required @change="handleTriggerDeviceChange()">
                    <option value="">-- Chọn thiết bị có cảm biến --</option>
                    <option v-for="device in sensorDevices" :key="device.id" :value="device.id">
                      {{ device.name }} ({{ device.deviceCode }})
                    </option>
                  </select>
                </div>
                
                <div class="form-group">
                  <label>Cảm biến</label>
                  <select v-model="form.triggerDataType" required :disabled="!form.triggerDeviceId || loadingTriggerSensors">
                    <option value="">{{ loadingTriggerSensors ? 'Đang tải cảm biến...' : '-- Chọn cảm biến --' }}</option>
                    <option v-for="sensor in triggerSensorOptions" :key="sensor.value" :value="sensor.value">
                      {{ sensor.label }}
                    </option>
                  </select>
                  <small v-if="triggerSensorError" class="field-error">{{ triggerSensorError }}</small>
                  <small v-else-if="form.triggerDeviceId && !loadingTriggerSensors && !triggerSensorOptions.length" class="field-help">
                    Thiết bị này chưa có dữ liệu cảm biến để làm điều kiện kích hoạt.
                  </small>
                </div>
              </div>
              
              <div class="form-row">
                <div class="form-group">
                  <label>Điều kiện</label>
                  <select v-model="form.conditionOp" required>
                    <option value=">">Lớn hơn (>)</option>
                    <option value="<">Nhỏ hơn (<)</option>
                    <option value="==">Bằng (=)</option>
                    <option value=">=">Lớn hơn hoặc bằng (≥)</option>
                    <option value="<=">Nhỏ hơn hoặc bằng (≤)</option>
                  </select>
                </div>
                
                <div class="form-group">
                  <label>Ngưỡng giá trị</label>
                  <input v-model.number="form.threshold" type="number" step="0.01" required placeholder="VD: 30">
                </div>
              </div>
            </div>

            <div class="form-section">
              <h4><i class="bi bi-lightning-charge"></i> Hành động (THEN)</h4>
              
              <div class="form-group">
                <label>Thiết bị chấp hành nhận lệnh</label>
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
                <span>Kích hoạt luật ngay lập tức</span>
              </label>
            </div>

            <div class="form-group checkbox-group">
              <label class="checkbox-label">
                <input v-model="form.isOneTime" type="checkbox">
                <span>Chỉ chạy một lần (One-time rule)</span>
              </label>
            </div>
          </div>
          
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="closeModal">Hủy</button>
            <button type="submit" class="btn btn-primary" :disabled="saving">
              {{ saving ? 'Đang lưu...' : (editingRule ? 'Cập nhật' : 'Thêm luật') }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Delete Confirmation -->
    <ConfirmModal
      v-if="deletingRule"
      title="Xác nhận xóa"
      :message="`Bạn có chắc muốn xóa luật '${deletingRule.name}'?`"
      @confirm="deleteRule"
      @cancel="deletingRule = null"
    />
  </Layout>
</template>

<script>
import { ref, computed, onMounted } from 'vue';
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
  name: 'RulesView',
  components: {
    Layout,
    ConfirmModal
  },
  setup() {
    const { get, post, put, del } = useApi();
    const { success, error } = useToast();
    
    const rules = ref([]);
    const devices = ref([]);
    const triggerSensorTypes = ref([]);
    const loadingTriggerSensors = ref(false);
    const triggerSensorError = ref('');
    let sensorLoadSequence = 0;
    const loading = ref(false);
    const saving = ref(false);
    const showAddModal = ref(false);
    const editingRule = ref(null);
    const deletingRule = ref(null);
    
    const isAdmin = computed(() => authStore.isAdmin.value);
    
    const actuatorDevices = computed(() => {
      return devices.value.filter(isActuatorDevice);
    });

    const sensorDevices = computed(() => devices.value.filter((device) =>
      device.deviceType === 'sensor_node' ||
      device.deviceType === 'hybrid' ||
      Object.keys(device.components?.sensors || {}).length > 0
    ));

    const selectedTriggerDevice = computed(() =>
      sensorDevices.value.find((device) => String(device.id) === String(form.value.triggerDeviceId))
    );

    const sensorLabels = {
      temperature: 'Nhiệt độ',
      humidity: 'Độ ẩm',
      pressure: 'Áp suất',
      light: 'Ánh sáng',
      smoke: 'Khói',
      gas: 'Khí gas',
      co: 'CO',
      co2: 'CO₂',
      voltage: 'Điện áp',
      current: 'Dòng điện',
      power: 'Công suất',
      motion: 'Chuyển động',
      soil_moisture: 'Độ ẩm đất',
      uv_index: 'Chỉ số UV',
      water_level: 'Mực nước'
    };

    const triggerSensorOptions = computed(() => {
      const metadataSensors = Object.keys(selectedTriggerDevice.value?.components?.sensors || {})
        .map((type) => type === 'lux' ? 'light' : type);
      const types = new Set([...metadataSensors, ...triggerSensorTypes.value]);
      if (form.value.triggerDataType) types.add(form.value.triggerDataType);
      return [...types].map((type) => ({
        value: type,
        label: sensorLabels[type] || type
      }));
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
    
    const defaultForm = {
      name: '',
      description: '',
      triggerDeviceId: '',
      triggerDataType: '',
      conditionOp: '>',
      threshold: '',
      actionDeviceId: '',
      actionPayload: {
        action: '',
        payload: {}
      },
      isActive: true,
      isOneTime: false
    };
    
    const form = ref({
      ...defaultForm,
      actionPayload: { action: "", payload: {} }
    });
    
    async function fetchRules() {
      loading.value = true;
      try {
        const response = await get('/rules');
        if (response.success) {
          rules.value = response.data || [];
        }
      } catch (err) {
        error('Không thể tải danh sách luật');
      } finally {
        loading.value = false;
      }
    }

    async function handleTriggerDeviceChange(preserveSelection = false) {
      const sequence = ++sensorLoadSequence;
      triggerSensorTypes.value = [];
      triggerSensorError.value = '';
      if (!preserveSelection) form.value.triggerDataType = '';
      if (!form.value.triggerDeviceId) {
        loadingTriggerSensors.value = false;
        return;
      }

      loadingTriggerSensors.value = true;
      try {
        const response = await get(`/sensor-data?deviceId=${encodeURIComponent(form.value.triggerDeviceId)}&hours=168&points=300`);
        if (sequence !== sensorLoadSequence) return;
        if (!response.success) {
          throw new Error(response.message || 'Không thể tải dữ liệu cảm biến của thiết bị');
        }
        const data = response.data || [];
        triggerSensorTypes.value = [...new Set(data.map((record) => record.dataType).filter(Boolean))];
      } catch (requestError) {
        if (sequence === sensorLoadSequence) {
          triggerSensorError.value = requestError.message || 'Không thể tải danh sách cảm biến của thiết bị';
        }
      } finally {
        if (sequence === sensorLoadSequence) loadingTriggerSensors.value = false;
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
    
    function editRule(rule) {
      editingRule.value = rule;
      form.value = {
        name: rule.name,
        description: rule.description || '',
        triggerDeviceId: rule.triggerDeviceId,
        triggerDataType: rule.triggerDataType,
        conditionOp: rule.conditionOp,
        threshold: rule.threshold,
        actionDeviceId: rule.actionDeviceId,
        actionPayload: normalizeActionPayload(rule.actionPayload),
        isActive: rule.isActive,
        isOneTime: rule.isOneTime || false
      };
      showAddModal.value = false;
      handleTriggerDeviceChange(true);
    }
    
    function closeModal() {
      showAddModal.value = false;
      editingRule.value = null;
      form.value = {
        ...defaultForm,
        actionPayload: { action: "", payload: {} }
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
    
    async function saveRule() {
      saving.value = true;
      try {
        const payload = { ...form.value };
        
        if (editingRule.value) {
          const response = await put(`/rules/${editingRule.value.id}`, payload);
          if (!response.success) throw new Error(response.message || 'Không thể cập nhật luật');
          success('Đã cập nhật luật thành công');
        } else {
          const response = await post('/rules', payload);
          if (!response.success) throw new Error(response.message || 'Không thể tạo luật');
          success('Đã thêm luật mới thành công');
        }
        
        closeModal();
        await fetchRules();
      } catch (err) {
        error(err.message || 'Không thể lưu luật');
      } finally {
        saving.value = false;
      }
    }
    
    async function toggleRuleStatus(rule) {
      try {
        await put(`/rules/${rule.id}`, { isActive: !rule.isActive });
        rule.isActive = !rule.isActive;
        success(rule.isActive ? 'Đã kích hoạt luật' : 'Đã tạm dừng luật');
      } catch (err) {
        error('Không thể thay đổi trạng thái luật');
      }
    }
    
    function confirmDelete(rule) {
      deletingRule.value = rule;
    }
    
    async function deleteRule() {
      if (!deletingRule.value) return;
      
      try {
        await del(`/rules/${deletingRule.value.id}`);
        success('Đã xóa luật thành công');
        deletingRule.value = null;
        await fetchRules();
      } catch (err) {
        error('Không thể xóa luật');
      }
    }
    
    function formatDataType(type) {
      const types = {
        temperature: 'Nhiệt độ',
        humidity: 'Độ ẩm',
        pressure: 'Áp suất',
        light: 'Ánh sáng',
        smoke: 'Khói',
        gas: 'Khí gas',
        voltage: 'Điện áp',
        current: 'Dòng điện'
      };
      return types[type] || type;
    }
    
    function formatCondition(op) {
      const conditions = {
        '>': '>',
        '<': '<',
        '==': '=',
        '>=': '≥',
        '<=': '≤'
      };
      return conditions[op] || op;
    }
    
    function formatActionPayload(payload) {
      if (!payload || !payload.action) return 'Không xác định';
      const commandPayload = payload.payload || payload;
      const actions = {
        turn_on: 'Bật thiết bị',
        turn_off: 'Tắt thiết bị',
        set_value: `Đặt giá trị ${payload.value || ''}`,
        toggle: 'Chuyển đổi trạng thái',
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
    
    function formatTime(date) {
      if (!date) return 'N/A';
      return new Date(date).toLocaleString('vi-VN');
    }
    
    onMounted(async () => {
      await Promise.all([fetchRules(), fetchDevices(), fetchCommandTemplates()]);
    });
    
    return {
      rules,
      devices,
      actuatorDevices,
      selectedActionDevice,
      actionOptions,
      needsChannel,
      actionChannels,
      loading,
      saving,
      showAddModal,
      editingRule,
      deletingRule,
      form,
      isAdmin,
      sensorDevices,
      triggerSensorOptions,
      loadingTriggerSensors,
      triggerSensorError,
      handleTriggerDeviceChange,
      editRule,
      closeModal,
      handleActionDeviceChange,
      handleActionChange,
      commandTemplates,
      selectedTemplateId,
      filteredTemplates,
      applyCommandTemplate,
      saveRule,
      toggleRuleStatus,
      confirmDelete,
      deleteRule,
      formatDataType,
      formatCondition,
      formatActionPayload,
      formatTime
    };
  }
};
</script>

<style scoped>
.rules-page {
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

.rules-container {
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

.rules-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 420px), 1fr));
  gap: 20px;
}

.rule-card {
  min-width: 0;
  background: white;
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
  border-left: 4px solid var(--success-color);
  transition: all 0.2s;
}

.rule-card:hover {
  box-shadow: 0 4px 12px rgba(0,0,0,0.1);
}

.rule-card.rule-inactive {
  border-left-color: var(--text-secondary);
  opacity: 0.7;
}

.rule-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.rule-status {
  color: var(--text-secondary);
  font-size: 12px;
}

.rule-status.active {
  color: var(--success-color);
}

.rule-name {
  flex: 1;
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.rule-actions {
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

.rule-description {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 16px;
}

.rule-flow {
  background: var(--bg-secondary);
  border-radius: 8px;
  padding: 16px;
}

.rule-node {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: white;
  border-radius: 8px;
}

.node-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
}

.rule-node.trigger .node-icon {
  background: var(--info-light);
  color: var(--info-color);
}

.rule-node.action .node-icon {
  background: var(--warning-light);
  color: var(--warning-color);
}

.node-content {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.node-label {
  font-size: 11px;
  color: var(--text-secondary);
  text-transform: uppercase;
}

.node-device {
  font-weight: 600;
  color: var(--text-primary);
}

.node-condition,
.node-action {
  font-size: 13px;
  color: var(--text-secondary);
}

.flow-arrow {
  text-align: center;
  padding: 8px;
  color: var(--text-secondary);
}

.rule-stats {
  display: flex;
  gap: 16px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--border-color);
  font-size: 12px;
  color: var(--text-secondary);
}

.rule-stats span {
  display: flex;
  align-items: center;
  gap: 4px;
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

.form-help {
  margin: -6px 0 16px;
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 1.5;
}

.field-help,
.field-error {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.4;
}

.field-help {
  color: var(--text-secondary);
}

.field-error {
  color: var(--danger-color);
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

  .rules-grid {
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

  .rule-header,
  .rule-stats {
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
