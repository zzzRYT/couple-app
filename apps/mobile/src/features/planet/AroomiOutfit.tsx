import { useEffect, useState } from 'react';
import type { Object3D } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadBundledAsset } from './planetAsset';

// Bought outfits from the rig-4 set, in its rest pose. The default scarf and "none" draw nothing extra on today's placeholder Aroomi.
const files: Record<string, number> = { pajama: require('../../../assets/aroomi/outfit_pajama.glb'), prince: require('../../../assets/aroomi/outfit_prince.glb') };
const loaded = new Map<string, Promise<Object3D>>();

/** shortcut: a static overlay sized to the placeholder body; swap in skinned outfits when the Aroomi GLB lands (cpl-v1-emotes). */
export function AroomiOutfit({ outfit }: { outfit: string | undefined }) {
  const [model, setModel] = useState<Object3D | null>(null);
  useEffect(() => {
    let live = true; setModel(null);
    const file = outfit && files[outfit]; if (!file) return;
    let scene = loaded.get(outfit); if (!scene) { scene = loadBundledAsset(file); loaded.set(outfit, scene); }
    // SkeletonUtils keeps each copy's skinned meshes bound to its own bones.
    scene.then((source) => { if (live) setModel(clone(source)); }, () => { loaded.delete(outfit); });
    return () => { live = false; };
  }, [outfit]);
  return model && <primitive object={model} scale={0.38} />;
}
