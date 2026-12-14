import './threeCompat';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { SphereGeometry } from 'three';
import { Canvas, useThree } from '@react-three/fiber/native';
import type { RootState } from '@react-three/fiber/native';
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import { Platform } from 'react-native';
import { Aroomi } from './Aroomi';
import { AroomiOutfit } from './AroomiOutfit';
import { Blob, Dressed, groundRamp, LookLights, shadowMode, type ShadowMode } from './look';
import { SurfaceAnchor } from './SurfaceAnchor';
import { potatoRadius, type PlanetScene as Scene } from './model';
import type { Placement } from './placement';
import { cameraRig, initialWalker, planetOrientation, walkerPose, type Walker } from './walk';

function prepareRenderer({ gl }: RootState) {
  if (Platform.OS !== 'ios') return;
  const context = gl.getContext() as ExpoWebGLRenderingContext;
  const endFrame = context.endFrameEXP;
  // The iOS simulator needs scene draws submitted before each presentation.
  context.endFrameEXP = () => {
    if (gl.info.render.calls) context.flushEXP();
    endFrame.call(context);
  };
}

function CameraRig({ zoom, scale, blend }: { zoom: number; scale: number; blend: number }) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  useEffect(() => {
    if (size.width && size.height) { const rig = cameraRig(zoom, size.width / size.height, scale, blend); camera.position.set(...rig.position); camera.lookAt(...rig.target); }
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height, zoom, scale, blend]);
  return null;
}

function Potato({ ground }: { ground: string }) {
  const geometry = useMemo(() => {
    const sphere = new SphereGeometry(1, 48, 32); const positions = sphere.getAttribute('position');
    for (let i = 0; i < positions.count; i += 1) {
      const x = positions.getX(i); const y = positions.getY(i); const z = positions.getZ(i);
      const scale = potatoRadius(x, y, z);
      positions.setXYZ(i, x * scale, y * scale, z * scale);
    }
    sphere.computeVertexNormals(); return sphere;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh receiveShadow geometry={geometry} scale={[1, 0.94, 0.96]} userData={{ ground: true }}><meshToonMaterial color={ground} gradientMap={groundRamp} /></mesh>;
}

export function PlanetScene({ scene, reducedMotion, objects, placements = [], scale = 1, walker = initialWalker, walkBlend = 0, outfit }: { scene: Scene; reducedMotion: boolean; objects?: ReactNode; placements?: ReadonlyArray<Placement & { content: ReactNode }>; scale?: number; walker?: Walker; walkBlend?: number; outfit?: string }) {
  const { theme, timeOfDay, camera } = scene; const pose = walkerPose(walker, scale);
  const [shadow, setShadow] = useState<ShadowMode>('map'); const map = shadow === 'map';
  const created = (state: RootState) => {
    prepareRenderer(state);
    const context = state.gl.getContext();
    setShadow(shadowMode(String(context.getParameter(context.RENDERER)), state.gl.capabilities.isWebGL2));
  };
  // flat: no tone mapping, so the palette shows as chosen.
  return <Canvas flat shadows={map ? 'percentage' : false} onCreated={created} frameloop={reducedMotion ? 'demand' : 'always'} camera={{ fov: 30, position: [0, 0, 6 / camera.zoom] }}>
    <CameraRig zoom={camera.zoom} scale={scale} blend={walkBlend} />
    <LookLights timeOfDay={timeOfDay} shadows={map} scale={scale} />
    <group quaternion={planetOrientation(camera, walker, walkBlend)}>
      <group scale={scale}><Potato ground={theme.ground[1]} />
      <mesh receiveShadow scale={[1.005, 0.945, 0.965]} userData={{ ground: true }}><sphereGeometry args={[1, 48, 24, 0, Math.PI * 2, 0, 0.78]} /><meshToonMaterial color={theme.cap[0]} gradientMap={groundRamp} /></mesh></group>
      <Dressed shadows={map}>
        <group position={pose.position} quaternion={pose.quaternion}><Aroomi reducedMotion={reducedMotion} wander={1 - walkBlend} /><AroomiOutfit outfit={outfit} />{!map && <Blob footprint={0.16} />}</group>
        {/* shortcut: the blob footprint is 0.45 of the bounding radius, which fits today's tree and demo asset; measure the model once objects vary more. */}
        {/* Objects sink 0.011 so a wide base does not hang over the curve (w²/8R is 0.024 for a 0.44 bench). */}
        <group name="planet-objects">{objects}{placements.map((item) => <SurfaceAnchor key={item.id} latitude={item.latitude} longitude={item.longitude} heading={item.heading} surfaceScale={scale}><group position-y={-0.011}>{item.content}</group>{!map && <Blob footprint={item.radius * 0.45} />}</SurfaceAnchor>)}</group>
      </Dressed>
    </group>
  </Canvas>;
}
