import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface StageContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  turntableGroup: THREE.Group;
  keyLight: THREE.DirectionalLight;
  resize: () => void;
  setShadowsEnabled: (enabled: boolean) => void;
  setPixelRatioCap: (cap: number) => void;
  dispose: () => void;
}

const STUDIO_BG = 0x0b0f16;

function createStudioFloorGridTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1b2029';
    ctx.fillRect(0, 0, size, size);

    // Subtle minor grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 1;
    const step = size / 4;
    for (let i = 1; i < 4; i++) {
      const p = i * step + 0.5;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    // Major grid border
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.085)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.5, 0.5, size - 1, size - 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(22, 22);
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createStudioStage(container: HTMLElement): StageContext {
  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  let dprCap = 1.75;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(STUDIO_BG);
  scene.fog = new THREE.FogExp2(STUDIO_BG, 0.042);

  // Studio PMREM reflections via RoomEnvironment
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.72;
  roomEnv.dispose();
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 80);

  // Studio 3-point lighting
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x111827, 0.45);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xf8fafc, 2.2);
  keyLight.position.set(4.5, 7.5, 4.0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 20.0;
  const shadowExtent = 4.2;
  keyLight.shadow.camera.left = -shadowExtent;
  keyLight.shadow.camera.right = shadowExtent;
  keyLight.shadow.camera.top = shadowExtent;
  keyLight.shadow.camera.bottom = -shadowExtent;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.15);
  rimLight.position.set(-5.5, 3.8, -4.5);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0xfde68a, 0.4);
  fillLight.position.set(4.2, 2.2, -4.8);
  scene.add(fillLight);

  // Graphite studio floor with subtle grid
  const floorTex = createStudioFloorGridTexture();
  const floorGeo = new THREE.CircleGeometry(24, 72);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.78,
    metalness: 0.14,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Cyan studio turntable ring (matching visual mockups)
  const turntableGroup = new THREE.Group();
  turntableGroup.name = 'StudioTurntable';

  const ringRadius = 2.75;
  const mainRingGeo = new THREE.RingGeometry(ringRadius - 0.018, ringRadius + 0.018, 128);
  const mainRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mainRing = new THREE.Mesh(mainRingGeo, mainRingMat);
  mainRing.rotation.x = -Math.PI / 2;
  mainRing.position.y = 0.004;
  turntableGroup.add(mainRing);

  const haloRingGeo = new THREE.RingGeometry(ringRadius - 0.09, ringRadius + 0.09, 128);
  const haloRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.12,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const haloRing = new THREE.Mesh(haloRingGeo, haloRingMat);
  haloRing.rotation.x = -Math.PI / 2;
  haloRing.position.y = 0.003;
  turntableGroup.add(haloRing);

  scene.add(turntableGroup);

  const resize = () => {
    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };

  const setShadowsEnabled = (enabled: boolean) => {
    renderer.shadowMap.enabled = enabled;
    keyLight.castShadow = enabled;
  };

  const setPixelRatioCap = (cap: number) => {
    dprCap = Math.max(0.75, Math.min(cap, 1.75));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  };

  const dispose = () => {
    floorTex.dispose();
    floorGeo.dispose();
    floorMat.dispose();
    mainRingGeo.dispose();
    mainRingMat.dispose();
    haloRingGeo.dispose();
    haloRingMat.dispose();
    envTarget.dispose();
    renderer.dispose();
  };

  return {
    renderer,
    scene,
    camera,
    turntableGroup,
    keyLight,
    resize,
    setShadowsEnabled,
    setPixelRatioCap,
    dispose,
  };
}
