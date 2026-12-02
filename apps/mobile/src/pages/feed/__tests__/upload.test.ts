import * as ImagePicker from 'expo-image-picker';
import { photoTakenDate, pickPhotos } from '../model/upload';

const mockResize = jest.fn();
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'photo-id' }));
jest.mock('expo-image-manipulator', () => ({ SaveFormat: { JPEG: 'jpeg' }, ImageManipulator: { manipulate: (uri: string) => {
  const context = { resize: (size: object) => { mockResize(uri, size); return context; }, renderAsync: async () => ({ saveAsync: async () => ({ uri: `${uri}.small`, width: 1440, height: 1920 }) }) };
  return context;
} } }));

it('reads a valid EXIF date and rejects absent or malformed dates', () => {
  expect(photoTakenDate('2020:02:29 12:34:56')).toBe('2020-02-29');
  expect(photoTakenDate('2021:02:29 12:34:56')).toBeNull();
  expect(photoTakenDate(undefined)).toBeNull();
  expect(photoTakenDate('not a date')).toBeNull();
});

it('V0-F20-AC-14 picks several photos in the order tapped and keeps an upright copy whose short side is at most 1440px', async () => {
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [
    { uri: 'tall', width: 3024, height: 4032, exif: { DateTimeOriginal: '2026:11:20 10:00:00' } },
    { uri: 'wide', width: 4032, height: 3024 },
    { uri: 'small', width: 800, height: 600 },
  ] } as ImagePicker.ImagePickerResult);
  const photos = await pickPhotos(2);
  expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({ allowsMultipleSelection: true, orderedSelection: true, selectionLimit: 2 }));
  expect(photos.map((photo) => [photo.uri, photo.takenDate])).toEqual([['tall.small', '2026-11-20'], ['wide.small', null]]);
  expect(photos[0]).toMatchObject({ id: 'photo-id', offset: { x: 0.5, y: 0.5 }, overlays: [] });
  expect(mockResize.mock.calls).toEqual([['tall', { width: 1440 }], ['wide', { height: 1440 }]]);
  mockResize.mockClear();
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'small', width: 800, height: 600 }] } as ImagePicker.ImagePickerResult);
  await pickPhotos(10);
  expect(mockResize).not.toHaveBeenCalled();
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: true, assets: null });
  expect(await pickPhotos(10)).toEqual([]);
});
