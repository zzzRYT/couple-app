import { EMOJI } from './emotes';

// The 16x16 grids of board C15, one letter per pixel ('.' is empty), in EMOJI order.
const PALETTE: Record<string, string> = {
  a: '#4A3426', b: '#5F8BAA', c: '#6F9A68', d: '#A8C6A0', e: '#A97B55', f: '#AACBE2', g: '#C9B8E8', h: '#D9AD86',
  i: '#DB6D5C', j: '#ECC9A2', k: '#EE8A7B', l: '#F0A650', m: '#F2A7B4', n: '#F6E7D2', o: '#FCCF7B', p: '#FFF4DF',
};
const GRIDS = [
  '..................................aaaa....aaaa...appkka..akkkka.appkkkkaakkkkkiaapkkkkkkkkkkkkiaakkkkkkkkkkkkkiaakkkkkkkkkkkkiia.akkkkkkkkkkiia...akkkkkkkkiia.....akkkkkkiia.......akkkkiia.........akkiia...........aiia.............aa.......................',
  '......................aaaa...........ammmma.......aaaampmmaaaa...ammmammmmammma..ampmmaaaammmma..ammmaooooammma...aaaoopoooaaa....ammaoooolamma..ammmmalllammmma.ampmmmaaammmmma.ammmmaacaammma...aaaa.aca.aaa.........aca............aacaa...........accca.....',
  '...................aaa....aaa.....aoooa..aoooa....aooaoaaoaooa.....aaaooooaaa....aaaaaaooaaaaaa..akpkkkookkkkia..akkkkkookkkkia..aaaaaaooaaaaaa...akpkkookkkia....akkkkookkkia....akkkkookkkia....akkkkookkkia....aiiiiooiiiia....aaaaaaaaaaaa..................',
  '.......................aa.............apoa............aooa...........aooooa.....aaaaaooooooaaaaaapoooooooooooola.aooooooooooola...aooooooooola.....aooooooola......aooooooola.....aooooooooola....aooolaaooola...aoolaa..aallla..aaaa......aaaa.................',
  '.......a..............aia.............aiia...........aikia..a.......aikkia.aia......aikkkiaiia.....aikkokkikia.....aikoookkkia....aikkooookkiia...aikoopoookkia...aikoooooookia...aikoooooookia....aikoooookia......aiikkkiia........aaaaaaa....................',
  '......................aaaaaaa.........abbbbbba........abaaaaba........aba..aba........aba..aba........aba..aba........aba..aba.....aaaaba.aaba....affffbaaffba...afpfffbafpfba...affffbbaffbba...afffbba.afbba....abbba...aaa......aaa..........................',
  '.......................aa.........aa...aa...aa....aoa......aoa.....aa.aaaa.aa........aooooa.........aopooola....aaa.aooooola.aaaaoa.aooooola.aoa....aoooolla.........alllla........aa.aaaa.aa.....aoa......aoa....aa...aa...aa.........aa.......................',
  '.....................................................aaaa...........apnnna.aaa....aaannnnaannna..annnnnnnnnnnna.apnnnnnnnnnnnnhaannnnnnnnnnnnnhaannnnnnnnnnnnhha.ahhnnnnnnnhhha...aahhhhhhhhaa......aaaaaaaa........f...f...f......f...f...f....................',
  '.....................aaaa..........aaoooa.........aooooa.........aopooa.....a....aoooa.....aga..aooooa......a...aooooa..........aooooa.......a..aoooooa.....aga..aoooooa.....a...aloooooaaaaa.....alloooooola......aalllllla.........aaaaaa.....................',
  '.....................................aaaaaa........aajjjjjjaa.....ajppjjjjjjja...ajpjjjjjejjhha..ajjjjjjjjjjhha.ajjjejjjjjjjjhhaajjjjjjjjejjhhhaajjjjjjjjjjjjhha.ajjjejjjjjhhha..ahjjjjjjjhhhha...aahhhhhhhhaa......aaaaaaaa....................................',
  '..................aaa......aaa...addda....addda.adpddda..adddccaaddddccaadccccca.adddcccaccccca...aaccccacccaa......aaaccaaa...........aca.............aca..........aaaacaaaa.....aaeeeeceeeea...aeeheeeeeeehea..ahhhhhhhhhhhha...aaaaaaaaaaaa..................',
  '.......................aa.............affa............affa...........affffa..........affffa.........affffffa.......afpfffffba......apffffffba.....afpfffffffba....afffffffffba....affffffffbba.....affffffbba.......aabbbbaa..........aaaa......................',
] as const;
if (GRIDS.length !== EMOJI.length || GRIDS.some((grid) => grid.length !== 256)) throw new Error('pixel emoji grids must be 16x16');

/** Horizontal runs of one color, so a 16x16 emoji draws as a few dozen rectangles. */
export function emojiRuns(emoji: number): Array<{ x: number; y: number; width: number; color: string }> {
  const grid = GRIDS[emoji]; const runs: Array<{ x: number; y: number; width: number; color: string }> = [];
  if (!grid) return runs;
  for (let y = 0; y < 16; y += 1) for (let x = 0; x < 16; x += 1) {
    const color = PALETTE[grid[y * 16 + x]!]; if (!color) continue;
    const last = runs[runs.length - 1];
    if (last && last.y === y && last.color === color && last.x + last.width === x) last.width += 1; else runs.push({ x, y, width: 1, color });
  }
  return runs;
}
