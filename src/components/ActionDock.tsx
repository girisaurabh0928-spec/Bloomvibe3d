import { useCallback, useId, useMemo, useState } from 'react';
import { ArrowUpRight, Check, Copy } from 'lucide-react';
import { MAX_RECIPIENT_NAME_LENGTH, sanitizeRecipientName } from '../data/seasonalHub';
import { trackEvent } from '../utils/analytics';
import { canPerformThrottledAction } from '../utils/security';
import { TRANSLATIONS, type LocaleCode } from '../i18n/translations';
import { buildShareHeader, buildShareMessage } from '../utils/shareLink';

export interface ActionDockProps {
  recipientName: string;
  onRecipientNameChange: (raw: string) => void;
  shareUrl: string;
  shareTitle: string;
  shareText: string;
  analyticsId: string;
  analyticsName: string;
  locale?: LocaleCode;
  className?: string;
}

/**
 * Apple / Linear inspired single-row pill action dock:
 * inline recipient name input + subtle Copy icon button + crisp ivory Share Link ↗ pill
 * (uses native Web Share API so WhatsApp, Instagram DM, iMessage & Snapchat open natively).
 */
export function ActionDock({
  recipientName,
  onRecipientNameChange,
  shareUrl,
  shareTitle,
  shareText,
  analyticsId,
  analyticsName,
  locale = 'en',
  className = '',
}: ActionDockProps) {
  const [copied, setCopied] = useState(false);
  const inputId = useId();
  const dockCopy = TRANSLATIONS[locale].dock;

  const cleanRecipient = useMemo(() => sanitizeRecipientName(recipientName), [recipientName]);

  const shareHeader = useMemo(() => buildShareHeader(cleanRecipient), [cleanRecipient]);

  const fullCopyPayload = useMemo(
    () => buildShareMessage(shareUrl, cleanRecipient),
    [cleanRecipient, shareUrl],
  );

  const copyToClipboard = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(fullCopyPayload);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = fullCopyPayload;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }, [fullCopyPayload]);

  const handleCopyClick = async () => {
    if (!canPerformThrottledAction(`copy_${analyticsId}`)) return;
    trackEvent('bouquet_shared', {
      template_id: analyticsId,
      template_name: analyticsName,
      method: 'copy',
    });
    await copyToClipboard();
  };

  const handleNativeShare = async () => {
    if (!canPerformThrottledAction(`share_${analyticsId}`)) return;
    trackEvent('bouquet_shared', {
      template_id: analyticsId,
      template_name: analyticsName,
      method: 'share',
    });
    await copyToClipboard();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareHeader,
          url: shareUrl,
        });
      } catch {
        // User dismissed share sheet; link already copied
      }
    }
  };

  return (
    <div
      data-testid="clean-action-dock"
      className={`bv-surface mx-auto flex w-full max-w-xl items-center gap-1.5 rounded-full border p-1.5 ${className}`}
    >
      <label htmlFor={inputId} className="sr-only">
        Recipient&apos;s name
      </label>
      <input
        id={inputId}
        data-testid="bouquet-recipient-input"
        type="text"
        maxLength={MAX_RECIPIENT_NAME_LENGTH}
        value={recipientName}
        onChange={(e) => onRecipientNameChange(e.target.value)}
        placeholder={dockCopy.placeholder}
        className="bv-input min-h-[40px] min-w-0 flex-1 bg-transparent px-3.5 text-sm outline-none"
      />

      <button
        type="button"
        data-testid="dock-copy-btn"
        onClick={() => void handleCopyClick()}
        aria-label={copied ? dockCopy.copied : dockCopy.copyAria}
        title={copied ? dockCopy.copied : dockCopy.copyAria}
        className="btn-vibe bv-btn-outline flex h-10 w-10 shrink-0 items-center justify-center rounded-full border"
      >
        {copied ? <Check className="bv-text-accent h-4 w-4" /> : <Copy className="h-4 w-4" />}
      </button>

      <button
        type="button"
        data-testid="dock-share-btn"
        onClick={() => void handleNativeShare()}
        className="btn-vibe bv-btn-primary flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-4 text-[13px] font-medium tracking-[-0.01em]"
      >
        <span>{copied ? dockCopy.copied : dockCopy.share}</span>
        {!copied && <ArrowUpRight className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}
