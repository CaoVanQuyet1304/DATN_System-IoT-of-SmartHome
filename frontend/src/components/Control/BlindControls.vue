<template>
  <div class="blind-controls">
    <div class="control-section">
      <h5 class="section-label">Điều khiển rèm</h5>
      <div class="blind-main-controls">
        <div class="position-display">
          <div class="position-circle">
            <span class="position-value">{{ position }}%</span>
            <span class="position-label">Mở</span>
          </div>
        </div>

        <div class="blind-buttons">
          <button class="blind-btn open" @click="openBlind">
            <i class="bi bi-arrow-up"></i>
            <span>Mở</span>
          </button>
          <button class="blind-btn stop" @click="stopBlind">
            <i class="bi bi-pause-fill"></i>
            <span>Dừng</span>
          </button>
          <button class="blind-btn close" @click="closeBlind">
            <i class="bi bi-arrow-down"></i>
            <span>Đóng</span>
          </button>
        </div>

        <div class="position-control">
          <label>Vị trí rèm</label>
          <input
            type="range"
            min="0"
            max="100"
            v-model="position"
            @change="setPosition"
            class="position-slider"
          >
          <div class="position-labels">
            <span>Đóng</span>
            <span>Mở</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref } from 'vue';

export default {
  name: 'BlindControls',
  props: {
    device: {
      type: Object,
      required: true
    }
  },
  emits: ['open', 'close', 'stop', 'position'],
  setup(props, { emit }) {
    const position = ref(50);

    function openBlind() {
      position.value = 100;
      emit('open', props.device);
    }

    function closeBlind() {
      position.value = 0;
      emit('close', props.device);
    }

    function stopBlind() {
      emit('stop', props.device);
    }

    function setPosition() {
      emit('position', props.device, position.value);
    }

    return {
      position,
      openBlind,
      closeBlind,
      stopBlind,
      setPosition
    };
  }
};
</script>

<style scoped>
.blind-controls {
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

.blind-main-controls {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.position-display {
  display: flex;
  justify-content: center;
  margin-bottom: 8px;
}

.position-circle {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: linear-gradient(135deg, #F3E8FF, #E9D5FF);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 4px solid #A78BFA;
}

.position-value {
  font-size: 22px;
  font-weight: 800;
  color: #7C3AED;
}

.position-label {
  font-size: 11px;
  color: #7C3AED;
  text-transform: uppercase;
}

.blind-buttons {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.blind-btn {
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

.blind-btn.open {
  background: #D1FAE5;
  color: #059669;
}

.blind-btn.open:hover {
  background: #A7F3D0;
}

.blind-btn.stop {
  background: #FEF3C7;
  color: #D97706;
}

.blind-btn.stop:hover {
  background: #FDE68A;
}

.blind-btn.close {
  background: #FEE2E2;
  color: #DC2626;
}

.blind-btn.close:hover {
  background: #FECACA;
}

.blind-btn i {
  font-size: 20px;
}

.position-control {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.position-control label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}

.position-slider {
  width: 100%;
  height: 8px;
  -webkit-appearance: none;
  appearance: none;
  background: linear-gradient(to right, #FEE2E2, #F3E8FF);
  border-radius: 4px;
  outline: none;
}

.position-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 24px;
  height: 24px;
  background: white;
  border: 3px solid #A78BFA;
  border-radius: 50%;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(0,0,0,0.2);
}

.position-labels {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-secondary);
}
</style>
