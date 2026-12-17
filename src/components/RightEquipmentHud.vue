<template>
  <aside class="right-equipment-hud" aria-label="设施与环境全息监控">
    <div id="warehouse-facilities" class="equipment-metrics" :class="{ 'panel-open': expanded }">
    <!-- 模块 1：月台泊位负荷 -->
    <div class="hud-card">
      <div class="hud-card-header">
        <div class="header-left">
          <span class="hud-icon amber">{{ dockIcon }}</span>
          <div>
            <div class="hud-title">{{ template.dockTitle }}</div>
            <div class="hud-subtitle">{{ template.dockSubtitle }}</div>
          </div>
        </div>
        <div class="status-badge amber">
          {{ template.docks.length }}/{{ template.docks.length }} {{ template.dockStatusLabel }}
        </div>
      </div>

      <div class="dock-list">
        <div
          v-for="(dock, index) in template.docks"
          :key="dock.name"
          class="dock-item"
          :class="{ active: index === 0 }"
        >
          <div class="dock-title-row">
            <span class="dock-name">{{ dock.name }}</span>
            <span class="dock-tag" :class="dock.tone">{{ dock.status }}</span>
          </div>
          <div class="dock-desc">{{ dock.desc }}</div>
        </div>
      </div>
    </div>

    <!-- 模块 2：恒温冷链气密环境 -->
    <div class="hud-card">
      <div class="hud-card-header">
        <div class="header-left">
          <span class="hud-icon teal">{{ conditionIcon }}</span>
          <div>
            <div class="hud-title">{{ template.coldTitle }}</div>
            <div class="hud-subtitle">{{ template.coldSubtitle }}</div>
          </div>
        </div>
        <div class="status-badge green">
          {{ template.coldStatusLabel }}
        </div>
      </div>

      <div class="temp-hero-row">
        <div class="temp-val-group">
          <span class="temp-val">{{ template.coldChain.temperature }}</span>
          <span class="temp-unit">{{ template.coldUnit }}</span>
        </div>
        <div class="temp-target">
          <span class="target-label">标准区间</span>
          <span class="target-range">{{ template.coldChain.target }}</span>
        </div>
      </div>

      <div class="env-metrics-grid">
        <div class="env-metric-item">
          <span class="env-label">{{ template.coldMetricLabels[0] }}</span>
          <span class="env-val">{{ template.coldChain.humidity }}</span>
        </div>
        <div class="env-metric-item">
          <span class="env-label">{{ template.coldMetricLabels[1] }}</span>
          <span class="env-val">{{ template.coldChain.pressure }}</span>
        </div>
        <div class="env-metric-item">
          <span class="env-label">{{ template.coldMetricLabels[2] }}</span>
          <span class="env-val green">{{ template.coldChain.redundancy }}</span>
        </div>
      </div>
    </div>

    <!-- 模块 3：设备运行健康 -->
    <div class="hud-card device-card">
      <div class="hud-card-header">
        <div class="header-left">
          <span class="hud-icon green">⚙️</span>
          <div>
            <div class="hud-title">{{ template.deviceTitle }}</div>
            <div class="hud-subtitle">{{ template.deviceSubtitle }}</div>
          </div>
        </div>
        <div class="status-badge green">健康度 {{ deviceHealth }}</div>
      </div>

      <div class="device-list">
        <div v-for="device in template.devices" :key="device.name" class="device-row" :title="device.detail">
          <div class="device-line">
            <span class="device-dot" :class="device.tone"></span>
            <span class="device-name">{{ device.name }}</span>
            <span class="device-detail">{{ device.detail }}</span>
            <span class="device-status" :class="device.tone">{{ device.status }}</span>
            <span class="device-value">{{ device.value }}</span>
          </div>
          <div class="device-track">
            <i :class="device.tone" :style="{ width: `${device.progress}%` }"></i>
          </div>
        </div>
      </div>
    </div>

    </div>

    <!-- 模块 4：3D 场景与视角控制坞 -->
    <div class="hud-card controls-card">
      <div class="hud-card-header compact">
        <div class="header-left">
          <span class="hud-icon cyan">🧭</span>
          <div>
            <div class="hud-title">3D 多维视角控制</div>
            <div class="hud-subtitle">SCENE PERSPECTIVE</div>
          </div>
        </div>
      </div>

      <div class="controls-action-grid">
        <button class="ctrl-btn" @click="$emit('zoom-in')" title="放大场景 (快捷键 +)">
          <span class="btn-icon">＋</span>
          <span class="btn-text">放大</span>
        </button>
        <button class="ctrl-btn" @click="$emit('zoom-out')" title="缩小场景 (快捷键 -)">
          <span class="btn-icon">－</span>
          <span class="btn-text">缩小</span>
        </button>
        <button
          class="ctrl-btn"
          :class="{ active: currentMode === 'reset' }"
          :aria-pressed="currentMode === 'reset'"
          @click="$emit('reset-view')"
          title="复位至等轴测全貌 (快捷键 0 / R)"
        >
          <span class="btn-icon">⟲</span>
          <span class="btn-text">复位</span>
        </button>
        <button
          class="ctrl-btn"
          :class="{ active: currentMode === 'top' }"
          :aria-pressed="currentMode === 'top'"
          @click="$emit('top-view')"
          title="切换为顶视平面 (快捷键 T)"
        >
          <span class="btn-icon">📐</span>
          <span class="btn-text">顶视</span>
        </button>
      </div>

      <button
        class="playback-btn"
        :class="{ paused: isPaused }"
        :aria-label="isPaused ? '恢复场景物流运动' : '暂停场景物流运动'"
        @click="$emit('toggle-play')"
        title="暂停/恢复场景内 AGV 与传送带运动 (快捷键 空格)"
      >
        <span class="playback-icon">{{ isPaused ? '▶' : '⏸' }}</span>
        <span class="playback-label">{{ isPaused ? '恢复场景物流运动' : '暂停场景物流运动' }}</span>
        <span class="playback-label-short" aria-hidden="true">{{ isPaused ? '继续' : '暂停' }}</span>
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { FactoryTemplate } from '../config/factoryTemplate';
import type { ViewMode } from '../types/warehouse';

