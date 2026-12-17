import type { AgvPhase } from '../types/warehouse';

/**
 * 厂房模板配置中心。
 * 已按 E 盘真实工作项目归纳为四类原型：自动化仓储、零碳微电网、矿区变电站、供水泵房。
 * 切换厂房时只改这里的 profile；3D 场景与 HUD 都会同步刷新。
 */
export type PanelTone = 'cyan' | 'blue' | 'green' | 'amber' | 'purple' | 'red';
export type FactoryKind = 'warehouse' | 'microgrid' | 'substation' | 'pump' | 'meter';

export interface SceneProfile {
  kind: FactoryKind;
  accent: string;
  zoneLabels: string[];
  zoneAnchors: [number, number, number][];
  zoneSizes: [number, number][];
  dockLabels: string[];
  dockAnchors: [number, number, number][];
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
}

export interface SiteProfile {
  name: string;
  code: string;
  modeLabel: string;
  weatherIcon: string;
  weatherTemp: string;
  weatherText: string;
}

export interface TopKpi {
  label: string;
  value: string;
  unit?: string;
  delta: string;
  deltaTone: 'good' | 'warn' | 'flat';
  tone: PanelTone;
}

export interface ThroughputProfile {
  title: string;
  subtitle: string;
  heroLabel: string;
  inboundLabel: string;
  outboundLabel: string;
  targetLabel: string;
  total: string;
  unit: string;
  inbound: string;
  outbound: string;
  target: string;
  achieved: string;
  trend: string;
}

export interface FleetMode {
  key: AgvPhase;
  label: string;
  tone: PanelTone;
}

export interface CapacityProfile {
  title: string;
  subtitle: string;
  utilizationLabel: string;
  rate: string;
  used: string;
  total: string;
  remaining: string;
  zones: { label: string; value: string; tone: PanelTone }[];
}

export interface ZoneLoadProfile {
  columns: string[];
  rows: { name: string; values: number[] }[];
}

export interface DockProfile {
  name: string;
  status: string;
  desc: string;
  tone: PanelTone;
}

export interface ColdChainProfile {
  temperature: string;
  target: string;
  humidity: string;
  pressure: string;
  redundancy: string;
}

export interface DeviceProfile {
  name: string;
  status: string;
  detail: string;
  value: string;
  progress: number;
  tone: PanelTone;
}

export interface TrendProfile {
  title: string;
  subtitle: string;
  inboundLabel: string;
  outboundLabel: string;
  labels: string[];
  inbound: number[];
  outbound: number[];
}

export interface AlarmProfile {
  time: string;
  level: string;
  source: string;
  text: string;
  tone: PanelTone;
}

export interface DockFlowProfile {
  title: string;
  subtitle: string;
  cellLabels: [string, string, string, string];
  durationLabel: string;
  utilizationLabel: string;
  incoming: number;
  loading: number;
  waiting: number;
  exception: number;
  utilization: string;
  avgMinutes: number;
}

export interface FactoryTemplate {
  id: string;
  label: string;
  modelUrl: string;
  scene: SceneProfile;
  site: SiteProfile;
  kpis: TopKpi[];
  throughput: ThroughputProfile;
  fleetModes: FleetMode[];
  capacity: CapacityProfile;
  zoneLoad: ZoneLoadProfile;
  dockTitle: string;
  dockSubtitle: string;
  dockStatusLabel: string;
  docks: DockProfile[];
  coldTitle: string;
  coldSubtitle: string;
  coldUnit: string;
  coldStatusLabel: string;
  coldMetricLabels: [string, string, string];
  coldChain: ColdChainProfile;
  deviceTitle: string;
  deviceSubtitle: string;
  devices: DeviceProfile[];
  trend: TrendProfile;
  alarms: AlarmProfile[];
  dockFlow: DockFlowProfile;
}

const timeLabels = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'];

