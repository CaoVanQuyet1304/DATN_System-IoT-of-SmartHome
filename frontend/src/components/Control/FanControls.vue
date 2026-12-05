<template>
  <div class="fan-controls">
    <div class="control-section">
      <h5 class="section-label">Điều khiển quạt</h5>
      <div class="fan-main-controls">
        <button
          class="fan-power-btn"
          :class="{ active: isOn }"
          @click="togglePower"
        >
          <i class="bi bi-power"></i>
          <span>{{ isOn ? 'Đang bật' : 'Đã tắt' }}</span>
        </button>

        <div v-if="isOn && hasSpeed" class="speed-control">
          <label>Tốc độ</label>
          <div class="speed-buttons">
            <button
              v-for="speed in [1, 2, 3]"
              :key="speed"
              class="speed-btn"
              :class="{ active: currentSpeed === speed }"
              @click="setSpeed(speed)"
            >
              <i :class="speedIcon(speed)"></i>
              <span>{{ speed }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <div class="control-section" v-if="hasOscillate">
      <h5 class="section-label">Chế độ xoay</h5>
      <div class="oscillate-control">
        <button
          class="oscillate-btn"
          :class="{ active: oscillateEnabled }"
          @click="toggleOscillate"
        >
          <i class="bi bi-arrow-repeat"></i>
          <span>{{ oscillateEnabled ? 'Đang xoay' : 'Xoay' }}</span>
        </button>
      </div>
    </div>

    <div class="control-section" v-if="hasTimer">
      <h5 class="section-label">Hẹn giờ</h5>
      <div class="timer-buttons">
        <button
          v-for="minutes in [30, 60, 120]"
          :key="minutes"
          class="timer-btn"
          @click="setTimer(minutes)"
        >
          <i class="bi bi-clock"></i>
          <span>{{ minutes }} phút</span>
        </button>
        <button class="timer-btn cancel" @click="cancelTimer">
          <i class="bi bi-x-lg"></i>
          <span>Hủy</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed } from 'vue';

export default {
  name: 'FanControls',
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
  emits: ['toggle', 'speed', 'oscillate', 'timer'],
  setup(props, { emit }) {
    const oscillateEnabled = ref(false);
    const currentSpeed = ref(1);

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
    const hasSpeed = computed(() =>
      props.control.features?.speed !== false && !!targetPwm.value
    );
    const hasOscillate = computed(() => props.control.features?.oscillate !== false);
    const hasTimer = computed(() => props.control.features?.timer !== false);

    function speedIcon(speed) {
      if (speed === 1) return 'bi bi-fan';
      if (speed === 2) return 'bi bi-fan';
      if (speed === 3) return 'bi bi-fan';
      return 'bi bi-fan';
    }

    function togglePower() {
      const actuator = targetActuator.value;
      if (actuator) {
        emit('toggle', props.device, actuator);
      }
    }

    function setSpeed(speed) {
      currentSpeed.value = speed;
      const pwmChannel = targetPwm.value;
      if (pwmChannel) {
        const value = speed === 1 ? 33 : speed === 2 ? 66 : 100;
        emit('speed', props.device, pwmChannel, value);
      }
    }

    function toggleOscillate() {
      oscillateEnabled.value = !oscillateEnabled.value;
      emit('oscillate', props.device, oscillateEnabled.value);
    }

    function setTimer(minutes) {
      emit('timer', props.device, minutes);
    }

    function cancelTimer() {
      emit('timer', props.device, 0);
    }

    return {
      isOn,
      hasSpeed,
      targetActuator,
      targetPwm,
      hasOscillate,
      hasTimer,
      oscillateEnabled,
      currentSpeed,
      speedIcon,
      togglePower,
      setSpeed,
      toggleOscillate,
      setTimer,
      cancelTimer
    };
  }
};
</script>

<style scoped>
.fan-controls {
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

.fan-main-controls {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.fan-power-btn {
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

.fan-power-btn:hover {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.fan-power-btn.active {
  background: #D1FAE5;
  border-color: #059669;
  color: #059669;
}

.fan-power-btn i {
  font-size: 24px;
}

.speed-control {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.speed-control label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}

.speed-buttons {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.speed-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px;
  border-radius: 10px;
  border: 2px solid var(--border-color);
  background: white;
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.speed-btn:hover {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.speed-btn.active {
  background: #E0F2FE;
  border-color: #0284C7;
  color: #0284C7;
}

.speed-btn i {
  font-size: 20px;
}

.oscillate-control {
  display: flex;
}

.oscillate-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 20px;
  border-radius: 10px;
  border: 2px solid var(--border-color);
  background: white;
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  flex: 1;
  justify-content: center;
}

.oscillate-btn:hover {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.oscillate-btn.active {
  background: #FEF3C7;
  border-color: #D97706;
  color: #D97706;
}

.timer-buttons {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

.timer-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 8px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: white;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.timer-btn:hover {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.timer-btn.cancel {
  background: #FEE2E2;
  border-color: #FECACA;
  color: #DC2626;
}

.timer-btn i {
  font-size: 16px;
}
</style>
