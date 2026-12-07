import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useDispatch, useGame } from '../app/GameContext';
import { getAudio, putAudio } from '../app/audioStore';
import type { GameState } from '../app/types';
import {
  audioFiles,
  backupShape,
  downloadAudio,
  isBlank,
  listCloudAudio,
  pullBackup,
  pushBackup,
  removeCloudAudio,
  supabase,
  uploadAudio,
  type CloudBackup,
} from './backup';

export type CloudStatus =
  | 'unavailable' // built without cloud settings
  | 'signed-out'
  | 'checking' // just signed in: reading the backup
  | 'choose' // a different backup exists: the host picks which one to keep
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error';

type Cloud = {
  status: CloudStatus;
  email?: string;
  lastSyncedAt?: string;
  /** The backup waiting for the host's choice (status "choose"). */
  pending?: CloudBackup;
  error?: string;
  /** Audio files still copying (up or down). */
  audioPending: number;
  sendLink: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  restore: () => void;
  keepThisLaptop: () => void;
  syncNow: () => void;
};

const CloudCtx = createContext<Cloud | null>(null);

export function useCloud(): Cloud {
  const c = useContext(CloudCtx);
  if (!c) throw new Error('useCloud must be used inside CloudProvider');
  return c;
}

const message = (e: unknown) => (e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String(e.message) : 'Something went wrong');

const DEBOUNCE_MS = 2000;

/**
 * Optional cloud backup. The game always runs from this browser (offline-first);
 * once the host signs in, every change is copied to Supabase a moment later.
 */