const warehouseTemplate: FactoryTemplate = {
  id: 'WH-A01',
  label: '自动化仓储中心',
  modelUrl: '/smart_warehouse.glb',
  scene: {
    kind: 'warehouse',
    accent: '#00f0ff',
    zoneLabels: ['A区 常温存储', 'B区 恒温缓存', 'C区 冷链存储', 'D区 危险品库'],
    zoneAnchors: [[11.3, 2.4, -2.2], [-2.2, 1.8, -8.2], [6.4, 4.0, -5.4], [-10.8, 1.8, 7.0]],
    zoneSizes: [[7, 8], [4, 3], [11, 9], [3, 2]],
    dockLabels: ['D1 收货月台', 'D2 冷链月台', 'D3 发货月台'],
    dockAnchors: [[-8.5, 1.3, -5.5], [15.8, 2.4, 3.0], [15.8, 2.4, 8.0]],
    cameraPosition: [56, 44, 54],
    cameraTarget: [2.0, 0.5, -2.5]
  },
  site: {
    name: '自动化仓储管控中心',
    code: 'NODE #WH-A01',
    modeLabel: '数字孪生演示数据',
    weatherIcon: '⛅',
    weatherTemp: '24°C',
    weatherText: '晴间多云'
  },
  kpis: [
    { label: '今日吞吐', value: '24,580', unit: '件', delta: '↑ 12.8%', deltaTone: 'good', tone: 'cyan' },
    { label: '订单满足率', value: '98.2', unit: '%', delta: '↑ 0.6%', deltaTone: 'good', tone: 'green' },
    { label: '库容利用率', value: '88.4', unit: '%', delta: '↓ 1.2%', deltaTone: 'warn', tone: 'amber' },
    { label: '设备在线率', value: '98.6', unit: '%', delta: '平稳', deltaTone: 'flat', tone: 'blue' },
    { label: '实时异常', value: '2', unit: '起', delta: '需关注', deltaTone: 'warn', tone: 'red' }
  ],
  throughput: {
    title: '今日仓储吞吐',
    subtitle: 'DAILY THROUGHPUT',
    heroLabel: '今日总吞吐',
    inboundLabel: '今日入库',
    outboundLabel: '今日出库',
    targetLabel: '当日目标达成率',
    total: '24,580',
    unit: '件',
    inbound: '13,420',
    outbound: '11,160',
    target: '27,500件',
    achieved: '89.4%',
    trend: '12.8%'
  },
  fleetModes: [
    { key: 'loaded', label: '重载干线运输', tone: 'cyan' },
    { key: 'returning', label: '空车循轨回流', tone: 'purple' },
    { key: 'pickup', label: '月台驳运装载', tone: 'amber' }
  ],
  capacity: {
    title: '高位立垛库容监控',
    subtitle: 'STORAGE CAPACITY',
    utilizationLabel: '密集库位利用率',
    rate: '88.4',
    used: '708',
    total: '800',
    remaining: '92 托',
    zones: [
      { label: '东侧分拣立垛', value: '368 托', tone: 'amber' },
      { label: '南侧缓存垛区', value: '340 托', tone: 'blue' },
      { label: '库位动销周转率', value: '95.2%', tone: 'cyan' }
    ]
  },
  zoneLoad: {
    columns: ['A', 'B', 'C', 'D', 'E', 'F'],
    rows: [
      { name: '常温库', values: [62, 78, 91, 54, 36, 22] },
      { name: '恒温库', values: [48, 66, 73, 58, 41, 30] },
      { name: '冷藏库', values: [35, 52, 84, 69, 45, 28] },
      { name: '危险品库', values: [12, 18, 24, 16, 9, 6] }
    ]
  },
  dockTitle: '月台泊位调度',
  dockSubtitle: 'DOCKING BAYS',
  dockStatusLabel: '满载',
  docks: [
    { name: 'D1 伸缩滚筒月台', status: '高速驳运中', desc: '自动化输送线 120件/分 · 联动AGV接驳', tone: 'green' },
    { name: 'D2 冷链重挂月台', status: '温控对接', desc: '生鲜冷链挂车 · 气密通道密封完成', tone: 'blue' },
    { name: 'D3 干线厢车月台', status: '出库装卸', desc: '标准集装箱挂车 · 托盘集货出库', tone: 'purple' }
  ],
  coldTitle: '恒温冷链气密仓',
  coldSubtitle: 'CLIMATE CONTROL',
  coldUnit: '°C',
  coldStatusLabel: '100% 达标',
  coldMetricLabels: ['库内湿度', '气密压差', '双机冗余'],
  coldChain: {
    temperature: '-18.2',
    target: '-18.0 ± 0.5 °C',
    humidity: '48% RH',
    pressure: '+25 Pa',
    redundancy: '主备正常'
  },
  deviceTitle: '设备运行健康',
  deviceSubtitle: 'EQUIPMENT HEALTH',
  devices: [
    { name: '堆垛机群', status: '运行', detail: '任务队列 12', value: '96.2%', progress: 96, tone: 'green' },
    { name: '输送线', status: '预警', detail: '3号线堵料', value: '82.4%', progress: 82, tone: 'amber' },
    { name: '提升机', status: '运行', detail: '节拍 4.2s', value: '91.8%', progress: 92, tone: 'green' },
    { name: 'AGV 车队', status: '运行', detail: '7 台在线', value: '94.0%', progress: 94, tone: 'cyan' },
    { name: '冷链机组', status: '运行', detail: '主备冗余', value: '100%', progress: 100, tone: 'green' }
  ],
  trend: {
    title: '24H 出入库流量',
    subtitle: 'INBOUND / OUTBOUND TREND',
    inboundLabel: '入库',
    outboundLabel: '出库',
    labels: timeLabels,
    inbound: [28, 42, 55, 63, 48, 35, 58, 72, 81, 76, 64, 52],
    outbound: [18, 26, 38, 52, 61, 44, 66, 78, 86, 92, 74, 58]
  },
  alarms: [
    { time: '17:28', level: '警告', source: 'WCS', text: 'D3月台装车超时 8 分钟', tone: 'amber' },
    { time: '17:21', level: '异常', source: 'IoT', text: '冷链 C2 温感波动 +0.7°C', tone: 'red' },
    { time: '17:12', level: '提示', source: 'WMS', text: 'AGV-05 完成重载入库任务', tone: 'cyan' },
    { time: '16:58', level: '正常', source: 'TMS', text: '沪A·8621 已离园', tone: 'green' }
  ],
  dockFlow: {
    title: '月台与车辆调度',
    subtitle: 'DOCK FLOW',
    cellLabels: ['预约入园', '月台装卸', '排队等待', '异常车辆'],
    durationLabel: '平均装卸时长',
    utilizationLabel: '利用率',
    incoming: 12,
    loading: 3,
    waiting: 5,
    exception: 1,
    utilization: '82.4%',
    avgMinutes: 26
  }
};

