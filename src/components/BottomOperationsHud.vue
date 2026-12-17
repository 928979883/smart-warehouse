<template>
  <section class="bottom-operations-hud" aria-label="底部运营趋势与告警通栏">
    <div class="bottom-panel trend-panel">
      <div class="panel-header">
        <div class="header-left">
          <span class="panel-icon cyan">📈</span>
          <div>
            <div class="panel-title">{{ template.trend.title }}</div>
            <div class="panel-subtitle">{{ template.trend.subtitle }}</div>
          </div>
        </div>
        <span class="panel-badge">近 12 小时</span>
      </div>

      <div class="chart-body">
        <svg class="trend-svg" viewBox="0 0 520 74" preserveAspectRatio="none" aria-hidden="true">
          <line v-for="y in [10, 28, 46, 64]" :key="y" x1="0" :y1="y" x2="520" :y2="y" class="grid-line" />
          <polyline :points="inboundPoints" class="trend-line inbound" />
          <polyline :points="outboundPoints" class="trend-line outbound" />
        </svg>
        <div class="chart-axis">
          <span
            v-for="(label, index) in template.trend.labels"
            :key="label"
            :class="{ 'axis-major': index % 2 === 0 }"
          >{{ label.slice(0, 2) }}</span>
        </div>
        <div class="chart-legend">
          <span><i class="legend-dot inbound"></i>{{ template.trend.inboundLabel }}</span>
          <span><i class="legend-dot outbound"></i>{{ template.trend.outboundLabel }}</span>
          <span class="chart-hint">滚轮缩放 · 点击设备查看状态</span>
        </div>
      </div>
    </div>

    <div class="bottom-panel flow-panel">
      <div class="panel-header">
        <div class="header-left">
          <span class="panel-icon amber">{{ flowIcon }}</span>
          <div>
            <div class="panel-title">{{ template.dockFlow.title }}</div>
            <div class="panel-subtitle">{{ template.dockFlow.subtitle }}</div>
          </div>
        </div>
        <span class="panel-badge amber">{{ template.dockFlow.utilizationLabel }} {{ template.dockFlow.utilization }}</span>
      </div>

      <div class="flow-grid">
        <div class="flow-cell">
          <strong>{{ template.dockFlow.incoming }}</strong>
          <span>{{ template.dockFlow.cellLabels[0] }}</span>
        </div>
        <div class="flow-cell">
          <strong>{{ template.dockFlow.loading }}</strong>
          <span>{{ template.dockFlow.cellLabels[1] }}</span>
        </div>
        <div class="flow-cell">
          <strong>{{ template.dockFlow.waiting }}</strong>
          <span>{{ template.dockFlow.cellLabels[2] }}</span>
        </div>
        <div class="flow-cell alert">
          <strong>{{ template.dockFlow.exception }}</strong>
          <span>{{ template.dockFlow.cellLabels[3] }}</span>
        </div>
      </div>

      <div class="flow-meta">
        <span>{{ template.dockFlow.durationLabel }}</span>
        <strong>{{ template.dockFlow.avgMinutes }} min</strong>
      </div>
      <div class="mini-progress">
        <i :style="{ width: template.dockFlow.utilization }"></i>
      </div>
    </div>

    <div class="bottom-panel alarm-panel">
      <div class="panel-header">
        <div class="header-left">
          <span class="panel-icon red">🚨</span>
          <div>
            <div class="panel-title">实时事件流</div>
            <div class="panel-subtitle">LIVE EVENTS · WMS / WCS / IoT / TMS</div>
          </div>
        </div>
        <span class="panel-badge red">{{ template.alarms.length }} 条动态</span>
      </div>

      <div class="alarm-list">
        <div
          v-for="alarm in template.alarms"
          :key="alarm.time + alarm.text"
          class="alarm-row"
          :class="`alarm-${alarm.tone}`"
        >
          <span class="alarm-time">{{ alarm.time }}</span>
          <span class="alarm-level">{{ alarm.level }}</span>
          <span class="alarm-source">{{ alarm.source }}</span>
          <span class="alarm-text">{{ alarm.text }}</span>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { FactoryTemplate } from '../config/factoryTemplate';

const props = defineProps<{
  template: FactoryTemplate;
}>();

const flowIcon = computed(() => ({
  warehouse: '🚚',
  microgrid: '🔌',
  substation: '⚡',
  pump: '💧',
  meter: '⚙️'
}[props.template.scene.kind]));

function buildPoints(values: number[]) {
  if (!values.length) return '';
  const step = values.length > 1 ? 520 / (values.length - 1) : 0;
  return values
    .map((value, index) => `${(index * step).toFixed(1)},${(66 - Math.min(100, Math.max(0, value)) * 0.56).toFixed(1)}`)
    .join(' ');
}

const inboundPoints = computed(() => buildPoints(props.template.trend.inbound));
const outboundPoints = computed(() => buildPoints(props.template.trend.outbound));
</script>

