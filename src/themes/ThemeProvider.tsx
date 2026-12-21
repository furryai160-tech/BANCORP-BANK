import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  DEFAULT_THEME_ID,
  DEFAULT_THEME_SETTINGS,
  ThemeSettings,
  getThemeById,
} from './registry';
import { getStoreData, setStoreData, isSupabaseConfigured, supabase } from '../lib/supabase';

const STORAGE_KEY = 'morbido_theme_settings';
const BC_CHANNEL = 'morbido_theme_sync';

interface ThemeContextValue {
  activeThemeId: string;
  deletedThemeIds: string[];
  isLoading: boolean;
  activateTheme: (themeId: string) => Promise<void>;
  deleteTheme: (themeId: string) => Promise<{ ok: boolean; error?: string }>;
  restoreTheme: (themeId: string) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function loadLocalSettings(): ThemeSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_THEME_SETTINGS;
    const parsed = JSON.parse(raw);
    const deleted = Array.isArray(parsed.deletedThemeIds) ? parsed.deletedThemeIds : [];
    const candidate = typeof parsed.activeThemeId === 'string' ? parsed.activeThemeId : DEFAULT_THEME_ID;
    const valid = getThemeById(candidate) && !deleted.includes(candidate) ? candidate : DEFAULT_THEME_ID;
    return {
      activeThemeId: valid,
      deletedThemeIds: deleted.filter((id: string) => id !== DEFAULT_THEME_ID),
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return DEFAULT_THEME_SETTINGS;
  }
}

function saveLocalSettings(settings: ThemeSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {}
}

function broadcastSettings(settings: ThemeSettings) {
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel(BC_CHANNEL);
      bc.postMessage({ type: 'THEME_UPDATED', settings });
      bc.close();
    } catch {}
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<ThemeSettings>(() => loadLocalSettings());
  const [isLoading, setIsLoading] = useState<boolean>(isSupabaseConfigured);

  const applySettings = useCallback((incoming: ThemeSettings, persist = true) => {
    const deleted = Array.isArray(incoming.deletedThemeIds)
      ? incoming.deletedThemeIds.filter((id) => id !== DEFAULT_THEME_ID)
      : [];
    const active =
      getThemeById(incoming.activeThemeId) && !deleted.includes(incoming.activeThemeId)
        ? incoming.activeThemeId
        : DEFAULT_THEME_ID;
    const normalized: ThemeSettings = {
      activeThemeId: active,
      deletedThemeIds: deleted,
      updatedAt: incoming.updatedAt || new Date().toISOString(),
    };
    setSettings(normalized);
    if (persist) {
      saveLocalSettings(normalized);
    }
  }, []);

  // Load initial settings from Supabase and subscribe to realtime updates
  useEffect(() => {
    let cancelled = false;
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }

    getStoreData('theme_settings')
      .then((data) => {
        if (!cancelled && data && typeof data === 'object') {
          applySettings(data as ThemeSettings);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    const channelId = `sub_theme_settings_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const channel = supabase
      .channel(channelId)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'store_data', filter: 'id=eq.theme_settings' },
        (payload: any) => {
          if (!cancelled && payload?.new?.data) {
            applySettings(payload.new.data as ThemeSettings);
          }
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [applySettings]);

  // Listen for cross-tab broadcasts
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const bc = new BroadcastChannel(BC_CHANNEL);
    bc.onmessage = (event) => {
      if (event?.data?.type === 'THEME_UPDATED' && event.data.settings) {
        applySettings(event.data.settings as ThemeSettings, false);
      }
    };
    return () => bc.close();
  }, [applySettings]);

  const persist = useCallback(async (next: ThemeSettings) => {
    applySettings(next, true);
    broadcastSettings(next);
    if (isSupabaseConfigured) {
      await setStoreData('theme_settings', next);
    }
  }, [applySettings]);

  const activateTheme = useCallback(
    async (themeId: string) => {
      const theme = getThemeById(themeId);
      if (!theme) return;
      const next: ThemeSettings = {
        activeThemeId: themeId,
        deletedThemeIds: settings.deletedThemeIds.filter((id) => id !== themeId),
        updatedAt: new Date().toISOString(),
      };
      await persist(next);
    },
    [persist, settings.deletedThemeIds]
  );

  const deleteTheme = useCallback(
    async (themeId: string): Promise<{ ok: boolean; error?: string }> => {
      if (themeId === DEFAULT_THEME_ID) {
        return { ok: false, error: 'لا يمكن حذف التصميم الافتراضي للموقع.' };
      }
      const nextDeleted = Array.from(new Set([...settings.deletedThemeIds, themeId]));
      const nextActive = settings.activeThemeId === themeId ? DEFAULT_THEME_ID : settings.activeThemeId;
      const next: ThemeSettings = {
        activeThemeId: nextActive,
        deletedThemeIds: nextDeleted,
        updatedAt: new Date().toISOString(),
      };
      await persist(next);
      return { ok: true };
    },
    [persist, settings.activeThemeId, settings.deletedThemeIds]
  );

  const restoreTheme = useCallback(
    async (themeId: string) => {
      const next: ThemeSettings = {
        activeThemeId: settings.activeThemeId,
        deletedThemeIds: settings.deletedThemeIds.filter((id) => id !== themeId),
        updatedAt: new Date().toISOString(),
      };
      await persist(next);
    },
    [persist, settings.activeThemeId, settings.deletedThemeIds]
  );

  return (
    <ThemeContext.Provider
      value={{
        activeThemeId: settings.activeThemeId,
        deletedThemeIds: settings.deletedThemeIds,
        isLoading,
        activateTheme,
        deleteTheme,
        restoreTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
