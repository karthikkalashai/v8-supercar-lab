import * as THREE from 'three';
import './styles.css';
import { createStudioStage } from './scene/stage';
import { CameraRig } from './scene/cameraRig';
import { ExplodeController } from './scene/explode';
import { FocusController } from './scene/focus';
import { LabelsOverlay } from './scene/labels';
import { AdaptiveQualityMonitor } from './scene/qualityMonitor';
import { buildCarAssembly } from './car/carBuilder';
import { createSupercarShell } from './car/shell';
import { EngineSim } from './car/engineSim';
import { PointerAdapter } from './input/pointerAdapter';
import { GestureEngine, type HandFrame } from './input/gestureEngine';
import {
  isSimModeEnabled,
  LiveWebcamHandSource,
  SimHandSource,
  type SimHandApi,
} from './input/handSource';
import { InteractionController } from './interaction/controller';
import { EngineAudioSynth } from './audio/synth';
import { store } from './state/store';
import { HudController } from './ui/hud';
import { SystemsPanel } from './ui/systemsPanel';
import { FocusCard } from './ui/focusCard';
import { MissionPanel } from './ui/missionPanel';
import { CameraCard } from './ui/cameraCard';
import { shouldShowWelcomeOnBoot, TutorialModal } from './ui/tutorial';
import { AriaAnnouncer } from './ui/announcer';

declare global {
  interface Window {
    __v8Sim?: SimHandApi;
  }
}