export function CloudProvider({ children }: { children: ReactNode }) {
  const state = useGame();
  const dispatch = useDispatch();
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [status, setStatus] = useState<CloudStatus>(supabase ? 'signed-out' : 'unavailable');
  const [lastSyncedAt, setLastSyncedAt] = useState<string>();
  const [pending, setPending] = useState<CloudBackup>();
  const [error, setError] = useState<string>();
  const [audioPending, setAudioPending] = useState(0);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [kick, setKick] = useState(0);

  /** Backups only start once the host's backup and this browser agree on which game is current. */
  const ready = useRef(false);
  const lastPushed = useRef('');
  const cloudAudio = useRef<Set<string>>(new Set());
  const stateRef = useRef(state);
  stateRef.current = state;

  // ----- session -----
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user;
      setUser(u ? { id: u.id, email: u.email } : null);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user;
      setUser((prev) => (prev?.id === u?.id ? prev : u ? { id: u.id, email: u.email } : null));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const downloadMissing = useCallback(async (userId: string, game: GameState) => {
    const missing: string[] = [];
    for (const k of audioFiles(game).keys()) if (!(await getAudio(k).catch(() => undefined))) missing.push(k);
    if (missing.length === 0) return;
    setAudioPending((n) => n + missing.length);
    for (const k of missing) {
      try {
        await putAudio(k, await downloadAudio(userId, k));
      } catch (e) {
        setError(`Could not download a song file: ${message(e)}`);
      } finally {
        setAudioPending((n) => n - 1);
      }
    }
  }, []);

  const adopt = useCallback(
    (userId: string, backup: CloudBackup) => {
      dispatch({ type: 'LOAD_STATE', state: backup.state });
      lastPushed.current = JSON.stringify(backupShape(backup.state));
      setLastSyncedAt(backup.updatedAt);
      setPending(undefined);
      ready.current = true;
      setStatus('synced');
      void downloadMissing(userId, backup.state);
    },
    [dispatch, downloadMissing],
  );

  // ----- after sign-in: compare this browser with the cloud backup (once per signed-in host) -----
  const checkedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!supabase) return;
    if (!user) {
      checkedFor.current = null;
      ready.current = false;
      lastPushed.current = '';
      cloudAudio.current = new Set();
      setPending(undefined);
      setError(undefined);
      setStatus('signed-out');
      return;
    }
    if (checkedFor.current === user.id) return;
    ready.current = false;
    lastPushed.current = '';
    cloudAudio.current = new Set();
    if (!online) {
      setStatus('offline');
      return;
    }
    let alive = true;
    setStatus('checking');
    (async () => {
      try {
        const [backup, files] = await Promise.all([pullBackup(), listCloudAudio(user.id)]);
        if (!alive) return;
        checkedFor.current = user.id;
        cloudAudio.current = files;
        const local = stateRef.current;
        if (!backup) {
          ready.current = true;
          setKick((n) => n + 1);
        } else if (JSON.stringify(backupShape(backup.state)) === JSON.stringify(backupShape(local))) {
          adopt(user.id, { ...backup, state: local });
        } else if (isBlank(local)) {
          adopt(user.id, backup);
        } else {
          setPending(backup);
          setStatus('choose');
        }
      } catch (e) {
        if (!alive) return;
        setError(message(e));
        setStatus(navigator.onLine ? 'error' : 'offline');
      }
    })();
    return () => {
      alive = false;
    };
  }, [user, online, adopt]);

  // ----- copy every change to the cloud, a moment after it happens -----
  useEffect(() => {
    if (!supabase || !user || !ready.current) return;
    if (!online) {
      setStatus('offline');
      return;
    }
    const json = JSON.stringify(backupShape(state));
    const files = audioFiles(state);
    const audioToSend = [...files.keys()].filter((k) => !cloudAudio.current.has(k));
    const audioToDrop = [...cloudAudio.current].filter((k) => !files.has(k));
    if (json === lastPushed.current && audioToSend.length === 0 && audioToDrop.length === 0) {
      setStatus((s) => (s === 'offline' || s === 'error' || s === 'checking' ? 'synced' : s));
      return;
    }
    let alive = true;
    const timer = window.setTimeout(async () => {
      if (!alive) return;
      setStatus('syncing');
      try {
        if (json !== lastPushed.current) {
          const at = await pushBackup(user.id, state);
          lastPushed.current = json;
          setLastSyncedAt(at);
        }
        for (const k of audioToSend) {
          const blob = await getAudio(k);
          if (!blob) continue; // not on this laptop (yet)
          setAudioPending((n) => n + 1);
          try {
            await uploadAudio(user.id, k, blob, files.get(k) ?? '');
            cloudAudio.current.add(k);
          } finally {
            setAudioPending((n) => n - 1);
          }
        }
        if (audioToDrop.length) {
          await removeCloudAudio(user.id, audioToDrop);
          for (const k of audioToDrop) cloudAudio.current.delete(k);
        }
        setError(undefined);
        setStatus('synced');
        setLastSyncedAt(new Date().toISOString());
      } catch (e) {
        setError(message(e));
        setStatus(navigator.onLine ? 'error' : 'offline');
      }
    }, DEBOUNCE_MS);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [state, user, online, kick]);

  const value = useMemo<Cloud>(
    () => ({
      status,
      email: user?.email,
      lastSyncedAt,
      pending,
      error,
      audioPending,
      async sendLink(email) {
        if (!supabase) throw new Error('Cloud backup is not set up.');
        const { error: e } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: window.location.origin + window.location.pathname },
        });
        if (e) throw e;
      },
      async signOut() {
        await supabase?.auth.signOut();
        setUser(null);
        setLastSyncedAt(undefined);
      },
      restore() {
        if (user && pending) adopt(user.id, pending);
      },
      keepThisLaptop() {
        setPending(undefined);
        ready.current = true;
        setStatus('syncing');
        setKick((n) => n + 1);
      },
      syncNow() {
        lastPushed.current = '';
        setKick((n) => n + 1);
      },
    }),
    [status, user, lastSyncedAt, pending, error, audioPending, adopt],
  );

  return <CloudCtx.Provider value={value}>{children}</CloudCtx.Provider>;
}
