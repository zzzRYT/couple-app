import { useEffect, useRef, type MutableRefObject } from 'react';
import { useThree } from '@react-three/fiber/native';
import { Raycaster, Vector2, type Group } from 'three';
import { pickTarget, type TapTarget } from './tapMove';

export type TapPick = (x: number, y: number) => TapTarget | null;

/** Sits inside the planet group, so its world matrix turns a camera ray through a screen tap into planet space. */
export function TapProbe({ probe }: { probe: MutableRefObject<TapPick | null> }) {
  const camera = useThree((state) => state.camera); const scene = useThree((state) => state.scene); const size = useThree((state) => state.size);
  const group = useRef<Group>(null);
  useEffect(() => {
    probe.current = (x, y) => {
      const planet = group.current;
      if (!planet || !size.width || !size.height) return null;
      const raycaster = new Raycaster();
      raycaster.setFromCamera(new Vector2(x / size.width * 2 - 1, 1 - y / size.height * 2), camera);
      return pickTarget(raycaster.intersectObjects(scene.children, true), (point) => planet.worldToLocal(point.clone()).toArray());
    };
    return () => { probe.current = null; };
  }, [camera, scene, size.width, size.height, probe]);
  return <group ref={group} />;
}