<style scoped>
.bottom-operations-hud {
  position: absolute;
  left: 20px;
  right: 20px;
  bottom: 18px;
  z-index: 20;
  display: grid;
  grid-template-columns: 1.35fr 1fr 1.3fr;
  gap: 12px;
  height: 160px;
  pointer-events: auto;
}

.bottom-panel {
  min-width: 0;
  padding: 11px 14px;
  border: 1px solid rgba(0, 240, 255, 0.2);
  border-radius: 12px;
  background: linear-gradient(135deg, rgba(11, 18, 30, 0.9), rgba(15, 23, 42, 0.8));
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.42), inset 0 0 12px rgba(0, 240, 255, 0.03);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  overflow: hidden;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.panel-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  font-size: 12px;
  flex-shrink: 0;
}
.panel-icon.cyan { background: rgba(0, 240, 255, 0.14); border: 1px solid rgba(0, 240, 255, 0.32); }
.panel-icon.amber { background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.32); }
.panel-icon.red { background: rgba(244, 63, 94, 0.14); border: 1px solid rgba(244, 63, 94, 0.32); }

.panel-title {
  font-size: 12px;
  font-weight: 700;
  color: #f1f5f9;
  line-height: 1.2;
  white-space: nowrap;
}

.panel-subtitle {
  font-size: 9px;
  color: #64748b;
  font-family: ui-monospace, monospace;
  letter-spacing: 0.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.panel-badge {
  flex-shrink: 0;
  padding: 2px 7px;
  border-radius: 10px;
  font-size: 9px;
  font-weight: 700;
  color: #22d3ee;
  background: rgba(0, 240, 255, 0.1);
  border: 1px solid rgba(0, 240, 255, 0.28);
}
.panel-badge.amber { color: #fbbf24; background: rgba(245, 158, 11, 0.12); border-color: rgba(245, 158, 11, 0.3); }
.panel-badge.red { color: #fb7185; background: rgba(244, 63, 94, 0.12); border-color: rgba(244, 63, 94, 0.3); }

/* 趋势图 */
.chart-body {
  height: 108px;
  display: flex;
  flex-direction: column;
}

.trend-svg {
  width: 100%;
  height: 62px;
  overflow: visible;
}

.grid-line {
  stroke: rgba(148, 163, 184, 0.14);
  stroke-width: 1;
  stroke-dasharray: 3 5;
}

.trend-line {
  fill: none;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
.trend-line.inbound { stroke: #22d3ee; filter: drop-shadow(0 0 4px rgba(34, 211, 238, 0.6)); }
.trend-line.outbound { stroke: #a78bfa; filter: drop-shadow(0 0 4px rgba(167, 139, 250, 0.55)); }

.chart-axis {
  display: flex;
  justify-content: space-between;
  margin-top: 2px;
  font-size: 9px;
  color: #64748b;
  font-family: ui-monospace, monospace;
}
.chart-axis span {
  visibility: hidden;
}
.chart-axis .axis-major {
  visibility: visible;
}

.chart-legend {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: auto;
  font-size: 9px;
  color: #94a3b8;
}
.legend-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  margin-right: 4px;
}
.legend-dot.inbound { background: #22d3ee; }
.legend-dot.outbound { background: #a78bfa; }
.chart-hint {
  margin-left: auto;
  color: #64748b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 月台车辆 */
.flow-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}
.flow-cell {
  padding: 5px 4px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.26);
  border: 1px solid rgba(255, 255, 255, 0.05);
  text-align: center;
}
.flow-cell strong {
  display: block;
  font-size: 15px;
  color: #f8fafc;
  font-family: ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
}
.flow-cell span {
  display: block;
  margin-top: 1px;
  font-size: 9px;
  color: #94a3b8;
}
.flow-cell.alert strong { color: #fb7185; }

.flow-meta {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-top: 9px;
  font-size: 10px;
  color: #94a3b8;
}
.flow-meta strong {
  color: #fbbf24;
  font-family: ui-monospace, monospace;
  font-size: 12px;
}
.mini-progress {
  height: 4px;
  margin-top: 5px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}
.mini-progress i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #d97706, #fbbf24);
}

/* 事件流 */
.alarm-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.alarm-row {
  display: grid;
  grid-template-columns: 40px 34px 42px minmax(0, 1fr);
  align-items: center;
  gap: 6px;
  min-height: 22px;
  padding: 3px 7px;
  border-radius: 5px;
  background: rgba(0, 0, 0, 0.24);
  border-left: 2px solid currentColor;
  font-size: 10px;
}
.alarm-time {
  color: #94a3b8;
  font-family: ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
}
.alarm-level {
  font-weight: 700;
  text-align: center;
}
.alarm-source {
  color: #64748b;
  font-family: ui-monospace, monospace;
  text-align: center;
}
.alarm-text {
  color: #e2e8f0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.alarm-cyan { color: #22d3ee; }
.alarm-green { color: #34d399; }
.alarm-amber { color: #fbbf24; }
.alarm-red { color: #fb7185; }
.alarm-purple { color: #c084fc; }
</style>
