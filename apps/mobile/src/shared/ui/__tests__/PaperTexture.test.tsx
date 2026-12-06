import { render } from '@testing-library/react-native';
import { PaperTexture } from '../PaperTexture';
import { tokens } from '../../theme/tokens';

it('keeps the paper texture decorative and translucent', async () => {
  const screen = await render(<PaperTexture />);
  expect(screen.toJSON()).toMatchObject({
    props: {
      pointerEvents: 'none', accessibilityElementsHidden: true,
      style: expect.arrayContaining([expect.objectContaining({ opacity: tokens.texture.paperOpacity })]),
    },
  });
});
