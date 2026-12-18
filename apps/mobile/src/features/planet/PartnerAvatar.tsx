import { useRef } from 'react';
import { useFrame } from '@react-three/fiber/native';
import { Quaternion, type Group } from 'three';
import { Aroomi } from './Aroomi';
import { ArumiActionContext, ArumiEmoteContext, type ArumiEmote } from './ArumiActionContext';
import { surfacePosition } from './model';
import { interpolateSurface, type PartnerPresence } from './playContract';
import { SampleObject } from './SampleObject';

/** `carriedAsset` is looked up from the confirmed item list by the partner's carried item id, so presence never names a model itself. */
export function PartnerAvatar({ partner, carriedAsset, scale, reducedMotion, emote }: { partner: PartnerPresence; carriedAsset?: string; scale: number; reducedMotion: boolean; emote: ArumiEmote }) {
  const group = useRef<Group>(null); const current = useRef(partner.position);
  useFrame((_state, delta) => {
    if (!group.current) return;
    current.current = interpolateSurface(current.current, partner.position, reducedMotion ? 1 : Math.min(1, delta * 7));
    const [x, y, z] = current.current;
    const lat = Math.asin(Math.max(-1, Math.min(1, y))) * 180 / Math.PI; const lon = Math.atan2(x, z) * 180 / Math.PI;
    group.current.position.set(...surfacePosition(lat, lon).map((value) => value * scale) as [number, number, number]);
    const orientation = new Quaternion(...partner.orientation);
    group.current.quaternion.slerp(orientation, reducedMotion ? 1 : Math.min(1, delta * 7));
  });
  return <group ref={group}><ArumiActionContext.Provider value={partner.action}><ArumiEmoteContext.Provider value={emote}><Aroomi reducedMotion={reducedMotion} wander={0} /></ArumiEmoteContext.Provider></ArumiActionContext.Provider>{carriedAsset && <group position={[0, 0.28, 0.3]} scale={0.5}><SampleObject asset={carriedAsset} /></group>}</group>;
}