const microgridTemplate: FactoryTemplate = {
  ...warehouseTemplate,
  id: 'PARK-B02',
  label: '零碳工厂微电网',
  scene: {
    kind: 'microgrid',
    accent: '#22c55e',
    zoneLabels: ['光伏阵列区', '储能柜区', '充电站', '配电房'],
    zoneAnchors: [[10.5, 0.15, -2.5], [-8.5, 0.15, -6.0], [2.0, 0.15, 7.0], [-8.5, 0.15, 6.5]],
    zoneSizes: [[9, 10], [7, 4], [10, 4], [7, 5]],
    dockLabels: [],
    dockAnchors: [],
    cameraPosition: [60, 52, 56],
    cameraTarget: [-1.0, 0.5, -3.5]
  },
  site: {
    name: '零碳工厂微电网中心',
    code: 'NODE #PARK-B02',
    modeLabel: '源网荷储演示数据',
    weatherIcon: '☀️',
    weatherTemp: '28°C',
    weatherText: '光照充足'
  },
  kpis: [
    { label: '园区负荷', value: '3,860', unit: 'kW', delta: '↑ 4.2%', deltaTone: 'warn', tone: 'cyan' },
    { label: '光伏出力', value: '1,240', unit: 'kW', delta: '↑ 18.6%', deltaTone: 'good', tone: 'green' },
    { label: '储能 SOC', value: '68.0', unit: '%', delta: '充电中', deltaTone: 'good', tone: 'blue' },
    { label: '绿电占比', value: '41.6', unit: '%', delta: '↑ 2.1%', deltaTone: 'good', tone: 'green' },
    { label: '实时异常', value: '1', unit: '起', delta: '需关注', deltaTone: 'warn', tone: 'amber' }
  ],
  throughput: {
    title: '园区用能总览',
    subtitle: 'PARK ENERGY FLOW',
    heroLabel: '今日用电量',
    inboundLabel: '光伏供给',
    outboundLabel: '市电购入',
    targetLabel: '绿电目标占比',
    total: '86,420',
    unit: 'kWh',
    inbound: '35,960',
    outbound: '50,460',
    target: '45%',
    achieved: '92.4%',
    trend: '8.6%'
  },
  fleetModes: [
    { key: 'loaded', label: '重载运输', tone: 'cyan' },
    { key: 'returning', label: '空车回流', tone: 'purple' },
    { key: 'pickup', label: '充电待命', tone: 'amber' }
  ],
  capacity: {
    title: '储能与变压器容量',
    subtitle: 'STORAGE CAPACITY',
    utilizationLabel: '储能柜利用率',
    rate: '68.0',
    used: '6,800',
    total: '10,000',
    remaining: '3,200 kWh',
    zones: [
      { label: '储能柜 A 组', value: '2,400 kWh', tone: 'amber' },
      { label: '光伏日发电', value: '18.6 MWh', tone: 'green' },
      { label: '主变负载率', value: '71.4%', tone: 'cyan' }
    ]
  },
  zoneLoad: {
    columns: ['A', 'B', 'C', 'D', 'E', 'F'],
    rows: [
      { name: '光伏区', values: [42, 58, 76, 88, 64, 30] },
      { name: '储能区', values: [56, 68, 72, 61, 49, 38] },
      { name: '生产车间', values: [74, 82, 86, 79, 68, 52] },
      { name: '办公区', values: [38, 46, 55, 49, 41, 28] }
    ]
  },
  dockTitle: '配电房与充电站',
  dockSubtitle: 'POWER STATIONS',
  dockStatusLabel: '运行中',
  docks: [
    { name: 'P1 10kV 配电房', status: '正常供电', desc: '两台主变并列运行 · 负载率 71.4%', tone: 'green' },
    { name: 'S1 储能站', status: '充电中', desc: '3 组储能柜 · 当前功率 480kW', tone: 'blue' },
    { name: 'C1 充电站', status: '8/12 占用', desc: '直流快充 6 枪 · 交流慢充 6 枪', tone: 'amber' }
  ],
  coldTitle: '储能温控舱',
  coldSubtitle: 'BATTERY CLIMATE',
  coldUnit: '°C',
  coldStatusLabel: 'BMS 正常',
  coldMetricLabels: ['舱内湿度', '压差', '消防冗余'],
  coldChain: {
    temperature: '26.5',
    target: '25.0 ± 2.0 °C',
    humidity: '42% RH',
    pressure: '常压',
    redundancy: '主备正常'
  },
  deviceTitle: '微电网设备健康',
  devices: [
    { name: '光伏逆变器', status: '运行', detail: 'MPPT 12 路', value: '98.2%', progress: 98, tone: 'green' },
    { name: '储能 PCS', status: '充电', detail: '480 kW', value: '94.6%', progress: 95, tone: 'blue' },
    { name: '充电桩群', status: '预警', detail: '2 枪离线', value: '83.3%', progress: 83, tone: 'amber' },
    { name: '主变压器', status: '运行', detail: '负载 71.4%', value: '96.8%', progress: 97, tone: 'green' },
    { name: '能量网关', status: '运行', detail: '边缘采集', value: '100%', progress: 100, tone: 'cyan' }
  ],
  trend: {
    title: '24H 发用电曲线',
    subtitle: 'GENERATION / CONSUMPTION',
    inboundLabel: '发电',
    outboundLabel: '负荷',
    labels: timeLabels,
    inbound: [8, 22, 46, 68, 82, 76, 88, 92, 78, 54, 26, 10],
    outbound: [42, 48, 62, 71, 68, 74, 85, 90, 88, 79, 66, 52]
  },
  alarms: [
    { time: '17:26', level: '警告', source: 'EMS', text: 'C1 充电站 2 枪离线', tone: 'amber' },
    { time: '17:18', level: '提示', source: 'PV', text: '逆变器 #4 恢复并网', tone: 'cyan' },
    { time: '17:05', level: '正常', source: 'BMS', text: '储能柜 B 组充电完成', tone: 'green' },
    { time: '16:52', level: '异常', source: 'SCADA', text: '主变 A 相温度偏高', tone: 'red' }
  ],
  dockFlow: {
    title: '源网荷储调度',
    subtitle: 'ENERGY DISPATCH',
    cellLabels: ['充电枪', '放电中', '待机', '异常'],
    durationLabel: '平均充电时长',
    utilizationLabel: '充电站利用率',
    incoming: 12,
    loading: 6,
    waiting: 4,
    exception: 2,
    utilization: '66.7%',
    avgMinutes: 48
  }
};

