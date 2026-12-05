<template>
  <div class="light-controls">
    <div class="control-section">
      <h5 class="section-label">Điều khiển đèn</h5>
      <div class="light-main-controls">
        <button
          class="light-power-btn"
          :class="{ active: isOn }"
          @click="togglePower"
        >
          <i class="bi bi-lightbulb-fill"></i>
          <span>{{ isOn ? 'Đang bật' : 'Đã tắt' }}</span>
        </button>

        <div v-if="isOn && hasBrightness" class="brightness-control">
          <div class="brightness-header">
            <label>Độ sáng</label>
            <span class="brightness-value">{{ brightness }}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            v-model="brightness"
            @change="updateBrightness"
            class="brightness-slider"
          >
        </div>
      </div>
    </div>

    <div class="control-section" v-if="hasColor && isOn">
      <h5 class="section-label">Màu sắc</h5>
      <div class="color-picker">
        <button
          v-for="color in colors"
          :key="color.value"
          class="color-btn"
          :class="{ active: selectedColor === color.value }"
          :style="{ background: color.hex }"
          @click="selectColor(color.value)"
          :title="color.name"
        >
          <i v-if="selectedColor === color.value" class="bi bi-check-lg"></i>
        </button>
      </div>
    </div>

    <div class="control-section" v-if="hasModes && isOn">
      <h5 class="section-label">Chế độ</h5>
      <div class="mode-buttons">
        <button
          v-for="mode in modes"
          :key="mode.value"
          class="mode-btn"
          :class="{ active: selectedMode === mode.value }"
          @click="selectMode(mode.value)"
        >
          <i :class="mode.icon"></i>
          <span>{{ mode.label }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed } from 'vue';

export default {
  name: 'LightControls',
  props: {
    device: {
      type: Object,
      required: true
    },
    control: {
      type: Object,
      default: () => ({})
    }
  },
  emits: ['toggle', 'brightness', 'color', 'mode'],
  setup(props, { emit }) {
    const brightness = ref(80);
    const selectedColor = ref('white');
    const selectedMode = ref('normal');

    const colors = [
      { name: 'Trắng', value: 'white', hex: '#FFFFFF' },
      { name: 'Vàng ấm', value: 'warm', hex: '#FFE4B5' },
      { name: 'Xanh dương', value: 'blue', hex: '#87CEEB' },
      { name: 'Xanh lá', value: 'green', hex: '#90EE90' },
      { name: 'Đỏ', value: 'red', hex: '#FFB6C1' },
      { name: 'Tím', value: 'purple', hex: '#DDA0DD' }
    ];

    const modes = [
      { value: 'normal', label: 'Thường', icon: 'bi bi-sun' },
      { value: 'reading', label: 'Đọc sách', icon: 'bi bi-book' },
      { value: 'relax', label: 'Thư giãn', icon: 'bi bi-moon' },
      { value: 'party', label: 'Tiệc tùng', icon: 'bi bi-stars' }
    ];

    // Kênh điều khiển riêng của panel này (tránh dùng chung kênh với panel khác)
    const targetActuator = computed(() => {
      const actuators = props.device.actuators || [];
      const channel = props.control?.actuatorChannel;
      if (channel != null) {
        return actuators.find(a => a.channel === channel) || null;
      }
      return actuators[0] || null;
    });
    const targetPwm = computed(() => {
      const channels = props.device.pwmChannels || [];
      const pwmChannel = props.control?.pwmChannel;
      if (pwmChannel != null) {
        return channels.find(c => c.channel === pwmChannel) || channels[0] || null;
      }
      return channels[0] || null;
    });

    const isOn = computed(() => targetActuator.value?.state === 'ON');
    const hasBrightness = computed(() =>
      props.control.features?.brightness !== false && !!targetPwm.value
    );
    const hasColor = computed(() => props.control.features?.color !== false);
    const hasModes = computed(() => props.control.features?.modes !== false);

    function togglePower() {
      const actuator = targetActuator.value;
      if (actuator) {
        emit('toggle', props.device, actuator);
      }
    }

    function updateBrightness() {
      const pwmChannel = targetPwm.value;
      if (pwmChannel) {
        emit('brightness', props.device, pwmChannel, brightness.value);
      }
    }

    function selectColor(color) {
      selectedColor.value = color;
      emit('color', props.device, color);
    }

    function selectMode(mode) {
      selectedMode.value = mode;
      emit('mode', props.device, mode);
    }

    return {
      isOn,
      hasBrightness,
      targetActuator,
      targetPwm,
      hasColor,
      hasModes,
      brightness,
      selectedColor,
      selectedMode,
      colors,
      modes,
      togglePower,
      updateBrightness,
      selectColor,
      selectMode
    };
  }
};
</script>

<style scoped>
.light-controls {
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
  font-size: 11px;
  font-weight: 700;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin: 0 0 12px 0;
}

.light-main-controls {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.light-power-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 16px 24px;
  border-radius: 12px;
  border: 2px solid var(--border-color);
  background: white;
  color: var(--text-secondary);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.light-power-btn:hover {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.light-power-btn.active {
  background: #FEF3C7;
  border-color: #D97706;
  color: #D97706;
}

.light-power-btn i {
  font-size: 24px;
}

.brightness-control {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.brightness-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.brightness-header label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}

.brightness-value {
  font-size: 14px;
  font-weight: 700;
  color: var(--primary-color);
}

.brightness-slider {
  width: 100%;
  height: 8px;
  -webkit-appearance: none;
  appearance: none;
  background: linear-gradient(to right, #FEF3C7, #F59E0B);
  border-radius: 4px;
  outline: none;
}

.brightness-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 24px;
  height: 24px;
  background: white;
  border: 3px solid #F59E0B;
  border-radius: 50%;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(0,0,0,0.2);
}

.color-picker {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 8px;
}

.color-btn {
  width: 100%;
  aspect-ratio: 1;
  border-radius: 50%;
  border: 3px solid transparent;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.color-btn:hover {
  transform: scale(1.1);
}

.color-btn.active {
  border-color: var(--primary-color);
}

.color-btn i {
  color: #333;
  font-size: 16px;
  font-weight: bold;
}

.mode-buttons {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.mode-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-radius: 10px;
  border: 2px solid var(--border-color);
  background: white;
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.mode-btn:hover {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.mode-btn.active {
  background: #E0F2FE;
  border-color: #0284C7;
  color: #0284C7;
}

.mode-btn i {
  font-size: 18px;
}
</style>
