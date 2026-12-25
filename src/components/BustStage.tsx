import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { HouseId, HouseMeta } from '../types/kcl';

export type BustModelStatus = 'procedural' | 'glb' | 'loading' | 'error';

export interface BustStageProps {
  /** Null/undefined displays the hero neutral Carrara marble bust with crimson rim light. */
  house?: HouseMeta | null;
  /** Temporary blob/data/http URL for live local .glb preview (e.g. URL.createObjectURL). */
  modelUrlOverride?: string | null;
  /**
   * When true and no modelUrlOverride is set, probes house.modelPath via HEAD before
   * loading with GLTFLoader. Defaults to false so missing files never trigger 404 logs.
   */
  probeStaticModel?: boolean;
  /** Visual framing and material preset. Defaults to 'hero'. */
  variant?: 'hero' | 'thumbnail' | 'golden';
  className?: string;
  /** Enable drag/hover 3D parallax (or full orbit in GLB mode). Defaults to true for hero/golden. */
  interactive?: boolean;
  onModelStatusChange?: (status: BustModelStatus) => void;
  ariaLabel?: string;
}

const HOUSE_RIM_HEX: Record<HouseId, string> = {
  invictus: '#8E1B2B',
  virtus: '#255B9E',
  gloria: '#C9963A',
  fortuna: '#1D7458',
};

const HOUSE_IMAGES: Record<HouseId, string> = {
  invictus: '/images/invictus-bust.png',
  virtus: '/images/virtus-bust.png',
  gloria: '/images/gloria-bust.png',
  fortuna: '/images/fortuna-bust.png',
};

const HERO_IMAGE = '/images/hero-bust.png';
const GOLDEN_IMAGE = '/images/games-gold-bust.png';

const STUDIO_CUTOUT_CACHE = new Map<string, Promise<string>>();

