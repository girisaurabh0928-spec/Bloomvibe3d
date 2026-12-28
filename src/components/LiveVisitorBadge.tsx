import { useEffect, useState } from 'react';
import { formatVisitorDisplayCounts } from '../utils/visitorDisplay';
import { isAutomatedBotClient } from '../utils/security';
import { TRANSLATIONS, type LocaleCode } from '../i18n/translations';

const OPENS_STORAGE_KEY = 'bv3d_bouquet_opens_v1';
const CHANNEL_NAME = 'bv3d-live-presence';

/**
 * Subtle luxury glassmorphic badge displaying tracked bouquet opens persisted
 * locally plus live active tab count via BroadcastChannel when supported.
 */
export function LiveVisitorBadge({
  opensBump = 0,
  locale = 'en',
}: {
  opensBump?: number;
  locale?: LocaleCode;
}) {
  const isBot = isAutomatedBotClient();
  const [opens, setOpens] = useState<number>(() => {
    if (typeof window === 'undefined') return 1;
    try {
      const saved = parseInt(window.localStorage.getItem(OPENS_STORAGE_KEY) || '0', 10);
      const safeSaved = Number.isFinite(saved) && saved > 0 ? saved : 1;
      if (isBot) return safeSaved;
      const next = (Number.isFinite(saved) && saved > 0 ? saved : 0) + 1;
      window.localStorage.setItem(OPENS_STORAGE_KEY, String(next));
      return next;
    } catch {
      return 1;
    }
  });
  const [activeTabs, setActiveTabs] = useState(1);

  useEffect(() => {
    if (opensBump <= 0 || isBot) return;
    setOpens((prev) => {
      const next = prev + 1;
      try {
        window.localStorage.setItem(OPENS_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage restrictions in private browsing
      }
      return next;
    });
  }, [opensBump, isBot]);

  useEffect(() => {
    if (isBot || typeof BroadcastChannel === 'undefined') return undefined;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const peers = new Set<string>();
    const channel = new BroadcastChannel(CHANNEL_NAME);

    const syncCount = () => {
      setActiveTabs(1 + peers.size);
    };

    channel.onmessage = (event: MessageEvent<{ type?: string; id?: string }>) => {
      const msg = event.data;
      if (!msg?.id || msg.id === id) return;
      if (msg.type === 'hello') {
        peers.add(msg.id);
        channel.postMessage({ type: 'ack', id });
        syncCount();
      } else if (msg.type === 'ack') {
        peers.add(msg.id);
        syncCount();
      } else if (msg.type === 'bye') {
        peers.delete(msg.id);
        syncCount();
      }
    };

    channel.postMessage({ type: 'hello', id });

    const onUnload = () => {
      channel.postMessage({ type: 'bye', id });
    };
    window.addEventListener('beforeunload', onUnload);

    return () => {
      window.removeEventListener('beforeunload', onUnload);
      channel.postMessage({ type: 'bye', id });
      channel.close();
    };
  }, [isBot]);

  const { displayedLive, displayedOpens, label } = formatVisitorDisplayCounts(activeTabs, opens);
  const badgeCopy = TRANSLATIONS[locale].badge;

  return (
    <div
      data-testid="live-visitor-badge"
      data-displayed-opens={displayedOpens}
      aria-label={label}
      title={label}
      className="bv-surface bv-ink-secondary inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap"
    >
      <span
        aria-hidden="true"
        className="bv-dot-accent h-1.5 w-1.5 rounded-full"
      />
      <span className="font-mono-code bv-ink tabular-nums">
        {displayedLive} {badgeCopy.live}
      </span>
      <span aria-hidden="true" className="bv-ink-muted hidden sm:inline">·</span>
      <span className="font-mono-code bv-ink-secondary hidden tabular-nums sm:inline">
        {displayedOpens} {badgeCopy.opens}
      </span>
    </div>
  );
}