const substationTemplate: FactoryTemplate = {
  ...warehouseTemplate,
  id: 'MINE-C03',
  label: '矿区变电站',
  scene: {
    kind: 'substation',
    accent: '#f59e0b',
    zoneLabels: ['高压室', '主变室', '低压室', '电缆夹层'],
    zoneAnchors: [[-9.0, 0.15, -6.5], [10.0, 0.15, -1.0], [1.5, 0.15, 7.0], [-9.0, 0.15, 6.0]],
    zoneSizes: [[6, 4], [9, 9], [11, 4], [6, 4]],
    dockLabels: [],
    dockAnchors: [],
    cameraPosition: [51, 45, 52],
    cameraTarget: [-2.0, 0.5, -4.0]
  },
  site: {
    name: '矿区供配电监控中心',
    code: 'NODE #MINE-C03',
    modeLabel: '厂站采集演示数据',
    weatherIcon: '⛅',
    weatherTemp: '21°C',
    weatherText: '阴天'
  },
  kpis: [
    { label: '今日供电量', value: '186,400', unit: 'kWh', delta: '↑ 3.4%', deltaTone: 'good', tone: 'cyan' },
    { label: '主变负荷率', value: '71.4', unit: '%', delta: '平稳', deltaTone: 'flat', tone: 'blue' },
    { label: '综合线损率', value: '2.86', unit: '%', delta: '↓ 0.3%', deltaTone: 'good', tone: 'green' },
    { label: '终端在线率', value: '99.1', unit: '%', delta: '平稳', deltaTone: 'flat', tone: 'blue' },
    { label: '实时异常', value: '1', unit: '起', delta: '需关注', deltaTone: 'warn', tone: 'amber' }
  ],
  throughput: {
    title: '厂区供电总览',
    subtitle: 'POWER SUPPLY OVERVIEW',
    heroLabel: '今日供电量',
    inboundLabel: '高压输入',
    outboundLabel: '低压输出',
    targetLabel: '负荷率控制目标',
    total: '186,400',
    unit: 'kWh',
    inbound: '191,860',
    outbound: '186,400',
    target: '75%',
    achieved: '95.2%',
    trend: '3.4%'
  },
  fleetModes: [
    { key: 'loaded', label: '重载巡检', tone: 'cyan' },
    { key: 'returning', label: '空车回流', tone: 'purple' },
    { key: 'pickup', label: '检修待命', tone: 'amber' }
  ],
  capacity: {
    title: '主变容量监控',
    subtitle: 'TRANSFORMER CAPACITY',
    utilizationLabel: '主变负载率',
    rate: '71.4',
    used: '86',
    total: '120',
    remaining: '34 MVA',
    zones: [
      { label: '1号主变', value: '46 MVA', tone: 'amber' },
      { label: '2号主变', value: '40 MVA', tone: 'blue' },
      { label: '功率因数', value: '0.96', tone: 'cyan' }
    ]
  },
  zoneLoad: {
    columns: ['I', 'II', 'III', 'IV', 'V', 'VI'],
    rows: [
      { name: '高压室', values: [68, 74, 81, 76, 62, 48] },
      { name: '主变室', values: [55, 66, 72, 69, 58, 44] },
      { name: '低压室', values: [42, 51, 63, 58, 47, 35] },
      { name: '电缆夹层', values: [28, 34, 41, 38, 30, 22] }
    ]
  },
  dockTitle: '主变与开关柜',
  dockSubtitle: 'TRANSFORMERS & SWITCHGEAR',
  dockStatusLabel: '带电运行',
  docks: [
    { name: 'T1 1号主变', status: '负载 46 MVA', desc: '油温 62°C · 冷却系统主备正常', tone: 'green' },
    { name: 'T2 2号主变', status: '负载 40 MVA', desc: '油温 58°C · 并列运行无异常', tone: 'blue' },
    { name: 'H1 高压开关柜', status: '检修待命', desc: '10kV Ⅰ段母线 · 计划检修 18:30', tone: 'amber' }
  ],
  coldTitle: '变压器油温监测',
  coldSubtitle: 'OIL TEMPERATURE',
  coldUnit: '°C',
  coldStatusLabel: '温升正常',
  coldMetricLabels: ['油枕位', '负载率', '冷却冗余'],
  coldChain: {
    temperature: '62.4',
    target: '≤ 85.0 °C',
    humidity: '正常',
    pressure: '71.4%',
    redundancy: '主备正常'
  },
  deviceTitle: '供电设备健康',
  devices: [
    { name: '1号主变', status: '运行', detail: '油温 62°C', value: '98.2%', progress: 98, tone: 'green' },
    { name: '2号主变', status: '运行', detail: '油温 58°C', value: '97.4%', progress: 97, tone: 'green' },
    { name: '高压开关柜', status: '预警', detail: '计划检修', value: '86.0%', progress: 86, tone: 'amber' },
    { name: '无功补偿', status: '运行', detail: 'cosφ 0.96', value: '94.8%', progress: 95, tone: 'cyan' },
    { name: '计量终端', status: '运行', detail: '采集成功率', value: '99.1%', progress: 99, tone: 'green' }
  ],
  trend: {
    title: '24H 供用电曲线',
    subtitle: 'SUPPLY / CONSUMPTION',
    inboundLabel: '供电',
    outboundLabel: '用电',
    labels: timeLabels,
    inbound: [52, 58, 66, 74, 78, 72, 84, 88, 86, 80, 70, 60],
    outbound: [48, 55, 62, 70, 74, 68, 80, 85, 83, 77, 67, 57]
  },
  alarms: [
    { time: '17:30', level: '警告', source: 'SCADA', text: 'H1 高压柜计划检修提醒', tone: 'amber' },
    { time: '17:14', level: '提示', source: 'MDM', text: '2号主变负载率回落至 68%', tone: 'cyan' },
    { time: '16:58', level: '正常', source: 'EMS', text: '母线电压恢复正常区间', tone: 'green' },
    { time: '16:42', level: '异常', source: 'IoT', text: 'T1 油温短时偏高 2.4°C', tone: 'red' }
  ],
  dockFlow: {
    title: '厂站负荷调度',
    subtitle: 'STATION LOAD',
    cellLabels: ['供电回路', '运行中', '检修待命', '异常'],
    durationLabel: '平均检修时长',
    utilizationLabel: '主变负载率',
    incoming: 8,
    loading: 5,
    waiting: 2,
    exception: 1,
    utilization: '71.4%',
    avgMinutes: 35
  }
};

