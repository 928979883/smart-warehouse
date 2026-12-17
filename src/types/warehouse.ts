export interface EntityDataRow {
  l: string;
  v: string;
  blue?: boolean;
  green?: boolean;
  progress?: number;
}

export interface EntityDetail {
  title: string;
  sub: string;
  tag: string;
  rows: EntityDataRow[];
}

export type EntityKey =
  | 'pc_workstation'
  | 'conveyor_dock1'
  | 'pallet_east'
  | 'pallet_south'
  | 'truck_dock1'
  | 'truck_dock2'
  | 'outbound_truck'
  | 'agv_robot'
  | 'cold_storage'
  | 'solar_array'
  | 'battery_cabinet'
  | 'charging_pile'
  | 'power_distribution'
  | 'hv_switchgear'
  | 'main_transformer'
  | 'lv_switchgear'
  | 'cable_trench'
  | 'clear_well'
  | 'pump_group'
  | 'dosing_room'
  | 'surge_tank'
  | 'smt_line'
  | 'plugin_welding'
  | 'meter_assembly'
  | 'withstand_test'
  | 'aging_room'
  | 'calibration_bench'
  | 'packing_line'
  | 'smart_cockpit';

export type ViewMode = 'reset' | 'top' | 'custom';

export type AgvPhase = 'pickup' | 'loaded' | 'returning';

export interface AgvStatus {
  id: number;
  phase: AgvPhase;
  hasCargo: boolean;
}

export interface AgvFleet {
  vehicles: AgvStatus[];
  speed: number;
  lapSeconds: number;
}

export interface EntitySelection {
  key: EntityKey;
  agvId?: number;
}

export interface PopupState {
  visible: boolean;
  entityKey: EntityKey | null;
  detail: EntityDetail | null;
  anchorWorldPos: [number, number, number];
  isMoving: boolean;
}

export interface KpiItem {
  icon: string;
  iconBg: string;
  title: string;
  value: string;
  unit: string;
  badge?: string;
  badgeType?: 'green' | 'blue' | 'amber';
  trend?: string;
}
