import { createContext } from 'react';
import type { ArumiAction } from './playContract';

/** Emote models can consume this action without coupling to inventory or server code. */
export const ArumiActionContext = createContext<ArumiAction>('idle');
