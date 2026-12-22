<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import {
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip
} from 'chart.js'
import { useAppState } from '@/composables/useAppState.js'

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
  Legend
)

const props = defineProps({
  labels: {
    type: Array,
    default: () => []
  },
  datasets: {
    type: Array,
    default: () => []
  },
  unit: {
    type: String,
    default: ''
  },
  valueFormatter: {
    type: Function,
    default: null
  },
  yMin: {
    type: Number,
    default: 0
  },
  yMax: {
    type: Number,
    default: undefined
  },
  height: {
    type: Number,
    default: 220
  },
  showLegend: {
    type: Boolean,
    default: true
  }
})

const { effectiveTheme, t } = useAppState()
const canvasRef = ref(null)
let chartInstance = null

const getThemeColors = () => {
  const dark = effectiveTheme.value === 'dark'
  return {
    grid: dark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.06)',
    tick: dark ? '#8291a7' : '#8c95a4',
    tooltipBg: dark ? '#1a212b' : '#ffffff',
    tooltipBorder: dark ? '#2d3748' : '#e8ebef',
    tooltipText: dark ? '#f1f5f9' : '#111827',
    legendText: dark ? '#cbd5e1' : '#4b5563'
  }
}

const buildChartOptions = () => {
  const c = getThemeColors()
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: {
      mode: 'index',
      intersect: false
    },
    plugins: {
      legend: {
        display: props.showLegend && props.datasets.length > 0,
        position: 'top',
        align: 'end',
        labels: {
          color: c.legendText,
          boxWidth: 8,
          boxHeight: 8,
          usePointStyle: true,
          pointStyle: 'circle',
          padding: 12,
          font: { size: 11.5 }
        }
      },
      tooltip: {
        backgroundColor: c.tooltipBg,
        borderColor: c.tooltipBorder,
        borderWidth: 1,
        titleColor: c.tooltipText,
        bodyColor: c.tooltipText,
        padding: 10,
        cornerRadius: 10,
        displayColors: true,
        boxWidth: 7,
        boxHeight: 7,
        callbacks: {
          label(ctx) {
            const label = ctx.dataset?.label || ''
            const raw = ctx.raw
            if (raw === null || raw === undefined) {
              return ` ${label}: ${t('timeout')}`
            }
            if (typeof props.valueFormatter === 'function') {
              return ` ${label}: ${props.valueFormatter(raw)}`
            }
            return ` ${label}: ${raw}${props.unit}`
          }
        }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        border: { display: false },
        ticks: {
          color: c.tick,
          maxTicksLimit: 7,
          maxRotation: 0,
          font: { size: 10.5 }
        }
      },
      y: {
        min: props.yMin,
        max: props.yMax,
        border: { display: false },
        grid: { color: c.grid },
        ticks: {
          color: c.tick,
          maxTicksLimit: 5,
          font: { size: 10.5 },
          callback(value) {
            if (typeof props.valueFormatter === 'function') {
              return props.valueFormatter(value)
            }
            return `${value}${props.unit}`
          }
        }
      }
    }
  }
}

const renderChart = () => {
  if (!canvasRef.value) return
  if (chartInstance) {
    chartInstance.destroy()
    chartInstance = null
  }
  chartInstance = new Chart(canvasRef.value.getContext('2d'), {
    type: 'line',
    data: {
      labels: props.labels,
      datasets: props.datasets.map((ds) => ({
        spanGaps: false,
        borderWidth: 1.8,
        pointRadius: 0,
        pointHoverRadius: 3.5,
        tension: 0.25,
        ...ds
      }))
    },
    options: buildChartOptions()
  })
}

watch(
  [() => props.labels, () => props.datasets, effectiveTheme],
  () => {
    if (!chartInstance) {
      renderChart()
      return
    }
    chartInstance.data.labels = props.labels
    chartInstance.data.datasets = props.datasets.map((ds) => ({
      spanGaps: false,
      borderWidth: 1.8,
      pointRadius: 0,
      pointHoverRadius: 3.5,
      tension: 0.25,
      ...ds
    }))
    chartInstance.options = buildChartOptions()
    chartInstance.update('none')
  },
  { deep: false }
)

onMounted(renderChart)
onUnmounted(() => {
  if (chartInstance) {
    chartInstance.destroy()
    chartInstance = null
  }
})
</script>

<template>
  <div class="metric-chart" :style="{ height: `${height}px` }">
    <canvas ref="canvasRef"></canvas>
  </div>
</template>

<style scoped>
.metric-chart {
  position: relative;
  width: 100%;
}
</style>
