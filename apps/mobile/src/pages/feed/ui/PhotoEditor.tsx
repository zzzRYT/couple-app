import { useEffect, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Canvas, useImage } from '@shopify/react-native-skia';
import { useAppColor } from '../../../shared/theme/useAppColor';
import { cropRect, overlayAt, overlayBox, type DraftAction, type DraftPhoto } from '../model/compose';
import { loadStickers, PhotoScene, type StickerImages } from './PhotoScene';

/** The sticker art once it is decoded; an empty set until then. */
export function useStickers(): StickerImages {
  const [stickers, setStickers] = useState<StickerImages>({});
  useEffect(() => { let active = true; void loadStickers().then((loaded) => { if (active) setStickers(loaded); }, () => {}); return () => { active = false; }; }, []);
  return stickers;
}

/** A photo drawn as the post will show it, for a thumbnail or the write step's preview. */
export function PhotoPreview({ photo, aspect, width, stickers }: { photo: DraftPhoto; aspect: number; width: number; stickers: StickerImages }) {
  const image = useImage(photo.uri);
  const height = Math.round(width / aspect);
  return <Canvas style={{ width, height }}><PhotoScene image={image} photo={photo} aspect={aspect} width={width} height={height} stickers={stickers} /></Canvas>;
}

/**
 * The selected photo at the post's ratio. A finger on a sticker or text picks it up and moves it; anywhere else slides the photo under the frame to choose its crop.
 * The picked overlay shows a frame; the composer's buttons resize or remove it.
 */
export function PhotoEditor({ photo, aspect, width, overlay, stickers, dispatch }: { photo: DraftPhoto; aspect: number; width: number; overlay: string | null; stickers: StickerImages; dispatch: (action: DraftAction) => void }) {
  const { t } = useTranslation(); const color = useAppColor();
  const image = useImage(photo.uri);
  const height = Math.round(width / aspect);
  // The responder is made once, so it reads the latest photo and size through a ref.
  const latest = useRef({ photo, aspect, width, height }); latest.current = { photo, aspect, width, height };
  const drag = useRef({ mode: 'pan' as 'pan' | 'overlay', x: 0, y: 0 });
  const responder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (event) => {
      const { photo: current, width: w, height: h } = latest.current;
      const hit = overlayAt(current.overlays, { width: w, height: h }, event.nativeEvent.locationX, event.nativeEvent.locationY);
      drag.current = { mode: hit ? 'overlay' : 'pan', x: 0, y: 0 };
      dispatch({ type: 'overlaySelected', id: hit?.id ?? null });
    },
    onPanResponderMove: (_event, gesture) => {
      const { photo: current, aspect: ratio, width: w, height: h } = latest.current;
      const dx = gesture.dx - drag.current.x, dy = gesture.dy - drag.current.y;
      drag.current = { ...drag.current, x: gesture.dx, y: gesture.dy };
      if (drag.current.mode === 'overlay') { dispatch({ type: 'overlayMoved', dx: dx / w, dy: dy / h }); return; }
      const crop = cropRect(current, ratio);
      dispatch({ type: 'panned', dx: dx * crop.width / w / current.width, dy: dy * crop.height / h / current.height });
    },
  })).current;
  const picked = photo.overlays.find((item) => item.id === overlay);
  const box = picked && overlayBox(picked, { width, height });
  return <View accessible accessibilityLabel={t('feed.compose.editor.a11y')} accessibilityHint={t('feed.compose.editor.hint')} {...responder.panHandlers} style={{ width, height, alignSelf: 'center', overflow: 'hidden', backgroundColor: color.surface2 }}>
    <Canvas style={{ width, height }}><PhotoScene image={image} photo={photo} aspect={aspect} width={width} height={height} stickers={stickers} /></Canvas>
    {box && <View pointerEvents="none" style={{ position: 'absolute', left: box.x - 4, top: box.y - 4, width: box.width + 8, height: box.height + 8, borderWidth: 2, borderStyle: 'dashed', borderColor: color.onPrimary, borderRadius: 6 }} />}
  </View>;
}
