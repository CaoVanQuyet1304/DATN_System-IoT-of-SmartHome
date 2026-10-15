<template>
  <div class="lock-controls">
    <div class="control-section">
      <h5 class="section-label">Điều khiển khóa</h5>
      <div class="lock-main-controls">
        <div class="lock-status">
          <div class="lock-icon" :class="{ locked: isLocked }">
            <i :class="isLocked ? 'bi bi-lock-fill' : 'bi bi-unlock-fill'"></i>
          </div>
          <div class="lock-text">
            <span class="status">{{ isLocked ? 'Đã khóa' : 'Đã mở khóa' }}</span>
            <span class="time" v-if="lastChanged">{{ lastChanged }}</span>
          </div>
        </div>

        <div class="lock-buttons">
          <button
            class="lock-btn unlock"
            :class="{ active: !isLocked }"
            @click="unlock"
            :disabled="!isLocked"
          >
            <i class="bi bi-unlock"></i>
            <span>Mở khóa</span>
          </button>
          <button
            class="lock-btn lock"
            :class="{ active: isLocked }"
            @click="lock"
            :disabled="isLocked"
          >
            <i class="bi bi-lock"></i>
            <span>Khóa</span>
          </button>
        </div>

        <div class="battery-status">
          <i class="bi bi-battery-half"></i>
          <span>Pin: {{ battery }}%</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed } from 'vue';

export default {
  name: 'LockControls',
  props: {
    device: {
      type: Object,
      required: true
    }
  },
  emits: ['lock', 'unlock'],
  setup(props, { emit }) {
    const isLocked = ref(true);
    const battery = ref(75);
    const lastChanged = ref('2 phút trước');

    function lock() {
      isLocked.value = true;
      lastChanged.value = 'Vừa xong';
      emit('lock', props.device);
    }

    function unlock() {
      isLocked.value = false;
      lastChanged.value = 'Vừa xong';
      emit('unlock', props.device);
    }

    return {
      isLocked,
      battery,
      lastChanged,
      lock,
      unlock
    };
  }
};
</script>

<style scoped>
.lock-controls {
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

.lock-main-controls {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.lock-status {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
  background: var(--bg-secondary);
  border-radius: 12px;
}

.lock-icon {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: #D1FAE5;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  color: #059669;
  transition: all 0.3s;
}

.lock-icon.locked {
  background: #FEE2E2;
  color: #DC2626;
}

.lock-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.lock-text .status {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
}

.lock-text .time {
  font-size: 13px;
  color: var(--text-secondary);
}

.lock-buttons {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.lock-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 20px;
  border-radius: 12px;
  border: 2px solid var(--border-color);
  background: white;
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.lock-btn.unlock {
  border-color: #059669;
  color: #059669;
}

.lock-btn.unlock.active {
  background: #D1FAE5;
}

.lock-btn.unlock:hover:not(:disabled) {
  background: #D1FAE5;
}

.lock-btn.lock {
  border-color: #DC2626;
  color: #DC2626;
}

.lock-btn.lock.active {
  background: #FEE2E2;
}

.lock-btn.lock:hover:not(:disabled) {
  background: #FEE2E2;
}

.lock-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.lock-btn i {
  font-size: 28px;
}

.battery-status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px;
  background: var(--bg-secondary);
  border-radius: 8px;
  font-size: 13px;
  color: var(--text-secondary);
}

.battery-status i {
  font-size: 18px;
  color: #059669;
}
</style>
