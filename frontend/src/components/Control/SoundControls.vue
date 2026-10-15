<template>
  <div class="sound-controls">
    <div class="control-section">
      <h5 class="section-label">Điều khiển còi báo</h5>
      <div class="sound-main-controls">
        <button
          class="sound-power-btn"
          :class="{ active: isOn }"
          @click="togglePower"
        >
          <i class="bi bi-volume-up-fill"></i>
          <span>{{ isOn ? 'Đang kêu' : 'Đang tắt' }}</span>
        </button>

        <div class="volume-control" v-if="isOn">
          <label>Âm lượng</label>
          <input
            type="range"
            min="0"
            max="100"
            v-model="volume"
            @change="updateVolume"
            class="volume-slider"
          >
        </div>

        <div class="test-section">
          <button class="test-btn" @click="testSound">
            <i class="bi bi-play-circle"></i>
            <span>Kiểm tra còi (5 giây)</span>
          </button>
        </div>

        <div class="sound-patterns" v-if="isOn">
          <label>Mẫu âm thanh</label>
          <div class="pattern-buttons">
            <button
              v-for="pattern in patterns"
              :key="pattern.value"
              class="pattern-btn"
              :class="{ active: selectedPattern === pattern.value }"
              @click="selectPattern(pattern.value)"
            >
              {{ pattern.label }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed } from 'vue';

export default {
  name: 'SoundControls',
  props: {
    device: {
      type: Object,
      required: true
    }
  },
  emits: ['toggle', 'test'],
  setup(props, { emit }) {
    const volume = ref(70);
    const selectedPattern = ref('continuous');

    const patterns = [
      { value: 'continuous', label: 'Liên tục' },
      { value: 'pulse', label: 'Nhịp nhàng' },
      { value: 'siren', label: 'Còi hú' },
      { value: 'beep', label: 'Bíp bíp' }
    ];

    const isOn = computed(() => {
      return props.device.actuators?.some(a => a.state === 'ON');
    });

    function togglePower() {
      const actuator = props.device.actuators?.[0];
      if (actuator) {
        emit('toggle', props.device, actuator);
      }
    }

    function updateVolume() {
      // Emit volume change if supported
    }

    function testSound() {
      emit('test', props.device);
    }

    function selectPattern(pattern) {
      selectedPattern.value = pattern;
    }

    return {
      isOn,
      volume,
      selectedPattern,
      patterns,
      togglePower,
      updateVolume,
      testSound,
      selectPattern
    };
  }
};
</script>

<style scoped>
.sound-controls {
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

.sound-main-controls {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.sound-power-btn {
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

.sound-power-btn:hover {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.sound-power-btn.active {
  background: #FCE7F3;
  border-color: #DB2777;
  color: #DB2777;
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}

.sound-power-btn i {
  font-size: 24px;
}

.volume-control {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.volume-control label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}

.volume-slider {
  width: 100%;
  height: 8px;
  -webkit-appearance: none;
  appearance: none;
  background: linear-gradient(to right, #FCE7F3, #FBCFE8);
  border-radius: 4px;
  outline: none;
}

.volume-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 24px;
  height: 24px;
  background: white;
  border: 3px solid #DB2777;
  border-radius: 50%;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(0,0,0,0.2);
}

.test-section {
  display: flex;
  justify-content: center;
}

.test-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 24px;
  border-radius: 10px;
  border: 2px solid var(--border-color);
  background: white;
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.test-btn:hover {
  border-color: #DB2777;
  color: #DB2777;
}

.test-btn i {
  font-size: 20px;
}

.sound-patterns {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sound-patterns label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}

.pattern-buttons {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.pattern-btn {
  padding: 10px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: white;
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.pattern-btn:hover {
  border-color: #DB2777;
  color: #DB2777;
}

.pattern-btn.active {
  background: #FCE7F3;
  border-color: #DB2777;
  color: #DB2777;
}
</style>
