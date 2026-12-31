import { useMemo, useRef, useState } from 'react';
import { Check, Copy, Eye, Share2, Sparkles, X } from 'lucide-react';
import type { BloomTemplate, SharePayload } from '../types';
import { INSPIRE_LOVE_NOTES } from '../data/loveNotes';
import {
  buildRichShareHtml,
  buildShareHeader,
  buildShareMessage,
  buildShortShareUrl,
  SHARE_LINK_TEXT,
} from '../utils/shareLink';
import { LuxuryGiftBox } from './LuxuryGiftBox';
import { ShareModalNativeBannerAd } from './AdsterraUnits';
import { trackEvent } from '../utils/analytics';
import {
  MAX_PARAM_LENGTH,
  canPerformThrottledAction,
  filterUnsafeShareContent,
  sanitizeShareText,
} from '../utils/security';
import { MAX_RECIPIENT_NAME_LENGTH, sanitizeRecipientName } from '../data/seasonalHub';

export interface PreviewGiftCustom {
  question?: string;
  yesLabel?: string;
  noLabel?: string;
}

interface ShareCustomizerModalProps {
  template: BloomTemplate;
  initialToName?: string;
  initialMessage?: string;
  routePath?: string;
  isOpen?: boolean;
  onClose: () => void;
  onPreviewGift: (payload: SharePayload, custom?: PreviewGiftCustom) => void;
  onVibe: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onStepChange?: (step: number) => void;
}

