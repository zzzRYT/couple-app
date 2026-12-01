import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { uploadPlan } from '../../../entities/post';

export type PickedPhoto = { uri: string; base64: string; width: number; height: number; takenDate: string | null };
/** Picks a library photo and shrinks it on the device, so the upload carries a 1080px JPEG instead of the original. */
export async function pickPhoto(): Promise<PickedPhoto | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 1, exif: true });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  const plan = uploadPlan(asset.width, asset.height);
  const context = ImageManipulator.manipulate(asset.uri);
  if (plan.crop) context.crop(plan.crop);
  if (plan.resize) context.resize(plan.resize);
  const photo = await (await context.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
  if (!photo.base64) throw new Error('COVER_INVALID_IMAGE');
  return { uri: photo.uri, base64: photo.base64, width: photo.width, height: photo.height, takenDate: photoTakenDate(asset.exif?.DateTimeOriginal ?? asset.exif?.DateTimeDigitized) };
}

export function photoTakenDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4}):(\d{2}):(\d{2})(?: |$)/.exec(value);
  if (!match) return null;
  const date = `${match[1]}-${match[2]}-${match[3]}`;
  const parsed = new Date(`${date}T00:00:00Z`);
  return date >= '1900-01-01' && date <= '2100-12-31' && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : null;
}
