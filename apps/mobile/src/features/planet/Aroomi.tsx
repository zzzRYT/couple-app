import { useContext, useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber/native';
import { Vector3, type Group, type Object3D, type Sprite } from 'three';
import { ArumiActionContext, ArumiEmoteContext } from './ArumiActionContext';
import { makeAroomi, type AroomiInstance } from './aroomiModel';
import { behindPlanet, EMOTE_MS, gestureFrame, MARKS, type Expression, type LiveEmote } from './emotes';

const CLIPS = { idle: 'Idle', walk: 'Walk', carry: 'Idle', sit: 'Idle', happy: 'Happy' } as const;
const head = new Vector3(); const body = new Vector3();

/** Aroomi v4. The action picks the clip; an emote swaps the face, shows its head mark and plays its gesture for EMOTE_MS. */
export function Aroomi({ reducedMotion, wander = 1 }: { reducedMotion: boolean; wander?: number }) {
  const action = useContext(ArumiActionContext); const { emote, who, anchor } = useContext(ArumiEmoteContext);
  const [model, setModel] = useState<AroomiInstance | null>(null);
  const character = useRef<Group>(null); const gesture = useRef<Group>(null); const mark = useRef<Sprite>(null); const top = useRef<Object3D>(null);
  const invalidate = useThree((state) => state.invalidate);
  const latched = useRef<LiveEmote | null>(null); const playing = useRef<{ id: number; ms: number } | null>(null); const clip = useRef(''); const reported = useRef({ x: NaN, y: NaN, visible: false });
  useEffect(() => {
    let live = true; let made: AroomiInstance | null = null;
    makeAroomi().then((instance) => { if (live) setModel(made = instance); else instance.dispose(); }, () => undefined);
    return () => { live = false; made?.dispose(); };
  }, []);
  // An emote plays to the end once received, even if the sender withdraws it before a frame is drawn.
  if (emote && emote.id !== latched.current?.id) latched.current = emote;
  useFrame(({ clock, camera, size }, delta) => {
    const t = clock.elapsedTime; const current = latched.current;
    // Emote time advances at most 0.1 s a frame, so a hitch (or a slow simulator) cannot skip the face and gesture.
    if (current && current.id !== playing.current?.id) playing.current = { id: current.id, ms: 0 };
    else if (playing.current) playing.current.ms += Math.min(delta, 0.1) * 1000;
    const ms = playing.current?.ms ?? Infinity; const emoting = !!current && ms < EMOTE_MS;
    if (emoting) invalidate();
    const expression: Expression = emoting ? current.expression : action === 'happy' ? 'joy' : 'basic';
    if (model) {
      const next = CLIPS[action];
      if (clip.current !== next) { model.clips[clip.current]?.fadeOut(0.2); model.clips[next]?.reset().fadeIn(0.2).play(); clip.current = next; }
      model.mixer.update(reducedMotion ? 0 : delta);
      if (model.face.map !== model.faces[expression]) model.face.map = model.faces[expression];
      const kind = MARKS[expression];
      if (mark.current) { mark.current.visible = !!kind; if (kind && model.mark.map !== model.marks[kind]) model.mark.map = model.marks[kind]; }
    }
    if (character.current) {
      const x = reducedMotion ? 0 : Math.sin(t * 0.18) * 0.14 * wander;
      character.current.position.set(x, -0.5 * x * x, 0);
      character.current.rotation.y = reducedMotion ? 0 : Math.sin(t * 0.3) * 0.35 * wander;
      character.current.scale.set(0.38, action === 'sit' ? 0.27 : 0.38, 0.38);
    }
    if (gesture.current) {
      // Gestures stretch, squash, tilt and lift the whole body about the feet, as the 2D board draws them; reduced motion keeps only the face.
      const frame = emoting && !reducedMotion ? gestureFrame(current.gesture, ms) : { sx: 1, sy: 1, lift: 0, rot: 0 };
      gesture.current.scale.set(frame.sx, frame.sy, frame.sx); gesture.current.position.y = frame.lift; gesture.current.rotation.z = -frame.rot * Math.PI / 180;
    }
    if (anchor && top.current && character.current) {
      top.current.getWorldPosition(head); character.current.getWorldPosition(body);
      // The planet's centre is the world origin and Aroomi's feet are on its surface.
      const visible = !behindPlanet(camera.position.toArray(), head.toArray(), body.length() * 0.97);
      head.project(camera);
      const point = { x: (head.x + 1) / 2 * size.width, y: (1 - head.y) / 2 * size.height, visible };
      const last = reported.current;
      if (visible !== last.visible || Math.abs(point.x - last.x) > 0.5 || Math.abs(point.y - last.y) > 0.5) { reported.current = point; anchor(point.x, point.y, visible); }
    }
  });
  return <group ref={character} scale={0.38} userData={{ arumi: who }}>
    <group ref={gesture}>{model && <primitive object={model.root} />}</group>
    {model && <sprite ref={mark} material={model.mark} position={[0.46, 1.02, 0.1]} scale={0.32} visible={false} />}
    <object3D ref={top} position={[0, 1.2, 0]} />
  </group>;
}