const props = defineProps<{
  currentMode: ViewMode;
  isPaused: boolean;
  expanded: boolean;
  template: FactoryTemplate;
}>();

const dockIcon = computed(() => ({
  warehouse: '🚛',
  microgrid: '⚡',
  substation: '🔌',
  pump: '💧',
  meter: '🏭'
}[props.template.scene.kind]));

const conditionIcon = computed(() => ({
  warehouse: '❄️',
  microgrid: '🔋',
  substation: '🌡️',
  pump: '💧',
  meter: '📊'
}[props.template.scene.kind]));

const deviceHealth = computed(() => {
  const devices = props.template.devices;
  if (!devices.length) return '0%';
  const average = devices.reduce((sum, item) => sum + item.progress, 0) / devices.length;
  return `${Math.round(average)}%`;
});

defineEmits<{
  (e: 'zoom-in'): void;
  (e: 'zoom-out'): void;
  (e: 'reset-view'): void;
  (e: 'top-view'): void;
  (e: 'toggle-play'): void;
}>();

</script>

<style scoped>
.right-equipment-hud {
  position: absolute;
  top: 66px;
  right: 20px;
  z-index: 20;
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 290px;
  max-height: calc(100% - 256px);
  pointer-events: auto;
  user-select: none;
}

.equipment-metrics {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  gap: 12px;
  overflow-y: auto;
  padding-right: 3px;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 240, 255, 0.25) transparent;
}

.equipment-metrics::-webkit-scrollbar {
  width: 4px;
}
.equipment-metrics::-webkit-scrollbar-thumb {
  background: rgba(0, 240, 255, 0.25);
  border-radius: 2px;
}

