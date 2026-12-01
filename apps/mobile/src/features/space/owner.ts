/** One of the two partners, seen from this phone. */
export type Person = 'me' | 'partner';
/** Whose plan an event is: both of us (`ownerId` null) or one partner. Separate from who added it. */
export type Owner = 'together' | Person;
/** Each owner's color token: their face, row bar and chip. A person's writer text uses the same color. */
export const OWNER_COLOR = { together: 'together', me: 'primary', partner: 'info' } as const satisfies Record<Owner, 'together' | 'primary' | 'info'>;
