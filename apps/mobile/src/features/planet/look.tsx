import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber/native';
import { DataTexture, MeshStandardMaterial, MeshToonMaterial, NearestFilter, LinearFilter, SRGBColorSpace, type DirectionalLight, type Group, type Mesh } from 'three';

// The pilot look (cpl-v1-asset-polish): soft toon ramp, hemisphere + warm key + cool fill, key-light shadow map.
export type ShadowMode = 'map' | 'blob';

function ramp(steps: readonly number[]): DataTexture {
  const data = new Uint8Array(steps.flatMap((step) => { const v = Math.round(step * 255); return [v, v, v, 255]; }));
  const texture = new DataTexture(data, steps.length, 1);
  texture.minFilter = texture.magFilter = NearestFilter; texture.needsUpdate = true;
  return texture;
}
// Five soft steps give a clay terminator rather than a two-tone cel; the planet sphere bands unless it gets twelve.
const toonRamp = ramp([0.42, 0.6, 0.76, 0.9, 1]);
export const groundRamp = ramp(Array.from({ length: 12 }, (_, i) => 0.46 + 0.54 * i / 11));

const toons = new WeakMap<MeshStandardMaterial, MeshToonMaterial>();
export function toonOf(source: MeshStandardMaterial): MeshToonMaterial {
  let toon = toons.get(source);
  if (!toon) {
    const created = new MeshToonMaterial({ color: source.color, map: source.map, vertexColors: source.vertexColors, gradientMap: toonRamp, transparent: source.transparent, opacity: source.opacity, side: source.side, alphaTest: source.alphaTest });
    source.addEventListener('dispose', () => created.dispose());
    toons.set(source, toon = created);
  }
  return toon;
}

// Low end: an Apple GPU older than the A13 (iPhone XS/XR and earlier, still on iOS 16.4) or any GPU without WebGL2.
export function shadowMode(renderer: string, webgl2: boolean): ShadowMode {
  const apple = /Apple A(\d+)/.exec(renderer);
  return !webgl2 || (apple && Number(apple[1]) < 13) ? 'blob' : 'map';
}

/** Turns every standard material below it into the toon look each frame, so GLBs and primitives that mount later are covered too. */
export function Dressed({ shadows, children }: { shadows: boolean; children: ReactNode }) {
  const group = useRef<Group>(null);
  useFrame(() => group.current?.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    // A see-through overlay such as Aroomi's face would cast its whole quad as a shadow.
    if (mesh.userData.overlay) { mesh.castShadow = false; mesh.receiveShadow = shadows; return; }
    // glTF asks for flat normals when a mesh has none; without them the hemisphere and key lights leave it black.
    if (!mesh.geometry.hasAttribute('normal')) mesh.geometry.computeVertexNormals();
    if (mesh.material instanceof MeshStandardMaterial) mesh.material = toonOf(mesh.material);
    mesh.castShadow = mesh.receiveShadow = shadows;
  }));
  return <group ref={group}>{children}</group>;
}

const lights = {
  day: { key: '#FFF1D6', keyIntensity: 1.6, sky: '#FFF4DF', ground: '#D7B48E', hemisphere: 1.35 },
  night: { key: '#C9B8E8', keyIntensity: 1.1, sky: '#8F86C9', ground: '#3B3468', hemisphere: 1 },
} as const;

export function LookLights({ timeOfDay, shadows, scale }: { timeOfDay: 'day' | 'night'; shadows: boolean; scale: number }) {
  const key = useRef<DirectionalLight>(null); const light = lights[timeOfDay];
  useLayoutEffect(() => {
    // Fit the shadow camera to the planet; R3F does not refresh a nested camera's projection when its props change.
    const camera = key.current!.shadow.camera; const extent = 1.7 * scale;
    Object.assign(camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 1, far: 40 }); camera.updateProjectionMatrix();
  }, [scale]);
  return <>
    <hemisphereLight args={[light.sky, light.ground, light.hemisphere]} />
    <directionalLight ref={key} color={light.key} intensity={light.keyIntensity} position={[-6, 10, 8]} castShadow={shadows} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0012} shadow-normalBias={0.02} shadow-radius={4} />
    <directionalLight color="#AACBE2" intensity={0.3} position={[4, -1, 5]} />
  </>;
}

const blobTexture = (() => {
  const size = 64; const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const d = Math.min(1, Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2));
    data.set([0x3F, 0x2D, 0x22, Math.round(255 * (d < 0.5 ? 1 - 0.6 * d : 1.4 * (1 - d)))], (y * size + x) * 4);
  }
  const texture = new DataTexture(data, size, size);
  texture.colorSpace = SRGBColorSpace; texture.minFilter = texture.magFilter = LinearFilter; texture.needsUpdate = true;
  return texture;
})();

/** The brand's ground shadow: one blurred #3F2D22 ellipse at 14%, used where the shadow map is off. */
export function Blob({ footprint }: { footprint: number }) {
  return <mesh rotation-x={-Math.PI / 2} position-y={0.005}>
    <planeGeometry args={[footprint * 2.3, footprint * 1.8]} />
    <meshBasicMaterial map={blobTexture} transparent opacity={0.14} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
  </mesh>;
}
