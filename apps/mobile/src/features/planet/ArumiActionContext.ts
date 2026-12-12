import { createContext } from 'react';
import type { ArumiAction } from './playContract';
import type { LiveEmote } from './emotes';

/** Emote models can consume this action without coupling to inventory or server code. */
export const ArumiActionContext = createContext<ArumiAction>('idle');

/** Where Aroomi's head is on screen, in canvas points; bubbles and emoji chips are drawn over it outside the GL canvas. */
export type HeadAnchor = (x: number, y: number, visible: boolean) => void;
/** The emote this Aroomi plays (a new `id` starts it), whose Aroomi it is, and where it reports its head. */
export type ArumiEmote = { emote: LiveEmote | null; who: 'me' | 'partner'; anchor?: HeadAnchor };
export const ArumiEmoteContext = createContext<ArumiEmote>({ emote: null, who: 'me' });
