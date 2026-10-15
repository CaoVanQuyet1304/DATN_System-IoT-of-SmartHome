<template>
  <div class="gate-controls">
    <div class="control-section">
      <h5 class="section-label">Điều khiển cổng</h5>
      <div class="gate-main-controls">
        <div class="status-display">
          <div class="status-indicator" :class="gateStatus">
            <i :class="statusIcon"></i>
            <span>{{ statusText }}</span>
          </div>
        </div>

        <div class="gate-buttons">
          <button class="gate-btn open" @click="openGate" :disabled="gateStatus === 'open'">
            <i class="bi bi-arrow-up-circle"></i>
            <span>Mở cổng</span>
          </button>
          <button class="gate-btn stop" @click="stopGate">
            <i class="bi bi-pause-circle"></i>
            <span>Dừng</span>
          </button>
          <button class="gate-btn close" @click="closeGate" :disabled="gateStatus === 'closed'">
            <i class="bi bi-arrow-down-circle"></i>
            <span>Đóng cổng</span>
          </button>
        </div>

        <div class="safety-notice">
          <i class="bi bi-shield-check"></i>
          <span>Kiểm tra an toàn trước khi vận hành cổng</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed } from 'vue';

export default {
  name: 'GateControls',
  props: {
    device: {
      type: Object,
      required: true
    }
  },
  emits: ['open', 'close', 'stop'],
  setup(props, { emit }) {
    const gateStatus = ref('closed');

    const statusText = computed(() => {
      const texts = { closed: 'Đang đóng', open: 'Đang mở', moving: 'Đang chuyển động' };
      return texts[gateStatus.value] || 'Không xác định';
    });

    const statusIcon = computed(() => {
      const icons = {
        closed: 'bi bi-door-closed',
        open: 'bi bi-door-open',
        moving: 'bi bi-arrow-left-right'
      };
      return icons[gateStatus.value] || 'bi bi-question-circle';
    });

    function openGate() {
      gateStatus.value = 'open';
      emit('open', props.device);
    }

    function closeGate() {
      gateStatus.value = 'closed';
      emit('close', props.device);
    }

    function stopGate() {
      gateStatus.value = 'moving';
      emit('stop', props.device);
    }

    return {
      gateStatus,
      statusText,
      statusIcon,
      openGate,
      closeGate,
      stopGate
    };
  }
};
</script>

<style scoped>
.gate-controls {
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

.gate-main-controls {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.status-display {
  display: flex;
  justify-content: center;
}

.status-indicator {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 24px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
}

.status-indicator.closed {
  background: #FEE2E2;
  color: #DC2626;
}

.status-indicator.open {
  background: #D1FAE5;
  color: #059669;
}

.status-indicator.moving {
  background: #FEF3C7;
  color: #D97706;
}

.status-indicator i {
  font-size: 22px;
}

.gate-buttons {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.gate-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 14px 10px;
  border-radius: 12px;
  border: none;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.gate-btn.open {
  background: #D1FAE5;
  color: #059669;
}

.gate-btn.open:hover:not(:disabled) {
  background: #A7F3D0;
}

.gate-btn.stop {
  background: #FEF3C7;
  color: #D97706;
}

.gate-btn.stop:hover {
  background: #FDE68A;
}

.gate-btn.close {
  background: #FEE2E2;
  color: #DC2626;
}

.gate-btn.close:hover:not(:disabled) {
  background: #FECACA;
}

.gate-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.gate-btn i {
  font-size: 24px;
}

.safety-notice {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  background: #FEF3C7;
  border-radius: 10px;
  font-size: 13px;
  color: #92400E;
}

.safety-notice i {
  font-size: 18px;
  color: #D97706;
}
</style>
