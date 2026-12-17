import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AgvFleet, AgvStatus, EntityKey, EntitySelection } from '../types/warehouse';
import { factoryTemplate, type FactoryTemplate } from '../config/factoryTemplate';
import { AGV_LAPS_PER_SECOND, getAgvFrame } from './agvSimulation';

interface AgvItem extends AgvStatus {
  node: THREE.Object3D;
  offset: number;
  cargoMesh: THREE.Mesh;
  beltMesh: THREE.Mesh;
}

interface PropLabelRecord {
  texture: THREE.CanvasTexture;
  text: string;
  accent: string;
}

interface FlowMarker {
  mesh: THREE.Mesh;
  points: THREE.Vector3[];
  segmentLengths: number[];
  totalLength: number;
  speed: number;
  phase: number;
}

const AGV_COUNT = 7;

export class WarehouseScene {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;

  private defaultCamPos = new THREE.Vector3(56, 44, 54);
  private defaultTarget = new THREE.Vector3(2.0, 0.5, -2.5);

  private interactiveMeshes: THREE.Object3D[] = [];
  private agvRobots: AgvItem[] = [];
  private agvKraftMat = new THREE.MeshStandardMaterial({ color: 0xb58958, roughness: 0.75 });
  private agvWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
  private robotArmNodes: { turntable: THREE.Object3D; wrist: THREE.Object3D; phase: number }[] = [];
  private cyberParticles: THREE.Points | null = null;
  private particleInitialY: Float32Array | null = null;
  private particlePhases: Float32Array | null = null;
  private warehouseModel: THREE.Group | null = null;
  private movingRoadTruck: THREE.Object3D | null = null;
  private exteriorGroundMesh: THREE.Mesh | null = null;
  private truckRoadMesh: THREE.Mesh | null = null;
  private roadStripesMesh: THREE.Mesh | null = null;
  private warehouseFloorMesh: THREE.Mesh | null = null;
  private epoxyNormalMap: THREE.CanvasTexture | null = null;
  private roadNormalMap: THREE.CanvasTexture | null = null;
  private truckCabMaterials: THREE.MeshPhysicalMaterial[] = [];
  private isTransitioningCamera = false;
  private camTransitionStartTime = 0;
  private camTransitionDuration = 0.85;
  private camStartPos = new THREE.Vector3();
  private camEndPos = new THREE.Vector3();
  private camStartLookAt = new THREE.Vector3();
  private camEndLookAt = new THREE.Vector3();
  private cargoLineMeshes: THREE.Mesh[] = [];
  private glassWallMeshes: THREE.Mesh[] = [];
  private mullionMeshes: THREE.Mesh[] = [];
  private cyberInteriorLight: THREE.PointLight | null = null;
  private outdoorYardLight: THREE.PointLight | null = null;
  private holoScreenPanelMesh: THREE.Mesh | null = null;
  private holoScreenBorderMesh: THREE.Mesh | null = null;
  private holoStandMeshes: THREE.Mesh[] = [];
  private holoScreenTexture: THREE.CanvasTexture | null = null;
  private realisticProps: THREE.Group | null = null;
  private agvRouteLine: THREE.Line | null = null;
  private agvNavArrows: THREE.Group | null = null;
  private warehouseSpecificObjects: THREE.Object3D[] = [];
  private propLabels: PropLabelRecord[] = [];
  private statusLights: THREE.Mesh[] = [];
  private factoryPropMeshes: THREE.Object3D[] = [];
  private currentDeviceGroup: THREE.Group | null = null;
  private flowMarkers: FlowMarker[] = [];
  private flowTextures: THREE.CanvasTexture[] = [];
  private solarPanels: THREE.Mesh[] = [];
  private activeProfile: FactoryTemplate = factoryTemplate;
  private bottomInset = 0;
  private ambientLight: THREE.AmbientLight | null = null;
  private hemiLight: THREE.HemisphereLight | null = null;
  private sunLight: THREE.DirectionalLight | null = null;
  private fillLight: THREE.DirectionalLight | null = null;
  public currentTheme: 'studio' | 'cyber' = 'cyber';
  private agvRoute: ReturnType<WarehouseScene['initAgvRoute']>;

  private currentTrackedObject: THREE.Object3D | null = null;
  private hasTrackedAnchor = false;
  private clickedAnchorWorldPos = new THREE.Vector3();
  private tempProjVec = new THREE.Vector3();

  private clock = new THREE.Clock();
  private lifecycle = new AbortController();
  private destroyed = false;
  private accumulatedTime = 0;
  private isAnimationPaused = false;
  private reqAnimationId = 0;
  private onPickCallback: ((selection: EntitySelection) => void) | null = null;
  private onFleetUpdateCallback: ((fleet: AgvFleet) => void) | null = null;
  private onManualViewCallback: (() => void) | null = null;
  private onBlankClickCallback: (() => void) | null = null;
  private onPositionUpdateCallback: ((x: number, y: number, behind: boolean) => void) | null = null;

  private downPos: { pointerId: number; x: number; y: number } | null = null;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  constructor(container: HTMLElement) {
    this.container = container;
    this.animate = this.animate.bind(this);

    // 1. 场景
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a101b);
    this.scene.fog = new THREE.Fog(0x0a101b, 65, 200);

    // 2. 相机 (34° FOV 保证整仓完整居中铺满，优化近远裁剪面杜绝大场景深度缓冲精度不足)
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(34, w / h, 0.5, 500);
    this.camera.position.copy(this.defaultCamPos);
    this.applyViewOffset();

    // 3. 渲染器
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    // 4. 控制器
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.10;
    this.controls.maxPolarAngle = Math.PI / 2.15;
    this.controls.minDistance = 14;
    this.controls.maxDistance = 130;
    this.controls.target.copy(this.defaultTarget);

    // 5. 初始化光照与地面微表面法线贴图
    this.epoxyNormalMap = this.generateEpoxyNormalMap();
    this.roadNormalMap = this.generateRoadNormalMap();
    this.initLights();
    this.setTheme(this.currentTheme);

    // 6. 初始化 AGV 巡线导引路线
    this.agvRoute = this.initAgvRoute();

    // 7.1 初始化悬浮赛博微光粒子
    this.initCyberParticles();

    // 7.2 厂房模板拟真物件（地面分区、设备模型、状态灯），不参与拾取
    this.realisticProps = new THREE.Group();
    this.scene.add(this.realisticProps);
    this.applyFactoryProfile(factoryTemplate, false);

    // 8. 绑定事件
    this.bindEvents();