function resolveStudioImage(variant: 'hero' | 'thumbnail' | 'golden', houseId: HouseId | null): string {
  if (variant === 'golden') return GOLDEN_IMAGE;
  if (houseId) return HOUSE_IMAGES[houseId];
  return HERO_IMAGE;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function medianChannel(samples: number[]): number {
  if (samples.length === 0) return 0;
  const sorted = samples.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/**
 * Removes ONLY the outer studio obsidian background via border-seeded flood-fill,
 * leaving dark marble shadows and the Nero Marquina pedestal 100% opaque (so the
 * monumental KCL serif backdrop never bleeds through the bust), feathers the outer
 * silhouette edge smoothly, and trims uniformly around the sculpture bounding box.
 */
function buildStudioCutout(src: string): Promise<string> {
  const cached = STUDIO_CUTOUT_CACHE.get(src);
  if (cached) return cached;

  const task = new Promise<string>((resolve) => {
    const img = new Image();
    img.decoding = 'async';

    img.onload = () => {
      try {
        const w = Math.min(img.naturalWidth || 1024, 1024);
        const h = Math.round(((img.naturalHeight || 1024) / Math.max(1, img.naturalWidth || 1024)) * w);

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(src);
          return;
        }

        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;
        const count = w * h;

        // Sample median background RGB from the four outer 8x8 corner patches
        const rs: number[] = [];
        const gs: number[] = [];
        const bs: number[] = [];
        const samplePatch = (x0: number, y0: number) => {
          const patch = 8;
          for (let py = y0; py < Math.min(h, y0 + patch); py += 1) {
            for (let px = x0; px < Math.min(w, x0 + patch); px += 1) {
              const i = (py * w + px) * 4;
              rs.push(data[i]);
              gs.push(data[i + 1]);
              bs.push(data[i + 2]);
            }
          }
        };
        samplePatch(0, 0);
        samplePatch(Math.max(0, w - 8), 0);
        samplePatch(0, Math.max(0, h - 8));
        samplePatch(Math.max(0, w - 8), Math.max(0, h - 8));

        const bgR = medianChannel(rs);
        const bgG = medianChannel(gs);
        const bgB = medianChannel(bs);

        const visited = new Uint8Array(count);
        const isBg = new Uint8Array(count);
        const queue = new Int32Array(count);
        let head = 0;
        let tail = 0;

        const distFromBg = (idx: number): number => {
          const o = idx * 4;
          const dr = data[o] - bgR;
          const dg = data[o + 1] - bgG;
          const db = data[o + 2] - bgB;
          return Math.sqrt(dr * dr + dg * dg + db * db);
        };

        const stepDist = (a: number, b: number): number => {
          const oa = a * 4;
          const ob = b * 4;
          const dr = data[oa] - data[ob];
          const dg = data[oa + 1] - data[ob + 1];
          const db = data[oa + 2] - data[ob + 2];
          return Math.sqrt(dr * dr + dg * dg + db * db);
        };

        const trySeed = (x: number, y: number) => {
          const idx = y * w + x;
          if (visited[idx]) return;
          const o = idx * 4;
          const lum = Math.max(data[o], data[o + 1], data[o + 2]);
          if (distFromBg(idx) <= 22 && lum <= 38) {
            visited[idx] = 1;
            isBg[idx] = 1;
            queue[tail++] = idx;
          }
        };

        for (let x = 0; x < w; x += 1) {
          trySeed(x, 0);
          trySeed(x, h - 1);
        }
        for (let y = 1; y < h - 1; y += 1) {
          trySeed(0, y);
          trySeed(w - 1, y);
        }

        const visitNeighbor = (nx: number, ny: number, parentIdx: number) => {
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) return;
          const nIdx = ny * w + nx;
          if (visited[nIdx]) return;
          visited[nIdx] = 1;
          const o = nIdx * 4;
          const lum = Math.max(data[o], data[o + 1], data[o + 2]);
          const d = distFromBg(nIdx);
          if ((d <= 16 && lum <= 32) || (d <= 25 && lum <= 40 && stepDist(nIdx, parentIdx) <= 5.5)) {
            isBg[nIdx] = 1;
            queue[tail++] = nIdx;
          }
        };

        while (head < tail) {
          const idx = queue[head++];
          const x = idx % w;
          const y = (idx - x) / w;
          visitNeighbor(x - 1, y, idx);
          visitNeighbor(x + 1, y, idx);
          visitNeighbor(x, y - 1, idx);
          visitNeighbor(x, y + 1, idx);
        }

        // Guard against unexpected flood-fill leak or failure
        const bgFraction = tail / count;
        if (bgFraction < 0.14 || bgFraction > 0.92) {
          resolve(src);
          return;
        }

        // Apply transparency to background + soft anti-aliased edge feathering (1-2px)
        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;

        for (let y = 0; y < h; y += 1) {
          for (let x = 0; x < w; x += 1) {
            const idx = y * w + x;
            const o = idx * 4;
            if (isBg[idx]) {
              data[o + 3] = 0;
              continue;
            }

            let bgNeighbors = 0;
            if (x > 0 && isBg[idx - 1]) bgNeighbors += 1;
            if (x < w - 1 && isBg[idx + 1]) bgNeighbors += 1;
            if (y > 0 && isBg[idx - w]) bgNeighbors += 1;
            if (y < h - 1 && isBg[idx + w]) bgNeighbors += 1;

            if (bgNeighbors > 0) {
              const d = distFromBg(idx);
              const feather = clamp((d - 12) / 22, 0.22, 0.94);
              const penalty = bgNeighbors >= 2 ? 0.72 : 1;
              data[o + 3] = Math.round(255 * feather * penalty);
            } else {
              // Subtle second-ring softening only for very dark residual fringe pixels
              const nearEdge =
                (x > 1 && isBg[idx - 2]) ||
                (x < w - 2 && isBg[idx + 2]) ||
                (y > 1 && isBg[idx - w * 2]) ||
                (y < h - 2 && isBg[idx + w * 2]);
              if (nearEdge) {
                const d = distFromBg(idx);
                if (d < 24) {
                  data[o + 3] = Math.round(255 * clamp((d - 10) / 16, 0.68, 1));
                }
              }
            }

            if (data[o + 3] > 38) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        ctx.putImageData(imgData, 0, 0);

        // Trim tightly around opaque bust silhouette so all 4 house busts match scale uniformly
        if (maxX <= minX || maxY <= minY) {
          resolve(src);
          return;
        }

        const cropW = maxX - minX + 1;
        const cropH = maxY - minY + 1;
        const boxSize = Math.ceil(Math.max(cropW, cropH) * 1.09);

        const outCanvas = document.createElement('canvas');
        outCanvas.width = boxSize;
        outCanvas.height = boxSize;
        const outCtx = outCanvas.getContext('2d');
        if (!outCtx) {
          resolve(src);
          return;
        }

        const drawX = Math.round((boxSize - cropW) / 2);
        // Align pedestal base near the bottom with subtle breathing room (~3.5%)
        const drawY = Math.round(boxSize - cropH - boxSize * 0.035);
        outCtx.drawImage(canvas, minX, minY, cropW, cropH, drawX, Math.max(Math.round(boxSize * 0.025), drawY), cropW, cropH);

        if (outCanvas.toBlob) {
          outCanvas.toBlob((blob) => {
            if (blob) {
              resolve(URL.createObjectURL(blob));
            } else {
              resolve(outCanvas.toDataURL('image/png'));
            }
          }, 'image/png');
        } else {
          resolve(outCanvas.toDataURL('image/png'));
        }
      } catch {
        resolve(src);
      }
    };

    img.onerror = () => resolve(src);
    img.src = src;
  });

  STUDIO_CUTOUT_CACHE.set(src, task);
  return task;
}

interface GlbViewerHandle {
  dispose: () => void;
}

/**
 * Lazily imports Three.js, OrbitControls, and GLTFLoader only when a real .glb/.gltf
 * file is previewed or probed, keeping the default studio-bust bundle lean.
 */
async function mountGlbWebglStage(
  container: HTMLDivElement,
  url: string,
  rimHex: string,
  isThumbnail: boolean,
  isGolden: boolean,
  controlsEnabled: boolean,
  isCancelled: () => boolean,
  onReady: () => void,
  onError: () => void
): Promise<GlbViewerHandle | null> {
  const [THREE, { OrbitControls }, { GLTFLoader }] = await Promise.all([
    import('three'),
    import('three/examples/jsm/controls/OrbitControls.js'),
    import('three/examples/jsm/loaders/GLTFLoader.js'),
  ]);

  if (isCancelled()) return null;

  let renderer: InstanceType<typeof THREE.WebGLRenderer>;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    onError();
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = isGolden ? 1.12 : 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !isThumbnail;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);

  const scene = new THREE.Scene();

  // Procedural studio reflection map for realistic marble & antique-gold specular highlights
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(isGolden ? '#14110B' : '#0B0D12');
  const panelGeo = new THREE.PlaneGeometry(1, 1);
  const envMats: InstanceType<typeof THREE.MeshBasicMaterial>[] = [];
  const addPanel = (
    color: string,
    intensity: number,
    pos: [number, number, number],
    scale: [number, number]
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    envMats.push(mat);
    const mesh = new THREE.Mesh(panelGeo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.scale.set(scale[0], scale[1], 1);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  };
  addPanel('#FFF7E8', isGolden ? 4.2 : 3.2, [-2.5, 6.5, 3.2], [7.5, 4.2]);
  addPanel('#FFFFFF', isGolden ? 5.6 : 4.0, [-5.2, 2.0, 4.5], [2.4, 7.2]);
  addPanel(isGolden ? '#F5D080' : '#D9CFC0', isGolden ? 2.6 : 1.7, [5.8, 1.0, 2.6], [3.6, 5.2]);
  addPanel('#B9CBE2', isGolden ? 2.0 : 2.6, [4.6, 3.6, -4.5], [3.2, 6.2]);
  addPanel(rimHex, isGolden ? 2.1 : 3.1, [-3.0, 1.4, -5.8], [6.5, 5.2]);
  addPanel(isGolden ? '#6A4E22' : '#262930', isGolden ? 1.5 : 0.7, [0, -5.0, 1.2], [9, 9]);
  const envTarget = pmrem.fromScene(envScene, 0.035);
  panelGeo.dispose();
  envMats.forEach((m) => m.dispose());
  pmrem.dispose();
  scene.environment = envTarget.texture;

  const initialW = container.clientWidth || 400;
  const initialH = container.clientHeight || 400;
  const camera = new THREE.PerspectiveCamera(
    isThumbnail ? 31 : 34,
    initialW / Math.max(1, initialH),
    0.1,
    40
  );
  camera.position.set(
    isThumbnail ? 0.22 : isGolden ? 0.24 : 0.32,
    isThumbnail ? 0.42 : 0.28,
    isThumbnail ? 5.2 : isGolden ? 6.6 : 7.0
  );

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.enableZoom = false; // Never hijack page scroll
  controls.enablePan = false;
  controls.enableRotate = controlsEnabled;
  controls.minPolarAngle = Math.PI * 0.3;
  controls.maxPolarAngle = Math.PI * 0.62;
  controls.autoRotateSpeed = isGolden ? 0.62 : 0.48;
  controls.target.set(0, isThumbnail ? 0.16 : -0.18, 0);
  controls.update();

  // Preserve mobile vertical scrolling on touch devices (must follow OrbitControls constructor)
  canvas.style.touchAction = 'pan-y';

  const motionQuery =
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
  let reducedMotion = motionQuery?.matches ?? false;
  const onMotionChange = (e: MediaQueryListEvent) => {
    reducedMotion = e.matches;
  };
  motionQuery?.addEventListener('change', onMotionChange);

  let isDragging = false;
  let resumeTimer: number | null = null;
  const onStart = () => {
    isDragging = true;
    if (resumeTimer !== null) {
      window.clearTimeout(resumeTimer);
      resumeTimer = null;
    }
  };
  const onEnd = () => {
    resumeTimer = window.setTimeout(() => {
      isDragging = false;
      resumeTimer = null;
    }, 900);
  };
  controls.addEventListener('start', onStart);
  controls.addEventListener('end', onEnd);

  // Museum gallery lighting rig
  scene.add(
    new THREE.HemisphereLight(
      isGolden ? '#F5E4BC' : '#DCD9D2',
      isGolden ? '#1C140A' : '#101218',
      isGolden ? 0.42 : 0.48
    )
  );
  const keyLight = new THREE.SpotLight(
    isGolden ? '#FFF2D2' : '#FFF7E8',
    isGolden ? 122 : 115,
    20,
    Math.PI * 0.28,
    0.55,
    2
  );
  keyLight.position.set(-3.1, 4.4, 4.2);
  keyLight.target.position.set(0, 0.1, 0);
  if (!isThumbnail) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight, keyLight.target);

  const coolRim = new THREE.DirectionalLight(isGolden ? '#F7D894' : '#B9CBE2', isGolden ? 1.85 : 2.1);
  coolRim.position.set(3.8, 2.8, -2.6);
  scene.add(coolRim);

  const auraRim = new THREE.PointLight(rimHex, isGolden ? 18 : isThumbnail ? 16 : 30, 11, 1.8);
  auraRim.position.set(-1.6, 0.55, -2.8);
  scene.add(auraRim);

  const bounce = new THREE.PointLight('#E6DFD2', isGolden ? 5.2 : 3.8, 7.5, 2);
  bounce.position.set(0.8, -1.25, 2.2);
  scene.add(bounce);

  // Turned circular dark pedestal disc + subtle glowing bevel rim + contact shadow
  const pedestalTopY = -1.72;
  const discRadius = isGolden ? 1.48 : 1.66;
  const stageGroup = new THREE.Group();
  const ownedTextures: InstanceType<typeof THREE.Texture>[] = [];

  if (!isThumbnail) {
    const discPts = [
      new THREE.Vector2(0, -0.22),
      new THREE.Vector2(discRadius * 0.94, -0.22),
      new THREE.Vector2(discRadius, -0.17),
      new THREE.Vector2(discRadius * 1.01, -0.04),
      new THREE.Vector2(discRadius * 0.97, 0),
      new THREE.Vector2(0, 0),
    ];
    const discMesh = new THREE.Mesh(
      new THREE.LatheGeometry(discPts, 64),
      new THREE.MeshStandardMaterial({
        color: '#171920',
        metalness: 0.28,
        roughness: 0.34,
      })
    );
    discMesh.position.y = pedestalTopY;
    discMesh.receiveShadow = true;
    stageGroup.add(discMesh);

    const rimGeo = new THREE.TorusGeometry(discRadius * 0.968, 0.011, 10, 96);
    rimGeo.rotateX(Math.PI * 0.5);
    const rimMesh = new THREE.Mesh(
      rimGeo,
      new THREE.MeshBasicMaterial({
        color: isGolden ? '#F7DCA0' : '#F4F1EA',
        transparent: true,
        opacity: isGolden ? 0.85 : 0.72,
      })
    );
    rimMesh.position.y = pedestalTopY + 0.002;
    stageGroup.add(rimMesh);

    const sc = document.createElement('canvas');
    sc.width = sc.height = 256;
    const sctx = sc.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(128, 128, 16, 128, 128, 124);
      grad.addColorStop(0, 'rgba(0,0,0,0.88)');
      grad.addColorStop(0.55, 'rgba(0,0,0,0.45)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 256, 256);
    }
    const shadowTex = new THREE.CanvasTexture(sc);
    ownedTextures.push(shadowTex);
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 1.4),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.85, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI * 0.5;
    shadowDisc.position.set(0, pedestalTopY + 0.004, 0);
    stageGroup.add(shadowDisc);
  }
  scene.add(stageGroup);

  const disposeTree = (root: InstanceType<typeof THREE.Object3D>) => {
    const geos = new Set<InstanceType<typeof THREE.BufferGeometry>>();
    const mats = new Set<InstanceType<typeof THREE.Material>>();
    const texs = new Set<InstanceType<typeof THREE.Texture>>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
        if (obj.geometry) geos.add(obj.geometry);
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        list.forEach((m) => {
          if (!m) return;
          mats.add(m);
          const rec = m as unknown as Record<string, unknown>;
          for (const key of ['map', 'bumpMap', 'roughnessMap', 'normalMap', 'metalnessMap', 'emissiveMap', 'alphaMap']) {
            const val = rec[key];
            if (val instanceof THREE.Texture) texs.add(val);
          }
        });
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((t) => t.dispose());
  };

  let glbRoot: InstanceType<typeof THREE.Object3D> | null = null;
  let disposed = false;
  let rafId = 0;

  const resize = () => {
    if (disposed) return;
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    renderer.render(scene, camera);
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  let isVisible = true;
  const io =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            isVisible = entries[0]?.isIntersecting ?? true;
          },
          { threshold: 0.02 }
        )
      : null;
  io?.observe(container);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    if (!disposed) onError();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost, false);

  const loader = new GLTFLoader();
  loader.load(
    url,
    (gltf) => {
      if (disposed || isCancelled()) {
        disposeTree(gltf.scene);
        return;
      }
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      box.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const targetHeight = isThumbnail ? 2.35 : 3.05;
      const scale = targetHeight / (size.y > 0.001 ? size.y : maxDim);
      root.scale.setScalar(scale);

      root.updateMatrixWorld(true);
      const scaledBox = new THREE.Box3().setFromObject(root);
      const scaledCenter = new THREE.Vector3();
      scaledBox.getCenter(scaledCenter);
      root.position.x -= scaledCenter.x;
      root.position.z -= scaledCenter.z;
      root.position.y += pedestalTopY - scaledBox.min.y;

      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = !isThumbnail;
          obj.receiveShadow = true;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m instanceof THREE.MeshStandardMaterial) {
              m.envMapIntensity = Math.max(m.envMapIntensity, 0.95);
            }
          });
        }
      });

      glbRoot = root;
      scene.add(root);
      onReady();
      renderer.render(scene, camera);
    },
    undefined,
    () => {
      if (!disposed && !isCancelled()) onError();
    }
  );

  const animate = () => {
    if (disposed) return;
    rafId = window.requestAnimationFrame(animate);
    if (!isVisible) return;
    controls.autoRotate = !isThumbnail && !reducedMotion && !isDragging;
    controls.update();
    renderer.render(scene, camera);
  };
  rafId = window.requestAnimationFrame(animate);

  return {
    dispose: () => {
      if (disposed) return;
      disposed = true;
      window.cancelAnimationFrame(rafId);
      if (resumeTimer !== null) window.clearTimeout(resumeTimer);
      resizeObserver.disconnect();
      io?.disconnect();
      motionQuery?.removeEventListener('change', onMotionChange);
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('end', onEnd);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      if (glbRoot) disposeTree(glbRoot);
      disposeTree(stageGroup);
      ownedTextures.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    },
  };
}

