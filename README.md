# 智慧仓储数字孪生平台 (smart-warehouse)

[![Live Demo](https://img.shields.io/badge/Live_Demo-Online-success?style=for-the-badge&logo=vercel)](https://smart-warehouse-umber.vercel.app)
[![Vue 3](https://img.shields.io/badge/Vue-3.5-42b883?style=for-the-badge&logo=vuedotjs)](https://vuejs.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646cff?style=for-the-badge&logo=vite)](https://vitejs.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-r169-black?style=for-the-badge&logo=threedotjs)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

🔗 **在线体验地址**：[https://smart-warehouse-umber.vercel.app](https://smart-warehouse-umber.vercel.app)

基于 **Vue 3 + Vite + TypeScript + Three.js** 构建的 3D 智慧仓储与物流数字孪生管控平台。直观还原现代化智能物流园区的运转实况，包括自动化 AGV 物料循环搬运、立体仓库出入库、冷链气密仓恒温监控以及月台货车装卸流程，支持科技夜景与明亮白昼双风格切换。

> 💡 **新手提示**：这是一个纯前端项目，没有后端接口和数据库。所有 3D 场景由一个 Three.js 场景管理器驱动，大屏 HUD 数据由前端模拟（mock）生成——读懂 `src/core/WarehouseScene.ts` 和 `src/core/constants.ts` 两个文件，就掌握了项目的核心。

---

## 🎬 项目介绍视频 (Intro Video)

https://github.com/user-attachments/assets/c100f24e-c684-498b-a913-01fa0e48ea68

> **30 秒 · 1920×1080 · 16:9 · 30fps**｜数字孪生全景 → AGV 闭环 → 货车 PBR → 全息遥测 → 双主题切换 → 技术栈 → 收尾。

---

## 📸 效果展示 (Showcase)

| 🌙 赛博夜景模式 | ☀️ 白昼展厅模式 |
| :---: | :---: |
| ![赛博夜景全景](docs/images/15_cyber_digital_twin.png) | ![白昼展厅沙盘](docs/images/11_studio_day_theme.png) |

| 🚚 货车高透车窗与驾驶室内饰 | 🚛 清漆车身与防眩车灯细节 |
| :---: | :---: |
| ![货车座舱内饰与高透车窗](docs/images/17_truck_cockpit_interior.png) | ![货车车身与车灯细节](docs/images/18_truck_pbr_clearcoat.png) |

| 📺 仓内自发光全息数据大屏 | 🛰️ 设备点击吸附卡片 |
| :---: | :---: |
| ![室内自发光全息数据大屏](docs/images/16_holo_screen_telemetry.png) | ![设备点击吸附卡片](docs/images/09_cyber_hud_with_popup.png) |

---

## 🌟 核心功能 (Features)

- **🌓 双视觉主题无损切换**：赛博深空模式（深晶蓝地坪 + 青蓝激光导引线）与白昼展厅模式（浅灰沙盘展台质感）一键平滑切换；
- **🤖 自动化 AGV 闭环物料搬运**：7 台 AGV 小车沿地面导向线循环运转，模拟取货、重载运输、立库卸货与空车回流的完整搬运闭环，货箱颜色属性随车同步；
- **🚚 工业货车与座舱细节透视**：透明物理玻璃车窗可看清方向盘、中控屏等内饰，PBR 清漆车身与防频闪车灯；
- **📊 仓内全息遥测大屏**：场景内自发光大屏动态呈现 AGV 轨迹波形、冷库温度、月台泊位状态与实时吞吐率；
- **🖥️ 业务监控面板 (HUD)**：顶栏时钟/天气/全屏，左侧运营态势，右侧泊位监控与 3D 视角控制坞；
- **🔍 智能交互与平滑运镜**：点击任意设备（货车、AGV、传送带、机械臂、托盘垛等），镜头自动平滑推近并弹出吸附式信息卡片，点空白处退出。

---

## 🛠️ 技术栈 (Tech Stack)

| 类别 | 技术 | 说明 |
| :--- | :--- | :--- |
| 前端框架 | Vue 3.5 (`<script setup>` Composition API) | 大屏 HUD 组件与弹窗 |
| 构建工具 | Vite 5 | dev 端口固定 `8088`，`manualChunks` 拆分 three/vue |
| 开发语言 | TypeScript 5（严格模式） | 领域类型集中在 `src/types/warehouse.ts` |
| 三维引擎 | Three.js r169 | 场景、相机、光照、拾取、动画全部由自研 `WarehouseScene` 类管理 |
| 三维资产 | Blender 5.2.2 LTS → GLTF 2.0 `.glb` | 全园区模型单文件约 1.86MB，位于 `public/smart_warehouse.glb` |

---

## 🚀 快速开始 (Quick Start)

### 1. 环境准备

| 依赖 | 版本要求 | 说明 |
| :--- | :--- | :--- |
| Node.js | **≥ 18**（推荐 20 LTS） | Vite 5 的最低要求 |
| 包管理器 | pnpm（推荐）/ npm | 仓库同时带有 `pnpm-lock.yaml` 与 `package-lock.json` |
| 浏览器 | Chrome / Edge 等现代浏览器 | 需支持 WebGL 2 |

> 不需要安装 Blender——`.glb` 模型已导出并放在 `public/` 目录，只有需要改模型时才用到 Blender。

### 2. 启动项目

```bash
# 1. 克隆代码仓库（替换为你的仓库地址，或直接使用当前目录）
git clone <your-repo-url>
cd smart-warehouse

# 2. 安装项目依赖
pnpm install        # 或 npm install

# 3. 启动本地开发服务（默认端口 8088，host 已开放局域网访问）
pnpm dev            # 或 npm run dev

# 4. 生产构建（先跑 vue-tsc 类型检查再打包）
pnpm build          # 或 npm run build

# 5. 本地预览构建产物
pnpm preview        # 或 npm run preview
```

启动成功后浏览器打开 `http://localhost:8088`，等待全息初始化加载动画完成后即可进入 3D 场景。

---

## 📁 项目结构 (Project Structure)

```text
smart-warehouse/
├── docs/
│   ├── ARCHITECTURE.md             # 技术方案与架构规范（进阶阅读，含建模/算法细节）
│   └── images/                     # README 效果图
├── public/
│   └── smart_warehouse.glb         # 3D 核心仓储数字孪生模型（唯一大资产，约 1.86MB）
├── src/
│   ├── components/                 # 大屏 HUD 组件（纯展示层，只接收数据/回调）
│   │   ├── HeaderBar.vue           # 顶部指挥栏：时钟、天气、主题切换、全屏
│   │   ├── LeftTelemetryHud.vue    # 左侧态势栏：吞吐/AGV 调度/货架利用率 KPI
│   │   ├── RightEquipmentHud.vue   # 右侧控制栏：泊位/冷库监控 + 3D 视角控制坞
│   │   ├── AnchoredPopup.vue       # 点击设备后的吸附式信息弹窗
│   │   ├── LoadingOverlay.vue      # 全息初始化加载动画（监听模型加载进度）
│   │   └── TipBar.vue              # 底部交互指引胶囊
│   ├── core/                       # ★ 核心逻辑，新手必读
│   │   ├── WarehouseScene.ts       # Three.js 场景管理器（约 1600 行）：模型加载、
│   │   │                           #   光照/主题、AGV 与货车动画、射线拾取、相机运镜
│   │   ├── agvSimulation.ts        # AGV 纯函数帧模拟：圈速、相位（接驳/重载/回流）
│   │   └── constants.ts            # 设备数据字典：每个可点击设备的弹窗文案与指标
│   ├── types/
│   │   └── warehouse.ts            # TypeScript 领域类型（EntityKey/AgvFleet/PopupState…）
│   ├── App.vue                     # 主界面：挂载 3D 画布 + 组装全部 HUD 组件，
│   │                               #   是 Vue 层与 Three.js 层的唯一桥梁
│   ├── main.ts                     # 入口文件
│   └── vite-env.d.ts               # Vite 类型声明
├── index.html
├── vite.config.ts                  # dev 端口 8088、@ 别名 → src、GLB 资产声明
├── vercel.json                     # Vercel 部署：.glb 的 MIME 与强缓存头
├── package.json
└── README.md
```

---

## 🧭 架构与数据流（新手必读）

项目采用「**Vue 组件层 ↔ Three.js 引擎层**」双向通信的经典模式，没有引入任何状态管理库：

```text
┌───────────────────── Vue 3 视图层 ─────────────────────┐
│  HeaderBar / LeftTelemetryHud / RightEquipmentHud      │
│  AnchoredPopup / LoadingOverlay / TipBar               │
│                    ▲ 回调（fleet 更新/拾取/弹窗坐标）      │
│                    │                    │命令（切主题/暂停/聚焦）│
└────────────────────┼────────────────────▼───────────────┘
                 App.vue  ←—— 唯一桥梁：持有 WarehouseScene 实例
                    │ new WarehouseScene(container) + onPick/onFleetUpdate…
                    ▼
┌───────────────── Three.js 引擎层 ──────────────────────┐
│  WarehouseScene.ts                                     │
│  · loadModel(): 加载 public/smart_warehouse.glb        │
│  · setTheme(): cyber / studio 双主题灯光材质切换         │
│  · agvSimulation.getAgvFrame(): 每帧计算 7 台 AGV 状态  │
│  · Raycaster 拾取 → 投影屏幕坐标 → 通知 App.vue 弹窗     │
└────────────────────────────────────────────────────────┘
```

**关键理解点**：

1. **`App.vue` 是唯一入口**：它在 `onMounted` 中 `new WarehouseScene(canvasContainer)`，然后通过 4 个回调接收引擎事件：
   - `onPick`：用户点击了设备 → 显示 `AnchoredPopup`；
   - `onFleetUpdate`：AGV 车队状态变化 → 刷新左侧/右侧 HUD；
   - `onPositionUpdate`：被跟踪设备的 3D→2D 屏幕投影坐标 → 让弹窗吸附跟随；
   - `onBlankClick` / `onManualView`：点空白/手动拖视角 → 收起弹窗、同步 UI 状态。
2. **引擎→Vue 方向是回调，Vue→引擎方向是公开方法**：如 `scene.toggleTheme()`、`scene.setAnimationPaused()`、`scene.zoomCamera()`、`scene.resetCameraView()` 等，快捷键和右侧控制坞都是调这些方法。
3. **动画是纯函数驱动的**：`agvSimulation.ts` 里的 `getAgvFrame(elapsed, id, ...)` 根据流逝时间算出每台 AGV 在环线上的进度、相位（月台接驳 / 重载运输 / 空车回流），`WarehouseScene` 只负责把结果套到模型节点上。想调 AGV 数量、圈速只改这一个文件。

**推荐阅读顺序**（约 1~2 天可上手）：

1. `src/types/warehouse.ts`（65 行）—— 先认识领域模型；
2. `src/App.vue`（494 行）—— 看两层的桥接与 HUD 组装；
3. `src/core/constants.ts`（100 行）—— 看设备弹窗数据怎么定义；
4. `src/core/agvSimulation.ts`（34 行）—— 理解纯函数动画思路；
5. `src/core/WarehouseScene.ts`（1614 行）—— 按功能分块读：模型加载 → 主题 → 动画 → 拾取。
6. 进阶：`docs/ARCHITECTURE.md` —— 建模规范、坐标约定、防 Z-Fighting、缓存部署等细节。

---

## ✏️ 常见修改场景（动手练一练）

新手可以通过以下小任务快速熟悉项目，按难度递增排列：

| 想做的事 | 改哪里 | 说明 |
| :--- | :--- | :--- |
| 改某个设备的弹窗文案/指标 | `src/core/constants.ts` | `ENTITY_DATA` 字典按 `EntityKey` 索引，改 `rows` 即可 |
| 改 AGV 数量 | `src/core/WarehouseScene.ts` 的 `AGV_COUNT = 7` | 配合 `agvSimulation.ts` 的 offset 自动均匀分布 |
| 调 AGV 运行速度 | `src/core/agvSimulation.ts` 的 `AGV_LAPS_PER_SECOND` | 圈/秒，越小越慢 |
| 改默认主题 | `src/core/WarehouseScene.ts` 的 `currentTheme: 'cyber'` | 可选 `'studio'`（白昼） |
| 换 3D 模型 | 替换 `public/smart_warehouse.glb` | 需按 docs/ARCHITECTURE.md 的命名规范命名节点（如 `AGV_Waypoint_*`） |
| 改主题配色/光照 | `WarehouseScene.ts` 的 `setTheme()` | 背景、地坪、激光线色值都集中在这里 |
| 改 dev 端口 | `vite.config.ts` 的 `server.port` | 当前 `8088` |
| 新增 HUD 指标卡片 | `src/types/warehouse.ts` + 对应 HUD 组件 | `KpiItem` 是左侧态势栏的卡片数据结构 |

---

## ⌨️ 常用快捷键 (Shortcuts)

| 按键 | 说明 |
| :--- | :--- |
| `+` / `=` | 拉近视角 (Zoom In) |
| `-` | 拉远视角 (Zoom Out) |
| `0` / `R` | 复位为默认等轴测视角 (Reset View) |
| `T` | 切换为垂直平面俯瞰视角 (Top View) |
| `Space` (空格) | 暂停 / 继续场景内物流运动动画 |

鼠标操作：左键拖拽旋转视角，滚轮缩放，点击设备聚焦，点击空白处退出聚焦。

---

## ❓ 常见问题 (FAQ)

**Q1：启动后页面黑屏 / 模型加载失败？**
检查 `public/smart_warehouse.glb` 是否存在且完整（约 1.86MB）；按 F12 看 Network 里 `.glb` 请求是否 200。若自己部署到静态服务器，需给 `.glb` 配置正确 MIME（参考 `vercel.json` 的 `model/gltf-binary`）。

**Q2：控制台报 WebGL 相关错误？**
需要浏览器支持 WebGL 2，且不要在无显卡的远程桌面/容器内打开。可在 `chrome://gpu` 检查硬件加速状态。

**Q3：端口 8088 被占用？**
`vite.config.ts` 中修改 `server.port`，或临时用 `pnpm dev -- --port 8089` 启动。

**Q4：HUD 上的数据是真实后端接口吗？**
不是。本项目是纯前端演示，`constants.ts` 与各 HUD 组件内均为模拟数据；接真实后端时把对应回调/数据源替换成接口请求即可。

**Q5：为什么构建比一般 Vite 项目慢？**
`pnpm build` 会先执行 `vue-tsc` 全量类型检查再打包，这是刻意为之的，保证类型安全；另外 Three.js 体积较大，已在 `manualChunks` 中单独拆分。

---

## 📦 部署 (Deployment)

- **Vercel（推荐）**：仓库已带 `vercel.json`，为 `.glb` 配置了 `model/gltf-binary` MIME 与 `immutable` 强缓存，直接导入 GitHub 仓库即可自动部署；
- **任意静态托管**：`pnpm build` 产物在 `dist/`，按普通 SPA 部署，注意给 `.glb` 文件配置正确的 Content-Type 与缓存头。

---

## 📄 开源许可 (License)

本项目遵循 [MIT License](LICENSE) 开源协议。
