<template>
  <Layout>
    <main class="monitor-page">
      <header class="monitor-header">
        <div>
          <button class="back-link" type="button" @click="router.push('/')">
            <i class="bi bi-arrow-left"></i>
            Quay lại dashboard
          </button>
          <p class="eyebrow">GIÁM SÁT THIẾT BỊ</p>
          <h1>{{ device?.name || 'Thông tin thiết bị' }}</h1>
          <p class="device-code">{{ device?.deviceCode || `Thiết bị #${route.params.id}` }}</p>
        </div>
        <label class="range-control">
          Khoảng thời gian
          <select v-model="selectedRange">
            <option v-for="range in timeRanges" :key="range.value" :value="range.value">
              {{ range.label }}
            </option>
          </select>
        </label>
      </header>

      <div v-if="loadError" class="state-message error-message" role="alert">
        <i class="bi bi-exclamation-circle"></i>
        {{ loadError }}
        <button type="button" @click="loadMonitor()">Thử lại</button>
      </div>
      <div v-else-if="isLoading" class="state-message">
        <i class="bi bi-arrow-repeat spin"></i>
        Đang tải dữ liệu thiết bị...
      </div>
      <template v-else-if="device">
        <section class="device-info-grid">
          <article class="info-card status-card">
            <span class="info-label">Trạng thái</span>
            <strong :class="device.isOnline ? 'online' : 'offline'">
              <i class="bi" :class="device.isOnline ? 'bi-wifi' : 'bi-wifi-off'"></i>
              {{ device.isOnline ? 'Đang hoạt động' : 'Ngoại tuyến' }}
            </strong>
          </article>
          <article class="info-card">
            <span class="info-label">Vị trí</span>
            <strong>{{ device.location || 'Chưa cập nhật' }}</strong>
          </article>
          <article class="info-card">
            <span class="info-label">Loại thiết bị</span>
            <strong>{{ device.deviceType || 'Chưa cập nhật' }}</strong>
          </article>
          <article class="info-card">
            <span class="info-label">Lần hoạt động gần nhất</span>
            <strong>{{ formatDate(device.lastSeenAt) }}</strong>
          </article>
          <article class="info-card">
            <span class="info-label">Pin / nguồn điện</span>
            <strong>{{ powerInfo }}</strong>
          </article>
          <article class="info-card">
            <span class="info-label">Firmware</span>
            <strong>{{ device.firmwareVersion || 'Chưa cập nhật' }}</strong>
          </article>
          <article class="info-card">
            <span class="info-label">Địa chỉ IP</span>
            <strong>{{ device.ipAddress || 'Chưa cập nhật' }}</strong>
          </article>
          <article class="info-card">
            <span class="info-label">Mô tả</span>
            <strong>{{ device.description || 'Chưa có mô tả' }}</strong>
          </article>
        </section>

        <section v-if="sensorPanels.length" class="sensor-grid">
          <article v-for="sensor in sensorPanels" :key="sensor.dataType" class="sensor-card">
            <div class="sensor-heading">
              <div>
                <h2>{{ sensor.label }}</h2>
                <span>{{ sensor.count.toLocaleString('vi-VN') }} mẫu trong {{ activeRange.durationLabel }}</span>
              </div>
              <strong class="average-value">
                {{ formatValue(sensor.average, sensor.unit) }}
                <small>Trung bình</small>
              </strong>
            </div>
            <div class="detail-chart">
              <canvas :ref="element => setCanvasRef(sensor.dataType, element)"></canvas>
            </div>
            <div class="sensor-stats">
              <div>
                <span>Thấp nhất</span>
                <strong>{{ formatValue(sensor.minimum, sensor.unit) }}</strong>
                <time>{{ formatDate(sensor.minimumAt) }}</time>
              </div>
              <div>
                <span>Cao nhất</span>
                <strong>{{ formatValue(sensor.maximum, sensor.unit) }}</strong>
                <time>{{ formatDate(sensor.maximumAt) }}</time>
              </div>
            </div>
          </article>
        </section>
        <div v-else class="state-message">
          <i class="bi bi-graph-down"></i>
          Không có dữ liệu cảm biến trong {{ activeRange.durationLabel }} gần đây.
        </div>
      </template>
    </main>
  </Layout>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Chart from 'chart.js/auto'
import Layout from '../components/Layout/Layout.vue'

