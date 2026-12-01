import { randomUUID } from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import type { DraftPhoto } from './compose';

/** The short side kept for editing: any crop of it still fills the 1080px upload. */
export const WORKING_SIDE = 1440;
/** Picks up to `limit` library photos in the order tapped, and keeps an upright JPEG copy of each, small enough to edit. */
export async function pickPhotos(limit: number): Promise<DraftPhoto[]> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', allowsMultipleSelection: true, orderedSelection: true, selectionLimit: limit, quality: 1, exif: true });
  if (result.canceled) return [];
  return Promise.all(result.assets.slice(0, limit).map(async (asset) => {
    const context = ImageManipulator.manipulate(asset.uri);
    if (Math.min(asset.width, asset.height) > WORKING_SIDE) context.resize(asset.width < asset.height ? { width: WORKING_SIDE } : { height: WORKING_SIDE });
    const photo = await (await context.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.9 });
    return { id: randomUUID(), uri: photo.uri, width: photo.width, height: photo.height, takenDate: photoTakenDate(asset.exif?.DateTimeOriginal ?? asset.exif?.DateTimeDigitized), offset: { x: 0.5, y: 0.5 }, overlays: [] };
  }));
}

export function photoTakenDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4}):(\d{2}):(\d{2})(?: |$)/.exec(value);
  if (!match) return null;
  const date = `${match[1]}-${match[2]}-${match[3]}`;
  const parsed = new Date(`${date}T00:00:00Z`);
  return date >= '1900-01-01' && date <= '2100-12-31' && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : null;
}
