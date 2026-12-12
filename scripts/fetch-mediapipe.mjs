#!/usr/bin/env node
/**
 * Self-host MediaPipe Tasks Vision WASM binaries and hand_landmarker.task
 * into public/mediapipe/ so the app makes zero runtime CDN requests.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const targetDir = path.join(rootDir, 'public', 'mediapipe');
const targetWasmDir = path.join(targetDir, 'wasm');
const sourceWasmDir = path.join(rootDir, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const MODEL_PATH = path.join(targetDir, 'hand_landmarker.task');

function copyWasmAssets() {
  if (!fs.existsSync(sourceWasmDir)) {
    console.warn('[fetch-mediapipe] @mediapipe/tasks-vision/wasm not found yet; skipping WASM copy.');
    return;
  }
  fs.mkdirSync(targetWasmDir, { recursive: true });
  const files = fs.readdirSync(sourceWasmDir);
  let copied = 0;
  for (const file of files) {
    const src = path.join(sourceWasmDir, file);
    const dst = path.join(targetWasmDir, file);
    if (fs.statSync(src).isFile()) {
      fs.copyFileSync(src, dst);
      copied++;
    }
  }
  console.log(`[fetch-mediapipe] Copied ${copied} WASM asset(s) to public/mediapipe/wasm/`);
}

async function downloadModel() {
  fs.mkdirSync(targetDir, { recursive: true });
  if (fs.existsSync(MODEL_PATH) && fs.statSync(MODEL_PATH).size > 1_000_000) {
    console.log('[fetch-mediapipe] hand_landmarker.task already present; skipping download.');
    return;
  }
  console.log('[fetch-mediapipe] Downloading hand_landmarker.task...');
  const res = await fetch(MODEL_URL);
  if (!res.ok) {
    throw new Error(`Failed to download hand_landmarker.task: ${res.status} ${res.statusText}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(MODEL_PATH, buffer);
  console.log(
    `[fetch-mediapipe] Saved hand_landmarker.task (${(buffer.length / (1024 * 1024)).toFixed(2)} MB)`
  );
}

async function main() {
  copyWasmAssets();
  try {
    await downloadModel();
  } catch (err) {
    console.warn('[fetch-mediapipe] Warning:', err instanceof Error ? err.message : err);
    console.warn('[fetch-mediapipe] You can retry later with: npm run fetch-mediapipe');
  }
}

main();