const route = useRoute()
const router = useRouter()
const device = ref(null)
const sensorStats = ref([])
const sensorRecords = ref([])
const timeRanges = [
  { value: '1m', label: '1 phút qua', durationLabel: '1 phút', hours: 1 / 60, points: 12, tickMs: 5 * 1000 },
  { value: '15m', label: '15 phút qua', durationLabel: '15 phút', hours: 0.25, points: 15, tickMs: 60 * 1000 },
  { value: '1h', label: '1 giờ qua', durationLabel: '1 giờ', hours: 1, points: 12, tickMs: 5 * 60 * 1000 },
  { value: '6h', label: '6 giờ qua', durationLabel: '6 giờ', hours: 6, points: 12, tickMs: 30 * 60 * 1000 },
  { value: '12h', label: '12 giờ qua', durationLabel: '12 giờ', hours: 12, points: 12, tickMs: 60 * 60 * 1000 },
  { value: '24h', label: '24 giờ qua', durationLabel: '24 giờ', hours: 24, points: 12, tickMs: 2 * 60 * 60 * 1000 }
]
const selectedRange = ref('15m')
const activeRange = computed(() => timeRanges.find(range => range.value === selectedRange.value) || timeRanges[timeRanges.length - 1])
const isLoading = ref(false)
const loadError = ref('')
const canvasRefs = new Map()
const chartInstances = new Map()
let loadSequence = 0
let refreshTimer

const sensorLabels = {
  temperature: 'Nhiệt độ',
  humidity: 'Độ ẩm',
  pressure: 'Áp suất',
  smoke: 'Khói',
  gas: 'Khí gas',
  light: 'Ánh sáng'
}

const sensorPanels = computed(() => sensorStats.value.map(stat => ({
  ...stat,
  label: sensorLabels[stat.dataType] || stat.dataType,
  records: sensorRecords.value.filter(record => record.dataType === stat.dataType)
})))

const powerInfo = computed(() => {
  const parts = []
  if (device.value?.batteryLevel !== null && device.value?.batteryLevel !== undefined) {
    parts.push(`${device.value.batteryLevel}% pin`)
  }
  if (device.value?.powerStatus) parts.push(device.value.powerStatus)
  return parts.join(' · ') || 'Chưa cập nhật'
})

function setCanvasRef(dataType, element) {
  if (element) canvasRefs.set(dataType, element)
  else canvasRefs.delete(dataType)
}

function formatValue(value, unit) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—'
  return `${Number(value).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} ${unit || ''}`.trim()
}

function formatDate(value) {
  if (!value) return 'Chưa ghi nhận'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Chưa ghi nhận'
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

function destroyCharts() {
  chartInstances.forEach(chart => chart.destroy())
  chartInstances.clear()
}

function renderCharts() {
  destroyCharts()
  sensorPanels.value.forEach(sensor => {
    const canvas = canvasRefs.get(sensor.dataType)
    if (!canvas || !sensor.records.length) return
    const color = '#0786a0'
    const chart = new Chart(canvas, {
      type: 'line',
      data: {
        datasets: [{
          label: `${sensor.label} (${sensor.unit || ''})`,
          data: sensor.records
            .map(record => ({
              x: new Date(record.receivedAt).getTime(),
              y: Number(record.dataValue)
            }))
            .filter(point => Number.isFinite(point.x) && Number.isFinite(point.y)),
          borderColor: color,
          backgroundColor: 'rgba(7, 134, 160, 0.12)',
          fill: true,
          tension: 0,
          pointRadius: 2,
          pointHoverRadius: 5,
          borderWidth: 1.5
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        parsing: false,
        interaction: { intersect: false, mode: 'index' },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: context => formatDate(context[0]?.raw?.x),
              label: context => formatValue(context.parsed.y, sensor.unit)
            },
          }
        },
        scales: {
          x: {
            grid: { display: false },
            type: 'linear',
            min: Date.now() - activeRange.value.hours * 60 * 60 * 1000,
            max: Date.now(),
            ticks: {
              stepSize: activeRange.value.tickMs,
              autoSkip: false,
              minRotation: 45,
              maxRotation: 60,
              callback: value => {
                const date = new Date(value)
                // Khung 1 phút: hiển thị tới giây để phân biệt các nốt cách nhau 5s.
                if (activeRange.value.hours < 1 / 24) {
                  return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                }
                return activeRange.value.hours >= 24
                  ? date.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
                  : date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
              }
            }
          },
          y: {
            title: { display: Boolean(sensor.unit), text: sensor.unit },
            ticks: { maxTicksLimit: 6 }
          }
        }
      }
    })
    chartInstances.set(sensor.dataType, chart)
  })
}

