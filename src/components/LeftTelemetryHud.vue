<template>
  <aside id="warehouse-operations" class="left-telemetry-hud" :class="{ 'panel-open': expanded }" aria-label="全息运营态势监控">
    <!-- 模块 1：今日仓储吞吐量 -->
    <div class="hud-card">
      <div class="hud-card-header">
        <div class="header-left">
          <span class="hud-icon blue">📦</span>
          <div>
            <div class="hud-title">{{ template.throughput.title }}</div>
            <div class="hud-subtitle">{{ template.throughput.subtitle }}</div>
          </div>
        </div>
        <div class="trend-badge positive">
          <span class="trend-arrow">↑</span> {{ template.throughput.trend }}
        </div>
      </div>

      <div class="kpi-hero-label">{{ template.throughput.heroLabel }}</div>
      <div class="kpi-hero-val">
        <span class="val-num">{{ template.throughput.total }}</span>
        <span class="val-unit">{{ template.throughput.unit }}</span>
      </div>

      <div class="throughput-split">
        <div class="split-col">
          <span class="split-label">{{ template.throughput.inboundLabel }}</span>
          <span class="split-val in">{{ template.throughput.inbound }}</span>
        </div>
        <div class="split-divider"></div>
        <div class="split-col">
          <span class="split-label">{{ template.throughput.outboundLabel }}</span>
          <span class="split-val out">{{ template.throughput.outbound }}</span>
        </div>
      </div>

      <div class="progress-section">
        <div class="progress-info">
          <span>{{ template.throughput.targetLabel }} ({{ template.throughput.target }})</span>
          <span class="progress-pct">{{ template.throughput.achieved }}</span>
        </div>
        <div class="hud-progress-track">
          <div class="hud-progress-bar cyan-glow" :style="{ width: template.throughput.achieved }"></div>
        </div>
      </div>
    </div>

    <!-- 模块 2：AGV 运力实时态势 -->
    <div class="hud-card">
      <div class="hud-card-header">
        <div class="header-left">
          <span class="hud-icon cyan">🤖</span>
          <div>
            <div class="hud-title">现场移动单元调度</div>
            <div class="hud-subtitle">MOBILE UNIT DISPATCH</div>
          </div>
        </div>
        <div class="status-badge live">
          <span class="pulse-dot"></span> {{ fleet.vehicles.length }} 台在线
        </div>
      </div>

      <div class="agv-status-grid">
        <div
          v-for="mode in template.fleetModes"
          :key="mode.key"
          class="status-cell"
          :class="mode.tone"
        >
          <div class="cell-num">{{ counts[mode.key] }} <small>台</small></div>
          <div class="cell-desc">{{ mode.label }}</div>
        </div>
      </div>

      <div class="agv-meta-row">
        <div class="meta-item">
          <span class="meta-label">仿真状态</span>
          <span class="meta-val" :class="{ green: !isPaused }">{{ isPaused ? '已暂停' : '运行中' }}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">平均车速</span>
          <span class="meta-val">{{ (isPaused ? 0 : fleet.speed).toFixed(2) }} m/s</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">巡线周期</span>
          <span class="meta-val">{{ fleet.lapSeconds.toFixed(1) }} s</span>
        </div>
      </div>
    </div>

    <!-- 模块 3：高位立体立垛库容 -->
    <div class="hud-card">
      <div class="hud-card-header">
        <div class="header-left">
          <span class="hud-icon indigo">🏭</span>
          <div>
            <div class="hud-title">{{ template.capacity.title }}</div>
            <div class="hud-subtitle">{{ template.capacity.subtitle }}</div>
          </div>
        </div>
        <div class="capacity-rate">
          <span class="rate-num">{{ template.capacity.rate }}</span>%
        </div>
      </div>

      <div class="progress-section compact">
        <div class="progress-info">
          <span>{{ template.capacity.utilizationLabel }} ({{ template.capacity.used }} / {{ template.capacity.total }})</span>
          <span class="progress-pct">剩余 {{ template.capacity.remaining }}</span>
        </div>
        <div class="hud-progress-track">
          <div class="hud-progress-bar emerald-glow" :style="{ width: `${template.capacity.rate}%` }"></div>
        </div>
      </div>

      <div class="pallet-meta-row">
        <div v-for="zone in template.capacity.zones" :key="zone.label" class="pallet-stat">
          <span class="p-dot" :class="zone.tone"></span>
          <span class="p-label">{{ zone.label }}:</span>
          <span class="p-val" :class="{ highlight: zone.tone === 'cyan' }">{{ zone.value }}</span>
        </div>
      </div>
    </div>

    <!-- 模块 4：库区负荷热力矩阵 -->
    <div class="hud-card zone-card">
      <div class="hud-card-header">
        <div class="header-left">
          <span class="hud-icon indigo">🧱</span>
          <div>
            <div class="hud-title">区域负荷热力</div>
            <div class="hud-subtitle">ZONE LOAD MATRIX</div>
          </div>
        </div>
        <div class="trend-badge positive">{{ template.zoneLoad.rows.length }} 类库区</div>
      </div>

      <div class="heatmap">
        <div class="heat-row heat-head">
          <span></span>
          <span v-for="column in template.zoneLoad.columns" :key="column">{{ column }}</span>
        </div>
        <div v-for="row in template.zoneLoad.rows" :key="row.name" class="heat-row">
          <span class="heat-name">{{ row.name }}</span>
          <span
            v-for="(value, index) in row.values"
            :key="index"
            class="heat-cell"
            :style="heatStyle(value)"
            :title="`${row.name} ${template.zoneLoad.columns[index]}区 ${value}%`"
          >{{ value }}</span>
        </div>
      </div>

      <div class="heat-legend">
        <span>低</span>
        <i></i>
        <span>高</span>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { FactoryTemplate } from '../config/factoryTemplate';
