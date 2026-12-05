<template>
  <div class="pump-controls">
    <div class="control-section">
      <h5 class="section-label">Điều khiển máy bơm</h5>
      <div class="pump-main-controls">
        <button
          class="pump-power-btn"
          :class="{ active: isOn }"
          @click="togglePower"
        >
          <i class="bi bi-droplet-fill"></i>
          <span>{{ isOn ? 'Đang chạy' : 'Đã dừng' }}</span>
        </button>

        <div class="mode-control" v-if="isOn">
          <label>Chế độ hoạt động</label>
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

        <div class="pressure-display" v-if="isOn">
          <div class="pressure-info">
            <i class="bi bi-speedometer2"></i>
            <div class="pressure-values">
              <span class="pressure-current">{{ pressure }} PSI</span>
              <span class="pressure-label">Áp suất hiện tại</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed } from 'vue';

export default {
  name: 'PumpControls',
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
  emits: ['toggle', 'mode'],
  setup(props, { emit }) {
    const pressure = ref(45);
    const selectedMode = ref('auto');

    const modes = [
      { value: 'auto', label: 'Tự động', icon: 'bi bi-magic' },
      { value: 'manual', label: 'Thủ công', icon: 'bi bi-hand-index' },
      { value: 'timer', label: 'Hẹn giờ', icon: 'bi bi-clock' }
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

    const isOn = computed(() => targetActuator.value?.state === 'ON');

    function togglePower() {
      const actuator = targetActuator.value;
      if (actuator) {
        emit('toggle', props.device, actuator);
      }
    }

    function selectMode(mode) {
      selectedMode.value = mode;
      emit('mode', props.device, mode);
    }

    return {
      isOn,
      pressure,
      selectedMode,
      modes,
      togglePower,
      selectMode
    };
  }
};
</script>

<style scoped>
.pump-controls {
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
  margin: 0 0 16px 0;
}

.pump-main-controls {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.pump-power-btn {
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

.pump-power-btn:hover {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.pump-power-btn.active {
  background: #DBEAFE;
  border-color: #2563EB;
  color: #2563EB;
}

.pump-power-btn i {
  font-size: 24px;
}

.mode-control {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.mode-control label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}

.mode-buttons {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.mode-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 10px;
  border-radius: 10px;
  border: 2px solid var(--border-color);
  background: white;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.mode-btn:hover {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.mode-btn.active {
  background: #DBEAFE;
  border-color: #2563EB;
  color: #2563EB;
}

.mode-btn i {
  font-size: 20px;
}

.pressure-display {
  background: var(--bg-secondary);
  border-radius: 12px;
  padding: 16px;
}

.pressure-info {
  display: flex;
  align-items: center;
  gap: 16px;
}

.pressure-info > i {
  font-size: 32px;
  color: #2563EB;
}

.pressure-values {
  display: flex;
  flex-direction: column;
}

.pressure-current {
  font-size: 24px;
  font-weight: 800;
  color: var(--text-primary);
}

.pressure-label {
  font-size: 12px;
  color: var(--text-secondary);
}
</style>
