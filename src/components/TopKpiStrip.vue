<template>
  <section class="top-kpi-strip" aria-label="全局实时关键指标">
    <div
      v-for="kpi in kpis"
      :key="kpi.label"
      class="kpi-cell"
      :class="`tone-${kpi.tone}`"
    >
      <span class="kpi-label">{{ kpi.label }}</span>
      <div class="kpi-value-row">
        <strong>{{ kpi.value }}</strong>
        <span v-if="kpi.unit" class="kpi-unit">{{ kpi.unit }}</span>
      </div>
      <span class="kpi-delta" :class="`delta-${kpi.deltaTone}`">{{ kpi.delta }}</span>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { TopKpi } from '../config/factoryTemplate';

defineProps<{
  kpis: TopKpi[];
}>();
</script>

<style scoped>
.top-kpi-strip {
  position: absolute;
  top: 62px;
  left: 50%;
  z-index: 22;
  display: flex;
  align-items: stretch;
  gap: 6px;
  width: min(860px, calc(100% - 660px));
  transform: translateX(-50%);
  padding: 6px;
  border: 1px solid rgba(0, 240, 255, 0.2);
  border-radius: 10px;
  background: linear-gradient(180deg, rgba(9, 16, 28, 0.88), rgba(11, 20, 34, 0.72));
  box-shadow: 0 8px 26px rgba(0, 0, 0, 0.32), inset 0 0 14px rgba(0, 240, 255, 0.03);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  pointer-events: none;
}

.kpi-cell {
  position: relative;
  flex: 1;
  min-width: 0;
  padding: 4px 8px 5px;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(255, 255, 255, 0.05);
  overflow: hidden;
}

.kpi-cell::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 18px;
  height: 2px;
  background: currentColor;
  opacity: 0.85;
}

.tone-cyan { color: #22d3ee; }
.tone-blue { color: #60a5fa; }
.tone-green { color: #34d399; }
.tone-amber { color: #fbbf24; }
.tone-purple { color: #c084fc; }
.tone-red { color: #fb7185; }

.kpi-label {
  display: block;
  color: #94a3b8;
  font-size: 10px;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kpi-value-row {
  display: flex;
  align-items: baseline;
  gap: 3px;
  margin-top: 2px;
  color: #f8fafc;
  font-variant-numeric: tabular-nums;
}

.kpi-value-row strong {
  font-size: 18px;
  line-height: 1.1;
  font-weight: 800;
  letter-spacing: 0.3px;
}

.kpi-unit {
  font-size: 10px;
  color: #94a3b8;
  font-weight: 600;
}

.kpi-delta {
  display: block;
  margin-top: 2px;
  font-size: 9px;
  font-weight: 700;
  white-space: nowrap;
}

.delta-good { color: #34d399; }
.delta-warn { color: #fbbf24; }
.delta-flat { color: #94a3b8; }
</style>