    // 9. 启动动画主循环
    this.requestRender();
  }

  private initLights() {
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.90);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0xdbe4ee, 0.65);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffffff, 1.35);
    this.sunLight.position.set(32, 44, 28);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.bias = -0.0002;
    this.sunLight.shadow.normalBias = 0.025;
    this.sunLight.shadow.camera.left = -32;
    this.sunLight.shadow.camera.right = 32;
    this.sunLight.shadow.camera.top = 32;
    this.sunLight.shadow.camera.bottom = -32;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0xd9e8f8, 0.45);
    this.fillLight.position.set(-25, 25, -25);
    this.scene.add(this.fillLight);

    // 室内柔和科技冷光，照亮深色高反光地坪与机械臂
    this.cyberInteriorLight = new THREE.PointLight(0x00e5ff, 2.4, 55, 1.1);
    this.cyberInteriorLight.position.set(0, 5.8, 0);
    this.scene.add(this.cyberInteriorLight);

    // 室外货运月台与运输干道高杆工业投光照明 (照亮公路沥青质感与重卡车身，真实还原现代物流园区夜间照明)
    this.outdoorYardLight = new THREE.PointLight(0xd5e8ff, 2.4, 85, 1.2);
    this.outdoorYardLight.position.set(24, 14, 0);
    this.scene.add(this.outdoorYardLight);
  }

  private generateEpoxyNormalMap(): THREE.CanvasTexture {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;

    // 无缝平滑高频 Value Noise (高精工业微橘皮质感，消除低频大波纹)
    const makeSeamlessNoise = (gridW: number, gridH: number, seed: number) => {
      const table = new Float32Array(gridW * gridH);
      for (let j = 0; j < gridH; j++) {
        for (let i = 0; i < gridW; i++) {
          const s = Math.sin(i * 127.1 + j * 311.7 + seed) * 43758.5453123;
          table[j * gridW + i] = s - Math.floor(s);
        }
      }
      return (u: number, v: number) => {
        const gx = ((u * gridW) % gridW + gridW) % gridW;
        const gy = ((v * gridH) % gridH + gridH) % gridH;
        const i0 = Math.floor(gx);
        const j0 = Math.floor(gy);
        const i1 = (i0 + 1) % gridW;
        const j1 = (j0 + 1) % gridH;
        const fx = gx - i0;
        const fy = gy - j0;
        const sx = fx * fx * (3 - 2 * fx);
        const sy = fy * fy * (3 - 2 * fy);

        const v00 = table[j0 * gridW + i0];
        const v10 = table[j0 * gridW + i1];
        const v01 = table[j1 * gridW + i0];
        const v11 = table[j1 * gridW + i1];

        const v0 = v00 + sx * (v10 - v00);
        const v1 = v01 + sx * (v11 - v01);
        return v0 + sy * (v1 - v0);
      };
    };

    const n1 = makeSeamlessNoise(32, 32, 101);
    const n2 = makeSeamlessNoise(64, 64, 202);
    const n3 = makeSeamlessNoise(128, 128, 303);

    const heights = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const h = n1(u, v) * 0.50 + n2(u, v) * 0.35 + n3(u, v) * 0.15;
        heights[y * size + x] = h;
      }
    }

    const bumpScale = 0.9;
    for (let y = 0; y < size; y++) {
      const yPrev = (y - 1 + size) % size;
      const yNext = (y + 1) % size;
      for (let x = 0; x < size; x++) {
        const xPrev = (x - 1 + size) % size;
        const xNext = (x + 1) % size;

        const dx = (heights[y * size + xNext] - heights[y * size + xPrev]) * bumpScale;
        const dy = (heights[yNext * size + x] - heights[yPrev * size + x]) * bumpScale;
        const dz = 1.0;

        const len = Math.hypot(dx, dy, dz);
        const nx = -dx / len;
        const ny = -dy / len;
        const nz = dz / len;

        const idx = (y * size + x) * 4;
        data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
        data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(48, 36);
    return texture;
  }

  private generateRoadNormalMap(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;

    const makeSeamlessNoise = (gridW: number, gridH: number, seed: number) => {
      const table = new Float32Array(gridW * gridH);
      for (let j = 0; j < gridH; j++) {
        for (let i = 0; i < gridW; i++) {
          const s = Math.sin(i * 157.3 + j * 271.9 + seed) * 43758.5453123;
          table[j * gridW + i] = s - Math.floor(s);
        }
      }
      return (u: number, v: number) => {
        const gx = ((u * gridW) % gridW + gridW) % gridW;
        const gy = ((v * gridH) % gridH + gridH) % gridH;
        const i0 = Math.floor(gx);
        const j0 = Math.floor(gy);
        const i1 = (i0 + 1) % gridW;
        const j1 = (j0 + 1) % gridH;
        const fx = gx - i0;
        const fy = gy - j0;
        const sx = fx * fx * (3 - 2 * fx);
        const sy = fy * fy * (3 - 2 * fy);

        const v00 = table[j0 * gridW + i0];
        const v10 = table[j0 * gridW + i1];
        const v01 = table[j1 * gridW + i0];
        const v11 = table[j1 * gridW + i1];

        const v0 = v00 + sx * (v10 - v00);
        const v1 = v01 + sx * (v11 - v01);
        return v0 + sy * (v1 - v0);
      };
    };

    const n1 = makeSeamlessNoise(32, 32, 404);
    const n2 = makeSeamlessNoise(64, 64, 505);
    const n3 = makeSeamlessNoise(128, 128, 606);

    const heights = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const h = n1(u, v) * 0.40 + n2(u, v) * 0.35 + n3(u, v) * 0.25;
        heights[y * size + x] = h;
      }
    }

    const bumpScale = 1.0;
    for (let y = 0; y < size; y++) {
      const yPrev = (y - 1 + size) % size;
      const yNext = (y + 1) % size;
      for (let x = 0; x < size; x++) {
        const xPrev = (x - 1 + size) % size;
        const xNext = (x + 1) % size;

        const dx = (heights[y * size + xNext] - heights[y * size + xPrev]) * bumpScale;
        const dy = (heights[yNext * size + x] - heights[yPrev * size + x]) * bumpScale;
        const dz = 1.0;
        const len = Math.hypot(dx, dy, dz);

        const idx = (y * size + x) * 4;
        data[idx] = Math.round((-dx / len * 0.5 + 0.5) * 255);
        data[idx + 1] = Math.round((-dy / len * 0.5 + 0.5) * 255);
        data[idx + 2] = Math.round((dz / len * 0.5 + 0.5) * 255);
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(36, 96);
    return texture;
  }

  private createHoloScreenTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 576;
    const ctx = canvas.getContext('2d')!;

    // 1. 深色微晶科技背景与网格
    ctx.fillStyle = '#06101c';
    ctx.fillRect(0, 0, 1024, 576);

    // 细密科技网格
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.10)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= 1024; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 576);
      ctx.stroke();
    }
    for (let y = 0; y <= 576; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }

    // 2. 外部科技边框与四角直角切角标
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.50)';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 992, 544);

    const cornerLen = 24;
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 4;
    // 左上
    ctx.beginPath(); ctx.moveTo(14, 14 + cornerLen); ctx.lineTo(14, 14); ctx.lineTo(14 + cornerLen, 14); ctx.stroke();
    // 右上
    ctx.beginPath(); ctx.moveTo(1010 - cornerLen, 14); ctx.lineTo(1010, 14); ctx.lineTo(1010, 14 + cornerLen); ctx.stroke();
    // 左下
    ctx.beginPath(); ctx.moveTo(14, 562 - cornerLen); ctx.lineTo(14, 562); ctx.lineTo(14 + cornerLen, 562); ctx.stroke();
    // 右下
    ctx.beginPath(); ctx.moveTo(1010 - cornerLen, 562); ctx.lineTo(1010, 562); ctx.lineTo(1010, 562 - cornerLen); ctx.stroke();

    // 3. 顶部大屏标题条
    ctx.fillStyle = 'rgba(0, 240, 255, 0.15)';
    ctx.fillRect(20, 20, 984, 56);
    ctx.fillStyle = '#00f0ff';
    ctx.font = 'bold 24px "Orbitron", "Inter", sans-serif';
    ctx.fillText('智慧仓储数字孪生全域监控看板 · TELEMETRY MONITOR', 42, 56);

    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(950, 48, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('ONLINE', 965, 53);

    // 4. 左侧指标模块：AGV 运力态势
    ctx.fillStyle = 'rgba(11, 23, 40, 0.75)';
    ctx.fillRect(40, 100, 440, 200);
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(40, 100, 440, 200);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('AGV 集群运力与实时调度态势', 60, 134);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 36px "Orbitron", sans-serif';
    ctx.fillText('7 / 7', 60, 184);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '14px sans-serif';
    ctx.fillText('全域集群在线  |  激光导引精度 ±2mm', 160, 178);

    // 虚拟动态折线
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const pts = [140, 165, 130, 175, 120, 180, 150, 190, 145, 195, 160, 210];
    for (let i = 0; i < pts.length; i++) {
      const px = 60 + i * 32;
      const py = 280 - (pts[i] - 100);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // 5. 右侧指标模块：高位立垛与冷链仓
    ctx.fillStyle = 'rgba(11, 23, 40, 0.75)';
    ctx.fillRect(520, 100, 460, 200);
    ctx.strokeRect(520, 100, 460, 200);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('气密恒温冷链仓与立垛库容遥测', 540, 134);

    ctx.fillStyle = '#00f0ff';
    ctx.font = 'bold 36px "Orbitron", sans-serif';
    ctx.fillText('-18.2 °C', 540, 184);
    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('温控 100% 达标  |  微气压差 +25Pa', 710, 178);

    // 进度条
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(540, 220, 420, 12);
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(540, 220, 370, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '13px sans-serif';
    ctx.fillText('立库容积率: 88.4% (708 / 800 托)', 540, 255);

    // 6. 底部工位与自动化月台流水状态
    ctx.fillStyle = 'rgba(11, 23, 40, 0.75)';
    ctx.fillRect(40, 320, 940, 210);
    ctx.strokeRect(40, 320, 940, 210);

    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('3大月台出入库泊位联动  &  六轴工业机械臂拣选台', 60, 354);

    const docks = [
      { name: '1号月台 (伸缩滚筒)', stat: '高速驳运中 · 120件/分', color: '#10b981' },
      { name: '2号月台 (冷链重挂)', stat: '生鲜密封对接 · -18°C', color: '#38bdf8' },
      { name: '3号月台 (干线厢车)', stat: '整托出库 · 准备离泊', color: '#f59e0b' }
    ];

    docks.forEach((d, idx) => {
      const dx = 60 + idx * 310;
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(dx, 380, 290, 120);
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.strokeRect(dx, 380, 290, 120);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(d.name, dx + 16, 415);

      ctx.fillStyle = d.color;
      ctx.font = '14px sans-serif';
      ctx.fillText(d.stat, dx + 16, 450);
    });

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  private createParticleTexture(): THREE.CanvasTexture {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    // 绘制柔和羽化光晕圆斑 (消除生硬方块像素点假影)
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, 'rgba(56, 189, 248, 0.90)');
    grad.addColorStop(0.25, 'rgba(14, 165, 233, 0.35)');
    grad.addColorStop(0.60, 'rgba(2, 132, 199, 0.08)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  private initCyberParticles() {
    const particleCount = 60;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    this.particleInitialY = new Float32Array(particleCount);
    this.particlePhases = new Float32Array(particleCount);

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 30;
      const y = 0.8 + Math.random() * 4.2;
      positions[i * 3 + 1] = y;
      this.particleInitialY[i] = y;
      this.particlePhases[i] = Math.random() * Math.PI * 2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 20;
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.35,
      map: this.createParticleTexture(),
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.cyberParticles = new THREE.Points(geometry, material);
    this.cyberParticles.visible = this.currentTheme === 'cyber';
    this.scene.add(this.cyberParticles);
  }

  private initAgvRoute() {
    // 用 Path 的二维坐标表示地面的 X/Z。absarc 会用直线接到圆弧切点。
    const path = new THREE.Path();
    const westX = -6.8;
    const eastX = 6.8;
    const northZ = -4.6;
    const southZ = 4.6;
    const dockX = -8.92;
    const dockZ = -5.5;
    const pickupX = -8.5;
    const unloadZ = -1.5;
    const aisleRadius = 0.7;
    const dockRadius = 0.4;
    // 缩短月台回转支路，让七台车等距巡线时能错开支路交叉口。
    const dockExitRadius = 0.8;
    const quarterTurn = Math.PI / 2;

    // 以模型的取货圆环为环路起点，在东侧卸货圆环记录已行驶距离。
    path.moveTo(pickupX, dockZ);
    path.lineTo(westX - dockExitRadius, dockZ);
    path.absarc(westX - dockExitRadius, dockZ + dockExitRadius, dockExitRadius, -quarterTurn, 0);
    path.absarc(westX + aisleRadius, southZ - aisleRadius, aisleRadius, Math.PI, quarterTurn, true);
    path.absarc(eastX - aisleRadius, southZ - aisleRadius, aisleRadius, quarterTurn, 0, true);
    path.lineTo(eastX, unloadZ);
    const unloadDistance = path.getLength();
    path.absarc(eastX - aisleRadius, northZ + aisleRadius, aisleRadius, 0, -quarterTurn, true);
    path.absarc(dockX + dockRadius, northZ - dockRadius, dockRadius, quarterTurn, Math.PI);
    path.absarc(dockX + dockRadius, dockZ + dockRadius, dockRadius, Math.PI, 3 * quarterTurn);
    path.lineTo(pickupX, dockZ);

    const routeGeo = new THREE.BufferGeometry().setFromPoints(
      path.getPoints().map((point) => new THREE.Vector3(point.x, 0.12, point.y))
    );
    const routeMat = new THREE.LineDashedMaterial({
      color: 0x00f0ff,
      dashSize: 0.6,
      gapSize: 0.35,
      linewidth: 3
    });
    const agvGroundRoute = new THREE.Line(routeGeo, routeMat);
    agvGroundRoute.computeLineDistances();
    this.agvRouteLine = agvGroundRoute;
    this.scene.add(agvGroundRoute);

    // 箭头指示
    const navArrowsGroup = new THREE.Group();
    const arrowGeo = new THREE.ConeGeometry(0.18, 0.4, 4);
    arrowGeo.rotateX(Math.PI / 2);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    for (let t = 0; t < 1.0; t += 0.05) {
      const p = path.getPoint(t);
      const tg = path.getTangent(t);
      const arrow = new THREE.Mesh(arrowGeo, arrowMat);
      arrow.position.set(p.x, 0.13, p.y);
      arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(tg.x, 0, tg.y));
      navArrowsGroup.add(arrow);
    }
    this.agvNavArrows = navArrowsGroup;
    this.scene.add(navArrowsGroup);

    return { path, unloadProgress: unloadDistance / path.getLength() };
  }

  public async loadModel(onProgress: (percent: number) => void): Promise<void> {
    const signal = this.lifecycle.signal;
    const timeout = window.setTimeout(() => this.lifecycle.abort(), 30_000);
    try {
      onProgress(15);
      const response = await fetch('/smart_warehouse.glb?v=2.3.0', { signal });
      if (!response.ok) throw new Error(`GLB request failed (${response.status})`);

      const data = await response.arrayBuffer();
      onProgress(75);
      const gltf = await new GLTFLoader().parseAsync(data, '/');
      if (signal.aborted) {
        this.disposeResources(gltf.scene);
        throw new Error('GLB loading was canceled or timed out');
      }

      this.attachWarehouse(gltf.scene);
      this.updateSimulation(true);
      this.clock.getDelta();
      this.requestRender();
      onProgress(100);
    } finally {
      window.clearTimeout(timeout);
    }
  }

  private attachWarehouse(model: THREE.Group) {
    this.warehouseModel = model;
    this.scene.add(this.warehouseModel);

    this.warehouseModel.traverse((child) => {
      if ((child as any).isLight) {
        (child as any).intensity = 0;
        return;
      }

      // 仅复用 GLB 的厂房壳体、基础地坪与幕墙；仓储设备、月台构件、AGV 地坪、道路及车辆全部登记为可切换对象。
      // 旧导轨在模型处理阶段永久隐藏，不能纳入可见性切换，否则切回仓储时会被重新打开。
      const name = child.name || '';
      const warehouseSpecific = /^(AGV_|Ground_AGV|Pallet_|Cargo_Line_|Cold_|Conveyor_|Workstation_|WS_|Robot_|Truck_|Road_|Dock_|Shutter_|Bollard_|Snowflake_|Holo_)/.test(name);
      const alwaysHiddenRail = /^(AGV_Track_Base_Band|AGV_Trajectory_Laser_Line)/.test(name);
      if (warehouseSpecific && !alwaysHiddenRail) {
        this.warehouseSpecificObjects.push(child);
      }

      if ((child as THREE.Mesh).isMesh) {
        const n = child.name;

        // 1. 浅蓝通透高保真钢化玻璃幕墙与双面透光 (光学级透射)
        if (n.startsWith('Glass_')) {
          child.castShadow = false;
          child.receiveShadow = false;
          this.glassWallMeshes.push(child as THREE.Mesh);
          (child as THREE.Mesh).material = new THREE.MeshPhysicalMaterial({
            color: 0xcbe6ff,
            transparent: true,
            opacity: 1.0,
            roughness: 0.05,
            metalness: 0.02,
            transmission: 0.92,
            ior: 1.52,
            thickness: 0.5,
            reflectivity: 0.65,
            clearcoat: 0.85,
            clearcoatRoughness: 0.04,
            depthWrite: false,
            side: THREE.DoubleSide
          });
        } else if (n.startsWith('Mullion_')) {
          // 1.1 玻璃幕墙深色高刚性金属立柱与横梁骨架
          this.mullionMeshes.push(child as THREE.Mesh);
          child.castShadow = true;
          child.receiveShadow = true;
        } else if (n.startsWith('AGV_Trajectory_Laser_Line') || n.startsWith('AGV_Track_Base_Band')) {
          // 隐藏模型内的旧导轨，地面导引线和车辆统一使用运行时路线。
          child.visible = false;
          return;
        } else if (n.startsWith('AGV_Waypoint_')) {
          // 2.2 AGV 导航地标与工位圆环
          child.castShadow = false;
          child.receiveShadow = false;
          (child as THREE.Mesh).material = new THREE.MeshBasicMaterial({
            color: 0x00f3ff,
            side: THREE.DoubleSide
          });
        } else if (n.startsWith('Cargo_Line_')) {
          // 2.3 货物存储区/托盘定置区工业 5S 琥珀黄色标线 (与 AGV 行驶轨迹清晰区分)
          child.castShadow = false;
          child.receiveShadow = false;
          child.renderOrder = 4;
          child.position.y += 0.015; // 抬高15mm杜绝与地面共面 Z-fighting
          (child as THREE.Mesh).material = new THREE.MeshBasicMaterial({
            color: 0xf59e0b,
            polygonOffset: true,
            polygonOffsetFactor: -3,
            polygonOffsetUnits: -3,
            depthTest: true
          });
          this.cargoLineMeshes.push(child as THREE.Mesh);
        } else if (n === 'Warehouse_Floor') {
          // 3. 高反光地坪 (由 setTheme 根据当前模式统一着色与高光设定)
          this.warehouseFloorMesh = child as THREE.Mesh;
          child.castShadow = false;
          child.receiveShadow = true;
        } else if (n === 'Exterior_Ground') {
          this.exteriorGroundMesh = child as THREE.Mesh;
          child.castShadow = false;
          child.receiveShadow = true;
        } else if (n === 'Truck_Road_East') {
          this.truckRoadMesh = child as THREE.Mesh;
          child.castShadow = false;
          child.receiveShadow = true;
        } else if (n === 'Road_Stripes_Unified') {
          this.roadStripesMesh = child as THREE.Mesh;
          child.castShadow = false;
          child.receiveShadow = false;
          child.renderOrder = 5;
        } else if (n === 'Holo_Screen_Panel') {
          // 隐藏原 GLB 内部被完全包裹遮挡的旧模型面板
          child.visible = false;
        } else if (n === 'Holo_Screen_Border') {
          // 4.1 全息大屏钛合金外框底壳与后背板
          this.holoScreenBorderMesh = child as THREE.Mesh;
          child.castShadow = true;
          child.receiveShadow = true;
          (child as THREE.Mesh).material = new THREE.MeshStandardMaterial({
            color: 0x162232,
            roughness: 0.28,
            metalness: 0.75
          });
        } else if (n.startsWith('Holo_Stand_')) {
          // 4.2 全息大屏金属落地支撑脚架
          this.holoStandMeshes.push(child as THREE.Mesh);
          child.castShadow = true;
          child.receiveShadow = true;
          (child as THREE.Mesh).material = new THREE.MeshStandardMaterial({
            color: 0x5a6d85,
            roughness: 0.25,
            metalness: 0.85
          });
        } else if (n.endsWith('_Glass')) {
          child.castShadow = false;
          child.receiveShadow = false;
          child.renderOrder = 10;
        } else {
          child.castShadow = true;
          child.receiveShadow = true;
        }

        // 5. 补齐重型卡车 PBR 清漆车漆、透明车窗玻璃与金属件分级管线
        const meshObj = child as THREE.Mesh;
        if (meshObj.material) {
          const matList = Array.isArray(meshObj.material) ? meshObj.material : [meshObj.material];
          matList.forEach((m, idx) => {
            if (!m) return;
            if (m.name === 'Mat_Truck_Cab') {
              const carPaint = new THREE.MeshPhysicalMaterial({
                color: this.currentTheme === 'cyber' ? 0x1e6bb8 : 0x2563eb,
                metalness: 0.38,
                roughness: 0.20,
                clearcoat: 1.0,
                clearcoatRoughness: 0.04
              });
              this.truckCabMaterials.push(carPaint);
              if (Array.isArray(meshObj.material)) {
                (meshObj.material as THREE.Material[])[idx] = carPaint;
              } else {
                meshObj.material = carPaint;
              }
            } else if (m.name === 'Mat_Glass_Cyan') {
              // 高透汽车级透明物理玻璃：光线直透座舱内部方向盘、座椅与发光屏，表面叠加镜面清漆高光
              const truckGlass = new THREE.MeshPhysicalMaterial({
                color: 0xe0f2fe,
                transparent: true,
                opacity: 0.20,
                roughness: 0.03,
                metalness: 0.05,
                clearcoat: 1.0,
                clearcoatRoughness: 0.03,
                depthWrite: false,
                side: THREE.DoubleSide
              });
              meshObj.castShadow = false;
              meshObj.receiveShadow = false;
              meshObj.renderOrder = 10;
              if (Array.isArray(meshObj.material)) {
                (meshObj.material as THREE.Material[])[idx] = truckGlass;
              } else {
                meshObj.material = truckGlass;
              }
            } else if (m.name === 'Mat_Screen_Glow') {
              // 自发光天青色液晶屏与前大灯/雾灯：BasicMaterial 无阴影接收，配合 polygonOffset 彻底杜绝共面与自阴影闪烁
              const ledLight = new THREE.MeshBasicMaterial({
                color: 0x67e8f9,
                polygonOffset: true,
                polygonOffsetFactor: -3,
                polygonOffsetUnits: -3,
                toneMapped: false
              });
              if (Array.isArray(meshObj.material)) {
                (meshObj.material as THREE.Material[])[idx] = ledLight;
              } else {
                meshObj.material = ledLight;
              }
            } else if (m.name === 'Mat_TailLight_Glow') {
              // 真实工业高亮红宝石尾灯
              const redLed = new THREE.MeshBasicMaterial({
                color: 0xf43f5e,
                polygonOffset: true,
                polygonOffsetFactor: -3,
                polygonOffsetUnits: -3,
                toneMapped: false
              });
              if (Array.isArray(meshObj.material)) {
                (meshObj.material as THREE.Material[])[idx] = redLed;
              } else {
                meshObj.material = redLed;
              }
            } else if (m.name === 'Mat_Marker_Glow') {
              // 车顶与货厢侧面琥珀黄安全示宽小灯
              const amberLed = new THREE.MeshBasicMaterial({
                color: 0xfbbf24,
                polygonOffset: true,
                polygonOffsetFactor: -3,
                polygonOffsetUnits: -3,
                toneMapped: false
              });
              if (Array.isArray(meshObj.material)) {
                (meshObj.material as THREE.Material[])[idx] = amberLed;
              } else {
                meshObj.material = amberLed;
              }
            } else if (m.name === 'Mat_Seat_Fabric') {
              if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
                const std = m as THREE.MeshStandardMaterial;
                std.color.setHex(0x334155);
                std.metalness = 0.08;
                std.roughness = 0.65;
              }
            } else if (m.name === 'Mat_Dashboard') {
              if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
                const std = m as THREE.MeshStandardMaterial;
                std.color.setHex(0x1e293b);
                std.metalness = 0.05;
                std.roughness = 0.70;
              }
            } else if (m.name === 'Mat_Truck_Box') {
              if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
                const std = m as THREE.MeshStandardMaterial;
                std.metalness = 0.08;
                std.roughness = 0.32;
              }
            } else if (m.name === 'Mat_Steel_Frame') {
              if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
                const std = m as THREE.MeshStandardMaterial;
                std.metalness = 0.90;
                std.roughness = 0.24;
              }
            } else if (m.name === 'Mat_Conveyor_Metal') {
              if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
                const std = m as THREE.MeshStandardMaterial;
                std.metalness = 0.96;
                std.roughness = 0.14;
              }
            } else if (m.name === 'Mat_Dark_Trim') {
              if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
                const std = m as THREE.MeshStandardMaterial;
                std.metalness = 0.02;
                std.roughness = 0.85;
              }
            }
          });
        }

        // 工位圆环仅用于导引，车辆由各自的 GLB 根节点统一登记。
        if (n.startsWith('AGV_')) return;

        let matchedKey: EntityKey | null = null;

        if (n.includes('Workstation') || n.startsWith('WS_') || n.includes('Robot_')) {
          matchedKey = 'pc_workstation';
        } else if (n.includes('Conveyor') || n.includes('Sort_Table')) {
          matchedKey = 'conveyor_dock1';
        } else if (n.includes('Cold_') || n.includes('Snowflake')) {
          matchedKey = 'cold_storage';
        } else if (n.includes('Pallet_South')) {
          matchedKey = 'pallet_south';
        } else if (n.includes('Pallet_East') || n.includes('Pallet_North') || n.includes('Pallet_West')) {
          matchedKey = 'pallet_east';
        } else if (n.includes('Truck_Stationary_Dock1')) {
          matchedKey = 'truck_dock1';
        } else if (n.includes('Truck_Stationary_Dock2')) {
          matchedKey = 'truck_dock2';
        } else if (n.includes('Truck_Stationary_Dock3') || n.includes('Truck_Moving_Road')) {
          matchedKey = 'outbound_truck';
        }

        if (matchedKey) {
          child.userData.entityKey = matchedKey;
          this.interactiveMeshes.push(child);
        }
      }
    });

    // 提取 6 台六轴工业机械臂关节，用于平滑拣选点动动画
    for (let i = 1; i <= 6; i++) {
      const prefix = `Workstation_Robot_${i < 10 ? '0' + i : i}`;
      const tt = this.warehouseModel.getObjectByName(`${prefix}_Turntable`);
      const wrist = this.warehouseModel.getObjectByName(`${prefix}_Wrist`);
      if (tt && wrist) {
        this.robotArmNodes.push({ turntable: tt, wrist: wrist, phase: i * 1.15 });
      }
    }

    // 每台车配对登记一只车载箱和一只传送带箱，供同一次到站交替显示。
    const agvBoxGeo = new THREE.BoxGeometry(0.52, 0.32, 0.42);
    for (let id = 1; id <= AGV_COUNT; id++) {
      const agvName = `AGV_Robot_${String(id).padStart(2, '0')}`;
      const node = this.warehouseModel.getObjectByName(agvName);
      if (!node) continue;

      const cargoMesh = new THREE.Mesh(agvBoxGeo, this.agvKraftMat);
      cargoMesh.position.y = 0.30;
      cargoMesh.castShadow = true;
      cargoMesh.receiveShadow = true;
      node.add(cargoMesh);
      Object.assign(node.userData, { entityKey: 'agv_robot', agvId: id, moves: true });

      const beltMesh = new THREE.Mesh(agvBoxGeo, this.agvWhiteMat);
      beltMesh.castShadow = true;
      beltMesh.receiveShadow = true;
      beltMesh.userData = { entityKey: 'conveyor_dock1', moves: true };
      this.scene.add(beltMesh);
      this.interactiveMeshes.push(node, beltMesh);

      this.agvRobots.push({
        id,
        node,
        offset: (id - 1) / AGV_COUNT,
        cargoMesh,
        beltMesh,
        phase: 'returning',
        hasCargo: false
      });
    }

    // 提取公路巡航重卡
    this.movingRoadTruck = this.warehouseModel.getObjectByName('Truck_Moving_Road') || null;
    if (this.movingRoadTruck) {
      this.movingRoadTruck.userData.entityKey = 'outbound_truck';
      this.movingRoadTruck.userData.moves = true;
      this.interactiveMeshes.push(this.movingRoadTruck);
    }

    // 4.3 构建居于大屏边框前表面的超清自发光全息管控大屏 (不受内部死黑模型包裹)
    if (!this.holoScreenTexture) {
      this.holoScreenTexture = this.createHoloScreenTexture();
    }
    const screenGeo = new THREE.PlaneGeometry(4.25, 2.42);
    const screenMat = new THREE.MeshBasicMaterial({
      map: this.holoScreenTexture,
      side: THREE.DoubleSide
    });
    this.holoScreenPanelMesh = new THREE.Mesh(screenGeo, screenMat);
    this.holoScreenPanelMesh.position.set(4.48, 1.80, -7.12);
    this.holoScreenPanelMesh.rotation.y = -0.2366;
    this.holoScreenPanelMesh.renderOrder = 3;
    this.scene.add(this.holoScreenPanelMesh);

    this.setTheme(this.currentTheme);
    // 模型加载后重新套用当前厂房可见性，确保初始模板不是仓储时也不会露出 GLB 内部仓储设备。
    this.setWarehouseObjectsVisible(this.activeProfile.scene.kind === 'warehouse');
  }

  /** 底部 HUD 预留高度（CSS 像素），用投影偏移把三维主体抬到可视区中央 */
  public setBottomInset(px: number) {
    this.bottomInset = Math.max(0, Math.min(260, px));
    this.applyViewOffset();
  }

  private applyViewOffset() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    if (this.bottomInset > 0) {
      this.camera.setViewOffset(w, h + this.bottomInset, 0, this.bottomInset, w, h);
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();
    if (this.renderer) this.requestRender();
  }

  /** 切换厂房：更新相机基准、地面分区、设备对象与状态灯 */
  public applyFactoryProfile(profile: FactoryTemplate, resetCamera = true) {
    this.activeProfile = profile;
    this.defaultCamPos.fromArray(profile.scene.cameraPosition);
    this.defaultTarget.fromArray(profile.scene.cameraTarget);
    this.setWarehouseObjectsVisible(profile.scene.kind === 'warehouse');
    this.rebuildRealisticProps();

    if (resetCamera) {
      this.resetCameraView();
    } else if (this.controls) {
      this.camera.position.copy(this.defaultCamPos);
      this.controls.target.copy(this.defaultTarget);
      this.controls.update();
    }
    this.requestRender();
  }

  /** 非仓储厂房仅保留建筑壳体，隐藏仓储内部设备、月台构件、AGV 地坪、外部道路、车辆与全息屏 */
  private setWarehouseObjectsVisible(visible: boolean) {
    this.warehouseSpecificObjects.forEach((object) => { object.visible = visible; });
    if (this.agvRouteLine) this.agvRouteLine.visible = visible;
    if (this.agvNavArrows) this.agvNavArrows.visible = visible;
    this.agvRobots.forEach((item) => {
      item.node.visible = visible;
      item.beltMesh.visible = visible;
    });
    this.cargoLineMeshes.forEach((mesh) => { mesh.visible = visible; });
    if (this.truckRoadMesh) this.truckRoadMesh.visible = visible;
    if (this.roadStripesMesh) this.roadStripesMesh.visible = visible;
    if (this.holoScreenPanelMesh) this.holoScreenPanelMesh.visible = visible;
    if (this.holoScreenBorderMesh) this.holoScreenBorderMesh.visible = visible;
    this.holoStandMeshes.forEach((mesh) => { mesh.visible = visible; });
  }

  private createGroundLabel(text: string, accent: string, width = 3.6) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 4;
    const record: PropLabelRecord = { texture, text, accent };
    this.propLabels.push(record);
    this.redrawLabel(record);
    return mesh;
  }

  private redrawLabel(record: PropLabelRecord) {
    const canvas = record.texture.image as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const studio = this.currentTheme === 'studio';
    ctx.clearRect(0, 0, 512, 128);
    ctx.fillStyle = studio ? 'rgba(255,255,255,0.94)' : 'rgba(8,16,28,0.82)';
    ctx.fillRect(10, 14, 492, 100);
    ctx.strokeStyle = record.accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 14, 492, 100);
    ctx.fillStyle = studio ? '#0f172a' : '#f8fafc';
    ctx.font = 'bold 42px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(record.text, 256, 66, 470);
    record.texture.needsUpdate = true;
  }

  private refreshPropTheme() {
    this.propLabels.forEach((record) => this.redrawLabel(record));
  }

  private addZonePlatform(parent: THREE.Group, x: number, z: number, w: number, d: number, fill: number, accent: string) {
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({
        color: fill,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(x, 0.115, z);
    pad.renderOrder = 2;
    parent.add(pad);

    const borderMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(accent), toneMapped: false });
    const thickness = 0.09;
    const addBorder = (sx: number, sz: number, px: number, pz: number) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.025, sz), borderMat);
      strip.position.set(px, 0.14, pz);
      strip.renderOrder = 3;
      parent.add(strip);
    };
    addBorder(w, thickness, x, z - d / 2);
    addBorder(w, thickness, x, z + d / 2);
    addBorder(thickness, d, x - w / 2, z);
    addBorder(thickness, d, x + w / 2, z);
  }

  private addPipe(
    parent: THREE.Group,
    start: [number, number, number],
    end: [number, number, number],
    radius = 0.12,
    color = 0x94a3b8
  ) {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const direction = new THREE.Vector3().subVectors(b, a);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, direction.length(), 12),
      new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.68 })
    );
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
    mesh.castShadow = true;
    this.addProp(parent, mesh);
    return mesh;
  }

  private addProp(parent: THREE.Group, object: THREE.Object3D) {
    (this.currentDeviceGroup ?? parent).add(object);
    return object;
  }

  private beginDevice(parent: THREE.Group, key: EntityKey) {
    const group = new THREE.Group();
    group.userData.entityKey = key;
    parent.add(group);
    this.interactiveMeshes.push(group);
    this.factoryPropMeshes.push(group);
    this.currentDeviceGroup = group;
  }

  private endDevice() {
    this.currentDeviceGroup = null;
  }

  private createWaterFlowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const gradient = ctx.createLinearGradient(0, 0, 0, 128);
      gradient.addColorStop(0, '#a5d8f3');
      gradient.addColorStop(0.5, '#ffffff');
      gradient.addColorStop(1, '#a5d8f3');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = 'rgba(2, 132, 199, 0.42)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 7; i++) {
        const y = i * 20 + 8;
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= 128; x += 8) {
          ctx.lineTo(x, y + Math.sin(x * 0.09 + i * 1.1) * 5);
        }
        ctx.stroke();
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2, 2);
    this.flowTextures.push(texture);
    return texture;
  }

  private addFlowLine(
    parent: THREE.Group,
    points: [number, number, number][],
    color: number,
    count: number,
    radius = 0.11,
    speed = 2.4
  ) {
    const vectors = points.map((point) => new THREE.Vector3(...point));
    const segmentLengths: number[] = [];
    let totalLength = 0;
    for (let i = 1; i < vectors.length; i++) {
      const length = vectors[i].distanceTo(vectors[i - 1]);
      segmentLengths.push(length);
      totalLength += length;
    }
    if (totalLength <= 0) return;
    const geometry = new THREE.SphereGeometry(radius, 10, 8);
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, toneMapped: false });
    for (let i = 0; i < count; i++) {
      const marker = new THREE.Mesh(geometry, material);
      marker.renderOrder = 3;
      parent.add(marker);
      this.flowMarkers.push({
        mesh: marker,
        points: vectors,
        segmentLengths,
        totalLength,
        speed,
        phase: i / count
      });
    }
  }

  /** 电力厂区实体线缆：三芯并排护套 + 折点接线盒，光点沿缆芯流动表示电流方向。 */
  private addCableRoute(
    parent: THREE.Group,
    points: [number, number, number][],
    color: number,
    count: number,
    speed = 3.0
  ) {
    const vectors = points.map((point) => new THREE.Vector3(...point));
    const sheathMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.18 });
    const coreMat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    const jointMat = new THREE.MeshBasicMaterial({ color: 0x475569, toneMapped: false });
    const offsets = [-0.11, 0, 0.11];
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 1; i < vectors.length; i++) {
      const a = vectors[i - 1];
      const b = vectors[i];
      const direction = new THREE.Vector3().subVectors(b, a);
      const length = direction.length();
      if (length < 0.001) continue;
      const normalized = direction.clone().normalize();
      const lateral = new THREE.Vector3(-normalized.z, 0, normalized.x).normalize();
      const quaternion = new THREE.Quaternion().setFromUnitVectors(up, normalized);
      const center = a.clone().add(b).multiplyScalar(0.5);
      for (const offset of offsets) {
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, length, 8), sheathMat);
        cable.position.copy(center).addScaledVector(lateral, offset);
        cable.quaternion.copy(quaternion);
        parent.add(cable);
      }
      const liveCore = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, length, 6), coreMat);
      liveCore.position.copy(center).add(new THREE.Vector3(0, 0.038, 0));
      liveCore.quaternion.copy(quaternion);
      parent.add(liveCore);
    }

    for (const point of vectors) {
      const joint = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), jointMat);
      joint.position.copy(point).add(new THREE.Vector3(0, 0.03, 0));
      parent.add(joint);
    }

    const markerPath: [number, number, number][] = points.map(([x, y, z]) => [x, y + 0.14, z]);
    this.addFlowLine(parent, markerPath, color, count, 0.085, speed);
  }

  private addSafetyFence(parent: THREE.Group, x: number, z: number, w: number, d: number) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, toneMapped: false });
    const postGeo = new THREE.BoxGeometry(0.08, 0.8, 0.08);
    for (const px of [x - w / 2, x + w / 2]) {
      for (const pz of [z - d / 2, z + d / 2]) {
        const post = new THREE.Mesh(postGeo, mat);
        post.position.set(px, 0.5, pz);
        this.addProp(parent, post);
      }
    }
    const addRail = (sx: number, sz: number, px: number, pz: number, y: number) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.05, sz), mat);
      rail.position.set(px, y, pz);
      this.addProp(parent, rail);
    };
    for (const y of [0.38, 0.78]) {
      addRail(w, 0.05, x, z - d / 2, y);
      addRail(w, 0.05, x, z + d / 2, y);
      addRail(0.05, d, x - w / 2, z, y);
      addRail(0.05, d, x + w / 2, z, y);
    }
  }

  private addBox(
    parent: THREE.Group,
    size: [number, number, number],
    position: [number, number, number],
    color: number,
    accent: string
  ) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(...size),
      new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.55 })
    );
    mesh.position.set(...position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.addProp(parent, mesh);

    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(size[0] * 0.76, 0.05, 0.06),
      new THREE.MeshBasicMaterial({ color: accent, toneMapped: false })
    );
    strip.position.set(position[0], position[1] + size[1] / 2 + 0.03, position[2] + size[2] / 2 + 0.02);
    this.addProp(parent, strip);
    return mesh;
  }

  private createStatusLight(parent: THREE.Group, x: number, y: number, z: number, accent: string) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 8),
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.9, toneMapped: false })
    );
    mesh.position.set(x, y, z);
    this.statusLights.push(mesh);
    parent.add(mesh);
    return mesh;
  }

  private rebuildRealisticProps() {
    if (!this.realisticProps) return;
    // 上一厂区注册的设备分组必须先从拾取列表摘除，否则残留的已销毁对象会被误拾取。
    this.interactiveMeshes = this.interactiveMeshes.filter((mesh) => !this.factoryPropMeshes.includes(mesh));
    this.factoryPropMeshes = [];
    this.currentDeviceGroup = null;
    this.flowMarkers = [];
    this.flowTextures = [];
    this.solarPanels = [];
    this.disposeResources(this.realisticProps);
    this.realisticProps.clear();
    this.propLabels = [];
    this.statusLights = [];

    const parent = this.realisticProps;
    const accent = this.activeProfile.scene.accent;
    const kind = this.activeProfile.scene.kind;

    // 初始仓储模板保持 GLB 原貌：不叠加分区框、铭牌或任何程序化设备。
    if (kind === 'warehouse') return;

    const palette = kind === 'microgrid'
      ? [0x16a34a, 0x0ea5e9, 0xf59e0b, 0x64748b]
      : kind === 'substation'
        ? [0xf59e0b, 0xdc2626, 0x38bdf8, 0x475569]
        : kind === 'meter'
          ? [0x0ea5e9, 0x22d3ee, 0x8b5cf6, 0x64748b]
          : [0x0ea5e9, 0x0891b2, 0x8b5cf6, 0x64748b];

    this.activeProfile.scene.zoneLabels.forEach((text, index) => {
      const anchor = this.activeProfile.scene.zoneAnchors[index] ?? [0, 0.15, 0];
      const size = this.activeProfile.scene.zoneSizes[index] ?? [6, 4];
      this.addZonePlatform(parent, anchor[0], anchor[2], size[0], size[1], palette[index % palette.length], accent);
      const label = this.createGroundLabel(text, accent, Math.min(4.6, Math.max(3.2, size[0] * 0.58)));
      // 铭牌统一贴在面向中央场坪的分区外沿，避开设备本体和顶部/底部 HUD。
      const labelZ = anchor[2] < 0
        ? anchor[2] + size[1] / 2 + 0.45
        : anchor[2] - size[1] / 2 - 0.45;
      label.position.set(anchor[0], 0.16, labelZ);
      parent.add(label);
    });

    switch (kind) {
      case 'microgrid':
        this.buildMicrogridProps(parent, accent);
        break;
      case 'substation':
        this.buildSubstationProps(parent, accent);
        break;
      case 'pump':
        this.buildPumpProps(parent, accent);
        break;
      case 'meter':
        this.buildMeterProps(parent, accent);
        break;
      default:
        break;
    }
    this.refreshPropTheme();
  }

  private buildMicrogridProps(parent: THREE.Group, accent: string) {
    const panelMat = new THREE.MeshStandardMaterial({
      color: 0x123b5a,
      roughness: 0.28,
      metalness: 0.58,
      emissive: new THREE.Color(accent),
      emissiveIntensity: 0.08
    });
    const supportMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.7 });
    const supportGeo = new THREE.BoxGeometry(0.08, 0.55, 0.08);

    // 东侧 9×10 光伏阵列：支架抬升、面板朝南倾角，行列之间保留检修走道。
    this.beginDevice(parent, 'solar_array');
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 4; col++) {
        const x = 7.4 + col * 2.0;
        const z = -6.3 + row * 1.9;
        const panel = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.07, 1.15), panelMat);
        panel.position.set(x, 0.72, z);
        panel.rotation.x = -0.38;
        panel.castShadow = true;
        this.addProp(parent, panel);
        this.solarPanels.push(panel);
        const support = new THREE.Mesh(supportGeo, supportMat);
        support.position.set(x, 0.38, z + 0.44);
        this.addProp(parent, support);
      }
    }
    this.addBox(parent, [1.0, 1.35, 0.7], [14.2, 0.68, -0.8], 0x1e293b, accent);
    this.createStatusLight(parent, 14.2, 1.45, -0.8, accent);
    this.endDevice();

    // 西北储能柜：三组独立电池舱，带顶部状态灯。
    this.beginDevice(parent, 'battery_cabinet');
    [-10.7, -8.5, -6.3].forEach((x) => {
      this.addBox(parent, [1.8, 1.8, 1.4], [x, 0.9, -6.0], 0x334155, accent);
      this.createStatusLight(parent, x, 1.95, -6.0, accent);
    });
    this.endDevice();

    // 南侧充电车位：四个充电桩 + 车辆占位框。
    this.beginDevice(parent, 'charging_pile');
    [-1.2, 1.0, 3.2, 5.4].forEach((x) => {
      this.addBox(parent, [0.42, 1.05, 0.42], [x, 0.53, 5.75], 0x1e293b, accent);
      this.createStatusLight(parent, x, 1.15, 5.75, accent);
      this.addBox(parent, [1.5, 0.22, 2.0], [x, 0.22, 7.4], 0x0f172a, accent);
    });
    this.endDevice();

    // 西南配电房：设备主体 + 散热片，避开中央场坪。
    this.beginDevice(parent, 'power_distribution');
    this.addBox(parent, [3.6, 1.8, 2.4], [-8.5, 0.9, 6.5], 0x475569, accent);
    this.createStatusLight(parent, -8.5, 1.95, 6.5, accent);
    for (let i = 0; i < 5; i++) {
      this.addBox(parent, [0.09, 1.25, 2.5], [-9.9 + i * 0.7, 0.85, 6.5], 0x334155, accent);
    }
    this.endDevice();

    // 中央场坪的交流汇流母线横贯全场，z=2.0 避开四个分区的贴地铭牌。
    this.addCableRoute(parent, [[-11.5, 0.3, 2.0], [14.6, 0.3, 2.0]], 0x4ade80, 16, 4.2);
    // 直流侧：光伏逆变器与储能柜各经东西两端引下线接入母线。
    this.addCableRoute(parent, [[14.2, 0.3, -0.8], [14.2, 0.3, 2.0]], 0x22d3ee, 4, 2.2);
    this.addCableRoute(parent, [[-11.5, 0.3, -6.0], [-11.5, 0.3, 2.0]], 0x22d3ee, 6, 2.6);
    // 负荷侧：充电站与配电房馈线。
    this.addCableRoute(parent, [[6.0, 0.3, 2.0], [6.0, 0.3, 6.0]], 0x4ade80, 4, 2.2);
    this.addCableRoute(parent, [[-5.5, 0.3, 2.0], [-5.5, 0.3, 6.5]], 0x4ade80, 4, 2.2);
  }

  private buildSubstationProps(parent: THREE.Group, accent: string) {
    // 西北高压室：成排开关柜。
    this.beginDevice(parent, 'hv_switchgear');
    for (let i = 0; i < 6; i++) {
      const x = -11.2 + i * 0.95;
      this.addBox(parent, [0.72, 1.9, 0.8], [x, 0.95, -6.5], 0x334155, accent);
      if (i % 2 === 0) this.createStatusLight(parent, x, 2.05, -6.5, accent);
    }
    this.endDevice();

    // 东侧主变室：两台油浸主变，带高压套管、散热片与黄色安全围栏。
    this.beginDevice(parent, 'main_transformer');
    const bushingMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.35, metalness: 0.2 });
    [[8.3, -3.2], [11.8, 0.3]].forEach(([x, z]) => {
      this.addBox(parent, [2.6, 1.8, 2.0], [x, 0.9, z], 0x475569, accent);
      this.createStatusLight(parent, x, 2.0, z, accent);
      for (let i = 0; i < 3; i++) {
        const bushing = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.52, 10), bushingMat);
        bushing.position.set(x - 0.6 + i * 0.6, 2.08, z);
        this.addProp(parent, bushing);
      }
      for (let i = 0; i < 5; i++) {
        this.addBox(parent, [0.08, 1.2, 1.9], [x - 1.45, 0.78, z - 0.8 + i * 0.4], 0x334155, accent);
      }
    });
    this.addSafetyFence(parent, 10.0, -1.0, 8.4, 8.4);
    this.endDevice();

    // 南侧低压室：五台低压抽屉柜。
    this.beginDevice(parent, 'lv_switchgear');
    for (let i = 0; i < 5; i++) {
      this.addBox(parent, [1.4, 1.6, 0.8], [-2.6 + i * 2.1, 0.8, 7.0], 0x334155, accent);
    }
    this.endDevice();

    // 西南电缆夹层：下沉线槽与分块盖板。
    this.beginDevice(parent, 'cable_trench');
    this.addBox(parent, [5.2, 0.12, 1.1], [-9.0, 0.18, 6.0], 0x1e293b, accent);
    for (let i = 0; i < 6; i++) {
      this.addBox(parent, [0.7, 0.06, 1.1], [-11.5 + i * 1.0, 0.27, 6.0], 0x334155, accent);
    }
    this.endDevice();

    // 中央场坪的汇流母线纵贯南北，x=4.5 避开四个分区的贴地铭牌与主变围栏。
    this.addCableRoute(parent, [[4.5, 0.3, -3.5], [4.5, 0.3, 6.2]], 0xf59e0b, 14, 4.0);
    // 35kV 进线：高压柜西侧引出，绕高压室南侧接入母线。
    this.addCableRoute(parent, [[4.5, 0.3, -3.0], [-12.0, 0.3, -3.0], [-12.0, 0.3, -6.5]], 0xfb923c, 10, 3.8);
    // 主变高压侧接入：从母线向东穿过两台主变之间的空隙。
    this.addCableRoute(parent, [[4.5, 0.3, -1.0], [14.6, 0.3, -1.0]], 0xfbbf24, 8, 3.4);
    // 低压馈出与二次控制缆：低压柜 → 电缆夹层线槽。
    this.addCableRoute(parent, [[4.5, 0.3, 5.8], [-2.6, 0.3, 5.8]], 0xf59e0b, 6, 2.8);
    this.addCableRoute(parent, [[-2.6, 0.3, 5.8], [-9.0, 0.3, 5.8], [-9.0, 0.3, 7.6]], 0x94a3b8, 8, 2.6);
  }

  private buildPumpProps(parent: THREE.Group, accent: string) {
    // 东侧清水池：半透明水面 + 四周池壁，波纹贴图逐帧滚动表现水流。
    this.beginDevice(parent, 'clear_well');
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(7.4, 7.4),
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        map: this.createWaterFlowTexture(),
        transparent: true,
        opacity: 0.62,
        roughness: 0.2,
        metalness: 0.15,
        depthWrite: false
      })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(10.0, 0.2, -2.5);
    water.renderOrder = 2;
    this.addProp(parent, water);
    this.addBox(parent, [7.8, 0.34, 0.18], [10.0, 0.27, -6.2], 0x334155, accent);
    this.addBox(parent, [7.8, 0.34, 0.18], [10.0, 0.27, 1.2], 0x334155, accent);
    this.addBox(parent, [0.18, 0.34, 7.6], [6.2, 0.27, -2.5], 0x334155, accent);
    this.addBox(parent, [0.18, 0.34, 7.6], [13.8, 0.27, -2.5], 0x334155, accent);
    this.endDevice();

    // 西北泵组区：三台卧式泵 + 吸/出水总管。
    this.beginDevice(parent, 'pump_group');
    const motorMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.6 });
    [-10.4, -7.0, -3.6].forEach((x) => {
      this.addBox(parent, [1.6, 0.35, 1.1], [x, 0.28, -6.0], 0x334155, accent);
      const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.2, 16), motorMat);
      motor.rotation.z = Math.PI / 2;
      motor.position.set(x, 0.78, -6.0);
      motor.castShadow = true;
      this.addProp(parent, motor);
      this.createStatusLight(parent, x, 1.35, -6.0, accent);
    });
    this.addPipe(parent, [-11.8, 0.65, -4.7], [-2.8, 0.65, -4.7], 0.14);
    this.addPipe(parent, [-11.8, 0.65, -4.7], [-11.8, 0.65, 2.0], 0.12);
    this.endDevice();

    // 西南加药间：药剂罐与计量柜。
    this.beginDevice(parent, 'dosing_room');
    [-10.5, -8.5].forEach((x) => {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.5, 18), motorMat);
      tank.position.set(x, 0.75, 6.0);
      tank.castShadow = true;
      this.addProp(parent, tank);
      this.createStatusLight(parent, x, 1.65, 6.0, accent);
    });
    this.addBox(parent, [1.2, 1.4, 0.8], [-6.8, 0.7, 6.0], 0x334155, accent);
    this.createStatusLight(parent, -6.8, 1.55, 6.0, accent);
    this.endDevice();

    // 南侧稳压罐区：三只立式压力罐。
    this.beginDevice(parent, 'surge_tank');
    [-0.5, 2.0, 4.5].forEach((x) => {
      this.addBox(parent, [1.0, 0.3, 1.0], [x, 0.25, 7.0], 0x334155, accent);
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.6, 18), motorMat);
      tank.position.set(x, 1.1, 7.0);
      tank.castShadow = true;
      this.addProp(parent, tank);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), motorMat);
      cap.position.set(x, 1.9, 7.0);
      this.addProp(parent, cap);
      this.createStatusLight(parent, x, 2.35, 7.0, accent);
    });
    this.endDevice();

    // 连通管改走中部汇管，避开贴地铭牌与加药/稳压罐设备，不归入任何设备分组。
    this.addPipe(parent, [5.5, 0.5, -2.5], [5.5, 0.5, 2.0], 0.14);
    this.addPipe(parent, [-11.8, 0.65, 2.0], [5.5, 0.5, 2.0], 0.12);
    const valve = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.06, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5, metalness: 0.4 })
    );
    valve.rotation.x = Math.PI / 2;
    valve.position.set(-1.0, 0.82, 2.0);
    this.addProp(parent, valve);

    // 加药间与稳压罐区各接一根独立支管：竖段走各自铭牌的 x 空档，横段贴到设备排前。
    const dosingBranch: [number, number, number][] = [
      [-6.0, 0.6, 2.0],
      [-6.0, 0.6, 5.2],
      [-10.0, 0.6, 5.2]
    ];
    const surgeBranch: [number, number, number][] = [
      [5.5, 0.6, 2.0],
      [5.5, 0.6, 6.2],
      [-1.0, 0.6, 6.2]
    ];
    [dosingBranch, surgeBranch].forEach((branch) => {
      for (let i = 1; i < branch.length; i++) {
        this.addPipe(parent, branch[i - 1], branch[i], 0.1);
      }
      const flowPath: [number, number, number][] = branch.map(([x, , z]) => [x, 0.86, z]);
      this.addFlowLine(parent, flowPath, 0xbae6fd, 6, 0.09, 2.2);
    });

    // 取水 → 清水池 → 中部汇管向西 → 左侧立管 → 泵组横管 → 出厂，左侧管道全程有水流。
    this.addFlowLine(parent, [
      [10.0, 0.32, -2.5],
      [5.5, 0.78, -2.5],
      [5.5, 0.78, 2.0],
      [-11.8, 0.9, 2.0],
      [-11.8, 0.9, -4.7],
      [-2.8, 0.86, -4.7]
    ], 0x7dd3fc, 22, 0.11, 4.6);
  }

  /** 威胜智能电表一体流车间：SMT → 插件后焊 → 总装 → 耐压/老化/校表 → 包装。 */
  private buildMeterProps(parent: THREE.Group, accent: string) {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.34, metalness: 0.74 });
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.86, metalness: 0.12 });
    const armMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.32, metalness: 0.68 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.38 });
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.62, metalness: 0.08 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9, transparent: true, opacity: 0.16,
      roughness: 0.08, metalness: 0.12, depthWrite: false, side: THREE.DoubleSide
    });
    const screenMat = new THREE.MeshBasicMaterial({ color: 0x0891b2, toneMapped: false });
    const meterMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, toneMapped: false });
    const amberMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, toneMapped: false });

    /** 单台工业机柜：主体 + 底座 + 观察窗 + 操作屏 + 散热格栅 + 三色警示灯。 */
    const cabinet = (w: number, h: number, d: number, x: number, z: number, screen = true, facing: 1 | -1 = 1) => {
      this.addBox(parent, [w, h, d], [x, h / 2, z], 0x334155, accent);
      this.addBox(parent, [w * 0.92, 0.14, d * 0.92], [x, 0.07, z], 0x1e293b, accent);
      const frontZ = z + facing * (d / 2 + 0.014);
      const win = new THREE.Mesh(
        new THREE.PlaneGeometry(w * 0.56, h * 0.3),
        new THREE.MeshBasicMaterial({ color: 0x0b1220, toneMapped: false })
      );
      win.position.set(x, h * 0.62, frontZ);
      if (facing === -1) win.rotation.y = Math.PI;
      this.addProp(parent, win);
      if (screen) {
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.26), screenMat);
        panel.position.set(x + w * 0.32 * facing, h * 0.7, frontZ + facing * 0.008);
        if (facing === -1) panel.rotation.y = Math.PI;
        this.addProp(parent, panel);
      }
      for (let i = 0; i < 3; i++) {
        const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 0.025, 0.02), frameMat);
        grille.position.set(x, h * 0.22 + i * 0.08, frontZ);
        this.addProp(parent, grille);
      }
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 8), frameMat);
      pole.position.set(x - w * 0.34, h + 0.13, z);
      this.addProp(parent, pole);
      this.createStatusLight(parent, x - w * 0.34, h + 0.3, z, accent);
    };

    /** 工作台：台面 + 四支腿 + 线边料盒。 */
    const bench = (w: number, d: number, x: number, z: number, bins = 2) => {
      this.addBox(parent, [w, 0.1, d], [x, 0.9, z], 0x475569, accent);
      for (const dx of [-w / 2 + 0.12, w / 2 - 0.12]) {
        for (const dz of [-d / 2 + 0.12, d / 2 - 0.12]) {
          this.addBox(parent, [0.09, 0.85, 0.09], [x + dx, 0.43, z + dz], 0x334155, accent);
        }
      }
      for (let i = 0; i < bins; i++) {
        this.addBox(parent, [0.3, 0.16, 0.24], [x - w / 2 + 0.4 + i * 0.45, 1.03, z - d / 2 + 0.28], 0x0ea5e9, accent);
      }
    };

    /** 线边料架：四立柱 + 三层横梁 + 每层料盒。 */
    const rack = (w: number, d: number, x: number, z: number) => {
      const postGeo = new THREE.BoxGeometry(0.07, 1.8, 0.07);
      const shelfGeo = new THREE.BoxGeometry(w, 0.06, d);
      const binGeo = new THREE.BoxGeometry(w * 0.24, 0.22, d * 0.68);
      for (const dx of [-w / 2 + 0.06, w / 2 - 0.06]) {
        for (const dz of [-d / 2 + 0.06, d / 2 - 0.06]) {
          const post = new THREE.Mesh(postGeo, frameMat);
          post.position.set(x + dx, 0.9, z + dz);
          this.addProp(parent, post);
        }
      }
      for (const y of [0.42, 0.98, 1.54]) {
        const shelf = new THREE.Mesh(shelfGeo, frameMat);
        shelf.position.set(x, y, z);
        this.addProp(parent, shelf);
        for (let i = 0; i < 3; i++) {
          const bin = new THREE.Mesh(binGeo, darkMat);
          bin.position.set(x - w * 0.3 + i * w * 0.3, y + 0.14, z);
          this.addProp(parent, bin);
        }
      }
    };

    /** 悬挂式电子看板：双立柱 + 深色屏框 + 实时数据屏。 */
    const board = (x: number, z: number, w = 2.2) => {
      const h = 1.05;
      this.addBox(parent, [w, h, 0.12], [x, 2.05, z], 0x0f172a, accent);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, h * 0.78), screenMat);
      face.position.set(x, 2.05, z + 0.07);
      this.addProp(parent, face);
      for (const dx of [-w * 0.36, w * 0.36]) {
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.5, 0.08), frameMat);
        pole.position.set(x + dx, 0.75, z);
        this.addProp(parent, pole);
      }
    };

    /** 六轴协作机器人：底座 + 转台 + 大臂 + 小臂 + 夹爪。 */
    const robot = (x: number, z: number, mirror: 1 | -1 = 1) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.22, 16), frameMat);
      base.position.set(x, 0.11, z);
      this.addProp(parent, base);
      const column = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.9, 12), armMat);
      column.position.set(x, 0.66, z);
      this.addProp(parent, column);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.18), armMat);
      upper.position.set(x + mirror * 0.34, 1.16, z);
      upper.rotation.z = mirror * 0.42;
      this.addProp(parent, upper);
      const fore = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 0.14), armMat);
      fore.position.set(x + mirror * 0.78, 1.44, z);
      fore.rotation.z = -mirror * 0.5;
      this.addProp(parent, fore);
      const gripper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.26), darkMat);
      gripper.position.set(x + mirror * 1.08, 1.2, z);
      this.addProp(parent, gripper);
      this.createStatusLight(parent, x, 1.34, z - 0.26, accent);
    };

    /** 安灯：关键工位的黄色待料 / 复检指示。 */
    const andon = (x: number, y: number, z: number) => {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), amberMat);
      lamp.position.set(x, y, z);
      this.addProp(parent, lamp);
    };

    /** 连续辊道输送线：架空带面 + 铝边梁 + 滚轮 + 支腿 + 折点转向台（设备，不是地面标线）。 */
    const conveyor = (path: [number, number, number][], width = 0.72) => {
      const y = 0.95;
      for (let i = 1; i < path.length; i++) {
        const a = new THREE.Vector3(path[i - 1][0], y, path[i - 1][2]);
        const b = new THREE.Vector3(path[i][0], y, path[i][2]);
        const horizontal = Math.abs(b.x - a.x) > Math.abs(b.z - a.z);
        const length = a.distanceTo(b);
        if (length < 0.01) continue;
        const cx = (a.x + b.x) / 2;
        const cz = (a.z + b.z) / 2;
        const deckSize: [number, number, number] = horizontal ? [length, 0.08, width] : [width, 0.08, length];
        const deck = new THREE.Mesh(new THREE.BoxGeometry(...deckSize), beltMat);
        deck.position.set(cx, y, cz);
        deck.castShadow = true;
        this.addProp(parent, deck);
        const railSize: [number, number, number] = horizontal ? [length, 0.12, 0.06] : [0.06, 0.12, length];
        const railGeo = new THREE.BoxGeometry(...railSize);
        for (const side of [-1, 1]) {
          const rail = new THREE.Mesh(railGeo, frameMat);
          if (horizontal) rail.position.set(cx, y + 0.1, cz + side * (width / 2 + 0.03));
          else rail.position.set(cx + side * (width / 2 + 0.03), y + 0.1, cz);
          this.addProp(parent, rail);
        }
        const rollerCount = Math.max(2, Math.floor(length / 0.62));
        const rollerGeo = new THREE.CylinderGeometry(0.045, 0.045, width * 0.86, 8);
        for (let r = 0; r < rollerCount; r++) {
          const t = (r + 0.5) / rollerCount;
          const roller = new THREE.Mesh(rollerGeo, frameMat);
          roller.position.set(a.x + (b.x - a.x) * t, y + 0.06, a.z + (b.z - a.z) * t);
          if (horizontal) roller.rotation.x = Math.PI / 2;
          else roller.rotation.z = Math.PI / 2;
          this.addProp(parent, roller);
        }
        const legCount = Math.max(2, Math.floor(length / 2.2));
        const legGeo = new THREE.BoxGeometry(0.07, 0.9, 0.07);
        for (let l = 0; l <= legCount; l++) {
          const t = l / legCount;
          for (const side of [-1, 1]) {
            const leg = new THREE.Mesh(legGeo, frameMat);
            leg.position.set(
              a.x + (b.x - a.x) * t + (horizontal ? 0 : side * width * 0.42),
              0.45,
              a.z + (b.z - a.z) * t + (horizontal ? side * width * 0.42 : 0)
            );
            this.addProp(parent, leg);
          }
        }
      }
      const turnGeo = new THREE.CylinderGeometry(width * 0.62, width * 0.62, 0.06, 16);
      path.forEach(([x, , z]) => {
        const turntable = new THREE.Mesh(turnGeo, frameMat);
        turntable.position.set(x, y + 0.05, z);
        this.addProp(parent, turntable);
      });
    };

    /** 在制品（电表壳体）沿整条 U 形线匀速流转，替代抽象的空中光点。 */
    const addWipCarriers = (path: [number, number, number][], count: number) => {
      const vectors = path.map((point) => new THREE.Vector3(...point));
      const segmentLengths: number[] = [];
      let totalLength = 0;
      for (let i = 1; i < vectors.length; i++) {
        const length = vectors[i].distanceTo(vectors[i - 1]);
        segmentLengths.push(length);
        totalLength += length;
      }
      if (totalLength <= 0) return;
      const bodyGeo = new THREE.BoxGeometry(0.3, 0.16, 0.22);
      const windowGeo = new THREE.PlaneGeometry(0.16, 0.1);
      for (let i = 0; i < count; i++) {
        const carrier = new THREE.Mesh(bodyGeo, shellMat);
        const display = new THREE.Mesh(windowGeo, meterMat);
        display.rotation.x = -Math.PI / 2;
        display.position.y = 0.081;
        carrier.add(display);
        parent.add(carrier);
        this.flowMarkers.push({
          mesh: carrier,
          points: vectors,
          segmentLengths,
          totalLength,
          speed: 3.4,
          phase: i / count
        });
      }
    };

    // 整条 U 形一体流线：北侧 SMT / 插件、东侧折返、南侧总装 / 后加工，宽度仅 0.72 且架空 0.95m。
    const beltPath: [number, number, number][] = [
      [-13.8, 0.95, -5.6],
      [-2.8, 0.95, -5.6],
      [1.2, 0.95, -5.6],
      [11.6, 0.95, -5.6],
      [11.6, 0.95, 5.4],
      [1.2, 0.95, 5.4],
      [-2.8, 0.95, 5.4],
      [-13.2, 0.95, 5.4]
    ];
    conveyor(beltPath);
    addWipCarriers(beltPath.map(([x, , z]): [number, number, number] => [x, 1.12, z]), 30);

    // 西北 SMT 电装区：印刷 → SPI → 双贴片 → 回流焊 依次联机，AOI/FCT/覆膜退到第二排。
    this.beginDevice(parent, 'smt_line');
    cabinet(1.8, 1.3, 1.2, -13.2, -6.8);
    cabinet(1.4, 1.2, 1.0, -10.9, -6.8);
    cabinet(2.0, 1.4, 1.2, -8.3, -6.8);
    cabinet(2.0, 1.4, 1.2, -5.7, -6.8);
    cabinet(2.4, 1.15, 1.1, -3.7, -6.8, false);
    cabinet(1.6, 1.5, 1.0, -12.2, -4.4, false);
    bench(1.8, 0.9, -9.3, -4.4, 2);
    bench(1.4, 0.9, -6.2, -4.4, 1);
    rack(1.8, 0.7, -3.8, -4.4);
    rack(2.4, 0.7, -8.6, -8.4);
    this.endDevice();

    // 东北插件后焊区：双自动插件 → 波峰焊 → FCT 复检，第二排是补焊台与板件周转料架。
    this.beginDevice(parent, 'plugin_welding');
    cabinet(1.8, 1.5, 1.1, 2.0, -6.8);
    cabinet(1.8, 1.5, 1.1, 4.2, -6.8);
    cabinet(2.6, 1.3, 1.2, 7.2, -6.8, false);
    cabinet(1.8, 1.2, 1.0, 10.2, -6.8);
    bench(2.0, 0.9, 2.6, -4.4, 2);
    bench(1.6, 0.9, 5.4, -4.4, 1);
    rack(2.2, 0.7, 8.6, -4.4);
    andon(7.2, 1.45, -6.8);
    this.endDevice();

    // 东南总装区：装壳工作台 + 两台锁螺丝协作机器人（带安全围栏）+ 点胶除尘柜。
    this.beginDevice(parent, 'meter_assembly');
    bench(2.0, 0.9, 2.2, 6.9, 2);
    bench(2.0, 0.9, 5.0, 6.9, 2);
    robot(7.6, 6.9, 1);
    robot(9.8, 6.9, -1);
    this.addSafetyFence(parent, 8.6, 7.0, 4.0, 1.8);
    cabinet(1.2, 1.3, 0.9, 11.3, 6.9, false, -1);
    rack(2.4, 0.6, 3.4, 8.2);
    rack(2.4, 0.6, 8.4, 8.2);
    // 北侧半成品托盘缓存与点检工位，避免分区留下大片空场。
    for (const x of [2.0, 5.0, 8.0, 11.0]) {
      this.addBox(parent, [1.3, 0.14, 1.0], [x, 0.07, 2.7], 0x475569, accent);
      for (let i = 0; i < 3; i++) {
        this.addBox(parent, [0.36, 0.32, 0.34], [x - 0.4 + i * 0.4, 0.3, 2.7], 0xa8a29e, accent);
      }
    }
    bench(1.8, 0.8, 3.5, 4.2, 1);
    bench(1.8, 0.8, 8.5, 4.2, 1);
    this.endDevice();

    // 西南后加工区：4kV 耐压柜靠近分区西端，黄色安灯标出高压测试工位。
    this.beginDevice(parent, 'withstand_test');
    cabinet(1.3, 1.9, 1.0, -13.6, 7.2, true, -1);
    andon(-13.6, 2.1, 7.2);
    this.endDevice();

    // 老化房：半透明壳体 + 铝框立柱 + 三排双层上电货架，货架上排布待老化电表。
    this.beginDevice(parent, 'aging_room');
    const agingShell = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.2, 2.4), glassMat);
    agingShell.position.set(-10.6, 1.1, 7.2);
    this.addProp(parent, agingShell);
    for (const dx of [-1.86, 1.86]) {
      for (const dz of [-1.16, 1.16]) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.2, 0.07), frameMat);
        mullion.position.set(-10.6 + dx, 1.1, 7.2 + dz);
        this.addProp(parent, mullion);
      }
    }
    for (const dz of [-0.7, 0, 0.7]) {
      for (const y of [0.78, 1.48]) {
        this.addBox(parent, [3.2, 0.08, 0.5], [-10.6, y, 7.2 + dz], 0x334155, accent);
        for (let i = 0; i < 6; i++) {
          const meter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.12), meterMat);
          meter.position.set(-11.9 + i * 0.52, y + 0.17, 7.2 + dz);
          this.addProp(parent, meter);
        }
      }
    }
    this.addBox(parent, [1.2, 0.4, 1.0], [-10.6, 2.4, 7.2], 0x1e293b, accent);
    this.createStatusLight(parent, -10.6, 2.72, 7.2, accent);
    this.endDevice();

    // 自动校表台：3×8 共 24 个表位，台后是校表软件大屏与复检安灯。
    this.beginDevice(parent, 'calibration_bench');
    this.addBox(parent, [2.8, 0.9, 1.1], [-6.8, 0.45, 7.2], 0x334155, accent);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 8; col++) {
        const meter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.1), meterMat);
        meter.position.set(-8.05 + col * 0.3, 1.08, 6.95 + row * 0.35);
        this.addProp(parent, meter);
      }
    }
    const calScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.7), screenMat);
    calScreen.position.set(-6.8, 1.55, 6.63);
    calScreen.rotation.y = Math.PI;
    this.addProp(parent, calScreen);
    for (const dx of [-0.9, 0.9]) {
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.7, 0.07), frameMat);
      pole.position.set(-6.8 + dx, 1.25, 6.63);
      this.addProp(parent, pole);
    }
    andon(-5.5, 1.35, 7.2);
    this.endDevice();

    // 包装线：装箱机 + 三只成品箱 + 码垛机器人，成品沿输送线出区。
    this.beginDevice(parent, 'packing_line');
    this.addBox(parent, [2.2, 0.9, 1.0], [-4.3, 0.45, 7.2], 0x334155, accent);
    for (let i = 0; i < 3; i++) {
      this.addBox(parent, [0.42, 0.42, 0.42], [-5.0 + i * 0.7, 1.11, 7.2], 0xa8a29e, accent);
    }
    robot(-2.9, 7.2, -1);
    this.createStatusLight(parent, -4.3, 1.2, 7.2, accent);
    // 成品托盘缓存区与 QA 抽检台填充分区北侧空场。
    for (const x of [-12.8, -9.8, -6.8, -3.8]) {
      this.addBox(parent, [1.3, 0.14, 1.0], [x, 0.07, 2.7], 0x475569, accent);
      for (let i = 0; i < 3; i++) {
        this.addBox(parent, [0.36, 0.32, 0.34], [x - 0.4 + i * 0.4, 0.3, 2.7], 0xa8a29e, accent);
      }
    }
    bench(1.8, 0.8, -11.5, 4.2, 1);
    bench(1.8, 0.8, -6.0, 4.2, 1);
    this.endDevice();

    // 中央场坪：30㎡ 玻璃智能驾驶舱，用铝框分格而非一整块半透明色块。
    this.beginDevice(parent, 'smart_cockpit');
    this.addBox(parent, [3.7, 0.12, 3.1], [-1.2, 0.06, -0.2], 0x1e293b, accent);
    const cockpitGlass = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.0, 3.0), glassMat);
    cockpitGlass.position.set(-1.2, 1.06, -0.2);
    this.addProp(parent, cockpitGlass);
    for (const dx of [-1.78, 0, 1.78]) {
      for (const dz of [-1.48, 1.48]) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.0, 0.06), frameMat);
        mullion.position.set(-1.2 + dx, 1.06, -0.2 + dz);
        this.addProp(parent, mullion);
      }
    }
    this.addBox(parent, [1.4, 0.7, 0.6], [-1.2, 0.41, 0.3], 0x334155, accent);
    for (let i = 0; i < 3; i++) {
      const monitor = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), screenMat);
      monitor.position.set(-1.72 + i * 0.52, 0.95, 0.62);
      monitor.rotation.x = -0.35;
      this.addProp(parent, monitor);
    }
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.0),
      new THREE.MeshBasicMaterial({ color: 0x0891b2, transparent: true, opacity: 0.86, side: THREE.DoubleSide, toneMapped: false })
    );
    screen.position.set(-1.2, 1.42, -1.68);
    this.addProp(parent, screen);
    this.createStatusLight(parent, -1.2, 2.22, -0.2, accent);
    this.endDevice();

    // 两块电子看板位于分区交界，投影不落在任何分区铭牌上。
    board(0, -7.9);
    board(0, 7.9);

    // 两台线边 AGV 配送车：车身 + 载料托盘 + 车轮 + 警示灯，不形成地面道路。
    for (const [x, z] of [[-1.2, 4.6], [4.8, -3.2]] as [number, number][]) {
      this.addBox(parent, [1.1, 0.3, 0.75], [x, 0.28, z], 0x1e293b, accent);
      this.addBox(parent, [0.7, 0.18, 0.5], [x, 0.52, z], 0x0ea5e9, accent);
      for (const dx of [-0.42, 0.42]) {
        for (const dz of [-0.3, 0.3]) {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 10), darkMat);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(x + dx, 0.1, z + dz);
          this.addProp(parent, wheel);
        }
      }
      andon(x, 0.7, z);
    }
  }

  private updateLowFreqProps() {
    if (this.statusLights.length) {
      this.statusLights.forEach((mesh, index) => {
        const pulse = 0.5 + 0.5 * Math.sin(this.accumulatedTime * 2.2 + index * 0.85);
        const material = mesh.material as THREE.MeshBasicMaterial;
        material.opacity = 0.42 + pulse * 0.55;
        mesh.scale.setScalar(0.88 + pulse * 0.22);
      });
    }

    // 光伏组件缓慢追日微调，幅度控制在 ±3° 以内。
    this.solarPanels.forEach((panel, index) => {
      panel.rotation.x = -0.38 + Math.sin(this.accumulatedTime * 0.42 + index * 0.16) * 0.05;
    });

    // 清水池波纹持续滚动，形成水面流动感。
    this.flowTextures.forEach((texture) => {
      texture.offset.y = -(this.accumulatedTime * 0.09) % 1;
      texture.offset.x = (this.accumulatedTime * 0.035) % 1;
    });

    // 能量流 / 电流 / 水流示踪光点沿各自路径循环推进。
    this.flowMarkers.forEach((marker) => {
      const progress = ((this.accumulatedTime * marker.speed) / marker.totalLength + marker.phase) % 1;
      let distance = progress * marker.totalLength;
      for (let i = 0; i < marker.segmentLengths.length; i++) {
        const length = marker.segmentLengths[i];
        if (distance <= length || i === marker.segmentLengths.length - 1) {
          const t = length > 0 ? Math.min(1, distance / length) : 0;
          marker.mesh.position.lerpVectors(marker.points[i], marker.points[i + 1], t);
          break;
        }
        distance -= length;
      }
    });
  }

  // 3D 相机 Dolly 缩放 (不触动任何 DOM/页面)
  public zoomCamera(ratio: number) {
    this.isTransitioningCamera = false;
    const offset = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    let dist = offset.length();
    dist *= ratio;
    dist = THREE.MathUtils.clamp(dist, this.controls.minDistance, this.controls.maxDistance);
    offset.setLength(dist);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
    this.requestRender();
  }

  public resetCameraView() {
    this.smoothResetCameraView(0.85);
  }

  public smoothResetCameraView(duration = 0.85) {
    this.startCameraTransition(this.defaultCamPos, this.defaultTarget, duration);
  }

  public setTopView() {
    // 顶视固定对准 32×22 厂房地坪中心，避免各模板 defaultTarget 偏移导致分区被 HUD 裁掉。
    const floorCenter = new THREE.Vector3(0, 0, 0);
    this.startCameraTransition(
      new THREE.Vector3(0, 74, 0.01),
      floorCenter,
      0.85
    );
  }

  public focusHoloScreen() {
    this.startCameraTransition(
      new THREE.Vector3(3.4, 2.05, -3.2),
      new THREE.Vector3(4.48, 1.80, -7.12),
      0.85
    );
  }

  public startCameraTransition(endPos: THREE.Vector3, endLookAt: THREE.Vector3, duration = 0.85) {
    this.camStartPos.copy(this.camera.position);
    this.camEndPos.copy(endPos);
    this.camStartLookAt.copy(this.controls.target);
    this.camEndLookAt.copy(endLookAt);
    this.camTransitionDuration = duration;
    this.camTransitionStartTime = performance.now();
    this.isTransitioningCamera = true;
    this.requestRender();
  }

  public focusOnEntity(key: EntityKey, anchorPos: [number, number, number]) {
    const target = new THREE.Vector3(anchorPos[0], Math.max(0.4, anchorPos[1] - 0.4), anchorPos[2]);
    const camOffset = new THREE.Vector3(-4.5, 4.0, 5.0);

    switch (key) {
      case 'agv_robot':
        camOffset.set(-4.0, 3.2, 4.2);
        break;
      case 'pc_workstation':
        camOffset.set(-4.2, 3.8, 4.8);
        break;
      case 'conveyor_dock1':
        camOffset.set(-5.5, 4.2, 5.5);
        break;
      case 'truck_dock1':
        camOffset.set(-5.5, 3.2, 4.5);
        break;
      case 'truck_dock2':
      case 'outbound_truck':
        camOffset.set(5.5, 3.0, 4.2);
        break;
      case 'cold_storage':
        camOffset.set(-5.5, 4.0, 6.2);
        break;
      case 'pallet_south':
      case 'pallet_east':
        camOffset.set(-5.0, 4.5, 5.2);
        break;
      default:
        // 三个程序化厂区的分区设备统一从西南上方近距俯看。
        camOffset.set(-5.0, 4.2, 5.4);
        break;
    }

    const endCamPos = target.clone().add(camOffset);
    this.startCameraTransition(endCamPos, target, 0.85);
  }

  public focusOnTruckCockpit() {
    this.startCameraTransition(
      new THREE.Vector3(24.8, 3.0, 5.0),
      new THREE.Vector3(22.8, 2.1, 3.1),
      0.85
    );
  }

  public selectEntityByKey(key: EntityKey) {
    const targetObj = this.interactiveMeshes.find((m) => this.isEffectivelyVisible(m) && m.userData.entityKey === key);
    if (targetObj) {
      const box = new THREE.Box3().setFromObject(targetObj);
      const center = new THREE.Vector3();
      box.getCenter(center);
      const anchorPos: [number, number, number] = [center.x, box.max.y + 0.35, center.z];
      this.pickEntity(targetObj, anchorPos);
    }
  }

  public setAnimationPaused(paused: boolean) {
    if (paused === this.isAnimationPaused) return;
    this.isAnimationPaused = paused;
    this.clock.getDelta();
    this.requestRender();
  }

  public setCyberParticlesVisible(visible: boolean) {
    if (this.cyberParticles) {
      this.cyberParticles.visible = visible && this.currentTheme === 'cyber';
      this.requestRender();
    }
  }

  public setTheme(theme: 'studio' | 'cyber') {
    this.currentTheme = theme;
    if (theme === 'cyber') {
      // 赛博深空全息模式：与深色微晶 HUD 100% 融合，通透深青蓝高反光地坪 + 绚丽全息看板
      this.scene.background = new THREE.Color(0x0a101b);
      this.scene.fog = new THREE.Fog(0x0a101b, 65, 200);

      if (this.ambientLight) {
        this.ambientLight.intensity = 0.85;
        this.ambientLight.color.setHex(0x6080a2);
      }
      if (this.hemiLight) {
        this.hemiLight.intensity = 0.55;
        this.hemiLight.color.setHex(0x38bdf8);
      }
      if (this.sunLight) {
        this.sunLight.intensity = 1.25;
        this.sunLight.color.setHex(0xdbeaff);
      }
      if (this.fillLight) {
        this.fillLight.intensity = 0.65;
        this.fillLight.color.setHex(0x00f0ff);
      }
      if (this.cyberInteriorLight) {
        this.cyberInteriorLight.intensity = 2.4;
      }
      if (this.outdoorYardLight) {
        this.outdoorYardLight.intensity = 2.4;
        this.outdoorYardLight.color.setHex(0xd5e8ff);
      }
      if (this.cyberParticles) {
        this.cyberParticles.visible = true;
      }

      if (this.warehouseFloorMesh && (this.warehouseFloorMesh.material as THREE.MeshStandardMaterial)) {
        const mat = this.warehouseFloorMesh.material as THREE.MeshStandardMaterial;
        mat.color.setHex(0x162335); // 工业哑光微晶深青地坪 (微橘皮高反光，干净利落无波纹)
        mat.roughness = 0.28;
        mat.metalness = 0.15;
        if (!mat.normalMap && this.epoxyNormalMap) {
          mat.normalMap = this.epoxyNormalMap;
        }
        mat.normalScale.set(0.035, 0.035);
      }
      this.truckCabMaterials.forEach((mat) => {
        mat.color.setHex(0x1e6bb8);
        mat.metalness = 0.38;
        mat.roughness = 0.20;
        mat.clearcoat = 1.0;
        mat.clearcoatRoughness = 0.04;
      });
      this.glassWallMeshes.forEach((mesh) => {
        mesh.material = new THREE.MeshPhysicalMaterial({
          color: 0xcbe6ff,
          transparent: true,
          opacity: 1.0,
          roughness: 0.05,
          metalness: 0.02,
          transmission: 0.92,
          ior: 1.52,
          thickness: 0.5,
          reflectivity: 0.65,
          clearcoat: 0.85,
          clearcoatRoughness: 0.04,
          depthWrite: false,
          side: THREE.DoubleSide
        });
      });
      this.mullionMeshes.forEach((mesh) => {
        if (mesh.material && (mesh.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          mat.color.setHex(0x1a2b40);
          mat.roughness = 0.25;
          mat.metalness = 0.75;
        }
      });
      this.cargoLineMeshes.forEach((mesh) => {
        if (mesh.material && (mesh.material as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
          (mesh.material as THREE.MeshBasicMaterial).color.setHex(0xf59e0b); // 5S 琥珀工业黄
        }
      });

      if (this.holoScreenBorderMesh && (this.holoScreenBorderMesh.material as THREE.MeshStandardMaterial)) {
        const mat = this.holoScreenBorderMesh.material as THREE.MeshStandardMaterial;
        mat.color.setHex(0x1a2638);
        mat.roughness = 0.28;
        mat.metalness = 0.75;
      }
      this.holoStandMeshes.forEach((mesh) => {
        if (mesh.material && (mesh.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          (mesh.material as THREE.MeshStandardMaterial).color.setHex(0x5a6d85);
        }
      });

      if (this.exteriorGroundMesh && (this.exteriorGroundMesh.material as THREE.MeshStandardMaterial)) {
        const mat = this.exteriorGroundMesh.material as THREE.MeshStandardMaterial;
        mat.color.setHex(0x151f2d); // 厂区外围夜间硬化地坪色
        mat.roughness = 0.85;
        mat.metalness = 0.05;
      }
      if (this.truckRoadMesh && (this.truckRoadMesh.material as THREE.MeshStandardMaterial)) {
        const mat = this.truckRoadMesh.material as THREE.MeshStandardMaterial;
        mat.color.setHex(0x354458); // 外侧运输干道真实深灰工业沥青色 (自然通透，绝不发黑，与现实公路质感一致)
        mat.roughness = 0.72;
        mat.metalness = 0.06;
        if (!mat.normalMap && this.roadNormalMap) {
          mat.normalMap = this.roadNormalMap;
        }
        mat.normalScale.set(0.045, 0.045);
      }
      if (this.roadStripesMesh) {
        this.roadStripesMesh.material = new THREE.MeshBasicMaterial({
          color: 0x00f3ff,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2
        });
      }
    } else {
      // 明亮展厅沙盘模式：对齐 cover.jpg 原版明亮展台实物风格
      this.scene.background = new THREE.Color(0xe7eef6);
      this.scene.fog = new THREE.Fog(0xe7eef6, 80, 200);

      if (this.ambientLight) {
        this.ambientLight.intensity = 0.90;
        this.ambientLight.color.setHex(0xffffff);
      }
      if (this.hemiLight) {
        this.hemiLight.intensity = 0.65;
        this.hemiLight.color.setHex(0xffffff);
      }
      if (this.sunLight) {
        this.sunLight.intensity = 1.35;
        this.sunLight.color.setHex(0xffffff);
      }
      if (this.fillLight) {
        this.fillLight.intensity = 0.45;
        this.fillLight.color.setHex(0xd9e8f8);
      }
      if (this.cyberInteriorLight) {
        this.cyberInteriorLight.intensity = 0.5;
      }
      if (this.outdoorYardLight) {
        this.outdoorYardLight.intensity = 0.8;
        this.outdoorYardLight.color.setHex(0xffffff);
      }
      if (this.cyberParticles) {
        this.cyberParticles.visible = false;
      }

      if (this.warehouseFloorMesh && (this.warehouseFloorMesh.material as THREE.MeshStandardMaterial)) {
        const mat = this.warehouseFloorMesh.material as THREE.MeshStandardMaterial;
        mat.color.setHex(0xe8edf3); // 明亮展厅素雅浅灰微光地坪
        mat.roughness = 0.32;
        mat.metalness = 0.06;
        if (!mat.normalMap && this.epoxyNormalMap) {
          mat.normalMap = this.epoxyNormalMap;
        }
        mat.normalScale.set(0.025, 0.025);
      }
      this.truckCabMaterials.forEach((mat) => {
        mat.color.setHex(0x2563eb);
        mat.metalness = 0.30;
        mat.roughness = 0.24;
        mat.clearcoat = 1.0;
        mat.clearcoatRoughness = 0.04;
      });
      this.glassWallMeshes.forEach((mesh) => {
        mesh.material = new THREE.MeshPhysicalMaterial({
          color: 0xc8e0f8,
          transparent: true,
          opacity: 0.90,
          roughness: 0.08,
          metalness: 0.02,
          transmission: 0.92,
          ior: 1.50,
          thickness: 0.5,
          depthWrite: false,
          side: THREE.DoubleSide
        });
      });
      this.mullionMeshes.forEach((mesh) => {
        if (mesh.material && (mesh.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          mat.color.setHex(0x334155);
          mat.roughness = 0.40;
          mat.metalness = 0.45;
        }
      });
      this.cargoLineMeshes.forEach((mesh) => {
        if (mesh.material && (mesh.material as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
          (mesh.material as THREE.MeshBasicMaterial).color.setHex(0xd97706); // 展厅高反差工业暖黄标线
        }
      });

      if (this.holoScreenBorderMesh && (this.holoScreenBorderMesh.material as THREE.MeshStandardMaterial)) {
        const mat = this.holoScreenBorderMesh.material as THREE.MeshStandardMaterial;
        mat.color.setHex(0x475569);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
      this.holoStandMeshes.forEach((mesh) => {
        if (mesh.material && (mesh.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          (mesh.material as THREE.MeshStandardMaterial).color.setHex(0x64748b);
        }
      });

      if (this.exteriorGroundMesh && (this.exteriorGroundMesh.material as THREE.MeshStandardMaterial)) {
        const mat = this.exteriorGroundMesh.material as THREE.MeshStandardMaterial;
        mat.color.setHex(0xdce4ec);
        mat.roughness = 0.85;
        mat.metalness = 0.05;
      }
      if (this.truckRoadMesh && (this.truckRoadMesh.material as THREE.MeshStandardMaterial)) {
        const mat = this.truckRoadMesh.material as THREE.MeshStandardMaterial;
        mat.color.setHex(0x64748b); // 展厅哑光中灰柏油路面
        mat.roughness = 0.80;
        mat.metalness = 0.05;
        if (!mat.normalMap && this.roadNormalMap) {
          mat.normalMap = this.roadNormalMap;
        }
        mat.normalScale.set(0.03, 0.03);
      }
      if (this.roadStripesMesh) {
        this.roadStripesMesh.material = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2
        });
      }
    }
    this.refreshPropTheme();
    this.requestRender();
  }

  public toggleTheme(): 'studio' | 'cyber' {
    const next = this.currentTheme === 'studio' ? 'cyber' : 'studio';
    this.setTheme(next);
    return next;
  }

  private pickEntity(object: THREE.Object3D, anchor: [number, number, number]) {
    const { entityKey, agvId, moves } = object.userData;
    this.currentTrackedObject = moves ? object : null;
    this.hasTrackedAnchor = true;
    this.clickedAnchorWorldPos.set(...anchor);
    this.triggerPopupUpdate();
    this.focusOnEntity(entityKey, anchor);
    this.onPickCallback?.({ key: entityKey, agvId });
  }

  public clearTrackedAnchor() {
    this.currentTrackedObject = null;
    this.hasTrackedAnchor = false;
  }

  public onPick(callback: (selection: EntitySelection) => void) {
    this.onPickCallback = callback;
  }

  public onFleetUpdate(callback: (fleet: AgvFleet) => void) {
    this.onFleetUpdateCallback = callback;
  }

  public onManualView(callback: () => void) {
    this.onManualViewCallback = callback;
  }

  public onBlankClick(callback: () => void) {
    this.onBlankClickCallback = callback;
  }

  public onPositionUpdate(callback: (x: number, y: number, behind: boolean) => void) {
    this.onPositionUpdateCallback = callback;
  }

  private triggerPopupUpdate() {
    if (!this.hasTrackedAnchor || !this.onPositionUpdateCallback) return;

    if (this.currentTrackedObject) {
      if (!this.currentTrackedObject.visible) {
        this.clearTrackedAnchor();
        this.onBlankClickCallback?.();
        return;
      }
      this.currentTrackedObject.getWorldPosition(this.tempProjVec);
      this.tempProjVec.y += 0.8;
    } else {
      this.tempProjVec.copy(this.clickedAnchorWorldPos);
    }

    this.tempProjVec.project(this.camera);
    const canvas = this.renderer.domElement.getBoundingClientRect();
    const behind = Math.abs(this.tempProjVec.x) > 1 || Math.abs(this.tempProjVec.y) > 1 ||
      this.tempProjVec.z < -1 || this.tempProjVec.z >= 1;
    const x = canvas.left + (this.tempProjVec.x * 0.5 + 0.5) * canvas.width;
    const y = canvas.top + (-this.tempProjVec.y * 0.5 + 0.5) * canvas.height;
    this.onPositionUpdateCallback(x, y, behind);
  }

  private bindEvents() {
    const canvas = this.renderer.domElement;
    const { signal } = this.lifecycle;

    this.controls.addEventListener('change', () => this.requestRender());
    this.controls.addEventListener('start', () => {
      this.isTransitioningCamera = false;
      this.requestRender();
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary) {
        this.downPos = null;
        this.onManualViewCallback?.();
      } else if (e.button === 0) {
        this.downPos = { pointerId: e.pointerId, x: e.clientX, y: e.clientY };
      }
    }, { signal });

    canvas.addEventListener('pointerup', (e) => {
      if (e.button !== 0) {
        this.onManualViewCallback?.();
        return;
      }
      const start = this.downPos;
      if (!start || start.pointerId !== e.pointerId) return;
      this.downPos = null;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) >= 6) {
        this.onManualViewCallback?.();
        return;
      }
      this.pickAt(e.clientX, e.clientY);
    }, { signal });
    canvas.addEventListener('pointercancel', () => { this.downPos = null; }, { signal });
    canvas.addEventListener('wheel', () => this.onManualViewCallback?.(), { signal, passive: true });

    window.addEventListener('resize', () => {
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      if (!w || !h) return;
      this.applyViewOffset();
      this.renderer.setSize(w, h);
      this.requestRender();
    }, { signal });

    document.addEventListener('visibilitychange', () => {
      this.clock.getDelta();
      if (document.hidden) {
        cancelAnimationFrame(this.reqAnimationId);
        this.reqAnimationId = 0;
      } else {
        this.requestRender();
      }
    }, { signal });
  }

  /** Raycaster 不检查父级 visible，隐藏厂房的 GLB 子网格仍可能产生命中，需要沿父链判断有效可见性 */
  private isEffectivelyVisible(object: THREE.Object3D | null) {
    let current = object;
    while (current) {
      if (!current.visible) return false;
      current = current.parent;
    }
    return true;
  }

  private pickAt(x: number, y: number) {
    const canvas = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(
      ((x - canvas.left) / canvas.width) * 2 - 1,
      1 - ((y - canvas.top) / canvas.height) * 2
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const visibleInteractiveMeshes = this.interactiveMeshes.filter((mesh) => this.isEffectivelyVisible(mesh));
    const hits = this.raycaster.intersectObjects(visibleInteractiveMeshes, true);
    for (const hit of hits) {
      if (!this.isEffectivelyVisible(hit.object)) continue;
      let object: THREE.Object3D | null = hit.object;
      while (object && !object.userData.entityKey) object = object.parent;
      if (!object || !this.isEffectivelyVisible(object)) continue;
      this.pickEntity(object, [hit.point.x, hit.point.y + 0.35, hit.point.z]);
      return;
    }

    this.clearTrackedAnchor();
    this.onBlankClickCallback?.();
  }

  private requestRender() {
    if (!this.destroyed && !document.hidden && !this.reqAnimationId) {
      this.reqAnimationId = requestAnimationFrame(this.animate);
    }
  }

  private updateSimulation(forceFleetUpdate = false) {
    // 0. 工业机械臂点动平滑拣选姿态
    if (this.robotArmNodes.length > 0) {
      this.robotArmNodes.forEach((arm) => {
        const swing = Math.sin(this.accumulatedTime * 1.6 + arm.phase) * 0.26;
        arm.turntable.rotation.z = swing;
        arm.wrist.rotation.z = Math.cos(this.accumulatedTime * 2.2 + arm.phase) * 0.38;
      });
    }

    // 0.1 漂浮微光粒子轻柔沉浮游弋 (柔和自然空气微粒动效，杜绝生硬方块感)
    if (this.cyberParticles && this.cyberParticles.visible && this.particleInitialY && this.particlePhases) {
      this.cyberParticles.rotation.y = this.accumulatedTime * 0.012;
      const posAttr = this.cyberParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
      const array = posAttr.array as Float32Array;
      for (let i = 0; i < this.particleInitialY.length; i++) {
        array[i * 3 + 1] = this.particleInitialY[i] + Math.sin(this.accumulatedTime * 0.85 + this.particlePhases[i]) * 0.18;
      }
      posAttr.needsUpdate = true;
    }

    const { path, unloadProgress } = this.agvRoute;
    const routeLength = path.getLength();
    const pickup = path.getPoint(0);
    const forward = new THREE.Vector3(1, 0, 0);
    const direction = new THREE.Vector3();
    const beltStartX = -15.8;
    const agvHeight = 0.1;
    let fleetChanged = forceFleetUpdate;

    for (const item of this.agvRobots) {
      const frame = getAgvFrame(this.accumulatedTime, item.id, item.offset, routeLength, unloadProgress);
      const pt = path.getPoint(frame.progress);
      const tangent = path.getTangent(frame.progress);
      item.node.position.set(pt.x, agvHeight, pt.y);
      direction.set(tangent.x, 0, tangent.y);
      item.node.quaternion.setFromUnitVectors(forward, direction);

      if (item.phase !== frame.phase || item.hasCargo !== frame.hasCargo) fleetChanged = true;
      item.phase = frame.phase;
      item.hasCargo = frame.hasCargo;
      item.cargoMesh.visible = frame.hasCargo;
      item.cargoMesh.material = frame.cargoIsKraft ? this.agvKraftMat : this.agvWhiteMat;

      item.beltMesh.visible = this.activeProfile.scene.kind === 'warehouse' && frame.beltProgress >= 0;
      if (item.beltMesh.visible) {
        const x = THREE.MathUtils.lerp(beltStartX, pickup.x, frame.beltProgress);
        const deck = agvHeight + item.cargoMesh.position.y;
        const height = THREE.MathUtils.lerp(0.94, deck, frame.beltTransfer);
        item.beltMesh.position.set(x, height, pickup.y);
        item.beltMesh.material = frame.cargoIsKraft ? this.agvWhiteMat : this.agvKraftMat;
      }
    }

    if (fleetChanged) {
      this.onFleetUpdateCallback?.({
        vehicles: this.agvRobots.map(({ id, phase, hasCargo }) => ({ id, phase, hasCargo })),
        speed: routeLength * AGV_LAPS_PER_SECOND,
        lapSeconds: 1 / AGV_LAPS_PER_SECOND
      });
    }

    // 3. 仓库外公路重型物流车巡航 (与月台货车保持 3 米间距，X = 28.5)
    if (this.movingRoadTruck) {
      const roadSpeed = 4.5;
      const roadMinZ = -26.0;
      const roadMaxZ = 24.0;
      const roadSpan = roadMaxZ - roadMinZ; // 50m
      const curZ = roadMinZ + ((this.accumulatedTime * roadSpeed) % roadSpan);
      this.movingRoadTruck.position.set(28.5, 0.3, curZ);
    }

    // 4. 厂房设备动效：状态灯呼吸、光伏追日、水面波纹与流光示踪
    this.updateLowFreqProps();

  }

  private animate() {
    this.reqAnimationId = 0;
    const delta = this.clock.getDelta();
    const running = !this.isAnimationPaused && this.warehouseModel !== null;
    if (running) {
      // 标签页恢复和长帧不应跳过接驳工位。
      this.accumulatedTime += Math.min(delta, 0.1);
      this.updateSimulation();
    }

    // 4. 由远及近平滑运镜插值 (基于三次缓动曲线)
    if (this.isTransitioningCamera) {
      const elapsed = (performance.now() - this.camTransitionStartTime) / 1000;
      const progress = Math.min(1.0, elapsed / this.camTransitionDuration);
      const ease =
        progress < 0.5
          ? 4 * progress * progress * progress
          : 1 - Math.pow(-2 * progress + 2, 3) / 2;

      this.camera.position.lerpVectors(this.camStartPos, this.camEndPos, ease);
      this.controls.target.lerpVectors(this.camStartLookAt, this.camEndLookAt, ease);

      if (progress >= 1.0) {
        this.isTransitioningCamera = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.triggerPopupUpdate();

    if (running || this.isTransitioningCamera) this.requestRender();
  }

  private disposeResources(root: THREE.Object3D, textures: THREE.Texture[] = []) {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const maps = new Set(textures);

    root.traverse((object) => {
      const renderable = object as THREE.Mesh;
      if (renderable.geometry) geometries.add(renderable.geometry);
      if (!renderable.material) return;
      const list = Array.isArray(renderable.material) ? renderable.material : [renderable.material];
      for (const material of list) materials.add(material);
    });

    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) maps.add(value);
      }
      material.dispose();
    }
    for (const texture of maps) texture.dispose();
  }

  public destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.lifecycle.abort();
    cancelAnimationFrame(this.reqAnimationId);
    this.camera.clearViewOffset();
    this.controls.dispose();
    const textures = [this.epoxyNormalMap, this.roadNormalMap].filter((value) => value !== null);
    this.disposeResources(this.scene, textures);
    this.sunLight?.shadow.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
