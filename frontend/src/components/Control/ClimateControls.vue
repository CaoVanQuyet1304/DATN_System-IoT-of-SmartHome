<template>
  <div class="climate-controls">
    <div class="control-section">
      <h5 class="section-label">{{ profile.title }}</h5>

      <button
        v-if="device.actuators?.length"
        class="power-button"
        :class="{ active: isOn }"
        @click="$emit('toggle', device, device.actuators[0])"
      >
        <i class="bi bi-power"></i>
        <span>{{ isOn ? 'Đang bật' : 'Đã tắt' }}</span>
      </button>

      <div class="setpoint-control">
        <div class="setpoint-heading">
          <label>{{ profile.setpointLabel }}</label>
          <strong>{{ setpoint }}{{ profile.unit }}</strong>
        </div>
        <input
          v-model.number="setpoint"
          type="range"
          :min="profile.min"
          :max="profile.max"
          :step="profile.step"
          @change="updateSetpoint"
        >
        <div class="range-labels">
          <span>{{ profile.min }}{{ profile.unit }}</span>
          <span>{{ profile.max }}{{ profile.unit }}</span>
        </div>
      </div>
    </div>

    <div v-if="control.features?.modes !== false" class="control-section">
      <h5 class="section-label">Chế độ hoạt động</h5>
      <div class="mode-buttons">
        <button
          v-for="mode in profile.modes"
          :key="mode.value"
          class="mode-button"
          :class="{ active: selectedMode === mode.value }"
          @click="selectMode(mode.value)"
        >
          <i :class="mode.icon"></i>
          <span>{{ mode.label }}</span>
        </button>
      </div>
    </div>

    <div v-if="profile.hasFanSpeed && control.features?.fanSpeed !== false" class="control-section">
      <h5 class="section-label">Tốc độ quạt</h5>
      <div class="fan-speed-buttons">
        <button
          v-for="speed in fanSpeeds"
          :key="speed.value"
          class="mode-button"
          :class="{ active: selectedFanSpeed === speed.value }"
          @click="selectFanSpeed(speed.value)"
        >
          <span>{{ speed.label }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import { computed, ref } from 'vue';

const CLIMATE_PROFILES = {
  air_conditioner: {
    title: 'Điều khiển điều hòa',
    setpointLabel: 'Nhiệt độ cài đặt',
    unit: '°C',
    min: 16,
    max: 30,
    step: 1,
    initialSetpoint: 24,
    hasFanSpeed: true,
    modes: [
      { value: 'auto', label: 'Tự động', icon: 'bi bi-magic' },
      { value: 'cool', label: 'Làm lạnh', icon: 'bi bi-snow' },
      { value: 'dry', label: 'Hút ẩm', icon: 'bi bi-droplet' },
      { value: 'fan', label: 'Quạt', icon: 'bi bi-fan' },
      { value: 'heat', label: 'Sưởi', icon: 'bi bi-sun' }
    ]
  },
  thermostat: {
    title: 'Điều khiển bộ điều nhiệt',
    setpointLabel: 'Nhiệt độ mục tiêu',
    unit: '°C',
    min: 5,
    max: 35,
    step: 0.5,
    initialSetpoint: 22,
    hasFanSpeed: false,
    modes: [
      { value: 'auto', label: 'Tự động', icon: 'bi bi-magic' },
      { value: 'heat', label: 'Sưởi', icon: 'bi bi-sun' },
      { value: 'cool', label: 'Làm mát', icon: 'bi bi-snow' }
    ]
  },
  water_heater: {
    title: 'Điều khiển bình nước nóng',
    setpointLabel: 'Nhiệt độ nước',
    unit: '°C',
    min: 30,
    max: 80,
    step: 1,
    initialSetpoint: 55,
    hasFanSpeed: false,
    modes: [
      { value: 'eco', label: 'Tiết kiệm', icon: 'bi bi-leaf' },
      { value: 'normal', label: 'Thông thường', icon: 'bi bi-droplet' },
      { value: 'boost', label: 'Làm nóng nhanh', icon: 'bi bi-lightning' }
    ]
  },
  dehumidifier: {
    title: 'Điều khiển máy hút ẩm',
    setpointLabel: 'Độ ẩm mục tiêu',
    unit: '%',
    min: 30,
    max: 80,
    step: 1,
    initialSetpoint: 50,
    hasFanSpeed: false,
    modes: [
      { value: 'auto', label: 'Tự động', icon: 'bi bi-magic' },
      { value: 'sleep', label: 'Ngủ', icon: 'bi bi-moon' },
      { value: 'laundry', label: 'Sấy quần áo', icon: 'bi bi-wind' }
    ]
  }
};

export default {
  name: 'ClimateControls',
  props: {
    device: {
      type: Object,
      required: true
    },
    control: {
      type: Object,
      required: true
    }
  },
  emits: ['toggle', 'temperature', 'humidity', 'mode', 'fan-speed'],
  setup(props, { emit }) {
    const profile = computed(() => CLIMATE_PROFILES[props.control.type] || CLIMATE_PROFILES.thermostat);
    const setpoint = ref(profile.value.initialSetpoint);
    const selectedMode = ref(profile.value.modes[0].value);
    const selectedFanSpeed = ref(0);
    const isOn = computed(() => props.device.actuators?.some(actuator => actuator.state === 'ON'));
    const fanSpeeds = [
      { value: 0, label: 'Tự động' },
      { value: 1, label: 'Thấp' },
      { value: 2, label: 'Vừa' },
      { value: 3, label: 'Cao' }
    ];

    function updateSetpoint() {
      if (props.control.type === 'dehumidifier') {
        emit('humidity', props.device, setpoint.value);
        return;
      }

      emit('temperature', props.device, props.control.type, setpoint.value);
    }

    function selectMode(mode) {
      selectedMode.value = mode;
      emit('mode', props.device, mode);
    }

    function selectFanSpeed(speed) {
      selectedFanSpeed.value = speed;
      emit('fan-speed', props.device, speed);
    }

    return {
      profile,
      setpoint,
      selectedMode,
      selectedFanSpeed,
      isOn,
      fanSpeeds,
      updateSetpoint,
      selectMode,
      selectFanSpeed
    };
  }
};
</script>

<style scoped>
.climate-controls {
  display: flex;
  flex-direction: column;
  gap: 16px;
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
  margin: 0 0 12px;
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.5px;
  text-transform: uppercase;
}

.power-button,
.mode-button {
  border: 1px solid var(--border-color);
  border-radius: 10px;
  background: white;
  color: var(--text-secondary);
  cursor: pointer;
  font-weight: 600;
  transition: all 0.2s;
}

.power-button {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 14px;
  margin-bottom: 16px;
}

.power-button.active {
  border-color: #059669;
  background: #D1FAE5;
  color: #059669;
}

.power-button i {
  font-size: 20px;
}

.setpoint-control {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.setpoint-heading,
.range-labels {
  display: flex;
  justify-content: space-between;
}

.setpoint-heading {
  align-items: center;
  color: var(--text-secondary);
  font-size: 13px;
}

.setpoint-heading strong {
  color: var(--primary-color);
  font-size: 18px;
}

.setpoint-control input {
  width: 100%;
  accent-color: var(--primary-color);
}

.range-labels {
  color: var(--text-secondary);
  font-size: 11px;
}

.mode-buttons,
.fan-speed-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.mode-button {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px 12px;
}

.mode-button:hover,
.mode-button.active {
  border-color: var(--primary-color);
  background: var(--bg-secondary);
  color: var(--primary-color);
}

@media (max-width: 480px) {
  .mode-button {
    flex: 1 1 calc(50% - 8px);
  }
}
</style>
