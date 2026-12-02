/** One of the two partners, seen from this phone. */
export type Person = 'me' | 'partner';
/** Whose plan an event is: both of us (`ownerId` null) or one partner. Separate from who added it. */
export type Owner = 'together' | Person;
/** Owner fills are paired with labels; peach and sky are not text colors. */
export const OWNER_COLOR = { together: 'together', me: 'me', partner: 'partner' } as const satisfies Record<Owner, 'together' | 'me' | 'partner'>;
