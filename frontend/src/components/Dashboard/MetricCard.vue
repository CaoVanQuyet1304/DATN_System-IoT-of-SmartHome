<template>
  <div class="metric-card">
    <div class="metric-icon" :class="typeClass">
      <i :class="`bi ${icon}`"></i>
    </div>
    <div class="metric-content">
      <div class="metric-label">{{ label }}</div>
      <div class="metric-value">{{ formattedValue }}</div>
      <div v-if="showProgress" class="metric-progress">
        <div class="metric-progress-bar" :style="{ width: `${progress}%` }"></div>
      </div>
      <div v-else-if="change" class="metric-change" :class="{ positive: change.positive !== false, negative: change.positive === false }">
        {{ changeText }}
      </div>
      <div v-else-if="subtitle" class="metric-subtitle">
        {{ subtitle }}
      </div>
    </div>
  </div>
</template>

<script>
import { computed } from 'vue';

export default {
  name: 'MetricCard',
  props: {
    icon: {
      type: String,
      required: true
    },
    label: {
      type: String,
      required: true
    },
    value: {
      type: [Number, String],
      default: 0
    },
    change: {
      type: Object,
      default: null
    },
    subtitle: {
      type: String,
      default: ''
    },
    type: {
      type: String,
      default: 'primary', // 'primary' | 'success' | 'warning' | 'danger'
      validator: (val) => ['primary', 'success', 'warning', 'danger', 'info'].includes(val)
    },
    showProgress: {
      type: Boolean,
      default: false
    },
    progress: {
      type: Number,
      default: 0
    }
  },
  setup(props) {
    const typeClass = computed(() => `metric-icon-${props.type}`);
    
    const formattedValue = computed(() => {
      if (typeof props.value === 'number') {
        return props.value.toLocaleString('vi-VN');
      }
      return props.value;
    });
    
    const changeText = computed(() => {
      if (!props.change) return '';
      // If subtitle is provided, use it directly (for absolute counts, not changes)
      if (props.change.subtitle) return props.change.subtitle;
      const prefix = props.change.value > 0 ? '+' : '';
      return `${prefix}${props.change.value} ${props.change.text || ''}`;
    });
    
    return {
      typeClass,
      formattedValue,
      changeText
    };
  }
};
</script>

<style scoped>
.metric-card {
  background: white;
  border-radius: 12px;
  padding: 20px;
  display: flex;
  align-items: flex-start;
  gap: 16px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
  transition: transform 0.2s, box-shadow 0.2s;
}

.metric-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0,0,0,0.1);
}

.metric-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.metric-icon-primary {
  background: var(--primary-light);
  color: var(--primary-color);
}

.metric-icon-success {
  background: var(--success-light);
  color: var(--success-color);
}

.metric-icon-warning {
  background: var(--warning-light);
  color: var(--warning-color);
}

.metric-icon-danger {
  background: var(--danger-light);
  color: var(--danger-color);
}

.metric-icon-info {
  background: var(--info-light);
  color: var(--info-color);
}

.metric-content {
  flex: 1;
}

.metric-label {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 4px;
}

.metric-value {
  font-size: 28px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.2;
}

.metric-change {
  font-size: 12px;
  margin-top: 4px;
}

.metric-change.positive {
  color: var(--success-color);
}

.metric-change.negative {
  color: var(--danger-color);
}

.metric-subtitle {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 4px;
}

.metric-progress {
  height: 6px;
  background: var(--bg-secondary);
  border-radius: 3px;
  margin-top: 8px;
  overflow: hidden;
}

.metric-progress-bar {
  height: 100%;
  background: var(--primary-color);
  border-radius: 3px;
  transition: width 0.3s ease;
}
</style>
