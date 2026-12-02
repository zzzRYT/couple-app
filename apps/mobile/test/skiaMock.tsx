import type { ReactNode } from 'react';
import { View } from 'react-native';
/** Minimal stand-in for Skia in Jest: draws nothing, but keeps the element tree so tests can inspect what the scene would draw. */
export const Canvas = ({ children, ...props }: { children?: ReactNode }) => <View testID="skia-canvas" {...props}>{children}</View>;
export const Group = ({ children, ...props }: { children?: ReactNode }) => <View testID="skia-group" {...props}>{children}</View>;
export const Image = (props: Record<string, unknown>) => <View testID="skia-image" {...props} />;
export const Rect = (props: Record<string, unknown>) => <View testID="skia-rect" {...props} />;
export const useImage = (source: unknown) => source ?? null;
export const Path = (props: Record<string, unknown>) => <View testID="skia-path" {...props} />;
export const Paragraph = (props: Record<string, unknown>) => <View testID="skia-paragraph" {...props} />;
export const TextAlign = { Center: 2 };
export const ImageFormat = { JPEG: 3 };
const paragraph = { layout: () => {}, getHeight: () => 20 };
const builder = { pushStyle: () => builder, addText: () => builder, build: () => paragraph };
const ImageFactory = {
  // Like the JSI method, it refuses to run detached from its factory.
  MakeImageFromEncoded(this: unknown) { if (this !== ImageFactory) throw new Error('Expected ImageFactory but got non-object'); return { width: () => 1, height: () => 1 }; },
};
/** Decoding and offscreen drawing give a fixed 4-byte JPEG stand-in; text lays out 20 units tall. */
export const Skia = { Color: (value: string) => value, ParagraphBuilder: { Make: () => builder }, Image: ImageFactory };
export const loadData = async (source: unknown, factory: (data: unknown) => unknown) => (source == null ? null : factory({ source }));
export const drawAsImage = async () => ({ encodeToBytes: () => new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) });