function bootstrap(): void {
  const viewport = document.getElementById('viewport');
  const hudRoot = document.getElementById('hud-root');
  if (!viewport || !hudRoot) {
    throw new Error('Missing #viewport or #hud-root container');
  }

  const stage = createStudioStage(viewport);
  const cameraRig = new CameraRig(stage.camera);

  const car = buildCarAssembly();
  stage.scene.add(car.root);

  const shell = createSupercarShell();
  stage.scene.add(shell.group);

  const engineSim = new EngineSim();
  engineSim.setRunning(true);
  car.updateEngine(engineSim.getSnapshot());

  const synth = new EngineAudioSynth();
  const explode = new ExplodeController(car, stage.scene);
  const focusScene = new FocusController(car, shell);
  const controller = new InteractionController(
    stage.scene,
    car,
    stage.camera,
    cameraRig,
    explode,
    engineSim,
    synth
  );

  // Adaptive quality monitor (drops shadows -> lowers DPR if frame time > 20ms for 2s)
  const qualityMonitor = new AdaptiveQualityMonitor({
    setShadowsEnabled: (enabled) => stage.setShadowsEnabled(enabled),
    setPixelRatioCap: (cap) => stage.setPixelRatioCap(cap),
  });

  // Unified mouse/wheel/keyboard -> typed Intents ONLY
  new PointerAdapter(viewport, (intent) => controller.handleIntent(intent));

  // Pure GestureEngine -> typed Intents ONLY
  const gestureEngine = new GestureEngine((intent) => controller.handleIntent(intent), {
    viewportWidth: viewport.clientWidth,
    viewportHeight: viewport.clientHeight,
  });

  // 60 Hz interpolated hand cursor overlay
  const cursorLayer = document.createElement('div');
  cursorLayer.className = 'hand-cursors-layer';
  cursorLayer.innerHTML = `
    <div class="hand-cursor" id="hand-cursor-left" hidden></div>
    <div class="hand-cursor" id="hand-cursor-right" hidden></div>
  `;
  hudRoot.appendChild(cursorLayer);
  const leftCursorEl = cursorLayer.querySelector('#hand-cursor-left') as HTMLElement;
  const rightCursorEl = cursorLayer.querySelector('#hand-cursor-right') as HTMLElement;

  // Collapsible bottom-left Camera Card + Live MediaPipe Hand Landmarker
  let liveWebcam: LiveWebcamHandSource | null = null;
  const toggleCamera = () => {
    if (isSimModeEnabled()) {
      const id = store.showToast('Simulation hand mode (?sim=1) is active', 'info');
      window.setTimeout(() => store.clearToast(id), 2000);
      return;
    }
    if (!liveWebcam) return;
    if (liveWebcam.isRunning()) {
      liveWebcam.stop();
      cameraCard.drawSkeletons([]);
      store.setState({ handsDetected: { left: false, right: false } });
    } else {
      store.setState({ cameraCardCollapsed: false });
      void liveWebcam.start();
    }
  };

  let tutorialModal: TutorialModal | null = null;
  const openManual = () => tutorialModal?.openManual();

  const cameraCard = new CameraCard(hudRoot, {
    onToggleCamera: toggleCamera,
    onOpenManual: openManual,
  });

  const handleHandFrame = (frame: HandFrame) => {
    gestureEngine.processFrame(frame);
    cameraCard.drawSkeletons(frame.hands);
    const hasLeft = frame.hands.some((h) => h.handednessHint === 'left');
    const hasRight = frame.hands.some((h) => h.handednessHint === 'right');
    const cur = store.getState().handsDetected;
    if (cur.left !== hasLeft || cur.right !== hasRight) {
      store.setState({ handsDetected: { left: hasLeft, right: hasRight } });
    }
  };

  liveWebcam = new LiveWebcamHandSource(cameraCard.getVideoElement(), {
    onFrame: handleHandFrame,
    onLighting: (lightingQuality) => store.setState({ lightingQuality }),
    onStateChange: (cameraState) => {
      store.setState({ cameraState });
      if (cameraState === 'denied') {
        const id = store.showToast('Camera blocked — mouse & keyboard ready', 'warning');
        window.setTimeout(() => store.clearToast(id), 3000);
      } else if (cameraState === 'tracking') {
        const id = store.showToast('Hand tracking active (processed locally)', 'success');
        window.setTimeout(() => store.clearToast(id), 2500);
      }
    },
  });

  // ?sim=1 deterministic virtual hand driver (for Playwright E2E & camera-free demos)
  if (isSimModeEnabled()) {
    const simSource = new SimHandSource((frame) => {
      handleHandFrame(frame);
      store.setState({ cameraState: 'sim' });
    });

    const projectWorld = (worldPos: THREE.Vector3) => {
      const v = worldPos.clone().project(stage.camera);
      return { x: v.x * 0.5 + 0.5, y: -v.y * 0.5 + 0.5 };
    };

    store.setState({ cameraState: 'sim' });
    window.__v8Sim = {
      pushFrame: (hands, ts) => simSource.pushHands(hands, ts),
      dragHand: (side, from, to, steps, releaseAtEnd) =>
        simSource.dragHand(side, from, to, steps, releaseAtEnd),
      twoHandSpread: (startSpan, endSpan, steps) =>
        simSource.twoHandSpread(startSpan, endSpan, steps),
      dropTracking: (durationMs) => simSource.dropTracking(durationMs),
      getPartScreenPos: (partId) => {
        const asm = car.parts.get(partId);
        if (!asm) return null;
        const pos = new THREE.Vector3();
        asm.group.getWorldPosition(pos);
        return projectWorld(pos);
      },
      getMountScreenPos: (partId) => {
        const asm = car.parts.get(partId);
        if (!asm) return null;
        return projectWorld(asm.mountPosition);
      },
    };
  }

  // Sync shell mode, paint swatches, Focus isolation & explode panel auto-collapse
  const initialState = store.getState();
  shell.setMode(initialState.shellMode);
  shell.setPaint(initialState.paintSwatch);

  store.subscribe((state, changed) => {
    if (changed.has('shellMode') || changed.has('focusedPartId') || changed.has('showAlone')) {
      focusScene.sync();
    }
    if (changed.has('paintSwatch')) {
      shell.setPaint(state.paintSwatch);
    }
    if (changed.has('explodeTarget')) {
      if (state.explodeTarget > 0.4 && !state.rightPanelCollapsed && !state.focusedPartId && state.mode !== 'guided') {
        store.setState({ rightPanelCollapsed: true });
      }
      if (state.explodeTarget > 0.05 && state.shellMode === 'on') {
        store.setState({ shellMode: 'off' });
      }
    }
  });

  // 2D Anti-Overlap Projected Labels Overlay
  const labels = new LabelsOverlay(hudRoot, car, stage.camera, {
    onSelectLabel: (partId) => controller.enterFocus(partId),
  });

  // Top Bar + Bottom Dock + Paint Swatches
  new HudController(hudRoot, {
    onResetView: () =>
      controller.handleIntent({
        type: 'reset',
        source: 'pointer',
        scope: 'view',
        timestamp: performance.now(),
      }),
    onToggleAudio: () => {
      const next = !store.getState().audioEnabled;
      synth.setEnabled(next);
      store.setState({ audioEnabled: next });
      const id = store.showToast(next ? 'V8 audio & mechanical cues enabled' : 'Audio muted', 'info');
      window.setTimeout(() => store.clearToast(id), 2000);
    },
    onToggleHelp: () => {
      if (store.getState().tutorialOpen) {
        store.setState({ tutorialOpen: false });
      } else {
        openManual();
      }
    },
    onToggleCamera: toggleCamera,
    onExplodeChange: (value) => {
      controller.handleIntent({
        type: 'explode',
        source: 'pointer',
        value,
        timestamp: performance.now(),
      });
    },
    onThrottleChange: (value) => {
      engineSim.setThrottle(value);
      store.setState({ throttle: value });
    },
    onToggleEngine: () => {
      controller.handleIntent({ type: 'pause', source: 'pointer', timestamp: performance.now() });
    },
    onToggleSlowMo: () => {
      const next = !store.getState().slowMotion;
      engineSim.setSlowMotion(next);
      store.setState({ slowMotion: next });
    },
  });

  // Right Panel 1: Collapsible 10-System Tree
  new SystemsPanel(hudRoot, {
    onSelectPart: (partId) => controller.enterFocus(partId),
  });

  // Right Panel 2: Contextual Focus Card (4-stroke tracker + Works-with pills)
  const focusCard = new FocusCard(hudRoot, {
    onClose: () => controller.exitFocus(),
    onSelectWorksWith: (partId) => controller.enterFocus(partId),
    onToggleShowAlone: () => {
      store.setState({ showAlone: !store.getState().showAlone });
    },
    onToggleSlowMo: () => {
      const next = !store.getState().slowMotion;
      engineSim.setSlowMotion(next);
      store.setState({ slowMotion: next });
    },
    onRemoveOrRefit: (partId, currentlyRemoved) => {
      if (currentlyRemoved) {
        controller.installPartById(partId);
      } else {
        controller.removePartById(partId);
      }
    },
  });

  // Right Panel 3: Guided Missions Panel
  const missionPanel = new MissionPanel(hudRoot, {
    onStartMission: (missionId) => controller.startMission(missionId),
    onExecuteStepPart: (partId, action) => {
      if (action === 'remove') {
        controller.removePartById(partId);
      } else {
        controller.installPartById(partId);
      }
    },
    onInspectPart: (partId) => controller.enterFocus(partId),
  });

  // Welcome Screen + 30-sec Skippable Gesture Tutorial & Gesture Manual
  if (shouldShowWelcomeOnBoot(isSimModeEnabled())) {
    store.setState({ tutorialOpen: true });
  }
  tutorialModal = new TutorialModal(hudRoot, {
    onEnableCameraAndStart: () => {
      if (liveWebcam && !liveWebcam.isRunning()) {
        store.setState({ cameraCardCollapsed: false });
        void liveWebcam.start();
      }
    },
  });
  new AriaAnnouncer(hudRoot);

  window.addEventListener('resize', () => {
    stage.resize();
    gestureEngine.setViewportSize(viewport.clientWidth, viewport.clientHeight);
  });

  let lastTime = performance.now();
  let fpsAccum = 0;
  let fpsFrames = 0;

  const animate = (now: number) => {
    requestAnimationFrame(animate);
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    // Live MediaPipe hand inference (internally throttled <= 30 Hz, auto-pauses when hidden)
    liveWebcam?.tick(now);

    const snapshot = engineSim.step(dt);
    car.updateEngine(snapshot);
    synth.updateEngine(snapshot.rpm, store.getState().engineRunning);
    shell.update(dt);

    const removedSet = new Set(store.getState().removedPartIds);
    explode.update(dt, controller.getDraggedPartId(), removedSet);
    controller.update(dt);
    cameraRig.update(dt);

    // 60 Hz hand cursor interpolation
    const [cLeft, cRight] = gestureEngine.interpolateCursors(dt);
    const vw = viewport.clientWidth;
    const vh = viewport.clientHeight;
    leftCursorEl.hidden = !cLeft.visible;
    if (cLeft.visible) {
      leftCursorEl.classList.toggle('pinched', cLeft.pinched);
      leftCursorEl.style.transform = `translate3d(${cLeft.x * vw}px, ${cLeft.y * vh}px, 0)`;
    }
    rightCursorEl.hidden = !cRight.visible;
    if (cRight.visible) {
      rightCursorEl.classList.toggle('pinched', cRight.pinched);
      rightCursorEl.style.transform = `translate3d(${cRight.x * vw}px, ${cRight.y * vh}px, 0)`;
    }

    stage.renderer.render(stage.scene, stage.camera);
    qualityMonitor.recordFrame(dt, document.hidden);

    labels.update(vw, vh);
    const cyl1 = snapshot.cylinders[0];
    if (cyl1) focusCard.updateStroke(cyl1.stroke);
    missionPanel.updateTimer();

    fpsAccum += dt;
    fpsFrames += 1;
    if (fpsAccum >= 0.35) {
      const fps = Math.round(fpsFrames / fpsAccum);
      const calls = stage.renderer.info.render.calls;
      const tris = stage.renderer.info.render.triangles;
      store.setState({
        fps,
        drawCalls: calls,
        triangles: tris,
        rpm: snapshot.rpm,
        explodeCurrent: explode.getCurrent(),
      });

      fpsAccum = 0;
      fpsFrames = 0;
    }
  };

  requestAnimationFrame(animate);
}

bootstrap();
