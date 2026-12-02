/** Apply the owner's current picks to the generated semantic colors. */
export function resolveTokens(source) {
  const result = structuredClone(source);
  for (const scheme of ['light', 'dark']) {
    result.color.app[scheme].normal.together = result.brandPicks.together[scheme];
    for (const mode of ['normal', 'highContrast']) {
      Object.assign(result.color.app[scheme][mode], result.brandPicks.owners);
    }
  }
  return result;
}