.controls-card {
  flex-shrink: 0;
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

.hud-card::before {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  width: 32px;
  height: 2px;
  background: linear-gradient(270deg, #00f0ff, transparent);
}

.hud-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.hud-card-header.compact {
  margin-bottom: 8px;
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
.hud-icon.amber {
  background: rgba(245, 158, 11, 0.18);
  border: 1px solid rgba(245, 158, 11, 0.35);
}
.hud-icon.teal {
  background: rgba(20, 184, 166, 0.18);
  border: 1px solid rgba(20, 184, 166, 0.35);
}
.hud-icon.cyan {
  background: rgba(0, 240, 255, 0.18);
  border: 1px solid rgba(0, 240, 255, 0.35);
}
.hud-icon.green {
  background: rgba(16, 185, 129, 0.18);
  border: 1px solid rgba(16, 185, 129, 0.35);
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

/* 状态药丸 */
.status-badge {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 10px;
  font-family: ui-monospace, monospace;
}
.status-badge.amber {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.35);
}
.status-badge.green {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.35);
}

/* 月台列表 */
.dock-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.dock-item {
  background: rgba(0, 0, 0, 0.28);
  border: 1px solid rgba(255, 255, 255, 0.05);
  border-radius: 6px;
  padding: 6px 9px;
}
.dock-item.active {
  border-left: 2px solid #00f0ff;
}
.dock-title-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2px;
}
.dock-name {
  font-size: 11px;
  font-weight: 600;
  color: #e2e8f0;
}
.dock-tag {
  font-size: 9px;
  font-weight: 600;
  padding: 1px 5px;
  border-radius: 4px;
}
.dock-tag.green { background: rgba(16, 185, 129, 0.2); color: #34d399; }
.dock-tag.blue { background: rgba(59, 130, 246, 0.2); color: #60a5fa; }
.dock-tag.purple { background: rgba(168, 85, 247, 0.2); color: #c084fc; }

.dock-desc {
  font-size: 9px;
  color: #64748b;
}

/* 冷链温控行 */
.temp-hero-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: rgba(0, 0, 0, 0.25);
  border-radius: 6px;
  padding: 8px 12px;
  margin-bottom: 8px;
  border: 1px solid rgba(255, 255, 255, 0.05);
}
.temp-val-group {
  display: flex;
  align-items: baseline;
  gap: 4px;
}
.temp-val {
  font-size: 24px;
  font-weight: 800;
  color: #38bdf8;
  font-family: ui-monospace, monospace;
  text-shadow: 0 0 14px rgba(56, 189, 248, 0.4);
}
.temp-unit {
  font-size: 13px;
  color: #94a3b8;
  font-weight: 600;
}
.temp-target {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}
.target-label {
  font-size: 9px;
  color: #64748b;
}
.target-range {
  font-size: 11px;
  font-weight: 700;
  color: #cbd5e1;
  font-family: ui-monospace, monospace;
}

.env-metrics-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.env-metric-item {
  background: rgba(0, 0, 0, 0.22);
  border-radius: 6px;
  padding: 5px 4px;
  text-align: center;
  border: 1px solid rgba(255, 255, 255, 0.04);
}
.env-label {
  font-size: 9px;
  color: #64748b;
  display: block;
}
.env-val {
  font-size: 12px;
  font-weight: 700;
  color: #f1f5f9;
  font-family: ui-monospace, monospace;
  margin-top: 1px;
}
.env-val small {
  font-size: 9px;
  color: #94a3b8;
  font-weight: normal;
}
.env-val.green {
  color: #34d399;
}

/* 3D 视角操作坞 */
.controls-card {
  padding-bottom: 12px;
}
.controls-action-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  margin-bottom: 8px;
}
.ctrl-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  padding: 6px 2px;
  color: #cbd5e1;
  cursor: pointer;
  transition: all 0.18s ease;
}
.ctrl-btn:hover {
  background: rgba(0, 240, 255, 0.15);
  border-color: rgba(0, 240, 255, 0.45);
  color: #00f0ff;
  transform: translateY(-1px);
}
.ctrl-btn:active {
  transform: scale(0.95);
}
.ctrl-btn.active {
  background: rgba(0, 240, 255, 0.22);
  border-color: #00f0ff;
  color: #ffffff;
  box-shadow: 0 0 10px rgba(0, 240, 255, 0.35);
}
.btn-icon {
  font-size: 13px;
  font-weight: bold;
}
.btn-text {
  font-size: 10px;
  font-weight: 600;
}

.playback-btn {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: rgba(0, 240, 255, 0.10);
  border: 1px solid rgba(0, 240, 255, 0.3);
  border-radius: 6px;
  padding: 7px 12px;
  color: #00f0ff;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;
}
.playback-btn:hover {
  background: rgba(0, 240, 255, 0.22);
  border-color: #00f0ff;
  box-shadow: 0 0 12px rgba(0, 240, 255, 0.3);
}
.playback-btn.paused {
  background: rgba(245, 158, 11, 0.15);
  border-color: rgba(245, 158, 11, 0.4);
  color: #fbbf24;
}
.playback-icon {
  font-size: 12px;
}
.playback-label-short {
  display: none;
}

/* 设备运行健康 */
.device-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.device-row {
  min-width: 0;
}
.device-line {
  display: grid;
  grid-template-columns: 7px 58px minmax(0, 1fr) 30px 38px;
  align-items: center;
  gap: 5px;
  font-size: 9px;
}
.device-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 5px currentColor;
}
.device-dot.cyan, .device-status.cyan { color: #22d3ee; }
.device-dot.green, .device-status.green { color: #34d399; }
.device-dot.amber, .device-status.amber { color: #fbbf24; }
.device-dot.purple, .device-status.purple { color: #c084fc; }
.device-dot.red, .device-status.red { color: #fb7185; }
.device-name {
  color: #e2e8f0;
  font-weight: 600;
  white-space: nowrap;
}
.device-detail {
  color: #64748b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.device-status {
  font-weight: 700;
  text-align: center;
}
.device-value {
  color: #f1f5f9;
  font-family: ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.device-track {
  height: 3px;
  margin-top: 4px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}
.device-track i {
  display: block;
  height: 100%;
  border-radius: 2px;
}
.device-track i.cyan { background: #22d3ee; }
.device-track i.green { background: #34d399; }
.device-track i.amber { background: #fbbf24; }
.device-track i.purple { background: #c084fc; }
.device-track i.red { background: #fb7185; }
</style>
