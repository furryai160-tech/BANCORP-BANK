import { BUILTIN_THEMES, DEFAULT_THEME_ID, ThemeDefinition } from './registry';

export function resolveActiveTheme(activeThemeId: string, deletedThemeIds: string[] = []): ThemeDefinition {
  const found = BUILTIN_THEMES.find(
    (t) => t.id === activeThemeId && !deletedThemeIds.includes(t.id)
  );
  if (found) return found;
  return BUILTIN_THEMES.find((t) => t.id === DEFAULT_THEME_ID) || BUILTIN_THEMES[0];
}
