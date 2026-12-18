import { AnimationMixer, BufferGeometry, Float32BufferAttribute, MeshLambertMaterial, Mesh, Raycaster, Skeleton, SpriteMaterial, SRGBColorSpace, TextureLoader, Vector3, type AnimationAction, type AnimationClip, type Bone, type Object3D, type SkinnedMesh, type Texture } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Expression, Mark } from './emotes';

// Aroomi v4 (board C13): skinned body with the potato skin texture, the default scarf as its own skinned GLB, and Idle/Walk/Happy clips.
/* eslint-disable @typescript-eslint/no-require-imports -- Metro bundles images and models through require, and the app declares no module types for them */
const FACES: Record<Expression, number> = {
  basic: require('../../../assets/planet/aroomi/face_basic.png'), joy: require('../../../assets/planet/aroomi/face_joy.png'),
  wink: require('../../../assets/planet/aroomi/face_wink.png'), love: require('../../../assets/planet/aroomi/face_love.png'),
  sparkle: require('../../../assets/planet/aroomi/face_sparkle.png'), wow: require('../../../assets/planet/aroomi/face_wow.png'),
  curious: require('../../../assets/planet/aroomi/face_curious.png'), shy: require('../../../assets/planet/aroomi/face_shy.png'),
  proud: require('../../../assets/planet/aroomi/face_proud.png'), sad: require('../../../assets/planet/aroomi/face_sad.png'),
  pout: require('../../../assets/planet/aroomi/face_pout.png'), sleepy: require('../../../assets/planet/aroomi/face_sleepy.png'),
  angry: require('../../../assets/planet/aroomi/face_angry.png'),
};
const MARK_FILES: Record<Mark, number> = {
  hearts: require('../../../assets/planet/aroomi/mark_hearts.png'), sparkle: require('../../../assets/planet/aroomi/mark_sparkle.png'),
  bang: require('../../../assets/planet/aroomi/mark_bang.png'), question: require('../../../assets/planet/aroomi/mark_question.png'),
  drop: require('../../../assets/planet/aroomi/mark_drop.png'), zz: require('../../../assets/planet/aroomi/mark_zz.png'),
  anger: require('../../../assets/planet/aroomi/mark_anger.png'),
};
const BASE = require('../../../assets/planet/aroomi/aroomi_base.glb') as number; const SCARF = require('../../../assets/planet/aroomi/aroomi_scarf.glb') as number;
/* eslint-enable @typescript-eslint/no-require-imports */

// The 2D face (256 x 128 units, eye line at its middle) laid on the body: 0.0024 model units per 2D unit, eye line 0.665 above the feet.
const FACE_UNIT = 0.0024; const EYE_LINE = 0.665; const COLUMNS = 16; const ROWS = 8;

/** The face decal follows the body's front surface: rays from the front find it at rest, and the grid is kept in head-bone space. */
function faceGeometry(scene: Object3D): BufferGeometry {
  scene.updateMatrixWorld(true);
  const skin = scene.getObjectByName('aroomi_skin')!; const head = scene.getObjectByName('head')!;
  const raycaster = new Raycaster(); const back = new Vector3(0, 0, -1);
  const positions: number[] = []; const uvs: number[] = []; const index: number[] = [];
  for (let row = 0; row <= ROWS; row += 1) for (let column = 0; column <= COLUMNS; column += 1) {
    const x = (column / COLUMNS - 0.5) * 256 * FACE_UNIT; const y = EYE_LINE + (row / ROWS - 0.5) * 128 * FACE_UNIT;
    raycaster.set(new Vector3(x, y, 2), back);
    const point = raycaster.intersectObject(skin, false)[0]?.point ?? new Vector3(x, y, 0.3);
    point.z += 0.006;
    positions.push(...head.worldToLocal(point).toArray()); uvs.push(column / COLUMNS, row / ROWS);
    if (row < ROWS && column < COLUMNS) { const a = row * (COLUMNS + 1) + column; const c = a + COLUMNS + 1; index.push(a, a + 1, c + 1, a, c + 1, c); }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3)); geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index); geometry.computeVertexNormals();
  return geometry;
}

const texture = (module: number) => new TextureLoader().loadAsync(module as unknown as string).then((loaded) => { loaded.colorSpace = SRGBColorSpace; return loaded; });
const textures = <K extends string>(files: Record<K, number>) => Promise.all(Object.entries<number>(files).map(async ([key, module]) => [key, await texture(module)] as const)).then((entries) => Object.fromEntries(entries) as Record<K, Texture>);

type Source = { scene: Object3D; scarf: Object3D; clips: AnimationClip[]; face: BufferGeometry; faces: Record<Expression, Texture>; marks: Record<Mark, Texture> };
let source: Promise<Source> | undefined;
function load(): Promise<Source> {
  source ??= (async () => {
    // R3F native's FileLoader polyfill resolves a bundled module id through expo-asset.
    const loader = new GLTFLoader();
    const [base, scarf, faces, marks] = await Promise.all([
      loader.loadAsync(BASE as unknown as string), loader.loadAsync(SCARF as unknown as string),
      textures(FACES), textures(MARK_FILES),
    ]);
    return { scene: base.scene, scarf: scarf.scene, clips: base.animations, face: faceGeometry(base.scene), faces, marks };
  })();
  source.catch(() => { source = undefined; });
  return source;
}

export type AroomiInstance = {
  root: Object3D; mixer: AnimationMixer; clips: Record<string, AnimationAction>;
  face: MeshLambertMaterial; faces: Record<Expression, Texture>; mark: SpriteMaterial; marks: Record<Mark, Texture>;
  dispose(): void;
};

/** One Aroomi on the planet. Geometry and textures are shared; the skeleton, mixer and materials belong to the instance. */
export async function makeAroomi(): Promise<AroomiInstance> {
  const loaded = await load();
  // Skinned meshes need SkeletonUtils.clone, or the copy keeps the original's bones and the body disappears.
  const root = clone(loaded.scene); const scarf = clone(loaded.scarf); const holder = root.getObjectByName('Aroomi')!;
  scarf.traverse((node) => {
    const mesh = node as SkinnedMesh; if (!mesh.isSkinnedMesh) return;
    mesh.bind(new Skeleton(mesh.skeleton.bones.map((bone) => root.getObjectByName(bone.name) as Bone), mesh.skeleton.boneInverses), mesh.bindMatrix);
  });
  holder.add(scarf.getObjectByName('cape_scarf')!);
  root.getObjectByName('aroomi_face')!.visible = false;
  const face = new MeshLambertMaterial({ map: loaded.faces.basic, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const decal = new Mesh(loaded.face, face); decal.userData.overlay = true; decal.renderOrder = 1;
  root.getObjectByName('head')!.add(decal);
  const mixer = new AnimationMixer(root);
  const clips = Object.fromEntries(loaded.clips.map((clip) => [clip.name, mixer.clipAction(clip)]));
  const mark = new SpriteMaterial({ map: loaded.marks.sparkle, transparent: true, depthWrite: false });
  return { root, mixer, clips, face, faces: loaded.faces, mark, marks: loaded.marks, dispose() { mixer.stopAllAction(); mixer.uncacheRoot(root); face.dispose(); mark.dispose(); } };
}
