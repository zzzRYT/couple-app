import { useEffect, useState } from 'react';
import type { Material, Mesh, Object3D } from 'three';
import { loadBundledAsset } from './planetAsset';

// The pilot tree: Blender-shaped with ambient occlusion baked into its vertex colors, 1.77 tall in Aroomi units.
// It is fitted to the 0.53 bounding height the sample generator reports for this asset.
const fit = 0.53 / 1.77;
let tree: Promise<Object3D> | undefined;

export function SampleObject({ preview = false }: { preview?: boolean }) {
  const [model, setModel] = useState<Object3D | null>(null);
  useEffect(() => {
    let live = true; const owned: Material[] = [];
    tree ??= loadBundledAsset(require('../../../assets/planet/tree_round.glb'));
    tree.then((scene) => {
      if (!live) return;
      const copy = scene.clone();
      // The placement preview is see-through, so it gets its own materials and placed trees stay solid.
      if (preview) copy.traverse((node) => {
        const mesh = node as Mesh; if (!mesh.isMesh) return;
        const see = (material: Material) => { const clone = Object.assign(material.clone(), { transparent: true, opacity: 0.55 }); owned.push(clone); return clone; };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(see) : see(mesh.material);
      });
      setModel(copy);
    }, () => { tree = undefined; });
    return () => { live = false; for (const material of owned) material.dispose(); };
  }, [preview]);
  return model && <primitive object={model} scale={fit} />;
}
