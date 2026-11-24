<template>
  <span class="signal-bars" role="img" :aria-label="description" :title="description">
    <span 
      v-for="i in 4" 
      :key="i"
      class="signal-bar"
      :class="{ active: i <= displayedStrength }"
    ></span>
  </span>
</template>

<script>
import { computed } from 'vue';

export default {
  name: 'SignalBars',
  props: {
    strength: {
      type: Number,
      default: null,
      validator: (val) => val === null || (val >= 0 && val <= 4)
    },
    online: {
      type: Boolean,
      default: false
    }
  },
  setup(props) {
    const hasMeasuredStrength = computed(() => Number.isFinite(props.strength));
    const displayedStrength = computed(() => {
      if (!props.online) return 0;
      return hasMeasuredStrength.value ? Math.round(props.strength) : 4;
    });
    const description = computed(() => {
      if (!props.online) return 'Thiết bị ngoại tuyến';
      if (!hasMeasuredStrength.value) {
        return 'Thiết bị đang kết nối; chưa có dữ liệu cường độ tín hiệu Wi-Fi';
      }
      return `Cường độ tín hiệu Wi-Fi: ${displayedStrength.value}/4`;
    });

    return { displayedStrength, description };
  }
};
</script>

<style scoped>
.signal-bars {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 16px;
}

.signal-bar {
  width: 4px;
  background: var(--border-color);
  border-radius: 1px;
  transition: background 0.2s;
}

.signal-bar:nth-child(1) { height: 4px; }
.signal-bar:nth-child(2) { height: 7px; }
.signal-bar:nth-child(3) { height: 10px; }
.signal-bar:nth-child(4) { height: 13px; }

.signal-bar.active {
  background: var(--success-color);
}
</style>