const pumpTemplate: FactoryTemplate = {
  ...warehouseTemplate,
  id: 'WATER-D04',
  label: '智慧供水泵房',
  scene: {
    kind: 'pump',
    accent: '#38bdf8',
    zoneLabels: ['清水池', '泵组区', '加药间', '稳压罐区'],
    zoneAnchors: [[10.0, 0.15, -2.5], [-7.0, 0.15, -6.0], [-9.0, 0.15, 6.0], [2.0, 0.15, 7.0]],
    zoneSizes: [[9, 9], [10, 4], [6, 4], [8, 4]],
    dockLabels: [],
    dockAnchors: [],
    cameraPosition: [55, 47, 54],
    cameraTarget: [-3.0, 0.5, -3.0]
  },
  site: {
    name: '智慧供水泵房监控中心',
    code: 'NODE #WATER-D04',
    modeLabel: '管网水务演示数据',
    weatherIcon: '🌧️',
    weatherTemp: '19°C',
    weatherText: '小雨'
  },
  kpis: [
    { label: '今日供水量', value: '42,860', unit: 'm³', delta: '↑ 5.6%', deltaTone: 'good', tone: 'cyan' },
    { label: '管网压力', value: '0.42', unit: 'MPa', delta: '平稳', deltaTone: 'flat', tone: 'blue' },
    { label: '漏损率', value: '8.7', unit: '%', delta: '↓ 0.8%', deltaTone: 'good', tone: 'green' },
    { label: '泵组在线率', value: '96.0', unit: '%', delta: '平稳', deltaTone: 'flat', tone: 'blue' },
    { label: '实时异常', value: '1', unit: '起', delta: '需关注', deltaTone: 'warn', tone: 'amber' }
  ],
  throughput: {
    title: '泵房供水总览',
    subtitle: 'WATER SUPPLY OVERVIEW',
    heroLabel: '今日供水量',
    inboundLabel: '取水',
    outboundLabel: '供水',
    targetLabel: '压力达标率',
    total: '42,860',
    unit: 'm³',
    inbound: '44,120',
    outbound: '42,860',
    target: '98%',
    achieved: '96.6%',
    trend: '5.6%'
  },
  fleetModes: [
    { key: 'loaded', label: '主泵供水', tone: 'cyan' },
    { key: 'returning', label: '反冲洗', tone: 'purple' },
    { key: 'pickup', label: '稳压待命', tone: 'amber' }
  ],
  capacity: {
    title: '清水池液位监控',
    subtitle: 'RESERVOIR LEVEL',
    utilizationLabel: '水池液位率',
    rate: '72.0',
    used: '3.6',
    total: '5.0',
    remaining: '1.4 m',
    zones: [
      { label: '清水池 A', value: '1.9 m', tone: 'blue' },
      { label: '清水池 B', value: '1.7 m', tone: 'cyan' },
      { label: '区域漏损率', value: '8.7%', tone: 'amber' }
    ]
  },
  zoneLoad: {
    columns: ['1', '2', '3', '4', '5', '6'],
    rows: [
      { name: '清水池', values: [62, 68, 72, 70, 66, 58] },
      { name: '泵组区', values: [74, 81, 86, 79, 70, 60] },
      { name: '加药间', values: [35, 42, 48, 45, 38, 30] },
      { name: '管网片区', values: [52, 58, 64, 61, 55, 47] }
    ]
  },
  dockTitle: '泵组与阀门',
  dockSubtitle: 'PUMPS & VALVES',
  dockStatusLabel: '运行中',
  docks: [
    { name: 'P1 取水泵组', status: '工频运行', desc: '2 用 1 备 · 流量 860 m³/h', tone: 'green' },
    { name: 'P2 变频泵组', status: '压力调节', desc: '出口压力 0.42MPa · 频率 43Hz', tone: 'blue' },
    { name: 'P3 稳压泵', status: '待命', desc: '夜间稳压 · 预计 22:00 切换', tone: 'amber' }
  ],
  coldTitle: '水质与压力监测',
  coldSubtitle: 'QUALITY & PRESSURE',
  coldUnit: 'NTU',
  coldStatusLabel: '水质达标',
  coldMetricLabels: ['浊度', '管网压力', '消毒冗余'],
  coldChain: {
    temperature: '0.42',
    target: '≤ 1.0 NTU',
    humidity: '0.32 NTU',
    pressure: '0.42 MPa',
    redundancy: '主备正常'
  },
  deviceTitle: '水务设备健康',
  devices: [
    { name: '取水泵组', status: '运行', detail: '2 用 1 备', value: '97.6%', progress: 98, tone: 'green' },
    { name: '变频泵组', status: '运行', detail: '43 Hz', value: '95.2%', progress: 95, tone: 'blue' },
    { name: '加药泵', status: '预警', detail: '药箱余量 18%', value: '84.0%', progress: 84, tone: 'amber' },
    { name: '阀门组', status: '运行', detail: '开度 68%', value: '93.8%', progress: 94, tone: 'cyan' },
    { name: '压力传感器', status: '运行', detail: '在线 12/12', value: '100%', progress: 100, tone: 'green' }
  ],
  trend: {
    title: '24H 取供水曲线',
    subtitle: 'INTAKE / SUPPLY',
    inboundLabel: '取水',
    outboundLabel: '供水',
    labels: timeLabels,
    inbound: [38, 46, 58, 66, 72, 68, 78, 84, 80, 72, 60, 48],
    outbound: [34, 42, 54, 62, 68, 64, 74, 80, 77, 69, 57, 45]
  },
  alarms: [
    { time: '17:29', level: '警告', source: 'SCADA', text: '加药箱余量低于 20%', tone: 'amber' },
    { time: '17:16', level: '提示', source: 'IoT', text: 'P2 变频泵切换至 43Hz', tone: 'cyan' },
    { time: '17:02', level: '正常', source: 'WQ', text: '出厂水浊度 0.32 NTU', tone: 'green' },
    { time: '16:48', level: '异常', source: 'GIS', text: '片区管网压力波动 0.03MPa', tone: 'red' }
  ],
  dockFlow: {
    title: '泵组调度',
    subtitle: 'PUMP DISPATCH',
    cellLabels: ['取水泵', '供水泵', '稳压待命', '异常'],
    durationLabel: '平均切换时长',
    utilizationLabel: '泵组利用率',
    incoming: 3,
    loading: 2,
    waiting: 1,
    exception: 1,
    utilization: '72.0%',
    avgMinutes: 12
  }
};

