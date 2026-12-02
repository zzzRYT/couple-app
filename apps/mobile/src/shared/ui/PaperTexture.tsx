import { Image, StyleSheet } from 'react-native';
import { tokens } from '../theme/tokens';

// Metro needs a static require to bundle the image.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const paper = require('./assets/paper.png');

/** Decorative paper grain behind screen content. */
export function PaperTexture() {
  return <Image pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" source={paper} resizeMode="repeat" style={[StyleSheet.absoluteFill, { opacity: tokens.texture.paperOpacity }]} />;
}
