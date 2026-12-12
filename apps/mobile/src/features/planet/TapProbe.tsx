import { useEffect, useRef, type MutableRefObject } from 'react';
import { useThree } from '@react-three/fiber/native';
import { Raycaster, Vector2, type Group, type Object3D } from 'three';
import type { SurfaceVector } from './playContract';
import { sphereHit } from './tapMove';

export type TapPick = (x: number, y: number) => { itemId: string } | { plotId: string } | { position: SurfaceVector } | null;

/** Sits inside the planet group, so its world matrix turns a camera ray through a screen tap into planet space. */
export function TapProbe({ probe, scale }: { probe: MutableRefObject<TapPick | null>; scale: number }) {
  const camera = useThree((state) => state.camera); const scene = useThree((state) => state.scene); const size = useThree((state) => state.size);
  const group = useRef<Group>(null);
  useEffect(() => {
    probe.current = (x, y) => {
      const planet = group.current;
      if (!planet || !size.width || !size.height) return null;
      const raycaster = new Raycaster();
      raycaster.setFromCamera(new Vector2(x / size.width * 2 - 1, 1 - y / size.height * 2), camera);
      // Placed objects carry their item id and farm plots their plot id; anything else (Aroomi, previews) lets the tap fall through to the ground.
      for (const hit of raycaster.intersectObjects(scene.children, true)) {
        for (let node: Object3D | null = hit.object; node; node = node.parent) {
          if (typeof node.userData.itemId === 'string') return { itemId: node.userData.itemId };
          if (typeof node.userData.plotId === 'string') return { plotId: node.userData.plotId };
        }
      }
      const origin = planet.worldToLocal(raycaster.ray.origin.clone());
      const ahead = planet.worldToLocal(raycaster.ray.origin.clone().add(raycaster.ray.direction)).sub(origin);
      const position = sphereHit(origin.toArray(), ahead.toArray(), scale);
      return position && { position };
    };
    return () => { probe.current = null; };
  }, [camera, scene, size.width, size.height, scale, probe]);
  return <group ref={group} />;
}
