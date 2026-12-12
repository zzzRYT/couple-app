import { shadowMode } from '../look';

jest.mock('three', () => ({ DataTexture: class {}, MeshStandardMaterial: class {}, MeshToonMaterial: class {} }));
jest.mock('@react-three/fiber/native', () => ({ useFrame: jest.fn() }));

it('keeps the shadow map except on GPUs older than the A13 or without WebGL2', () => {
  expect(shadowMode('Apple A14 GPU', true)).toBe('map');
  expect(shadowMode('Apple A12 GPU', true)).toBe('blob');
  expect(shadowMode('Apple M2', true)).toBe('map');
  expect(shadowMode('Adreno (TM) 640', false)).toBe('blob');
});
