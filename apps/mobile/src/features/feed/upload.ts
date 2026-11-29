import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { uploadPlan } from './model';

export type PickedPhoto = { uri: string; base64: string; width: number; height: number };
/** Picks a library photo and shrinks it on the device, so the upload carries a 1080px JPEG instead of the original. */
export async function pickPhoto(): Promise<PickedPhoto | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 1 });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  const plan = uploadPlan(asset.width, asset.height);
  const photo = await manipulateAsync(asset.uri, [...(plan.crop ? [{ crop: plan.crop }] : []), ...(plan.resize ? [{ resize: plan.resize }] : [])], { compress: 0.8, format: SaveFormat.JPEG, base64: true });
  if (!photo.base64) throw new Error('COVER_INVALID_IMAGE');
  return { uri: photo.uri, base64: photo.base64, width: photo.width, height: photo.height };
}
