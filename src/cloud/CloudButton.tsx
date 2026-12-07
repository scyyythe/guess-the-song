import { useEffect, useId, useState, type FormEvent } from 'react';
import { Icon } from '../components/Icon';
import type { GameState } from '../app/types';
import { useCloud, type CloudStatus } from './CloudContext';
import './CloudButton.css';

const LABEL: Record<CloudStatus, string> = {
  unavailable: 'Cloud off',
  'signed-out': 'Cloud backup',
  checking: 'Checking…',
  choose: 'Choose backup',
  syncing: 'Backing up…',
  synced: 'Backed up',
  offline: 'Offline',
  error: 'Backup failed',
};

const TONE: Record<CloudStatus, string> = {
  unavailable: 'idle',
  'signed-out': 'idle',
  checking: 'busy',
  choose: 'warn',
  syncing: 'busy',
  synced: 'ok',
  offline: 'warn',
  error: 'bad',
};

const when = (iso?: string) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';

/** Header button showing the cloud backup status; opens the sign-in / backup dialog. */
export function CloudButton({ compact = false }: { compact?: boolean }) {
  const cloud = useCloud();
  const [open, setOpen] = useState(false);
  const label = cloud.audioPending > 0 ? `Copying ${cloud.audioPending} song${cloud.audioPending === 1 ? '' : 's'}…` : LABEL[cloud.status];

  return (
    <>
      <button
        type="button"
        className={`cloud-btn cloud-btn--${TONE[cloud.status]}${compact ? ' cloud-btn--compact' : ''}`}
        onClick={() => setOpen(true)}
        aria-label={`Cloud backup: ${label}`}
      >
        <Icon name="cloud" size={20} />
        <span className="cloud-dot" aria-hidden="true" />
        {label}
      </button>
      {open && <CloudDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function summary(s: GameState) {
  const audio = s.songs.filter((x) => x.audio).length;
  const lyrics = s.songs.filter((x) => x.lyrics.length).length;
  return `${s.players.length} player${s.players.length === 1 ? '' : 's'} · ${s.playedSongIds.length} of ${s.songs.length} played · ${audio} audio · ${lyrics} lyrics`;
}

function CloudDialog({ onClose }: { onClose: () => void }) {
  const cloud = useCloud();
  const emailId = useId();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string>();
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState<string>();

  // Esc closes the dialog wherever focus is (the dialog also stops the game's own shortcuts).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setFormError('Enter a valid email address.');
      return;
    }
    setSending(true);
    setFormError(undefined);
    try {
      await cloud.sendLink(email);
      setSentTo(email.trim());
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not send the link.');
    } finally {
      setSending(false);
    }
  }

  let body;
  if (cloud.status === 'unavailable') {
    body = <p className="cloud-desc">This copy of the game was built without cloud settings, so everything stays on this laptop.</p>;
  } else if (cloud.status === 'signed-out') {
    body = sentTo ? (
      <p className="cloud-desc" role="status">
        Check the inbox for <strong>{sentTo}</strong> and open the sign-in link <strong>on this laptop</strong>. The game reloads signed in.
      </p>
    ) : (
      <form className="cloud-form" onSubmit={send} noValidate>
        <p className="cloud-desc">
          Sign in to back up players, scores, song settings, lyrics and audio. The game keeps working offline; it copies changes whenever there's internet.
        </p>
        <label htmlFor={emailId} className="cloud-label">
          Host email
        </label>
        <div className="cloud-row">
          <input
            id={emailId}
            className="cloud-input"
            type="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-describedby={formError ? `${emailId}-err` : undefined}
          />
          <button type="submit" className="cta cta--blue cloud-send" disabled={sending}>
            {sending ? 'Sending…' : 'Email me a sign-in link'}
          </button>
        </div>
        {formError && (
          <p id={`${emailId}-err`} className="cloud-error" role="alert">
            {formError}
          </p>
        )}
      </form>
    );
  } else if (cloud.status === 'checking') {
    body = <p className="cloud-desc" role="status">Looking for your cloud backup…</p>;
  } else if (cloud.status === 'choose' && cloud.pending) {
    body = (
      <>
        <p className="cloud-desc">Your cloud backup is different from the game on this laptop. Which one do you want to keep?</p>
        <div className="cloud-choices">
          <button type="button" className="cloud-choice" onClick={cloud.restore}>
            <strong>Use the cloud backup</strong>
            <span>Saved {when(cloud.pending.updatedAt)}</span>
            <span>{summary(cloud.pending.state)}</span>
          </button>
          <button type="button" className="cloud-choice" onClick={cloud.keepThisLaptop}>
            <strong>Keep this laptop's game</strong>
            <span>Replaces the cloud backup</span>
          </button>
        </div>
      </>
    );
  } else {
    body = (
      <>
        <dl className="cloud-facts">
          <dt>Signed in as</dt>
          <dd>{cloud.email ?? '—'}</dd>
          <dt>Last backup</dt>
          <dd>{when(cloud.lastSyncedAt)}</dd>
          <dt>Status</dt>
          <dd role="status">
            {cloud.status === 'offline'
              ? 'No internet. Changes are saved on this laptop and backed up when you reconnect.'
              : cloud.audioPending > 0
                ? `Copying ${cloud.audioPending} song file${cloud.audioPending === 1 ? '' : 's'}…`
                : LABEL[cloud.status]}
          </dd>
        </dl>
        {cloud.error && (
          <p className="cloud-error" role="alert">
            {cloud.error}
          </p>
        )}
        <div className="cloud-actions">
          <button type="button" className="ghost" onClick={() => void cloud.signOut()}>
            Sign out
          </button>
          <button type="button" className="cta cta--blue cloud-send" onClick={cloud.syncNow} disabled={cloud.status === 'offline'}>
            Back up now
          </button>
        </div>
      </>
    );
  }

  return (
    <div className="cloud-backdrop" data-blocks-shortcuts>
      <div className="cloud-dialog" role="dialog" aria-modal="true" aria-labelledby="cloud-title">
        <div className="cloud-head">
          <h2 id="cloud-title" className="cloud-title">
            Cloud backup
          </h2>
          <button type="button" className="ghost cloud-close" onClick={onClose} autoFocus={cloud.status !== 'signed-out'}>
            <Icon name="close" size={18} />
            Close
          </button>
        </div>
        {body}
      </div>
    </div>
  );
}