// 威胜科技园：按公开资料核实的「电表一体流」工艺链做语义化原型。
// 1 号厂房 SMT 电装 → 插件后焊 → 总装 → 耐压/老化/自动校表 → 包装，
// 四个分区围合中央场坪，入口处复刻 30㎡ 玻璃「智能驾驶舱」。
// 注意：公开资料没有总平面图与设备坐标，分区尺寸为可建模的示意值。
const meterTemplate: FactoryTemplate = {
  ...warehouseTemplate,
  id: 'WASION-E05',
  label: '威胜智能制造中心',
  scene: {
    kind: 'meter',
    accent: '#22d3ee',
    zoneLabels: ['SMT 电装区', '插件后焊区', '总装装配区', '后加工包装区'],
    zoneAnchors: [[-8.5, 0.15, -5.5], [6.0, 0.15, -5.5], [6.0, 0.15, 5.0], [-8.5, 0.15, 5.0]],
    zoneSizes: [[12, 7], [12, 7], [12, 7], [12, 7]],
    dockLabels: [],
    dockAnchors: [],
    cameraPosition: [56, 48, 55],
    cameraTarget: [-2.5, 0.5, -2.5]
  },
  site: {
    name: '威胜智能制造管控中心',
    code: 'NODE #WASION-E05',
    modeLabel: '智能电表产线演示数据',
    weatherIcon: '☀️',
    weatherTemp: '26°C',
    weatherText: '晴'
  },
  kpis: [
    { label: '产线节拍', value: '5.5', unit: '秒/台', delta: '↑ 18%', deltaTone: 'good', tone: 'cyan' },
    { label: '单相自动化率', value: '96.0', unit: '%', delta: '↑ 2.4%', deltaTone: 'good', tone: 'green' },
    { label: '今日下线', value: '12,860', unit: '只', delta: '↑ 7.2%', deltaTone: 'good', tone: 'blue' },
    { label: '关键工序直通率', value: '99.2', unit: '%', delta: '平稳', deltaTone: 'flat', tone: 'purple' },
    { label: '实时异常', value: '1', unit: '起', delta: '需关注', deltaTone: 'warn', tone: 'amber' }
  ],
  throughput: {
    title: '智能电表产出总览',
    subtitle: 'METER PRODUCTION OVERVIEW',
    heroLabel: '今日下线总量',
    inboundLabel: 'SMT 投板',
    outboundLabel: '成品下线',
    targetLabel: '当日目标达成率',
    total: '12,860',
    unit: '只',
    inbound: '13,240',
    outbound: '12,860',
    target: '14,000只',
    achieved: '91.9%',
    trend: '7.2%'
  },
  fleetModes: [
    { key: 'loaded', label: '载料配送', tone: 'cyan' },
    { key: 'returning', label: '空车回流', tone: 'purple' },
    { key: 'pickup', label: '线边接驳', tone: 'amber' }
  ],
  capacity: {
    title: '老化房与校表工位',
    subtitle: 'AGING & CALIBRATION',
    utilizationLabel: '老化房占用率',
    rate: '78.0',
    used: '78',
    total: '100',
    remaining: '22 工位',
    zones: [
      { label: '单相表线', value: '96% 自动化', tone: 'green' },
      { label: '三相表线', value: '93% 自动化', tone: 'blue' },
      { label: '物联表线', value: '92.0%', tone: 'amber' }
    ]
  },
  zoneLoad: {
    columns: ['08', '10', '12', '14', '16', '18'],
    rows: [
      { name: 'SMT 电装', values: [68, 76, 82, 84, 78, 70] },
      { name: '插件后焊', values: [58, 66, 72, 74, 68, 60] },
      { name: '总装装配', values: [74, 82, 88, 86, 80, 72] },
      { name: '后加工包装', values: [66, 74, 80, 78, 72, 64] }
    ]
  },
  dockTitle: '产线与关键工位',
  dockSubtitle: 'PRODUCTION LINES',
  dockStatusLabel: '产线运行中',
  docks: [
    { name: 'L1 单相表自动线', status: '5.5 秒/台', desc: '装配到包装一体流 · 自动化 96%', tone: 'green' },
    { name: 'L2 三相表线', status: '柔性换型', desc: '多规格共线 · 自动化 93%', tone: 'blue' },
    { name: 'L3 物联表线', status: '待命', desc: 'NB-IoT 模块工位 · 计划 18:30 切换', tone: 'amber' }
  ],
  coldTitle: '老化与质量检测',
  coldSubtitle: 'AGING & QUALITY',
  coldUnit: '°C',
  coldStatusLabel: '质量稳定',
  coldMetricLabels: ['老化温度', '直通率', '耐压测试'],
  coldChain: {
    temperature: '62.0',
    target: '≤ 70.0 °C',
    humidity: '99.2%',
    pressure: '4 kV',
    redundancy: 'AOI 在线'
  },
  deviceTitle: '产线设备健康',
  devices: [
    { name: '高速贴片机', status: '运行', detail: '12秒/拼板', value: '98.4%', progress: 98, tone: 'green' },
    { name: 'AOI 光学检测', status: '运行', detail: 'AI 视觉复检', value: '99.1%', progress: 99, tone: 'cyan' },
    { name: '机器人装配', status: '运行', detail: '5 工位协同', value: '97.6%', progress: 98, tone: 'blue' },
    { name: '老化房', status: '运行', detail: '62°C 上电', value: '78.0%', progress: 78, tone: 'amber' },
    { name: '自动校表台', status: '预警', detail: '24 表位 / 3min', value: '86.0%', progress: 86, tone: 'amber' }
  ],
  trend: {
    title: '24H 电表下线曲线',
    subtitle: 'OUTPUT / WIP',
    inboundLabel: 'SMT 投板',
    outboundLabel: '成品下线',
    labels: timeLabels,
    inbound: [42, 58, 72, 86, 88, 80, 92, 96, 90, 82, 70, 54],
    outbound: [38, 52, 66, 80, 84, 76, 88, 92, 86, 78, 66, 50]
  },
  alarms: [
    { time: '17:28', level: '警告', source: 'MES', text: '校表台 7 号工位误差接近阈值', tone: 'amber' },
    { time: '17:16', level: '提示', source: 'AOI', text: 'L2 拼板检测节拍 12 秒', tone: 'cyan' },
    { time: '17:02', level: '正常', source: 'QMS', text: '关键工序直通率 99.2%', tone: 'green' },
    { time: '16:45', level: '异常', source: 'IoT', text: '老化房 3 区温度短时偏高', tone: 'red' }
  ],
  dockFlow: {
    title: '产线节拍调度',
    subtitle: 'LINE TACT',
    cellLabels: ['贴片', '总装', '后加工', '异常'],
    durationLabel: '平均换型时长',
    utilizationLabel: '产线利用率',
    incoming: 12,
    loading: 8,
    waiting: 3,
    exception: 1,
    utilization: '86.5%',
    avgMinutes: 9
  }
};

// 首项即默认展示主体：威胜智能制造中心；其余四类为附加演示模板。
export const factoryTemplates: FactoryTemplate[] = [
  meterTemplate,
  warehouseTemplate,
  microgridTemplate,
  substationTemplate,
  pumpTemplate
];

/** 默认厂房（向后兼容旧引用） */
export const factoryTemplate: FactoryTemplate = factoryTemplates[0];

export function getFactoryTemplate(id: string): FactoryTemplate {
  return factoryTemplates.find((item) => item.id === id) ?? factoryTemplates[0];
}
