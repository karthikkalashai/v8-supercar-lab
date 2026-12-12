# AGENT.md — V8 Supercar Lab Workspace Rules

## Non-Negotiable Architecture Rules
1. **Strict Intent Separation:** MediaPipe (`src/input/handSource.ts`, `gestureEngine.ts`) and Mouse/Keyboard (`pointerAdapter.ts`) MUST ONLY emit typed `Intent` events (`hover`, `grab`, `move`, `release`, `rotate`, `explode`, `focus`, `reset`, `pause`). Only `src/interaction/controller.ts` may raycast or mutate the Three.js scene or store.
2. **Zero Paid / External Runtime Assets:** All 3D geometry is procedural Three.js code. MediaPipe WASM and `hand_landmarker.task` MUST be served locally from `public/mediapipe/`—no runtime CDN fetches.
3. **Unbranded Original Design:** Never use real car brand names, logos, or badges (no Ferrari, Lamborghini, Porsche). All part specs must be clearly labeled as typical for the class (`typical: true`).
4. **Performance Ceiling:** Target 60 fps (never < 30 fps) on a mid-range laptop. Cap `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))`. Keep draw calls ≤ 300 with Shell On using `InstancedMesh` for repeated parts (pistons, rods, valves, spokes, fasteners). Throttle MediaPipe to ≤ 30 Hz and interpolate cursors at 60 Hz.
5. **Modular Files Only:** Never dump the app into a single file. Keep each car system builder in `src/car/build/*.ts`.

## Mandatory Verification Loop (Every Sprint)
Before marking any sprint complete, you MUST:
1. Run `npm run typecheck` and `npm run test` (Vitest) with 0 errors.
2. Start the dev server, open the app in the browser, verify 0 console errors, and capture screenshots of the active milestone views to visually inspect geometry alignment, label readability, and UI spacing.
3. Log current draw calls, triangle count, and FPS in the sprint summary.