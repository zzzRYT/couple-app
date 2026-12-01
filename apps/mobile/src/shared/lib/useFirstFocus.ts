import { useState } from 'react';
import { useIsFocused } from 'expo-router';

/**
 * True once this screen has been focused. Native tabs mount every tab at start, so a hidden tab that renders nothing
 * until it is first opened asks for no data and decodes no photos while the first screen is coming up.
 */
export function useFirstFocus(): boolean {
  const focused = useIsFocused();
  const [seen, setSeen] = useState(focused);
  if (focused && !seen) setSeen(true);
  return seen || focused;
}