export function ShareCustomizerModal({
  template,
  initialToName = '',
  initialMessage,
  routePath,
  isOpen = true,
  onClose,
  onPreviewGift,
  onVibe,
  onStepChange,
}: ShareCustomizerModalProps) {
  const [question, setQuestion] = useState('');
  const [yesLabel, setYesLabel] = useState('');
  const [noLabel, setNoLabel] = useState('');
  const [toName, setToName] = useState(() => sanitizeRecipientName(initialToName));
  const [message, setMessage] = useState(initialMessage || template.defaultMessage);
  const [fromName, setFromName] = useState('');
  const [noteCursor, setNoteCursor] = useState(0);
  const [copied, setCopied] = useState(false);

  const shareUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://bloomvibe3d.app';
    const pathname =
      routePath || (typeof window !== 'undefined' ? window.location.pathname : '/');
    return buildShortShareUrl(origin, template.id, pathname, {
      toName,
      message,
      defaultMessage: template.defaultMessage,
      fromName,
      question,
      yesLabel,
      noLabel,
    });
  }, [template.id, template.defaultMessage, toName, message, fromName, question, yesLabel, noLabel, routePath]);

  const shareHeader = useMemo(() => buildShareHeader(toName), [toName]);
  const shareMessage = useMemo(() => buildShareMessage(shareUrl, toName), [shareUrl, toName]);

  const whatsappShareUrl = useMemo(
    () => `https://wa.me/?text=${encodeURIComponent(shareMessage)}`,
    [shareMessage],
  );

  const handleInspire = (e: React.MouseEvent<HTMLButtonElement>) => {
    onVibe(e);
    const nextIndex = (noteCursor + Math.floor(Math.random() * 5) + 1) % INSPIRE_LOVE_NOTES.length;
    setNoteCursor(nextIndex);
    setMessage(INSPIRE_LOVE_NOTES[nextIndex]);
    onStepChange?.(3);
  };

  const copySharePayload = async (e: React.MouseEvent<HTMLButtonElement>) => {
    onVibe(e);
    onStepChange?.(5);
    const htmlPayload = buildRichShareHtml(shareUrl, toName);
    const plainPayload = shareMessage;
    let copiedRich = false;

    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': new Blob([htmlPayload], { type: 'text/html' }),
            'text/plain': new Blob([plainPayload], { type: 'text/plain' }),
          }),
        ]);
        copiedRich = true;
      }
    } catch {
      copiedRich = false;
    }

    if (!copiedRich) {
      try {
        await navigator.clipboard.writeText(plainPayload);
      } catch {
        const textarea = document.createElement('textarea');
        textarea.value = plainPayload;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const safeToDisplay = sanitizeShareText(toName, 60) || 'My Love';
  const safeFromDisplay = sanitizeShareText(fromName, 60) || 'Yours Always';
  const safeQuestionDisplay = sanitizeShareText(question, MAX_PARAM_LENGTH);
  const safeMessageDisplay =
    sanitizeShareText(message, MAX_PARAM_LENGTH) || template.defaultMessage;
  const securityNotice = useMemo(() => {
    const combined = `${toName} ${fromName} ${question} ${yesLabel} ${noLabel} ${message}`;
    const res = filterUnsafeShareContent(combined);
    if (res.blockedReasons.includes('xss')) return 'HTML tags and scripts are automatically stripped for safety.';
    if (res.blockedReasons.includes('link')) return 'External links are blocked inside shared messages.';
    if (res.blockedReasons.includes('phishing')) return 'Suspicious phishing phrases are blocked in share links.';
    if (res.blockedReasons.includes('profanity')) return 'Inappropriate language is automatically filtered.';
    return '';
  }, [toName, fromName, question, yesLabel, noLabel, message]);

  const handleCopyLink = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!canPerformThrottledAction('share_copy')) return;
    trackEvent('bouquet_shared', {
      template_id: template.id,
      template_name: template.name,
      method: 'copy',
    });
    await copySharePayload(e);
  };

  const handleNativeShare = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!canPerformThrottledAction('share_copy')) return;
    trackEvent('bouquet_shared', {
      template_id: template.id,
      template_name: template.name,
      method: 'share',
    });
    // Always copy the exact formatted message + ?gift=1 URL first so clipboard is ready immediately
    await copySharePayload(e);
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Tap to Open 🎁',
          text: shareHeader,
          url: shareUrl,
        });
      } catch {
        // User cancelled share sheet; exact message is already copied
      }
    }
  };

  const previewTriggeredRef = useRef(false);
  const triggerPreviewOpen = (e?: React.SyntheticEvent<HTMLElement>) => {
    if (previewTriggeredRef.current) return;
    previewTriggeredRef.current = true;
    window.setTimeout(() => {
      previewTriggeredRef.current = false;
    }, 350);
    if (e && e.type === 'click' && 'clientX' in e) {
      onVibe(e as React.MouseEvent<HTMLButtonElement>);
    }
    onStepChange?.(4);
    onPreviewGift(
      {
        templateId: template.id,
        toName: safeToDisplay,
        message: safeMessageDisplay,
        fromName: safeFromDisplay,
      },
      {
        question: safeQuestionDisplay || undefined,
        yesLabel: sanitizeShareText(yesLabel, 40) || undefined,
        noLabel: sanitizeShareText(noLabel, 40) || undefined,
      },
    );
  };

  const handlePreview = (e: React.MouseEvent<HTMLButtonElement>) => {
    triggerPreviewOpen(e);
  };

  const hasCustomQuestion = Boolean(safeQuestionDisplay);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1C1917]/40 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      data-testid="share-customizer-modal"
    >
      <div className="animate-modal-3d modal-safe-h flex w-full max-w-4xl flex-col overflow-hidden rounded-[22px] border border-[rgba(28,25,23,0.08)] bg-[#FFFFFF]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[rgba(28,25,23,0.08)] bg-[#FAF7F2] px-6 py-4 sm:px-7">
          <div className="min-w-0">
            <h2
              id="share-modal-title"
              className="font-editorial-italic truncate text-[26px] font-normal leading-tight tracking-[-0.02em] text-[#1C1917] sm:text-[30px]"
            >
              Personalize {template.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={(e) => {
              onVibe(e);
              onClose();
            }}
            aria-label="Close customizer"
            className="btn-vibe flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[#57534E] hover:bg-[#F5F5F4] hover:text-[#1C1917]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body — Instant Zero-Lag Sender Flow */}
        <div className="flex-1 overflow-y-auto bg-[#FFFFFF] p-5 sm:p-6">
          <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
            {/* Left / Top Column: Gift Preview Card */}
            <div className="order-1 space-y-3.5 lg:order-2">
              <div
                data-testid="luxury-gift-share-card"
                className="overflow-hidden rounded-[22px] border border-[rgba(28,25,23,0.08)] bg-[#FAF7F2]"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12">
                  {/* Left: Entire Gift Box card area + Unbox ✨ + caption is 100% clickable */}
                  <div
                    role="button"
                    tabIndex={0}
                    data-testid="share-gift-box-clickable-area"
                    aria-label="Preview and unbox your gift"
                    onClick={(e) => triggerPreviewOpen(e)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        triggerPreviewOpen(e);
                      }
                    }}
                    className="flex cursor-pointer touch-manipulation flex-col items-center justify-center border-b border-[rgba(28,25,23,0.08)] bg-[#F5F5F4] p-4 text-center transition-colors duration-200 hover:bg-[#EFECE9] sm:col-span-5 sm:border-b-0 sm:border-r"
                  >
                    <div className="pointer-events-none">
                      <LuxuryGiftBox
                        primaryColor={template.palette.primary}
                        secondaryColor={template.palette.secondary}
                        accentColor={template.palette.accent}
                        mode="preview"
                      />
                    </div>
                    <span
                      data-testid="share-clickable-link"
                      className="pointer-events-none mt-1 inline-block text-xs font-medium leading-snug text-[#1C1917] underline decoration-[#1C1917]/30 underline-offset-4"
                    >
                      {SHARE_LINK_TEXT}
                    </span>
                  </div>

                  {/* Right: Gift Summary + Copyable Link */}
                  <div className="flex flex-col justify-between gap-3 p-4 sm:col-span-7">
                    <div className="space-y-1.5">
                      <p className="font-editorial-italic text-xl font-normal leading-snug tracking-[-0.02em] text-[#1C1917]">
                        {template.name}
                      </p>
                      <p className="text-[12px] text-[#57534E]">
                        Curated for <span className="font-medium text-[#1C1917]">{safeToDisplay}</span>
                        {' · '}From <span className="font-medium text-[#1C1917]">{safeFromDisplay}</span>
                      </p>
                      {hasCustomQuestion && (
                        <p className="rounded-lg border border-[#E7E5E4] bg-[#FFFFFF] px-2 py-1 text-[11px] font-medium text-[#1C1917]">
                          &ldquo;{safeQuestionDisplay}&rdquo;
                        </p>
                      )}
                      {securityNotice && (
                        <p className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[10px] text-amber-800">
                          {securityNotice}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] text-[#78716C]">
                        Ready for WhatsApp, Instagram DMs &amp; texts:
                      </p>
                      <div
                        data-testid="share-url-preview"
                        className="truncate rounded-lg border border-[#E7E5E4] bg-[#FFFFFF] px-2.5 py-1.5 font-mono-code text-[11px] text-[#57534E]"
                      >
                        {shareUrl}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-[rgba(28,25,23,0.08)] bg-[#FFFFFF] p-3">
                  <button
                    type="button"
                    data-testid="copy-rich-link-btn"
                    onClick={handleCopyLink}
                    className="btn-vibe flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-[#1C1917] px-2.5 py-2 text-[13px] font-medium text-[#FAF7F2] transition-all duration-200 hover:bg-[#292524]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copied' : 'Send Link'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="btn-vibe flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[rgba(28,25,23,0.12)] bg-transparent px-2.5 py-2 text-[13px] font-medium text-[#1C1917] transition-all duration-200 hover:bg-[#F5F5F4]"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Share</span>
                  </button>
                  <a
                    href={whatsappShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="share-whatsapp-btn"
                    onClick={(e) => {
                      if (!canPerformThrottledAction('share_copy')) {
                        e.preventDefault();
                        return;
                      }
                      trackEvent('bouquet_shared', {
                        template_id: template.id,
                        template_name: template.name,
                        method: 'whatsapp',
                      });
                    }}
                    className="btn-vibe flex min-h-[40px] items-center justify-center gap-1 rounded-full border border-[#E7E5E4] bg-[#FFFFFF] px-2.5 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F5F5F4]"
                  >
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>

              <p className="text-center text-xs leading-relaxed text-[#57534E]">
                When your recipient opens this link, a sealed gift box greets them and reveals your living 3D moment.
              </p>

              <button
                type="button"
                data-testid="preview-receiver-reveal-btn"
                onClick={handlePreview}
                className="btn-vibe flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full border border-[#E7E5E4] bg-[#FAF7F2] px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#F5F5F4]"
              >
                <Eye className="h-4 w-4" />
                <span>Preview Receiver&apos;s Gift Box Reveal</span>
              </button>

              <ShareModalNativeBannerAd isOpen={isOpen} />
            </div>

            {/* Right / Left Form Column: Optional Custom Question & Note */}
            <div className="order-2 space-y-3.5 lg:order-1">
              <div className="space-y-3 rounded-[22px] border border-[rgba(28,25,23,0.08)] bg-[#FAF7F2] p-5">
                <div>
                  <label
                    htmlFor="share-question-input"
                    className="mb-1 block text-xs font-medium text-[#1C1917]"
                  >
                    Optional Custom Question (Uncatchable No Prank)
                  </label>
                  <input
                    id="share-question-input"
                    data-testid="share-question-input"
                    type="text"
                    maxLength={140}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder={template.kind === 'uncatchable' ? template.headline : 'e.g. Will you be my Valentine?'}
                    className="w-full rounded-xl border border-[#E7E5E4] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder-[#A8A29E] outline-none transition focus:border-[#1C1917]/40"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="share-yes-input"
                      className="mb-1 block text-[11px] font-medium text-[#57534E]"
                    >
                      Yes Button (Optional)
                    </label>
                    <input
                      id="share-yes-input"
                      type="text"
                      maxLength={40}
                      value={yesLabel}
                      onChange={(e) => setYesLabel(e.target.value)}
                      placeholder={template.yesLabel ?? 'Yes 💖'}
                      className="w-full rounded-xl border border-[#E7E5E4] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1C1917] placeholder-[#A8A29E] outline-none transition focus:border-[#1C1917]/40"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="share-no-input"
                      className="mb-1 block text-[11px] font-medium text-[#57534E]"
                    >
                      No Button (Optional)
                    </label>
                    <input
                      id="share-no-input"
                      type="text"
                      maxLength={40}
                      value={noLabel}
                      onChange={(e) => setNoLabel(e.target.value)}
                      placeholder={template.noLabel ?? 'No 😅'}
                      className="w-full rounded-xl border border-[#E7E5E4] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1C1917] placeholder-[#A8A29E] outline-none transition focus:border-[#1C1917]/40"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="to-name-input"
                    className="mb-1 block text-xs font-medium text-[#57534E]"
                  >
                    To: Partner&apos;s Name (Optional)
                  </label>
                  <input
                    id="to-name-input"
                    type="text"
                    maxLength={MAX_RECIPIENT_NAME_LENGTH}
                    value={toName}
                    onChange={(e) => setToName(e.target.value.slice(0, MAX_RECIPIENT_NAME_LENGTH))}
                    placeholder="e.g., Priya, Alex"
                    className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder-[#A8A29E] outline-none transition focus:border-[#1C1917]/40"
                  />
                </div>

                <div>
                  <label
                    htmlFor="from-name-input"
                    className="mb-1 block text-xs font-medium text-[#57534E]"
                  >
                    From: Your Name (Optional)
                  </label>
                  <input
                    id="from-name-input"
                    type="text"
                    maxLength={60}
                    value={fromName}
                    onChange={(e) => setFromName(e.target.value)}
                    placeholder="e.g., Alex, Liam"
                    className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder-[#A8A29E] outline-none transition focus:border-[#1C1917]/40"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label
                    htmlFor="love-message-input"
                    className="text-xs font-medium text-[#57534E]"
                  >
                    Love Message (Optional)
                  </label>
                  <button
                    type="button"
                    onClick={handleInspire}
                    className="btn-vibe flex min-h-[30px] items-center gap-1.5 rounded-full border border-[#E7E5E4] bg-[#FAF7F2] px-3 py-1 text-xs font-medium text-[#1C1917] hover:bg-[#F5F5F4] whitespace-nowrap"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#BE123C]" />
                    <span>Inspire Me</span>
                  </button>
                </div>
                <textarea
                  id="love-message-input"
                  rows={3}
                  maxLength={MAX_PARAM_LENGTH}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write something warm and unforgettable..."
                  className="w-full resize-none rounded-xl border border-[#E7E5E4] bg-[#FAF7F2] px-3.5 py-2.5 text-sm leading-relaxed text-[#1C1917] placeholder-[#A8A29E] outline-none transition focus:border-[#1C1917]/40"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
