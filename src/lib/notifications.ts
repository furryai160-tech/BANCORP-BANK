// Notifications & Audio Chime Utility for All Users (Admins, Designers, Staff, & Customers)
import { addNotificationToSupabase } from './supabase';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'order' | 'warranty' | 'stock' | 'system' | 'test';
  timestamp: string;
  read: boolean;
  link?: string;
}

// BroadcastChannel for cross-tab instant notification sync
let broadcastChannel: BroadcastChannel | null = null;
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  try {
    broadcastChannel = new BroadcastChannel('morbido_notifications_channel');
    broadcastChannel.onmessage = (event) => {
      if (event.data && event.data.type === 'NEW_NOTIFICATION') {
        const notif = event.data.notif;
        playNotificationChime();
        window.dispatchEvent(new CustomEvent('morbido-new-notification', { detail: notif }));
      }
    };
  } catch (e) {
    console.error('BroadcastChannel initialization error:', e);
  }
}

// Listen to localStorage storage events across windows
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === 'morbido_notifications') {
      window.dispatchEvent(new CustomEvent('morbido-new-notification'));
    }
  });
}

// Synthesize pleasant sound chime using Web Audio API (No external mp3 required)
export function playNotificationChime() {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();

    const now = ctx.currentTime;
    
    // First note (G5)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(783.99, now); // G5
    gain1.gain.setValueAtTime(0.3, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.35);

    // Second note (C6)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1046.50, now + 0.12); // C6
    gain2.gain.setValueAtTime(0.4, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.55);
  } catch (e) {
    console.error('Audio chime error:', e);
  }
}

// Request Native Web Browser Notification Permission
export async function requestBrowserNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  
  if (Notification.permission === 'granted') {
    return true;
  }

  if (Notification.permission !== 'denied') {
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  }

  return false;
}

// Dispatch Browser Native Notification + Sound Chime + Local Store update
export function triggerAppNotification(notif: Omit<AppNotification, 'id' | 'timestamp' | 'read'>) {
  const newNotif: AppNotification = {
    ...notif,
    id: 'notif-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
    timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
    read: false,
  };

  // 1. Play Audio Chime
  playNotificationChime();

  // 2. Save to localStorage notifications array
  try {
    const existing = JSON.parse(localStorage.getItem('morbido_notifications') || '[]');
    const updated = [newNotif, ...existing].slice(0, 50); // Keep last 50
    localStorage.setItem('morbido_notifications', JSON.stringify(updated));
    
    // Broadcast custom event so header / dashboard update immediately
    window.dispatchEvent(new CustomEvent('morbido-new-notification', { detail: newNotif }));

    // Send via BroadcastChannel to other tabs/windows
    if (broadcastChannel) {
      broadcastChannel.postMessage({ type: 'NEW_NOTIFICATION', notif: newNotif });
    }

    // Sync to Supabase cloud notifications
    addNotificationToSupabase(newNotif).catch(() => {});
  } catch (e) {
    console.error('Save notification error:', e);
  }

  // 3. Show Browser Native Desktop Notification if granted
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      const n = new Notification(`موربيدو | ${notif.title}`, {
        body: notif.message,
        icon: '/pwa-192.png',
        badge: '/pwa-192.png',
        dir: 'rtl',
        lang: 'ar',
      });

      n.onclick = () => {
        window.focus();
        n.close();
      };
    } catch (e) {
      console.error('Native notification error:', e);
    }
  }

  return newNotif;
}

export function getStoredNotifications(): AppNotification[] {
  try {
    return JSON.parse(localStorage.getItem('morbido_notifications') || '[]');
  } catch (e) {
    return [];
  }
}

export function markAllNotificationsAsRead(): AppNotification[] {
  try {
    const existing: AppNotification[] = JSON.parse(localStorage.getItem('morbido_notifications') || '[]');
    const updated = existing.map(n => ({ ...n, read: true }));
    localStorage.setItem('morbido_notifications', JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('morbido-new-notification'));
    return updated;
  } catch (e) {
    return [];
  }
}

export function clearAllNotifications(): void {
  try {
    localStorage.setItem('morbido_notifications', JSON.stringify([]));
    window.dispatchEvent(new CustomEvent('morbido-new-notification'));
  } catch (e) {
    console.error(e);
  }
}