export function BustStage({
  house = null,
  modelUrlOverride = null,
  probeStaticModel = false,
  variant = 'hero',
  className = '',
  interactive,
  onModelStatusChange,
  ariaLabel,
}: BustStageProps) {
  const glbHostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const statusCallbackRef = useRef(onModelStatusChange);
  statusCallbackRef.current = onModelStatusChange;

  const isThumbnail = variant === 'thumbnail';
  const isGolden = variant === 'golden';
  const controlsEnabled = interactive ?? !isThumbnail;

  const houseId = house?.id ?? null;
  const houseAccentHex = house?.accentHex ?? null;
  const houseModelPath = house?.modelPath ?? null;
  const rimHex = houseAccentHex ?? (isGolden ? '#C9A45C' : houseId ? HOUSE_RIM_HEX[houseId] : '#6D1624');
  const studioSrc = resolveStudioImage(variant, houseId);

  const [cutoutUrl, setCutoutUrl] = useState<string | null>(null);
  const [glbActive, setGlbActive] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, tx: 0, ty: 0, sheenX: 35, sheenY: 28, active: false });
  const dragStateRef = useRef<{ active: boolean; startX: number; startY: number; baseRx: number; baseRy: number }>({
    active: false,
    startX: 0,
    startY: 0,
    baseRx: 0,
    baseRy: 0,
  });

  const resolvedAriaLabel =
    ariaLabel ??
    (isGolden
      ? 'Antique-gold KCL champion bust'
      : house
        ? `${house.name} marble bust (${house.deityInspiration})`
        : 'Kuruduwatta Champions League hero Carrara marble bust');

  // Track prefers-reduced-motion live
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Use pre-cut transparent RGBA PNGs directly; only run browser flood-fill for raw JPG sources.
  useEffect(() => {
    if (studioSrc.toLowerCase().endsWith('.png')) {
      setCutoutUrl(studioSrc);
      return;
    }
    let cancelled = false;
    setCutoutUrl(null);
    buildStudioCutout(studioSrc).then((url) => {
      if (!cancelled) setCutoutUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [studioSrc]);

  // Switch cleanly into full Three.js 360° WebGL orbit ONLY when a .glb URL is supplied or probed
  useEffect(() => {
    let cancelled = false;
    let handle: GlbViewerHandle | null = null;
    let abortCtrl: AbortController | null = null;

    const cleanup = () => {
      cancelled = true;
      abortCtrl?.abort();
      handle?.dispose();
      handle = null;
    };

    const startGlb = (url: string) => {
      const host = glbHostRef.current;
      if (!host || cancelled) return;
      statusCallbackRef.current?.('loading');
      mountGlbWebglStage(
        host,
        url,
        rimHex,
        isThumbnail,
        isGolden,
        controlsEnabled,
        () => cancelled,
        () => {
          if (!cancelled) {
            setGlbActive(true);
            statusCallbackRef.current?.('glb');
          }
        },
        () => {
          if (!cancelled) {
            setGlbActive(false);
            statusCallbackRef.current?.('error');
          }
        }
      ).then((created) => {
        if (!created) return;
        if (cancelled) {
          created.dispose();
        } else {
          handle = created;
        }
      });
    };

    if (modelUrlOverride) {
      startGlb(modelUrlOverride);
      return cleanup;
    }

    if (probeStaticModel && houseModelPath) {
      abortCtrl = new AbortController();
      statusCallbackRef.current?.('loading');
      fetch(houseModelPath, { method: 'HEAD', signal: abortCtrl.signal })
        .then((res) => {
          if (cancelled) return;
          const contentType = res.headers.get('content-type') || '';
          if (res.ok && !contentType.includes('text/html')) {
            startGlb(houseModelPath);
          } else {
            setGlbActive(false);
            statusCallbackRef.current?.('procedural');
          }
        })
        .catch(() => {
          if (!cancelled) {
            setGlbActive(false);
            statusCallbackRef.current?.('procedural');
          }
        });
      return cleanup;
    }

    setGlbActive(false);
    statusCallbackRef.current?.('procedural');
    return cleanup;
  }, [modelUrlOverride, probeStaticModel, houseModelPath, rimHex, isThumbnail, isGolden, controlsEnabled]);

  const maxYaw = isThumbnail ? 8 : isGolden ? 14 : 18;
  const maxPitch = isThumbnail ? 5 : 9;

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (glbActive || !controlsEnabled || reducedMotion) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      baseRx: tilt.rx,
      baseRy: tilt.ry,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setTilt((prev) => ({ ...prev, active: true }));
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (glbActive || reducedMotion) return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    const ny = clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0, 1);

    if (dragStateRef.current.active && controlsEnabled) {
      const dx = (e.clientX - dragStateRef.current.startX) / Math.max(140, rect.width * 0.55);
      const dy = (e.clientY - dragStateRef.current.startY) / Math.max(140, rect.height * 0.55);
      const ry = clamp(dragStateRef.current.baseRy + dx * 24, -maxYaw, maxYaw);
      const rx = clamp(dragStateRef.current.baseRx - dy * 14, -maxPitch, maxPitch);
      setTilt({
        rx,
        ry,
        tx: (ry / maxYaw) * 9,
        ty: (-rx / maxPitch) * 4,
        sheenX: clamp(28 + nx * 50, 10, 90),
        sheenY: clamp(18 + ny * 52, 8, 86),
        active: true,
      });
      return;
    }

    const hoverYaw = (nx - 0.5) * 2 * (isThumbnail ? maxYaw : maxYaw * 0.45);
    const hoverPitch = (0.5 - ny) * 2 * (isThumbnail ? maxPitch : maxPitch * 0.45);
    setTilt({
      rx: hoverPitch,
      ry: hoverYaw,
      tx: (nx - 0.5) * (isThumbnail ? 4 : 8),
      ty: (ny - 0.5) * (isThumbnail ? 3 : 5),
      sheenX: clamp(18 + nx * 64, 10, 90),
      sheenY: clamp(14 + ny * 58, 8, 86),
      active: false,
    });
  };

  const resetTilt = () => {
    dragStateRef.current.active = false;
    setTilt({ rx: 0, ry: 0, tx: 0, ty: 0, sheenX: 35, sheenY: 28, active: false });
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    setTilt((prev) => ({ ...prev, rx: prev.rx * 0.25, ry: prev.ry * 0.25, tx: 0, ty: 0, active: false }));
  };

  const displaySrc = cutoutUrl ?? studioSrc;
  const fallbackMask = cutoutUrl
    ? undefined
    : 'radial-gradient(ellipse 46% 52% at 50% 50%, #000 64%, transparent 98%)';

  const auraOpacity = isThumbnail ? 0.36 : isGolden ? 0.34 : 0.48;
  const auraColor = isGolden ? '#C9A45C' : rimHex;

  return (
    <div
      ref={stageRef}
      className={`relative h-full w-full select-none ${
        controlsEnabled ? (tilt.active ? 'cursor-grabbing' : 'cursor-grab') : ''
      } ${className}`}
      style={{ touchAction: 'pan-y', perspective: isThumbnail ? '820px' : '1150px' }}
      role="img"
      aria-label={resolvedAriaLabel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={resetTilt}
    >
      {/* Studio sculpture showcase (opaque silhouette over KCL wordmark, zero box edges) */}
      <div
        className={`relative flex h-full w-full items-center justify-center ${
          glbActive ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
        style={{
          transitionProperty: 'opacity',
          transitionDuration: '320ms',
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {/* Atmospheric house / crimson / antique-gold back-halo shifting subtly in counter-parallax */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: isGolden
              ? `radial-gradient(ellipse 48% 44% at 50% 52%, rgba(201,164,92,${auraOpacity}), rgba(201,164,92,0.08) 48%, transparent 74%)`
              : isThumbnail
                ? `radial-gradient(ellipse 52% 48% at 50% 48%, ${auraColor}58, transparent 70%)`
                : `radial-gradient(ellipse 44% 40% at 48% 58%, ${auraColor}80, ${auraColor}24 42%, transparent 72%)`,
            transform: reducedMotion
              ? 'none'
              : `translate3d(${-tilt.tx * 1.15}px, ${-tilt.ty * 0.85}px, 0)`,
            transitionProperty: 'transform',
            transitionDuration: tilt.active ? '80ms' : '520ms',
            transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />

        {/* Crisp turned spotlight ring halo beneath hero & golden pedestals */}
        {!isThumbnail ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[3.5%] left-1/2 -translate-x-1/2 rounded-full"
            style={{
              width: isGolden ? '56%' : '62%',
              height: isGolden ? '9%' : '10.5%',
              background: isGolden
                ? 'radial-gradient(ellipse at center, rgba(244,214,142,0.22) 0%, rgba(201,164,92,0.08) 46%, transparent 72%)'
                : `radial-gradient(ellipse at center, rgba(245,243,238,0.24) 0%, ${auraColor}30 42%, transparent 72%)`,
              boxShadow: isGolden
                ? 'inset 0 1px 0 rgba(244,220,154,0.42)'
                : 'inset 0 1px 0 rgba(245,243,238,0.34)',
            }}
          />
        ) : null}

        {/* Interactive 3D-perspective sculpture plane */}
        <div
          className="relative flex h-full w-full items-center justify-center"
          style={{
            transformStyle: 'preserve-3d',
            transform: reducedMotion
              ? 'none'
              : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translate3d(${tilt.tx}px, ${tilt.ty}px, 0)`,
            transitionProperty: 'transform',
            transitionDuration: tilt.active ? '70ms' : '540ms',
            transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
            willChange: reducedMotion ? 'auto' : 'transform',
          }}
        >
          <img
            src={displaySrc}
            alt=""
            aria-hidden="true"
            draggable={false}
            decoding="async"
            className={`relative block object-contain ${
              isThumbnail ? 'max-h-[96%] max-w-[96%]' : 'max-h-[95%] max-w-[94%]'
            }`}
            style={{
              maskImage: fallbackMask,
              WebkitMaskImage: fallbackMask,
              filter: isGolden
                ? 'drop-shadow(0 26px 42px rgba(0, 0, 0, 0.72)) drop-shadow(0 0 28px rgba(201, 164, 92, 0.18))'
                : isThumbnail
                  ? 'drop-shadow(0 18px 26px rgba(0, 0, 0, 0.65))'
                  : `drop-shadow(0 30px 46px rgba(0, 0, 0, 0.78)) drop-shadow(0 0 34px ${auraColor}38)`,
            }}
          />

          {/* Subtle moving specular sheen masked precisely to the marble/gold silhouette */}
          {cutoutUrl && !reducedMotion ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <div
                className={isThumbnail ? 'h-[96%] w-[96%]' : 'h-[95%] w-[94%]'}
                style={{
                  background: `radial-gradient(circle at ${tilt.sheenX}% ${tilt.sheenY}%, ${
                    isGolden ? 'rgba(255,241,196,0.22)' : 'rgba(255,252,246,0.13)'
                  }, transparent 42%)`,
                  maskImage: `url(${cutoutUrl})`,
                  WebkitMaskImage: `url(${cutoutUrl})`,
                  maskSize: 'contain',
                  WebkitMaskSize: 'contain',
                  maskPosition: 'center',
                  WebkitMaskPosition: 'center',
                  maskRepeat: 'no-repeat',
                  WebkitMaskRepeat: 'no-repeat',
                  mixBlendMode: 'screen',
                }}
              />
            </div>
          ) : null}
        </div>
      </div>

      {/* Lazily mounted Three.js 360° WebGL OrbitControls stage (only active when a .glb loads) */}
      <div
        ref={glbHostRef}
        className={`absolute inset-0 h-full w-full ${
          glbActive ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        style={{
          transitionProperty: 'opacity',
          transitionDuration: '320ms',
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      />
    </div>
  );
}

export default BustStage;
