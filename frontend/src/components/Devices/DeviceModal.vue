<template>
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal-container">
      <div class="modal-header">
        <h3>{{ isEdit ? 'Chỉnh sửa thiết bị' : 'Thêm thiết bị mới' }}</h3>
        <button class="close-btn" @click="$emit('close')">
          <i class="bi bi-x-lg"></i>
        </button>
      </div>
      <form @submit.prevent="handleSubmit">
        <div class="modal-body">
          <!-- Tabs -->
          <div class="modal-tabs">
            <button 
              type="button"
              class="tab-btn" 
              :class="{ active: activeTab === 'basic' }"
              @click="activeTab = 'basic'"
            >
              <i class="bi bi-info-circle"></i> Thông tin cơ bản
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
              <i class="bi bi-wifi"></i> Mạng & Nguồn
            </button>
          </div>

          <!-- Tab Content: Basic Info -->
          <div v-if="activeTab === 'basic'" class="tab-content">
            <div class="form-grid">
              <div class="form-group" :class="{ 'has-error': validationErrors.name }">
                <label>Tên thiết bị <span class="required">*</span></label>
                <input v-model="form.name" type="text" required placeholder="Phòng khách - Cảm biến môi trường" :class="{ 'input-error': validationErrors.name }">
                <small v-if="validationErrors.name" class="error-text">{{ validationErrors.name }}</small>
              </div>
              <div class="form-group" :class="{ 'has-error': validationErrors.deviceCode }">
                <label>Mã thiết bị / Device Code <span class="required">*</span></label>
                <input 
                  v-model="form.deviceCode" 
                  type="text" 
                  required 
                  placeholder="SENSOR-01"
                  :disabled="isEdit"
                  :class="{ 'input-error': validationErrors.deviceCode }"
                >
                <small v-if="isEdit" class="field-hint">Không thể thay đổi mã thiết bị</small>
                <small v-if="validationErrors.deviceCode" class="error-text">{{ validationErrors.deviceCode }}</small>
                <small v-if="!isEdit" class="field-hint mqtt-topic-preview">
                  <i class="bi bi-broadcast-pin"></i>
                  Topic: iot-monitor/devices/{{ form.deviceCode || '{DEVICE_CODE}' }}/status
                </small>
              </div>
              <div class="form-group full-width mqtt-registration-card">
                <label>Phương thức đăng ký thiết bị</label>
                <div class="mqtt-registration-options">
                  <label :class="{ active: registrationMode === 'mqtt' }">
                    <input type="radio" value="mqtt" v-model="registrationMode">
                    <span><strong>Phát hiện qua EMQX/MQTT</strong><small>Khuyến nghị. Thiết bị status/telemetry sẽ tự đăng ký và cập nhật thành phần.</small></span>
                  </label>
                  <label :class="{ active: registrationMode === 'manual' }">
                    <input type="radio" value="manual" v-model="registrationMode">
                    <span><strong>Nhập cấu hình thủ công</strong><small>Chỉ dùng khi thiết bị không gửi metadata hoặc đang kiểm thử.</small></span>
                  </label>
                </div>
              </div>
              <div class="form-group">
                <label>Loại thiết bị</label>
                <select v-model="form.deviceType">
                  <option value="sensor_node">Node cảm biến (Sensor Node)</option>
                  <option value="sensor">Cảm biến (Sensor)</option>
                  <option value="actuator">Thiết bị điều khiển (Actuator)</option>
                  <option value="hybrid">Hybrid (Sensor + Actuator)</option>
                  <option value="gateway">Gateway</option>
                  <option value="camera">Camera</option>
                  <option value="utility">Đồng hồ đo (Utility)</option>
                  <option value="device">Thiết bị khác (Device)</option>
                </select>
              </div>
              <div class="form-group">
                <label>Vị trí chi tiết</label>
                <input v-model="form.location" type="text" placeholder="Ví dụ: Dãy cửa sổ hoặc góc phòng khách">
                <small class="field-hint">Có thể ghi vị trí cụ thể trong khu vực đã chọn</small>
              </div>
              <div class="form-group">
                <label>Nhóm khu vực</label>
                <select v-model="selectedGroupId" class="group-select">
                  <option value="">-- Không phân nhóm --</option>
                  <option v-for="group in availableGroups" :key="group.id" :value="String(group.id)">
                    {{ getGroupLabel(group) }}
                  </option>
                </select>
                <small class="field-hint">Thiết bị có thể thuộc một khu vực chính</small>
              </div>
              <div class="form-group full-width">
                <label>Mô tả</label>
                <textarea v-model="form.description" rows="3" placeholder="Cảm biến nhiệt độ, độ ẩm và ánh sáng"></textarea>
              </div>
              <div class="form-group full-width">
                <label>Hình ảnh thiết bị</label>
                <div class="image-input-wrapper">
                  <div class="image-input-row">
                    <input v-model="form.imageUrl" type="text" placeholder="Dán URL ảnh hoặc chọn ảnh từ máy">
                    <button
                      type="button"
                      class="btn btn-secondary btn-choose-image"
                      :disabled="imageUploading"
                      @click="triggerImagePick"
                    >
                      <i class="bi bi-upload"></i>
                      {{ imageUploading ? 'Đang tải...' : 'Chọn ảnh' }}
                    </button>
                    <input
                      ref="imageFileInput"
                      type="file"
                      accept="image/*"
                      class="hidden-file-input"
                      @change="handleImageFile"
                    >
                  </div>
                  <div v-if="form.imageUrl" class="image-preview">
                    <img :src="form.imageUrl" alt="Device preview">
                  </div>
                </div>
              </div>
              <div class="form-group">
                <label class="checkbox-label">
                  <input v-model="form.isActive" type="checkbox">
                  <span>Thiết bị đang hoạt động</span>
                </label>
              </div>
            </div>
          </div>

          <!-- Tab Content: Hardware -->
          <div v-if="activeTab === 'hardware'" class="tab-content">
            <div class="form-grid">
              <div class="form-group">
                <label>Phiên bản Firmware</label>
                <input v-model="form.firmwareVersion" type="text" placeholder="v2.1.0">
              </div>
              <div class="form-group">
                <label>Mức pin (%)</label>
                <input 
                  v-model.number="form.batteryLevel" 
                  type="number" 
                  min="0" 
                  max="100"
                  placeholder="85"
                >
              </div>
              <div class="form-group">
                <label>Trạng thái nguồn</label>
                <select v-model="form.powerStatus">
                  <option value="">-- Chọn --</option>
                  <option value="AC">Điện AC</option>
                  <option value="Battery">Pin</option>
                  <option value="Solar">Năng lượng mặt trời</option>
                  <option value="POE">Power over Ethernet</option>
                </select>
              </div>
            </div>

            <!-- Components Section -->
            <div class="components-section">
              <h4><i class="bi bi-cpu"></i> Thành phần phần cứng</h4>
              
              <!-- Actuators -->
              <div class="component-group">
                <div class="component-header">
                  <h5>Thiết bị chấp hành (Actuators)</h5>
                  <button type="button" class="btn-add" @click="addActuator">
                    <i class="bi bi-plus"></i> Thêm
                  </button>
                </div>
                <div v-for="(actuator, index) in form.components?.actuators || []" :key="index" class="component-item">
                  <div class="component-fields">
                    <input v-model="actuator.id" list="actuatorIds" placeholder="ID MQTT, ví dụ relay_1">
                    <datalist id="actuatorIds">
                      <option value="relay_1"></option><option value="relay_2"></option>
                      <option value="light_main"></option><option value="fan_main"></option>
                      <option value="pump_water"></option><option value="valve_main"></option>
                    </datalist>
                    <input v-model="actuator.name" placeholder="Tên hiển thị, ví dụ Đèn phòng khách">
                    <select v-model="actuator.type">
                      <option value="relay">Relay</option>
                      <option value="fan">Quạt</option>
                      <option value="light">Đèn</option>
                      <option value="pump">Máy bơm</option>
                      <option value="valve">Van</option>
                      <option value="motor">Động cơ</option>
                    </select>
                    <button type="button" class="btn-remove" @click="removeActuator(index)">
                      <i class="bi bi-trash"></i>
                    </button>
                  </div>
                </div>
                <div v-if="!form.components?.actuators?.length" class="empty-components">
                  Chưa có thiết bị chấp hành nào
                </div>
              </div>

              <!-- PWM Channels -->
              <div class="component-group">
                <div class="component-header">
                  <h5>Kênh PWM (Điều khiển tốc độ)</h5>
                  <button type="button" class="btn-add" @click="addPwmChannel">
                    <i class="bi bi-plus"></i> Thêm
                  </button>
                </div>
                <div v-for="(pwm, index) in form.components?.pwmChannels || []" :key="index" class="component-item">
                  <div class="component-fields">
                    <select v-model="pwm.id">
                      <option value="">-- Chọn ID --</option>
                      <option value="dimmer1">dimmer1</option>
                      <option value="dimmer2">dimmer2</option>
                      <option value="fan_speed">fan_speed</option>
                      <option value="led_strip">led_strip</option>
                      <option value="pump_speed">pump_speed</option>
                      <option value="motor_speed">motor_speed</option>
                      <option value="brightness">brightness</option>
                      <option value="contrast">contrast</option>
                    </select>
                    <select v-model="pwm.name">
                      <option value="">-- Chọn tên --</option>
                      <option value="Độ sáng đèn 1">Độ sáng đèn 1</option>
                      <option value="Độ sáng đèn 2">Độ sáng đèn 2</option>
                      <option value="Tốc độ quạt">Tốc độ quạt</option>
                      <option value="LED dải">LED dải</option>
                      <option value="Tốc độ bơm">Tốc độ bơm</option>
                      <option value="Tốc độ động cơ">Tốc độ động cơ</option>
                      <option value="Độ sáng">Độ sáng</option>
                      <option value="Độ tương phản">Độ tương phản</option>
                    </select>
                    <input v-model.number="pwm.minValue" placeholder="0" type="number">
                    <input v-model.number="pwm.maxValue" placeholder="100" type="number">
                    <select v-model="pwm.unit">
                      <option value="%">%</option>
                      <option value="RPM">RPM</option>
                      <option value="lux">Lux</option>
                    </select>
                    <button type="button" class="btn-remove" @click="removePwmChannel(index)">
                      <i class="bi bi-trash"></i>
                    </button>
                  </div>
                </div>
                <div v-if="!form.components?.pwmChannels?.length" class="empty-components">
                  Chưa có kênh PWM nào
                </div>
              </div>

              <!-- Sensors -->
              <div class="component-group">
                <div class="component-header">
                  <h5>Cảm biến (Sensors)</h5>
                  <button type="button" class="btn-add" @click="addSensor">
                    <i class="bi bi-plus"></i> Thêm
                  </button>
                </div>
                <div v-for="(sensor, index) in form.components?.sensors || []" :key="index" class="component-item">
                  <div class="component-fields">
                    <input v-model="sensor.id" list="sensorIds" placeholder="Key telemetry, ví dụ temperature">
                    <datalist id="sensorIds">
                      <option value="temperature"></option><option value="humidity"></option>
                      <option value="light"></option><option value="motion"></option>
                      <option value="smoke"></option><option value="gas"></option><option value="co2"></option>
                    </datalist>
                    <input v-model="sensor.name" placeholder="Tên hiển thị, ví dụ Nhiệt độ phòng">
                    <select v-model="sensor.type">
                      <option value="">-- Chọn loại --</option>
                      <option value="temperature">Nhiệt độ</option>
                      <option value="humidity">Độ ẩm</option>
                      <option value="pressure">Áp suất</option>
                      <option value="light">Ánh sáng</option>
                      <option value="motion">Chuyển động</option>
                      <option value="smoke">Khói</option>
                      <option value="gas">Khí gas</option>
                      <option value="voltage">Điện áp</option>
                      <option value="current">Dòng điện</option>
                      <option value="co2">CO2</option>
                      <option value="pm25">PM2.5</option>
                      <option value="soil_moisture">Độ ẩm đất</option>
                    </select>
                    <select v-model="sensor.unit">
                      <option value="">-- Chọn đơn vị --</option>
                      <option value="°C">°C (Nhiệt độ)</option>
                      <option value="°F">°F (Nhiệt độ)</option>
                      <option value="%">% (Độ ẩm)</option>
                      <option value="hPa">hPa (Áp suất)</option>
                      <option value="lux">lux (Ánh sáng)</option>
                      <option value="V">V (Volt)</option>
                      <option value="A">A (Ampe)</option>
                      <option value="W">W (Watt)</option>
                      <option value="ppm">ppm (Nồng độ)</option>
                      <option value="μg/m³">μg/m³ (Bụi)</option>
                    </select>
                    <button type="button" class="btn-remove" @click="removeSensor(index)">
                      <i class="bi bi-trash"></i>
                    </button>
                  </div>
                </div>
                <div v-if="!form.components?.sensors?.length" class="empty-components">
                  Chưa có cảm biến nào
                </div>
              </div>
            </div>
          </div>

          <!-- Tab Content: Network -->
          <div v-if="activeTab === 'network'" class="tab-content">
            <div class="form-grid">
              <div class="form-group">
                <label>Địa chỉ IP</label>
                <input v-model="form.ipAddress" type="text" placeholder="192.168.1.101">
              </div>
              <div class="form-group">
                <label>Địa chỉ MAC</label>
                <input v-model="form.macAddress" type="text" placeholder="AA:BB:CC:11:22:33">
              </div>
            </div>
            <div class="network-info">
              <div class="info-item">
                <i class="bi bi-wifi"></i>
                <div>
                  <strong>Trạng thái kết nối</strong>
                  <p>{{ form.isOnline ? 'Đang online' : 'Offline' }}</p>
                </div>
              </div>
              <div v-if="form.lastSeenAt" class="info-item">
                <i class="bi bi-clock"></i>
                <div>
                  <strong>Lần cuối online</strong>
                  <p>{{ formatDateTime(form.lastSeenAt) }}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" @click="$emit('close')">Hủy</button>
          <button type="submit" class="btn btn-primary" :disabled="saving">
            {{ saving ? 'Đang lưu...' : (isEdit ? 'Cập nhật' : 'Thêm thiết bị') }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script>
import { ref, computed, watch, onMounted } from 'vue';
import devicesStore from '../../stores/devices.js';
import { useApi } from '../../composables/useApi.js';
import { useToast } from '../../composables/useToast.js';

export default {
  name: 'DeviceModal',
  props: {
    device: {
      type: Object,
      default: null
    }
  },
  emits: ['save', 'close'],
  setup(props, { emit }) {
    const saving = ref(false);
    const activeTab = ref('basic');
    const validationErrors = ref({});
    const selectedGroupId = ref('');
    const registrationMode = ref('mqtt');
    const availableGroups = computed(() => devicesStore.groups.value);

    const { uploadFile } = useApi();
    const { success: toastSuccess, error: toastError } = useToast();
    const imageUploading = ref(false);
    const imageFileInput = ref(null);
    
    const defaultForm = {
      name: '',
      deviceCode: '',
      deviceType: 'sensor_node',
      location: '',
      description: '',
      imageUrl: '',
      isActive: true,
      isOnline: false,
      batteryLevel: null,
      powerStatus: '',
      firmwareVersion: '',
      ipAddress: '',
      macAddress: '',
      components: {
        actuators: [],
        pwmChannels: [],
        sensors: []
      }
    };
    
    const form = ref({ ...defaultForm });
    
    const isEdit = computed(() => !!props.device);
    
    function getGroupLabel(group) {
      const parent = availableGroups.value.find(item => item.id === group.parentId);
      return parent ? `${parent.name} / ${group.name}` : group.name;
    }

    onMounted(async () => {
      if (!availableGroups.value.length) {
        await devicesStore.fetchGroups().catch(() => {});
      }
    });

    watch(() => props.device, (newDevice) => {
      if (newDevice) {
        const rawComponents = newDevice.components || {};
        const sensorRows = Array.isArray(rawComponents.sensors)
          ? rawComponents.sensors
          : rawComponents.sensors && typeof rawComponents.sensors === 'object'
            ? Object.entries(rawComponents.sensors).map(([id, sensor]) => ({
                id,
                name: sensor.label || sensor.name || '',
                type: sensor.sensorType || sensor.type || '',
                unit: sensor.unit || ''
              }))
            : [];
        form.value = {
          ...defaultForm,
          ...newDevice,
          components: {
            actuators: Array.isArray(rawComponents.actuators) ? rawComponents.actuators : [],
            pwmChannels: Array.isArray(rawComponents.pwmChannels) ? rawComponents.pwmChannels : [],
            sensors: sensorRows
          }
        };
        selectedGroupId.value = newDevice.groups?.[0]?.id ? String(newDevice.groups[0].id) : '';
      } else {
        form.value = { ...defaultForm };
        registrationMode.value = 'mqtt';
        selectedGroupId.value = '';
        activeTab.value = 'basic';
      }
      // Clear validation errors when device changes
      validationErrors.value = {};
    }, { immediate: true });

    // Clear validation errors when user starts typing
    watch(() => form.value.name, () => {
      if (validationErrors.value.name) delete validationErrors.value.name;
    });

    watch(() => form.value.deviceCode, () => {
      if (validationErrors.value.deviceCode) delete validationErrors.value.deviceCode;
    });
    
    // Component management methods
    function addActuator() {
      if (!form.value.components) form.value.components = {};
      if (!form.value.components.actuators) form.value.components.actuators = [];
      form.value.components.actuators.push({
        id: '',
        name: '',
        type: 'relay'
      });
    }
    
    function removeActuator(index) {
      form.value.components.actuators.splice(index, 1);
    }
    
    function addPwmChannel() {
      if (!form.value.components) form.value.components = {};
      if (!form.value.components.pwmChannels) form.value.components.pwmChannels = [];
      form.value.components.pwmChannels.push({
        id: '',
        name: '',
        minValue: 0,
        maxValue: 100,
        unit: '%'
      });
    }
    
    function removePwmChannel(index) {
      form.value.components.pwmChannels.splice(index, 1);
    }
    
    function addSensor() {
      if (!form.value.components) form.value.components = {};
      if (!form.value.components.sensors) form.value.components.sensors = [];
      form.value.components.sensors.push({
        id: '',
        name: '',
        type: 'temperature',
        unit: '°C'
      });
    }
    
    function removeSensor(index) {
      form.value.components.sensors.splice(index, 1);
    }
    
    function formatDateTime(date) {
      if (!date) return 'N/A';
      return new Date(date).toLocaleString('vi-VN');
    }

    function triggerImagePick() {
      imageFileInput.value?.click();
    }

    async function handleImageFile(event) {
      const file = event.target.files?.[0];
      if (!file) return;
      imageUploading.value = true;
      try {
        const response = await uploadFile('/uploads/image', file);
        form.value.imageUrl = response.data.url;
        toastSuccess('Tải ảnh thiết bị lên thành công');
      } catch (err) {
        toastError('Tải ảnh thất bại: ' + err.message);
      } finally {
        imageUploading.value = false;
        event.target.value = '';
      }
    }
    
    function validateForm() {
      const errors = {};

      // Validate required fields
      if (!form.value.name?.trim()) {
        errors.name = 'Vui lòng nhập tên thiết bị';
      }

      if (!form.value.deviceCode?.trim()) {
        errors.deviceCode = 'Vui lòng nhập mã thiết bị';
      } else if (!/^[a-zA-Z0-9_-]+$/.test(form.value.deviceCode)) {
        errors.deviceCode = 'Mã thiết bị chỉ được chứa chữ cái, số, gạch ngang và gạch dưới';
      }

      // Validate components
      if (form.value.components?.actuators?.length > 0) {
        const actuatorErrors = [];
        const actuatorIds = form.value.components.actuators.map(actuator => actuator.id).filter(Boolean);
        if (new Set(actuatorIds).size !== actuatorIds.length) {
          errors.actuators = [{ id: 'ID chấp hành phải duy nhất trong thiết bị' }];
        }
        form.value.components.actuators.forEach((actuator, index) => {
          const itemErrors = {};
          if (!actuator.id) itemErrors.id = `Thiết bị chấp hành #${index + 1}: Vui lòng chọn ID`;
          if (!actuator.name) itemErrors.name = `Thiết bị chấp hành #${index + 1}: Vui lòng chọn tên`;
          if (Object.keys(itemErrors).length > 0) actuatorErrors.push(itemErrors);
        });
        if (actuatorErrors.length > 0) errors.actuators = actuatorErrors;
      }

      if (form.value.components?.sensors?.length > 0) {
        const sensorErrors = [];
        const sensorIds = form.value.components.sensors.map(sensor => sensor.id).filter(Boolean);
        if (new Set(sensorIds).size !== sensorIds.length) {
          errors.sensors = [{ id: 'ID cảm biến phải duy nhất trong thiết bị' }];
        }
        form.value.components.sensors.forEach((sensor, index) => {
          const itemErrors = {};
          if (!sensor.id) itemErrors.id = `Cảm biến #${index + 1}: Vui lòng chọn ID`;
          if (!sensor.name) itemErrors.name = `Cảm biến #${index + 1}: Vui lòng chọn tên`;
          if (!sensor.type) itemErrors.type = `Cảm biến #${index + 1}: Vui lòng chọn loại`;
          if (!sensor.unit) itemErrors.unit = `Cảm biến #${index + 1}: Vui lòng chọn đơn vị`;
          if (Object.keys(itemErrors).length > 0) sensorErrors.push(itemErrors);
        });
        if (sensorErrors.length > 0) errors.sensors = sensorErrors;
      }

      if (form.value.components?.pwmChannels?.length > 0) {
        const pwmErrors = [];
        form.value.components.pwmChannels.forEach((pwm, index) => {
          const itemErrors = {};
          if (!pwm.id) itemErrors.id = `Kênh PWM #${index + 1}: Vui lòng chọn ID`;
          if (!pwm.name) itemErrors.name = `Kênh PWM #${index + 1}: Vui lòng chọn tên`;
          if (Object.keys(itemErrors).length > 0) pwmErrors.push(itemErrors);
        });
        if (pwmErrors.length > 0) errors.pwmChannels = pwmErrors;
      }

      return errors;
    }

    function handleSubmit() {
      // Clear previous errors
      validationErrors.value = {};

      // Validate form
      const errors = validateForm();
      if (Object.keys(errors).length > 0) {
        validationErrors.value = errors;

        // Show first error message
        const firstError = Object.values(errors)[0];
        if (typeof firstError === 'string') {
          alert(firstError);
        } else if (Array.isArray(firstError) && firstError.length > 0) {
          const componentError = firstError[0];
          const firstComponentError = Object.values(componentError)[0];
          alert(firstComponentError);
        }

        // Switch to appropriate tab based on error
        if (errors.name || errors.deviceCode) {
          activeTab.value = 'basic';
        } else if (errors.actuators || errors.sensors || errors.pwmChannels) {
          activeTab.value = 'hardware';
        }
        return;
      }

      // Clean up and normalize components for the MQTT pipeline
      const payload = { ...form.value, registrationMode: registrationMode.value, groupIds: selectedGroupId.value ? [Number(selectedGroupId.value)] : [] };
      if (payload.components) {
        if (!payload.components.actuators?.length) delete payload.components.actuators;
        if (!payload.components.pwmChannels?.length) delete payload.components.pwmChannels;

        if (payload.components.sensors?.length) {
          payload.components.sensors = Object.fromEntries(payload.components.sensors.map(sensor => [sensor.id, {
            sensorType: sensor.type,
            label: sensor.name,
            unit: sensor.unit || null
          }]));
        } else {
          delete payload.components.sensors;
        }

        if (Object.keys(payload.components).length === 0) payload.components = null;
      }
      // Remove fields that shouldn't be sent during update
      if (isEdit.value) {
        delete payload.deviceCode; // Can't change device code on edit
        delete payload.id;
        delete payload.isOnline;
        delete payload.lastStatus;
        delete payload.lastSeenAt;
        delete payload.createdAt;
        delete payload.updatedAt;
      }
      emit('save', payload);
    }
    
    return {
      form,
      isEdit,
      saving,
      activeTab,
      validationErrors,
      availableGroups,
      selectedGroupId,
      registrationMode,
      getGroupLabel,
      addActuator,
      removeActuator,
      addPwmChannel,
      removePwmChannel,
      addSensor,
      removeSensor,
      formatDateTime,
      imageUploading,
      imageFileInput,
      triggerImagePick,
      handleImageFile,
      handleSubmit
    };
  }
};
</script>

<style scoped>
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
  max-width: 800px;
  height: 90vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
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

/* Tabs */
.modal-tabs {
  display: flex;
  gap: 8px;
  padding: 16px 24px 0;
  border-bottom: 1px solid var(--border-color);
  background: var(--bg-secondary);
}

.tab-btn {
  padding: 10px 16px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  border-radius: 8px 8px 0 0;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s;
}

.tab-btn:hover {
  color: var(--text-primary);
  background: rgba(0,0,0,0.03);
}

.tab-btn.active {
  color: var(--primary-color);
  background: white;
  border-bottom: 2px solid var(--primary-color);
}

.tab-content {
  padding: 20px 24px;
}

.modal-body {
  padding: 0;
  overflow-y: auto;
  flex: 1;
  min-height: 0;
  max-height: calc(90vh - 170px);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 16px 24px;
  border-top: 1px solid var(--border-color);
  background: var(--bg-secondary);
}

form {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-group.full-width {
  grid-column: 1 / -1;
}

.form-group label {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
}

.required {
  color: var(--danger-color);
}

.field-hint {
  font-size: 11px;
  color: var(--text-secondary);
  font-style: italic;
}

.mqtt-topic-preview {
  word-break: break-all;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--bg-secondary);
  color: var(--primary-color);
  font-family: monospace;
  font-style: normal;
}

.mqtt-registration-card {
  width: 100%;
  box-sizing: border-box;
  padding: 16px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background: #f8fafc;
}

.mqtt-registration-card > label {
  margin-bottom: 10px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.mqtt-registration-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.mqtt-registration-options label {
  min-height: 112px;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr);
  align-items: start;
  gap: 12px;
  padding: 18px 16px;
  border: 1.5px solid var(--border-color);
  border-radius: 8px;
  background: white;
  cursor: pointer;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.mqtt-registration-options label.active {
  border-color: var(--primary-color);
  background: #f7fdff;
  box-shadow: 0 0 0 1px var(--primary-color);
}

.mqtt-registration-options input {
  width: 18px;
  height: 18px;
  margin: 2px 0 0;
  accent-color: var(--primary-color);
}

.mqtt-registration-options span {
  display: block;
  min-width: 0;
}

.mqtt-registration-options strong {
  display: block;
  color: var(--text-primary);
  font-size: 14px;
  line-height: 1.35;
}

.mqtt-registration-options small {
  display: block;
  margin-top: 6px;
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 1.45;
}

.error-text {
  font-size: 11px;
  color: var(--danger-color);
  font-weight: 500;
}

.form-group.has-error label {
  color: var(--danger-color);
}

.input-error {
  border-color: var(--danger-color) !important;
  background-color: var(--danger-light, #fff5f5);
}

.input-error:focus {
  box-shadow: 0 0 0 3px rgba(220, 53, 69, 0.1) !important;
}

.form-group input,
.form-group select,
.form-group textarea {
  padding: 10px 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  font-size: 14px;
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
}

.form-group input:focus,
.form-group select:focus,
.form-group textarea:focus {
  outline: none;
  border-color: var(--primary-color);
  box-shadow: 0 0 0 3px rgba(0, 124, 154, 0.1);
}

.form-group input:disabled {
  background: var(--bg-secondary);
  cursor: not-allowed;
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.checkbox-label input[type="checkbox"] {
  width: 18px;
  height: 18px;
  cursor: pointer;
}

/* Image input */
.image-input-wrapper {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.image-input-row {
  display: flex;
  gap: 8px;
  align-items: center;
}

.image-input-row input[type="text"] {
  flex: 1;
}

.btn-choose-image {
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.hidden-file-input {
  display: none;
}

.image-preview {
  width: 100%;
  max-height: 200px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--border-color);
}

.image-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* Components Section */
.components-section {
  margin-top: 24px;
  padding: 20px;
  background: var(--bg-secondary);
  border-radius: 12px;
}

.components-section h4 {
  margin: 0 0 16px;
  font-size: 15px;
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-primary);
}

.component-group {
  margin-bottom: 20px;
}

.component-group:last-child {
  margin-bottom: 0;
}

.component-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.component-header h5 {
  margin: 0;
  font-size: 13px;
  color: var(--text-secondary);
  font-weight: 500;
}

.btn-add {
  padding: 6px 12px;
  border: none;
  background: var(--primary-color);
  color: white;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 4px;
  transition: all 0.2s;
}

.btn-add:hover {
  background: var(--primary-dark);
}

.component-item {
  margin-bottom: 8px;
}

.component-fields {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.component-fields input,
.component-fields select {
  flex: 1;
  min-width: 100px;
  max-width: 200px;
  padding: 8px 10px;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  font-size: 13px;
  box-sizing: border-box;
}

.btn-remove {
  width: 32px;
  height: 32px;
  border: none;
  background: transparent;
  color: var(--danger-color);
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.btn-remove:hover {
  background: var(--danger-light);
}

.empty-components {
  padding: 20px;
  text-align: center;
  color: var(--text-secondary);
  font-size: 13px;
  font-style: italic;
  background: white;
  border-radius: 8px;
  border: 1px dashed var(--border-color);
}

/* Network Info */
.network-info {
  margin-top: 20px;
  padding: 16px;
  background: var(--bg-secondary);
  border-radius: 8px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: white;
  border-radius: 8px;
  margin-bottom: 8px;
}

.info-item:last-child {
  margin-bottom: 0;
}

.info-item i {
  font-size: 20px;
  color: var(--primary-color);
}

.info-item strong {
  display: block;
  font-size: 13px;
  color: var(--text-primary);
}

.info-item p {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

/* Buttons */
.btn {
  padding: 10px 20px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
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
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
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
    padding: 12px;
  }
  
  .tab-btn {
    flex: 1;
    justify-content: center;
    border-radius: 6px;
  }
  
  .tab-btn.active {
    border-bottom: none;
    background: var(--primary-light);
  }
  
  .form-grid {
    grid-template-columns: 1fr;
  }
  
  .component-fields {
    grid-template-columns: 1fr;
  }
  
  .btn-remove {
    width: 100%;
  }
}

.device-row.inactive:hover {
  opacity: 1;
}

/* Responsive adjustments */
@media (max-width: 768px) {
  .mqtt-registration-options {
    grid-template-columns: 1fr;
  }

  .mqtt-registration-options label {
    min-height: 96px;
  }

  .form-grid {
    grid-template-columns: 1fr;
  }
  
  .component-fields {
    grid-template-columns: 1fr 1fr auto;
  }
}

@media (max-width: 600px) {
  .component-fields {
    grid-template-columns: 1fr auto;
  }
  
  .modal-container {
    max-width: 100%;
    border-radius: 0;
  }
}
</style>
