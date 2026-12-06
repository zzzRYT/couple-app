import { tokens } from './tokens';

/** Shared dimension layer: the values meant to move to the shared design-system package. Colors and themes stay per product (tokens.ts, useAppColor). Source: the design artifact's S19 "버튼 치수(공통)" row. */
export const sharedDimensions = {
  control: {
    sizes: { md: { height: 36, icon: 16 }, lg: { height: 52, icon: 20 } },
    paddingInline: 12,
    gap: 8,
    radius: tokens.radius.button,
    label: { size: 16, lineHeight: 21 },
    compactLabel: { size: 13, lineHeight: 17 },
  },
  touchTarget: 48,
} as const;
