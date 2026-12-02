import { drawAsImage, Group, Image, ImageFormat, loadData, Paragraph, Skia, TextAlign, type SkImage } from '@shopify/react-native-skia';
import { catalogArt } from '../../../shared/catalog/catalog';
import { cropRect, outputSize, STICKERS, stickerSide, textSize, type DraftPhoto, type Overlay, type StickerId } from '../model/compose';

export type StickerImages = Partial<Record<StickerId, SkImage>>;
// The factory is a JSI method that needs its object, so it is called on Skia.Image rather than passed on its own.
const loadImage = (source: string | number) => loadData(source, (data) => Skia.Image.MakeImageFromEncoded(data));
let stickerImages: Promise<StickerImages> | null = null;
/** The sticker art, decoded once for the editor and the upload alike. */
export function loadStickers(): Promise<StickerImages> {
  stickerImages ??= Promise.all(STICKERS.map(async (id) => [id, await loadImage(catalogArt(id))] as const)).then((pairs) => Object.fromEntries(pairs.filter(([, image]) => image)));
  return stickerImages;
}

function textParagraph(overlay: Extract<Overlay, { kind: 'text' }>, width: number) {
  const fontSize = textSize(width, overlay.scale);
  const paragraph = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Center })
    .pushStyle({ color: Skia.Color('white'), fontSize, fontStyle: { weight: 700 }, shadows: [{ color: Skia.Color('rgba(0,0,0,0.45)'), blurRadius: fontSize * 0.12, offset: { x: 0, y: fontSize * 0.05 } }] })
    .addText(overlay.text).build();
  paragraph.layout(width * 0.9);
  return paragraph;
}
/**
 * One photo as the post shows it, drawn by Skia: the kept crop fills the frame, then each sticker and text on top in the order added.
 * The editor's canvas and the upload draw this same scene, at screen size and at upload size, so what was placed is what is posted.
 */
export function PhotoScene({ image, photo, aspect, width, height, stickers }: { image: SkImage | null; photo: DraftPhoto; aspect: number; width: number; height: number; stickers: StickerImages }) {
  const crop = cropRect(photo, aspect);
  const scale = width / crop.width;
  return <Group clip={{ x: 0, y: 0, width, height }}>
    {image && <Image image={image} x={-crop.x * scale} y={-crop.y * scale} width={photo.width * scale} height={photo.height * scale} fit="fill" />}
    {photo.overlays.map((overlay) => {
      if (overlay.kind === 'sticker') {
        const side = stickerSide(width, overlay.scale);
        return <Image key={overlay.id} image={stickers[overlay.sticker] ?? null} x={overlay.x * width - side / 2} y={overlay.y * height - side / 2} width={side} height={side} fit="contain" />;
      }
      const paragraph = textParagraph(overlay, width);
      return <Paragraph key={overlay.id} paragraph={paragraph} x={overlay.x * width - width * 0.45} y={overlay.y * height - paragraph.getHeight() / 2} width={width * 0.9} />;
    })}
  </Group>;
}
/** The upload JPEG of one photo: the same scene drawn offscreen at the upload size, or narrower for the small copy. */
export async function renderPhoto(photo: DraftPhoto, aspect: number, maxWidth?: number): Promise<Uint8Array> {
  const [image, stickers] = await Promise.all([loadImage(photo.uri), loadStickers()]);
  if (!image) throw new Error('COVER_INVALID_IMAGE');
  const size = outputSize(cropRect(photo, aspect), maxWidth);
  const drawn = await drawAsImage(<PhotoScene image={image} photo={photo} aspect={aspect} stickers={stickers} {...size} />, size);
  if (!drawn) throw new Error('COVER_INVALID_IMAGE');
  return drawn.encodeToBytes(ImageFormat.JPEG, 85);
}
