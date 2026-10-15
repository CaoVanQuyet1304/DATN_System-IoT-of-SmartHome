<template>
  <div class="ir-controls">
    <div class="control-section">
      <h5 class="section-label">Điều khiển hồng ngoại</h5>
      <div class="ir-main-controls">
        <div class="ir-status">
          <div class="status-indicator" :class="{ active: isTransmitting }">
            <i class="bi bi-broadcast"></i>
            <span>{{ isTransmitting ? 'Đang phát tín hiệu...' : 'Sẵn sàng' }}</span>
          </div>
        </div>

        <div class="ir-buttons">
          <label>Gửi lệnh điều khiển</label>
          <div class="command-grid">
            <button
              v-for="cmd in commands"
              :key="cmd.value"
              class="ir-btn"
              @click="sendCommand(cmd.value)"
            >
              <i :class="cmd.icon"></i>
              <span>{{ cmd.label }}</span>
            </button>
          </div>
        </div>

        <div class="custom-command">
          <label>Lệnh tùy chỉnh</label>
          <div class="input-group">
            <input
              type="text"
              v-model="customCode"
              placeholder="Nhập mã IR..."
              class="custom-input"
            >
            <button class="send-btn" @click="sendCustomCommand">
              <i class="bi bi-send"></i>
              Gửi
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref } from 'vue';

export default {
  name: 'IRControls',
  props: {
    device: {
      type: Object,
      required: true
    }
  },
  emits: ['send'],
  setup(props, { emit }) {
    const isTransmitting = ref(false);
    const customCode = ref('');

    const commands = [
      { value: 'power', label: 'Nguồn', icon: 'bi bi-power' },
      { value: 'volume_up', label: 'Tăng âm', icon: 'bi bi-volume-up' },
      { value: 'volume_down', label: 'Giảm âm', icon: 'bi bi-volume-down' },
      { value: 'mute', label: 'Tắt tiếng', icon: 'bi bi-volume-mute' },
      { value: 'channel_up', label: 'Kênh +', icon: 'bi bi-arrow-up' },
      { value: 'channel_down', label: 'Kênh -', icon: 'bi bi-arrow-down' },
      { value: 'menu', label: 'Menu', icon: 'bi bi-list' },
      { value: 'ok', label: 'OK', icon: 'bi bi-check-circle' }
    ];

    async function sendCommand(command) {
      isTransmitting.value = true;
      emit('send', props.device, command);
      setTimeout(() => {
        isTransmitting.value = false;
      }, 1000);
    }

    function sendCustomCommand() {
      if (customCode.value.trim()) {
        sendCommand(customCode.value.trim());
        customCode.value = '';
      }
    }

    return {
      isTransmitting,
      customCode,
      commands,
      sendCommand,
      sendCustomCommand
    };
  }
};
</script>

<style scoped>
.ir-controls {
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

.ir-main-controls {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.ir-status {
  display: flex;
  justify-content: center;
}

.status-indicator {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 24px;
  border-radius: 10px;
  background: var(--bg-secondary);
  font-size: 14px;
  color: var(--text-secondary);
  transition: all 0.3s;
}

.status-indicator.active {
  background: #E0F2FE;
  color: #0284C7;
  animation: pulse 1s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}

.status-indicator i {
  font-size: 20px;
}

.ir-buttons {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ir-buttons label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}

.command-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

.ir-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 14px 8px;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  background: white;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.ir-btn:hover {
  border-color: #4B5563;
  background: #E5E7EB;
  color: #4B5563;
}

.ir-btn i {
  font-size: 20px;
}

.custom-command {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.custom-command label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}

.input-group {
  display: flex;
  gap: 8px;
}

.custom-input {
  flex: 1;
  padding: 12px 14px;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  font-size: 14px;
  background: white;
}

.custom-input:focus {
  outline: none;
  border-color: var(--primary-color);
}

.send-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 12px 20px;
  border-radius: 10px;
  border: none;
  background: var(--primary-color);
  color: white;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.send-btn:hover {
  background: var(--primary-dark);
}
</style>
