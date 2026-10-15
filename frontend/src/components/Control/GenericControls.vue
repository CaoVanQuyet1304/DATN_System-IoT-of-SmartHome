<template>
  <div class="generic-controls">
    <!-- Digital Outputs -->
    <div v-if="device.actuators && device.actuators.length > 0" class="control-section">
      <h5 class="section-label">Đầu ra kỹ thuật số</h5>
      <div class="switches-grid">
        <div
          v-for="(actuator, index) in device.actuators"
          :key="index"
          class="switch-item"
        >
          <span class="switch-label">{{ actuator.label || `CH${index + 1}` }}</span>
          <button
            class="toggle-switch"
            :class="{ active: actuator.state === 'ON' }"
            @click="toggleActuator(actuator)"
          >
            <span class="toggle-slider"></span>
            <span class="toggle-label">{{ actuator.state === 'ON' ? 'Bật' : 'Tắt' }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- PWM Controls -->
    <div v-if="device.pwmChannels && device.pwmChannels.length > 0" class="control-section">
      <h5 class="section-label">Điều chỉnh mức (PWM)</h5>
      <div class="sliders-list">
        <div
          v-for="(channel, index) in device.pwmChannels"
          :key="index"
          class="slider-item"
        >
          <div class="slider-header">
            <span>{{ channel.label || `PWM ${index + 1}` }}</span>
            <span class="slider-value">{{ channel.value }}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            :value="channel.value"
            @change="updatePWM(channel, $event.target.value)"
            class="slider-input"
          >
        </div>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'GenericControls',
  props: {
    device: {
      type: Object,
      required: true
    }
  },
  emits: ['toggle', 'pwm'],
  setup(props, { emit }) {
    function toggleActuator(actuator) {
      emit('toggle', props.device, actuator);
    }

    function updatePWM(channel, value) {
      emit('pwm', props.device, channel, value);
    }

    return {
      toggleActuator,
      updatePWM
    };
  }
};
</script>

<style scoped>
.generic-controls {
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

.switches-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.switch-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  background: var(--bg-secondary);
  border-radius: 10px;
}

.switch-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.toggle-switch {
  position: relative;
  width: 70px;
  height: 32px;
  background: #DC2626;
  border: none;
  border-radius: 16px;
  cursor: pointer;
  transition: background 0.3s;
  display: flex;
  align-items: center;
  padding: 0 4px;
}

.toggle-switch.active {
  background: #059669;
}

.toggle-slider {
  width: 24px;
  height: 24px;
  background: white;
  border-radius: 50%;
  transition: transform 0.3s;
  box-shadow: 0 2px 4px rgba(0,0,0,0.2);
}

.toggle-switch.active .toggle-slider {
  transform: translateX(38px);
}

.toggle-label {
  position: absolute;
  right: 8px;
  font-size: 11px;
  font-weight: 600;
  color: white;
}

.toggle-switch.active .toggle-label {
  left: 8px;
  right: auto;
}

.sliders-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.slider-item {
  padding: 14px;
  background: var(--bg-secondary);
  border-radius: 10px;
}

.slider-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.slider-value {
  font-weight: 700;
  color: var(--primary-color);
}

.slider-input {
  width: 100%;
  height: 8px;
  -webkit-appearance: none;
  appearance: none;
  background: var(--border-color);
  border-radius: 4px;
  outline: none;
}

.slider-input::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 20px;
  height: 20px;
  background: var(--primary-color);
  border-radius: 50%;
  cursor: pointer;
  box-shadow: 0 2px 4px rgba(0,0,0,0.2);
}
</style>