import type { AgvFleet, AgvPhase } from '../types/warehouse';

const props = defineProps<{
  fleet: AgvFleet;
  isPaused: boolean;
  expanded: boolean;
  template: FactoryTemplate;
}>();

const counts = computed<Record<AgvPhase, number>>(() => {
  const totals: Record<AgvPhase, number> = { loaded: 0, returning: 0, pickup: 0 };
  for (const vehicle of props.fleet.vehicles) totals[vehicle.phase]++;
  return totals;
});

function heatStyle(value: number) {
  const alpha = 0.12 + value / 100 * 0.42;
  const rgb = value >= 85 ? '244, 63, 94' : value >= 70 ? '251, 191, 36' : '0, 240, 255';
  return {
    background: `rgba(${rgb}, ${alpha.toFixed(2)})`,
    borderColor: `rgba(${rgb}, ${Math.min(0.9, alpha + 0.2).toFixed(2)})`
  };
}
</script>

<style scoped>
.left-telemetry-hud {
  position: absolute;
  top: 66px;
  left: 20px;
  z-index: 20;
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 290px;
  max-height: calc(100% - 256px);
  overflow-y: auto;
  padding-right: 3px;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 240, 255, 0.25) transparent;
  pointer-events: auto;
  user-select: none;
}

.left-telemetry-hud::-webkit-scrollbar {
  width: 4px;
}
.left-telemetry-hud::-webkit-scrollbar-thumb {
  background: rgba(0, 240, 255, 0.25);
  border-radius: 2px;
}

/* 赛博微晶卡片基础 */
.hud-card {
  flex-shrink: 0;
  background: linear-gradient(135deg, rgba(11, 18, 30, 0.88) 0%, rgba(15, 23, 42, 0.78) 100%);
  border: 1px solid rgba(0, 240, 255, 0.22);
  border-radius: 12px;
  padding: 13px 15px;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.42), inset 0 0 12px rgba(0, 240, 255, 0.04);
  position: relative;
  overflow: hidden;
  transition: border-color 0.25s, transform 0.2s;
}

.hud-card:hover {
  border-color: rgba(0, 240, 255, 0.45);
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.5), 0 0 15px rgba(0, 240, 255, 0.12);
}

/* 顶部科技光角 */
.hud-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 32px;
  height: 2px;
  background: linear-gradient(90deg, #00f0ff, transparent);
}

.hud-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 9px;
}

.hud-icon {
  width: 26px;
  height: 26px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  flex-shrink: 0;
}
.hud-icon.blue {
  background: rgba(59, 130, 246, 0.18);
  border: 1px solid rgba(59, 130, 246, 0.35);
}
.hud-icon.cyan {
  background: rgba(0, 240, 255, 0.18);
  border: 1px solid rgba(0, 240, 255, 0.35);
}
.hud-icon.indigo {
  background: rgba(99, 102, 241, 0.18);
  border: 1px solid rgba(99, 102, 241, 0.35);
}

.hud-title {
  font-size: 13px;
  font-weight: 700;
  color: #f1f5f9;
  letter-spacing: 0.4px;
  line-height: 1.2;
}

.hud-subtitle {
  font-size: 9px;
  color: #64748b;
  font-family: ui-monospace, monospace;
  letter-spacing: 0.8px;
  margin-top: 1px;
}

/* 趋势胶囊 */
.trend-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 10px;
  font-family: ui-monospace, monospace;
}
.trend-badge.positive {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.35);
}
.trend-arrow {
  font-size: 12px;
  margin-right: 1px;
}

/* 核心巨大数值 */
.kpi-hero-label {
  font-size: 10px;
  color: #64748b;
  margin-bottom: 1px;
}
.kpi-hero-val {
  display: flex;
  align-items: baseline;
  gap: 5px;
  margin-bottom: 8px;
}
.val-num {
  font-size: 26px;
  font-weight: 800;
  color: #ffffff;
  font-family: ui-monospace, monospace;
  letter-spacing: 0.5px;
  text-shadow: 0 0 16px rgba(0, 240, 255, 0.35);
}
.val-unit {
  font-size: 12px;
  color: #94a3b8;
  font-weight: 600;
}

