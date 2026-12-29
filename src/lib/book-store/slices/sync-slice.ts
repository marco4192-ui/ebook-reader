// Daten-Austausch: Export/Import, QR-Sync, Cloud-Sync (selbst-gehosteter Sync-Server /api/sync).
import type { StateCreator } from 'zustand';
import type {
  CloudSyncStatus,
  QRSyncData,
} from '../types';
import type { BookStore } from '../book-store';
import { generateId, defaultSettings, defaultStats, defaultAchievements } from '../helpers';
import { getSyncDeviceName, getSyncToken } from '../../sync/sync-protocol';

export interface SyncSlice {
  qrSyncData: QRSyncData | null;
  cloudSyncStatus: CloudSyncStatus;
  autoSyncEnabled: boolean;

  // Social features state
  exportData: () => string;
  importData: (data: string) => boolean;
  
  // Cloud sync actions (echt: Push/Pull gegen den selbst-gehosteten Sync-Server)
  setQRSyncData: (data: QRSyncData | null) => void;
  setCloudSyncStatus: (status: Partial<CloudSyncStatus>) => void;
  toggleAutoSync: () => void;
  syncWithCloud: () => Promise<boolean>;
  pullFromCloud: () => Promise<boolean>;
  generateQRData: (bookId: string) => string;
  importFromQRData: (data: string) => boolean;

  // Smart Shelf actions
}

export const createSyncSlice: StateCreator<BookStore, [], [], SyncSlice> = (set, get) => ({
      // Cloud sync state
      qrSyncData: null,
      cloudSyncStatus: { provider: 'none', connected: false },
      autoSyncEnabled: false,
      exportData: () => {
        const state = get();
        return JSON.stringify({
          books: state.books,
          bookmarks: state.bookmarks,
          highlights: state.highlights,
          notes: state.notes,
          crossReferences: state.crossReferences,
          readingStats: state.readingStats,
          challenges: state.challenges,
          readingLists: state.readingLists,
          achievements: state.achievements,
          settings: state.settings,
          exportedAt: Date.now(),
        });
      },
      importData: (jsonString) => {
        try {
          const data = JSON.parse(jsonString);
          if (data.books) {
            set({
              books: data.books,
              bookmarks: data.bookmarks || [],
              highlights: data.highlights || [],
              notes: data.notes || [],
              crossReferences: data.crossReferences || [],
              readingStats: data.readingStats || defaultStats,
              challenges: data.challenges || [],
              readingLists: data.readingLists || [],
              achievements: data.achievements || defaultAchievements,
              settings: data.settings || defaultSettings,
            });
            return true;
          }
          return false;
        } catch {
          return false;
        }
      },
      // Cloud sync actions
      setQRSyncData: (data) => set({ qrSyncData: data }),
      setCloudSyncStatus: (status) => {
        set((state) => ({
          cloudSyncStatus: { ...state.cloudSyncStatus, ...status },
        }));
      },
      toggleAutoSync: () => {
        set((state) => ({ autoSyncEnabled: !state.autoSyncEnabled }));
      },
      syncWithCloud: async () => {
        // Echter Push: vollständigen Snapshot als Backup auf den Sync-Server hochladen.
        if (!get().cloudSyncStatus.connected) {
          return false;
        }
        try {
          const res = await fetch('/api/sync', {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-sync-token': getSyncToken() },
            body: JSON.stringify({
              action: 'push',
              deviceName: getSyncDeviceName(),
              snapshot: JSON.parse(get().exportData()) as unknown,
            }),
          });
          if (!res.ok) return false;
          const ack = (await res.json()) as { ok?: boolean; updatedAt?: number };
          if (!ack?.ok) return false;
          set((state) => ({
            cloudSyncStatus: {
              ...state.cloudSyncStatus,
              provider: 'self_hosted',
              lastSync: typeof ack.updatedAt === 'number' ? ack.updatedAt : Date.now(),
            },
          }));
          return true;
        } catch {
          return false;
        }
      },
      pullFromCloud: async () => {
        // Echter Pull: Server-Backup herunterladen und lokale Daten vollständig ersetzen.
        if (!get().cloudSyncStatus.connected) {
          return false;
        }
        try {
          const res = await fetch('/api/sync', {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-sync-token': getSyncToken() },
            body: JSON.stringify({ action: 'pull' }),
          });
          if (!res.ok) return false;
          const data = (await res.json()) as { ok?: boolean; snapshot?: unknown; updatedAt?: number };
          if (!data?.ok || data.snapshot === undefined) return false;
          const imported = get().importData(JSON.stringify(data.snapshot));
          if (imported) {
            set((state) => ({
              cloudSyncStatus: {
                ...state.cloudSyncStatus,
                provider: 'self_hosted',
                lastSync: typeof data.updatedAt === 'number' ? data.updatedAt : Date.now(),
              },
            }));
          }
          return imported;
        } catch {
          return false;
        }
      },
      generateQRData: (bookId) => {
        const book = get().books.find(b => b.id === bookId);
        if (!book) return '';
        
        const qrData = {
          type: 'ebook-sync',
          version: 1,
          book: {
            title: book.title,
            author: book.author,
            format: book.format,
            progress: book.progress,
            currentLocation: book.currentLocation,
            currentPage: book.currentPage,
            tags: book.tags,
            rating: book.rating,
          },
          deviceId: get().qrSyncData?.deviceId || generateId(),
          timestamp: Date.now(),
        };
        
        return JSON.stringify(qrData);
      },
      importFromQRData: (data) => {
        try {
          const parsed = JSON.parse(data);
          if (parsed.type !== 'ebook-sync' || !parsed.book) {
            return false;
          }
          
          // Update QR sync data
          set({
            qrSyncData: {
              deviceId: parsed.deviceId,
              deviceName: 'Externes Gerät',
              lastSync: parsed.timestamp,
            },
          });
          
          return true;
        } catch {
          return false;
        }
      },
});
