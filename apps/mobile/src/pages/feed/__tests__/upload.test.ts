import { photoTakenDate } from '../model/upload';

it('reads a valid EXIF date and rejects absent or malformed dates', () => {
  expect(photoTakenDate('2020:02:29 12:34:56')).toBe('2020-02-29');
  expect(photoTakenDate('2021:02:29 12:34:56')).toBeNull();
  expect(photoTakenDate(undefined)).toBeNull();
  expect(photoTakenDate('not a date')).toBeNull();
});