/* 入库/出库分项 */
.throughput-split {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(0, 0, 0, 0.25);
  border-radius: 6px;
  padding: 6px 12px;
  margin-bottom: 10px;
  border: 1px solid rgba(255, 255, 255, 0.05);
}
.split-col {
  display: flex;
  flex-direction: column;
}
.split-label {
  font-size: 10px;
  color: #64748b;
}
.split-val {
  font-size: 13px;
  font-weight: 700;
  font-family: ui-monospace, monospace;
}
.split-val.in { color: #38bdf8; }
.split-val.out { color: #a78bfa; }
.split-divider {
  width: 1px;
  height: 20px;
  background: rgba(255, 255, 255, 0.1);
}

/* 进度条组 */
.progress-section {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.progress-section.compact {
  margin-bottom: 8px;
}
.progress-info {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: #94a3b8;
}
.progress-pct {
  color: #00f0ff;
  font-weight: 700;
  font-family: ui-monospace, monospace;
}
.hud-progress-track {
  width: 100%;
  height: 5px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 3px;
  overflow: hidden;
}
.hud-progress-bar {
  height: 100%;
  border-radius: 3px;
  transition: width 0.4s ease;
}
.hud-progress-bar.cyan-glow {
  background: linear-gradient(90deg, #0284c7, #00f0ff);
  box-shadow: 0 0 8px rgba(0, 240, 255, 0.6);
}
.hud-progress-bar.emerald-glow {
  background: linear-gradient(90deg, #059669, #10b981);
  box-shadow: 0 0 8px rgba(16, 185, 129, 0.6);
}

/* AGV 网格与指示 */
.status-badge.live {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 10px;
  font-weight: 700;
  color: #34d399;
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(16, 185, 129, 0.35);
  padding: 2px 7px;
  border-radius: 12px;
}
.pulse-dot {
  width: 6px;
  height: 6px;
  background: #10b981;
  border-radius: 50%;
  box-shadow: 0 0 6px #10b981;
  animation: pulse 1.8s infinite ease-in-out;
}
@keyframes pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.4; transform: scale(1.3); }
}

.agv-status-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  margin-bottom: 8px;
}
.status-cell {
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 6px;
  padding: 6px 4px;
  text-align: center;
}
.status-cell.cyan { border-top: 2px solid #00f0ff; }
.status-cell.purple { border-top: 2px solid #a855f7; }
.status-cell.amber { border-top: 2px solid #f59e0b; }

.cell-num {
  font-size: 15px;
  font-weight: 800;
  color: #ffffff;
  font-family: ui-monospace, monospace;
}
.cell-num small {
  font-size: 10px;
  color: #94a3b8;
  font-weight: normal;
}
.cell-desc {
  font-size: 9px;
  color: #94a3b8;
  margin-top: 2px;
}

.agv-meta-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 10px;
  padding-top: 6px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}
.meta-item {
  display: flex;
  flex-direction: column;
}
.meta-label {
  color: #64748b;
  font-size: 9px;
}
.meta-val {
  color: #cbd5e1;
  font-weight: 700;
  font-family: ui-monospace, monospace;
}
.meta-val.green {
  color: #34d399;
}

/* 货架利用率 */
.capacity-rate {
  font-size: 16px;
  font-weight: 800;
  color: #10b981;
  font-family: ui-monospace, monospace;
  text-shadow: 0 0 10px rgba(16, 185, 129, 0.4);
}
.pallet-meta-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 6px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}
.pallet-stat {
  display: flex;
  align-items: center;
  font-size: 10px;
  gap: 6px;
}
.p-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
}
.p-dot.amber { background: #f59e0b; box-shadow: 0 0 5px #f59e0b; }
.p-dot.blue { background: #3b82f6; box-shadow: 0 0 5px #3b82f6; }
.p-dot.cyan { background: #00f0ff; box-shadow: 0 0 5px #00f0ff; }
.p-label { color: #94a3b8; }
.p-val { color: #e2e8f0; font-family: ui-monospace, monospace; font-weight: 600; margin-left: auto; }
.p-val.highlight { color: #00f0ff; font-weight: 700; }

/* 库区负荷热力矩阵 */
.zone-card .hud-card-header {
  margin-bottom: 8px;
}
.heatmap {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.heat-row {
  display: grid;
  grid-template-columns: 62px repeat(6, minmax(0, 1fr));
  gap: 4px;
  align-items: center;
}
.heat-head {
  font-size: 9px;
  color: #64748b;
  font-family: ui-monospace, monospace;
  text-align: center;
}
.heat-name {
  font-size: 9px;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.heat-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 18px;
  border: 1px solid;
  border-radius: 4px;
  color: #e2e8f0;
  font-size: 9px;
  font-family: ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
}
.heat-legend {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 7px;
  font-size: 9px;
  color: #64748b;
}
.heat-legend i {
  flex: 1;
  height: 4px;
  border-radius: 2px;
  background: linear-gradient(90deg, rgba(0, 240, 255, 0.16), rgba(251, 191, 36, 0.68), rgba(244, 63, 94, 0.9));
}
</style>
