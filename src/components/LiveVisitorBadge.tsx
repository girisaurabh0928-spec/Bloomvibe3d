import { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';
import { formatVisitorDisplayCounts } from '../utils/visitorDisplay';

const OPENS_STORAGE_KEY = 'bv3d_bouquet_opens_v1';
const CHANNEL_NAME = 'bv3d-live-presence';

/**
 * Subtle luxury glassmorphic badge displaying tracked bouquet opens persisted
 * locally plus live active tab count via BroadcastChannel when supported.
 */
export function LiveVisitorBadge({ opensBump = 0 }: { opensBump?: number }) {
  const [opens, setOpens] = useState<number>(() => {
    if (typeof window === 'undefined') return 1;
    try {
      const saved = parseInt(window.localStorage.getItem(OPENS_STORAGE_KEY) || '0', 10);
      const next = (Number.isFinite(saved) && saved > 0 ? saved : 0) + 1;
      window.localStorage.setItem(OPENS_STORAGE_KEY, String(next));
      return next;
    } catch {
      return 1;
    }
  });
  const [activeTabs, setActiveTabs] = useState(1);

  useEffect(() => {
    if (opensBump <= 0) return;
    setOpens((prev) => {
      const next = prev + 1;
      try {
        window.localStorage.setItem(OPENS_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage restrictions in private browsing
      }
      return next;
    });
  }, [opensBump]);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;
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
  }, []);

  const { label } = formatVisitorDisplayCounts(activeTabs, opens);

  return (
    <div
      data-testid="live-visitor-badge"
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#e6c786]/25 bg-[#150e19]/80 px-2.5 py-1 text-[11px] font-medium text-[#f5e7d2] shadow-lg backdrop-blur-md"
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full bg-[#34d399] shadow-[0_0_8px_rgba(52,211,153,0.9)]"
      />
      <Eye className="h-3 w-3 text-[#e6c786]" aria-hidden="true" />
      <span className="font-mono-code tabular-nums">{label}</span>
    </div>
  );
}
