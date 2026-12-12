import { useEffect, useState } from 'react';
import type { Object3D } from 'three';
import { loadBundledAsset } from './planetAsset';

// The pilot tree: Blender-shaped with ambient occlusion baked into its vertex colors, 1.77 tall in Aroomi units.
// It is fitted to the 0.53 bounding height the sample generator reports for this asset.
const fit = 0.53 / 1.77;
let tree: Promise<Object3D> | undefined;

export function SampleObject() {
  const [model, setModel] = useState<Object3D | null>(null);
  useEffect(() => {
    let live = true;
    tree ??= loadBundledAsset(require('../../../assets/planet/tree_round.glb'));
    tree.then((scene) => { if (live) setModel(scene.clone()); }, () => { tree = undefined; });
    return () => { live = false; };
  }, []);
  return model && <primitive object={model} scale={fit} />;
}
