import { Image } from 'https://deno.land/x/imagescript@1.3.0/mod.ts';

export type Crop = { x: number; y: number; width: number; height: number };
export type ProcessedImage = { bytes: Uint8Array; width: number; height: number };
export type CoverInputFormat = 'image/jpeg' | 'image/png';
const MAX_PIXELS = 4_000_000;
const COVER_ASPECT_RATIO = 1;
const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

/** Read dimensions from the encoded header before full decode to bound memory use for image bombs. */
export function inspectCoverHeader(data: Uint8Array): { format: CoverInputFormat; width: number; height: number } | null {
  if (data.length >= 24 && PNG_SIGNATURE.every((byte, index) => data[index] === byte) && String.fromCharCode(...data.slice(12, 16)) === 'IHDR') {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    return { format: 'image/png', width: view.getUint32(16), height: view.getUint32(20) };
  }
  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 4 <= data.length) {
    if (data[offset] !== 0xff) return null;
    while (data[offset] === 0xff) offset++;
    const marker = data[offset++];
    if (marker === 0xd9 || marker === 0xda) return null;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    const segmentLength = (data[offset]! << 8) + data[offset + 1]!;
    if (segmentLength < 2 || offset + segmentLength > data.length) return null;
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
      if (segmentLength < 7) return null;
      const height = (data[offset + 3]! << 8) + data[offset + 4]!;
      const width = (data[offset + 5]! << 8) + data[offset + 6]!;
      return { format: 'image/jpeg', width, height };
    }
    offset += segmentLength;
  }
  return null;
}

/** Decode, crop, and encode a fresh JPEG; the pixel-only output has no input EXIF/XMP metadata. */
export async function reencodeCover(input: Uint8Array, crop: Crop): Promise<ProcessedImage> {
  const header = inspectCoverHeader(input);
  if (!header || header.width < 1 || header.height < 1 || header.width * header.height > MAX_PIXELS) throw new Error('COVER_INVALID_IMAGE');
  try {
    const image = await Image.decode(input);
    if (image.width !== header.width || image.height !== header.height) throw new Error('COVER_INVALID_IMAGE');
    const left = Math.floor(crop.x * image.width);
    const top = Math.floor(crop.y * image.height);
    const width = Math.max(1, Math.min(image.width - left, Math.round(crop.width * image.width)));
    const height = Math.max(1, Math.min(image.height - top, Math.round(crop.height * image.height)));
    if (Math.abs(width / height - COVER_ASPECT_RATIO) > 0.01) throw new Error('COVER_INVALID_IMAGE');
    image.crop(left, top, width, height);
    return { bytes: await image.encodeJPEG(88), width: image.width, height: image.height };
  } catch {
    throw new Error('COVER_INVALID_IMAGE');
  }
}

const PROFILE_PHOTO_SIDE = 512;
/** Center-crops a JPEG to a square 512x512 JPEG; like the cover, re-encoding drops EXIF/GPS from the upload. */
export async function reencodeProfilePhoto(input: Uint8Array): Promise<Uint8Array> {
  const header = inspectCoverHeader(input);
  if (header?.format !== 'image/jpeg' || header.width < 1 || header.height < 1 || header.width * header.height > MAX_PIXELS) throw new Error('PHOTO_INVALID_IMAGE');
  try {
    const image = await Image.decode(input);
    if (image.width !== header.width || image.height !== header.height) throw new Error('PHOTO_INVALID_IMAGE');
    const side = Math.min(image.width, image.height);
    image.crop(Math.floor((image.width - side) / 2), Math.floor((image.height - side) / 2), side, side);
    image.resize(PROFILE_PHOTO_SIDE, PROFILE_PHOTO_SIDE);
    return await image.encodeJPEG(88);
  } catch {
    throw new Error('PHOTO_INVALID_IMAGE');
  }
}

const ICC_PROFILE = 'ICC_PROFILE\0';
/** Drops every APPn segment but JFIF and the ICC color profile, and every comment, without decoding pixels: EXIF, GPS, XMP and IPTC leave a feed JPEG while its image data stays byte for byte. */
export function stripJpegMetadata(input: Uint8Array): ProcessedImage {
  const header = inspectCoverHeader(input);
  if (header?.format !== 'image/jpeg' || header.width < 1 || header.height < 1 || header.width * header.height > MAX_PIXELS) throw new Error('PHOTO_INVALID_IMAGE');
  const kept: Uint8Array[] = [input.subarray(0, 2)];
  let offset = 2;
  for (;;) {
    const start = offset;
    while (input[offset] === 0xff) offset++;
    const marker = input[offset++]!;
    // Start of scan: the entropy-coded data and everything after it are kept as they are.
    if (marker === 0xda) { kept.push(input.subarray(start)); break; }
    if (input[start] !== 0xff || marker === 0xd9 || offset + 2 > input.length) throw new Error('PHOTO_INVALID_IMAGE');
    const end = offset + (input[offset]! << 8) + input[offset + 1]!;
    const icc = marker === 0xe2 && String.fromCharCode(...input.subarray(offset + 2, offset + 2 + ICC_PROFILE.length)) === ICC_PROFILE;
    if (!((marker >= 0xe1 && marker <= 0xef && !icc) || marker === 0xfe)) kept.push(input.subarray(start, end));
    if (end <= offset || end >= input.length) throw new Error('PHOTO_INVALID_IMAGE');
    offset = end;
  }
  const bytes = new Uint8Array(kept.reduce((sum, part) => sum + part.byteLength, 0));
  kept.reduce((at, part) => { bytes.set(part, at); return at + part.byteLength; }, 0);
  return { bytes, width: header.width, height: header.height };
}
