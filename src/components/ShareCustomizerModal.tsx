import { useMemo, useState } from 'react';
import { Check, Copy, Eye, Share2, Sparkles, X } from 'lucide-react';
import type { BloomTemplate, SharePayload } from '../types';
import { formatTemplateNumber } from '../data/templates';
import { INSPIRE_LOVE_NOTES } from '../data/loveNotes';
import {
  buildRichShareHtml,
  buildShareMessage,
  buildShortShareUrl,
  SHARE_LINK_TEXT,
  SHARE_MESSAGE_HEADER,
} from '../utils/shareLink';
import { LuxuryGiftBox } from './LuxuryGiftBox';
import { ShareModalNativeBannerAd } from './AdsterraUnits';
import { trackEvent } from '../utils/analytics';

export interface PreviewGiftCustom {
  question?: string;
  yesLabel?: string;
  noLabel?: string;
}

interface ShareCustomizerModalProps {
  template: BloomTemplate;
  isOpen?: boolean;
  onClose: () => void;
  onPreviewGift: (payload: SharePayload, custom?: PreviewGiftCustom) => void;
  onVibe: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onStepChange?: (step: number) => void;
}

export function ShareCustomizerModal({
  template,
  isOpen = true,
  onClose,
  onPreviewGift,
  onVibe,
  onStepChange,
}: ShareCustomizerModalProps) {
  const [question, setQuestion] = useState('');
  const [yesLabel, setYesLabel] = useState('');
  const [noLabel, setNoLabel] = useState('');
  const [toName, setToName] = useState('');
  const [message, setMessage] = useState(template.defaultMessage);
  const [fromName, setFromName] = useState('');
  const [noteCursor, setNoteCursor] = useState(0);
  const [copied, setCopied] = useState(false);

  const shareUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://bloomvibe3d.app';
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
    return buildShortShareUrl(origin, template.id, pathname, {
      toName,
      message,
      defaultMessage: template.defaultMessage,
      fromName,
      question,
      yesLabel,
      noLabel,
    });
  }, [template.id, template.defaultMessage, toName, message, fromName, question, yesLabel, noLabel]);

  const shareMessage = useMemo(() => buildShareMessage(shareUrl), [shareUrl]);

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
    const htmlPayload = buildRichShareHtml(shareUrl);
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

  const handleCopyLink = async (e: React.MouseEvent<HTMLButtonElement>) => {
    trackEvent('bouquet_shared', {
      template_id: template.id,
      template_name: template.name,
      method: 'copy',
    });
    await copySharePayload(e);
  };

  const handleNativeShare = async (e: React.MouseEvent<HTMLButtonElement>) => {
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
          text: SHARE_MESSAGE_HEADER,
          url: shareUrl,
        });
      } catch {
        // User cancelled share sheet; exact message is already copied
      }
    }
  };

  const handlePreview = (e: React.MouseEvent<HTMLButtonElement>) => {
    onVibe(e);
    onStepChange?.(4);
    onPreviewGift(
      {
        templateId: template.id,
        toName: toName.trim() || 'My Love',
        message: message.trim() || template.defaultMessage,
        fromName: fromName.trim() || 'Yours Always',
      },
      {
        question: question.trim() || undefined,
        yesLabel: yesLabel.trim() || undefined,
        noLabel: noLabel.trim() || undefined,
      },
    );
  };

  const hasCustomQuestion = Boolean(question.trim());

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#07040a]/84 p-3 backdrop-blur-md sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      data-testid="share-customizer-modal"
    >
      <div className="animate-modal-3d modal-safe-h flex w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/12 bg-[#140d18] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5 sm:px-6">
          <div className="min-w-0">
            <p className="font-mono-code text-[11px] text-[#f5d6ba]">
              #{formatTemplateNumber(template.id)} · Luxury Velvet Gift Box Card
            </p>
            <h2
              id="share-modal-title"
              className="font-display truncate text-lg font-semibold text-[#faf3f5] sm:text-xl"
            >
              Share {template.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={(e) => {
              onVibe(e);
              onClose();
            }}
            aria-label="Close customizer"
            className="btn-vibe flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-[#e5dce1] hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body — Instant Zero-Lag Sender Flow */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
            {/* Left / Top Column: Luxury Velvet & Rose-Gold Gift Box Share Card */}
            <div className="order-1 space-y-3.5 lg:order-2">
              <div
                data-testid="luxury-gift-share-card"
                className="overflow-hidden rounded-2xl border border-[#f5d6ba]/35 bg-gradient-to-br from-[#231229] via-[#170c1c] to-[#110815] shadow-2xl"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12">
                  {/* Left: Luxury Velvet & Rose-Gold Gift Box with Centered "OPEN 🎁" Badge */}
                  <div className="flex flex-col items-center justify-center border-b border-[#f5d6ba]/15 bg-[#120815]/80 p-4 text-center sm:col-span-5 sm:border-b-0 sm:border-r">
                    <LuxuryGiftBox
                      primaryColor={template.palette.primary}
                      secondaryColor={template.palette.secondary}
                      accentColor={template.palette.accent}
                      mode="preview"
                    />
                    <a
                      href={shareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="share-clickable-link"
                      className="mt-1 inline-block text-xs font-semibold leading-snug text-[#ff9bb5] underline decoration-[#f45b84]/70 underline-offset-4 transition hover:text-white"
                    >
                      {SHARE_LINK_TEXT}
                    </a>
                  </div>

                  {/* Right: Gift Summary + Copyable Link */}
                  <div className="flex flex-col justify-between gap-3 p-4 sm:col-span-7">
                    <div className="space-y-1.5">
                      <p className="font-mono-code text-[10px] font-medium uppercase tracking-wider text-[#f5d6ba]">
                        BloomVibe3D · #{formatTemplateNumber(template.id)}
                      </p>
                      <p className="font-display text-base font-semibold leading-snug text-[#faf3f5]">
                        {template.name}
                      </p>
                      <p className="text-[11px] text-[#cbbcc3]">
                        For <span className="font-medium text-[#ffd8e2]">{toName.trim() || 'My Love'}</span>
                        {' · '}From <span className="font-medium text-[#f5d6ba]">{fromName.trim() || 'Yours Always'}</span>
                      </p>
                      {hasCustomQuestion && (
                        <p className="rounded-lg border border-[#f45b84]/25 bg-[#f45b84]/10 px-2 py-1 text-[11px] font-medium text-[#ffd8e2]">
                          &ldquo;{question.trim()}&rdquo;
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] text-[#cbbcc3]">
                        Ready for WhatsApp, Instagram DMs &amp; texts:
                      </p>
                      <div
                        data-testid="share-url-preview"
                        className="truncate rounded-lg border border-white/10 bg-[#0b070e] px-2.5 py-1.5 font-mono-code text-[11px] text-[#e5d9e0]"
                      >
                        {shareUrl}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-white/10 bg-[#140d18]/90 p-3">
                  <button
                    type="button"
                    data-testid="copy-rich-link-btn"
                    onClick={handleCopyLink}
                    className="btn-vibe btn-rose-glow flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-white"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copied!' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="btn-vibe btn-code-glow flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-[#f5d6ba]"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Share</span>
                  </button>
                  <a
                    href={whatsappShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="share-whatsapp-btn"
                    onClick={() =>
                      trackEvent('bouquet_shared', {
                        template_id: template.id,
                        template_name: template.name,
                        method: 'whatsapp',
                      })
                    }
                    className="btn-vibe flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-[#25d366]/35 bg-[#25d366]/14 px-2.5 py-2 text-xs font-semibold text-[#9ff4be] hover:bg-[#25d366]/24"
                  >
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>

              <p className="text-center text-xs leading-relaxed text-[#cbbcc3]">
                When your partner opens this link, a glowing luxury gift box greets them and unboxes your live 3D bouquet!
              </p>

              <button
                type="button"
                data-testid="preview-receiver-reveal-btn"
                onClick={handlePreview}
                className="btn-vibe btn-code-glow flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-[#f5d6ba]"
              >
                <Eye className="h-4 w-4" />
                <span>Preview Receiver&apos;s Gift Box Reveal</span>
              </button>

              <ShareModalNativeBannerAd isOpen={isOpen} />
            </div>

            {/* Right / Left Form Column: Optional Custom Question & Note */}
            <div className="order-2 space-y-3.5 lg:order-1">
              <div className="rounded-2xl border border-white/10 bg-[#1a1120]/75 p-4 space-y-3">
                <div>
                  <label
                    htmlFor="share-question-input"
                    className="mb-1 block text-xs font-semibold text-[#ffd8e2]"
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
                    className="w-full rounded-xl border border-white/14 bg-[#120b17] px-3.5 py-2.5 text-sm text-white placeholder-[#8e7c86] outline-none transition focus:border-[#f45b84] focus:ring-2 focus:ring-[#f45b84]/25"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="share-yes-input"
                      className="mb-1 block text-[11px] font-medium text-[#cbbcc3]"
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
                      className="w-full rounded-xl border border-white/12 bg-[#120b17] px-3 py-2 text-xs text-white placeholder-[#8e7c86] outline-none transition focus:border-[#f45b84]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="share-no-input"
                      className="mb-1 block text-[11px] font-medium text-[#cbbcc3]"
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
                      className="w-full rounded-xl border border-white/12 bg-[#120b17] px-3 py-2 text-xs text-white placeholder-[#8e7c86] outline-none transition focus:border-[#f45b84]"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="to-name-input"
                    className="mb-1 block text-xs font-medium text-[#e9dce2]"
                  >
                    To: Partner&apos;s Name (Optional)
                  </label>
                  <input
                    id="to-name-input"
                    type="text"
                    maxLength={60}
                    value={toName}
                    onChange={(e) => setToName(e.target.value)}
                    placeholder="e.g. Sophie, Maya"
                    className="w-full rounded-xl border border-white/14 bg-[#1d1324] px-3.5 py-2.5 text-sm text-white placeholder-[#8e7c86] outline-none transition focus:border-[#f45b84] focus:ring-2 focus:ring-[#f45b84]/25"
                  />
                </div>

                <div>
                  <label
                    htmlFor="from-name-input"
                    className="mb-1 block text-xs font-medium text-[#e9dce2]"
                  >
                    From: Your Name (Optional)
                  </label>
                  <input
                    id="from-name-input"
                    type="text"
                    maxLength={60}
                    value={fromName}
                    onChange={(e) => setFromName(e.target.value)}
                    placeholder="e.g. Alex, Liam"
                    className="w-full rounded-xl border border-white/14 bg-[#1d1324] px-3.5 py-2.5 text-sm text-white placeholder-[#8e7c86] outline-none transition focus:border-[#f45b84] focus:ring-2 focus:ring-[#f45b84]/25"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label
                    htmlFor="love-message-input"
                    className="text-xs font-medium text-[#e9dce2]"
                  >
                    Love Message (Optional)
                  </label>
                  <button
                    type="button"
                    onClick={handleInspire}
                    className="btn-vibe flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#f5d6ba]/30 bg-[#f5d6ba]/10 px-2.5 py-1 text-xs font-medium text-[#f5d6ba] hover:bg-[#f5d6ba]/20 whitespace-nowrap"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>✨ Inspire Me</span>
                  </button>
                </div>
                <textarea
                  id="love-message-input"
                  rows={3}
                  maxLength={420}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write something warm and unforgettable..."
                  className="w-full resize-none rounded-xl border border-white/14 bg-[#1d1324] px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder-[#8e7c86] outline-none transition focus:border-[#f45b84] focus:ring-2 focus:ring-[#f45b84]/25"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
