<template>
  <span class="signal-bars">
    <span 
      v-for="i in 4" 
      :key="i"
      class="signal-bar"
      :class="{ active: i <= strength }"
    ></span>
  </span>
</template>

<script>
export default {
  name: 'SignalBars',
  props: {
    strength: {
      type: Number,
      default: 0,
      validator: (val) => val >= 0 && val <= 4
    }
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