async function requestJson(url) {
  const token = localStorage.getItem('token') || sessionStorage.getItem('token')
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  })
  const result = await response.json()
  if (!response.ok || !result.success) {
    throw new Error(result.message || `Không thể tải dữ liệu (${response.status})`)
  }
  return result.data
}

async function loadMonitor(silent = false) {
  const sequence = ++loadSequence
  const id = route.params.id
  if (!silent) isLoading.value = true
  loadError.value = ''
  try {
    const [deviceResult, statsResult, sensorResult] = await Promise.all([
      requestJson(`/api/devices/${id}`),
      requestJson(`/api/devices/${id}/sensor-summary?hours=${activeRange.value.hours}`),
      requestJson(`/api/sensor-data?deviceId=${encodeURIComponent(id)}&hours=${activeRange.value.hours}&points=${activeRange.value.points}`)
    ])
    if (sequence !== loadSequence) return
    device.value = deviceResult
    sensorStats.value = statsResult
    sensorRecords.value = sensorResult
    if (!silent) isLoading.value = false
    await nextTick()
    if (sequence === loadSequence) renderCharts()
  } catch (error) {
    if (sequence === loadSequence) loadError.value = error.message || 'Không thể tải dữ liệu thiết bị'
  } finally {
    if (sequence === loadSequence && !silent) isLoading.value = false
  }
}

watch([() => route.params.id, selectedRange], () => loadMonitor(), { immediate: true })
onMounted(() => {
  refreshTimer = setInterval(() => loadMonitor(true), 10000)
})
onUnmounted(() => {
  clearInterval(refreshTimer)
  destroyCharts()
})
</script>

<style scoped>
.monitor-page {
  padding: 8px 0 32px;
}

.monitor-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 20px;
  margin-bottom: 24px;
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: 0;
  padding: 0;
  margin-bottom: 18px;
  background: transparent;
  color: #087f98;
  font-weight: 600;
  cursor: pointer;
}

.eyebrow {
  margin: 0 0 6px;
  color: #0786a0;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.monitor-header h1 {
  margin: 0;
  color: #17212b;
  font-size: 28px;
}

.device-code {
  margin: 6px 0 0;
  color: #64748b;
}

.range-control {
  display: grid;
  gap: 7px;
  color: #475569;
  font-size: 12px;
  font-weight: 600;
}

.range-control select {
  min-width: 150px;
  padding: 9px 12px;
  border: 1px solid #dbe2e8;
  border-radius: 8px;
  background: white;
  color: #17212b;
  font: inherit;
}

.device-info-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 24px;
}

.info-card,
.sensor-card {
  min-width: 0;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 1px 5px rgba(15, 23, 42, 0.08);
}

.info-card {
  display: grid;
  gap: 8px;
  padding: 16px;
}

.info-label,
.sensor-stats span {
  color: #64748b;
  font-size: 12px;
}

.info-card strong {
  overflow-wrap: anywhere;
  color: #17212b;
  font-size: 14px;
}

.info-card strong.online {
  color: #15803d;
}

.info-card strong.offline {
  color: #64748b;
}

.sensor-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.sensor-card {
  padding: 20px;
}

.sensor-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 12px;
}

.sensor-heading h2 {
  margin: 0 0 5px;
  color: #17212b;
  font-size: 17px;
}

.sensor-heading span,
.average-value small {
  color: #64748b;
  font-size: 12px;
}

.average-value {
  color: #087f98;
  text-align: right;
  white-space: nowrap;
}

.average-value small {
  display: block;
  margin-top: 3px;
  font-weight: 400;
}

.detail-chart {
  position: relative;
  height: 245px;
}

.sensor-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 12px;
  padding-top: 14px;
  border-top: 1px solid #e8edf1;
}

.sensor-stats > div {
  display: grid;
  gap: 5px;
}

.sensor-stats strong {
  color: #17212b;
  font-size: 15px;
}

.sensor-stats time {
  color: #64748b;
  font-size: 11px;
}

.state-message {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 150px;
  padding: 24px;
  border-radius: 12px;
  background: #fff;
  color: #64748b;
}

.error-message {
  color: #b91c1c;
}

.error-message button {
  border: 0;
  background: transparent;
  color: inherit;
  font-weight: 700;
  cursor: pointer;
}

@media (max-width: 1000px) {
  .device-info-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 700px) {
  .monitor-header {
    align-items: stretch;
    flex-direction: column;
  }

  .sensor-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 460px) {
  .device-info-grid {
    grid-template-columns: 1fr;
  }
}
</style>
