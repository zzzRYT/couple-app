import { useEffect, useState } from 'react';
import type { Material, Mesh, Object3D } from 'three';
import { loadBundledAsset } from './planetAsset';
import { planetModels } from './planetModels';

// Models are Blender-shaped with ambient occlusion baked into their vertex colors, in Aroomi-height units on a 3.2-radius planet
// that the scene draws at radius 1.
const fit = 1 / 3.2;
const loaded = new Map<string, Promise<Object3D>>();

export function SampleObject({ asset = 'tree_round', preview = false }: { asset?: string; preview?: boolean }) {
  const [model, setModel] = useState<Object3D | null>(null);
  useEffect(() => {
    let live = true; const owned: Material[] = [];
    // The development sample and any id without a bundled model fall back to the pilot tree.
    const key = asset in planetModels ? asset : 'tree_round';
    let scene = loaded.get(key);
    if (!scene) { scene = loadBundledAsset(planetModels[key]!); loaded.set(key, scene); }
    scene.then((source) => {
      if (!live) return;
      const copy = source.clone();
      // The placement preview is see-through, so it gets its own materials and placed objects stay solid.
      if (preview) copy.traverse((node) => {
        const mesh = node as Mesh; if (!mesh.isMesh) return;
        const see = (material: Material) => { const clone = Object.assign(material.clone(), { transparent: true, opacity: 0.55 }); owned.push(clone); return clone; };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(see) : see(mesh.material);
      });
      setModel(copy);
    }, () => { loaded.delete(key); });
    return () => { live = false; for (const material of owned) material.dispose(); };
  }, [asset, preview]);
  return model && <primitive object={model} scale={fit} />;
}
