import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import type { ClientInquiry } from '../types';
import { MAX_PARAM_LENGTH, canPerformThrottledAction, sanitizePlainText } from '../utils/security';

interface InquiryModalProps {
  onClose: () => void;
  onVibe: (event: React.MouseEvent<HTMLButtonElement>) => void;
}

const STORAGE_KEY = 'bloomvibe3d_inquiries_v1';
const FORMSUBMIT_ACTION = 'https://formsubmit.co/girisaurabh0928@gmail.com';

const PACKAGE_OPTIONS = [
  '$39 International — Viral Website + AI Traffic Agent',
  '₹2,999 India — Viral Website + AI Traffic Agent',
] as const;

export function InquiryModal({ onClose, onVibe }: InquiryModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [contact, setContact] = useState('');
  const [packageTier, setPackageTier] = useState<string>(PACKAGE_OPTIONS[0]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<ClientInquiry | null>(null);
  const submitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (submitTimerRef.current !== null) {
        window.clearTimeout(submitTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    if (!canPerformThrottledAction('inquiry_submit', 1500)) {
      e.preventDefault();
      setError('Please wait a moment before sending again.');
      return;
    }

    const cleanName = sanitizePlainText(name, { maxLength: 80 });
    const cleanEmail = sanitizePlainText(email, { maxLength: 100 });
    const cleanContact = sanitizePlainText(contact, { maxLength: 80 });
    const cleanNotes = sanitizePlainText(notes, { maxLength: MAX_PARAM_LENGTH });

    if (!cleanName) {
      e.preventDefault();
      setError('Please enter your full name.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      e.preventDefault();
      setError('Please enter a valid email address.');
      return;
    }
    if (!cleanContact) {
      e.preventDefault();
      setError('Please enter your WhatsApp number or Telegram username.');
      return;
    }

    setError('');

    const record: ClientInquiry = {
      id: `INQ-${Date.now().toString(36).toUpperCase()}`,
      name: cleanName,
      email: cleanEmail,
      contact: cleanContact,
      packageTier,
      notes: cleanNotes,
      createdAt: new Date().toISOString(),
    };

    try {
      const existingRaw = localStorage.getItem(STORAGE_KEY);
      const existing: ClientInquiry[] = existingRaw ? JSON.parse(existingRaw) : [];
      localStorage.setItem(STORAGE_KEY, JSON.stringify([record, ...existing].slice(0, 20)));
    } catch {
      // Ignore storage quota issues
    }

    // Allow the native <form method="POST" target="_blank"> submission to dispatch cleanly first
    submitTimerRef.current = window.setTimeout(() => {
      setSubmitted(record);
    }, 60);
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-[#1C1917]/40 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inquiry-modal-title"
    >
      <div className="animate-modal-3d modal-safe-h flex w-full max-w-lg flex-col overflow-hidden rounded-[20px] border border-[#E7E5E4] bg-[#FFFFFF] shadow-xl">
        <div className="flex items-center justify-between gap-3 border-b border-[#E7E5E4] bg-[#FAF7F2] px-5 py-4">
          <div>
            <p className="text-xs font-medium text-[#BE123C]">Custom Site Setup · $39 / ₹2,999</p>
            <h2 id="inquiry-modal-title" className="font-editorial-italic text-2xl font-normal text-[#1C1917]">
              Request your own interactive app
            </h2>
          </div>

          <button
            type="button"
            onClick={(e) => {
              onVibe(e);
              onClose();
            }}
            aria-label="Close inquiry modal"
            className="btn-vibe flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[#57534E] hover:bg-[#F5F5F4] hover:text-[#1C1917]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {submitted && (
            <div data-testid="inquiry-confirmation" className="space-y-4 py-6 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-[#BE123C]" />
              <p className="font-editorial-italic text-2xl font-normal leading-snug text-[#1C1917] sm:text-3xl">
                Inquiry submitted — we will reply within 2 hours.
              </p>
              <p className="text-sm leading-relaxed text-[#57534E]">
                Thanks, {submitted.name}. Your reference is{' '}
                <span className="font-mono-code text-[#1C1917]">{submitted.id}</span> for{' '}
                <span className="text-[#1C1917]">{submitted.packageTier}</span>.
              </p>
              <button
                type="button"
                onClick={(e) => {
                  onVibe(e);
                  onClose();
                }}
                className="btn-vibe min-h-[44px] rounded-full bg-[#1C1917] px-6 py-2 text-sm font-medium text-[#FFFFFF]"
              >
                Back to BloomVibe
              </button>
            </div>
          )}

          <form
            action={FORMSUBMIT_ACTION}
            method="POST"
            target="_blank"
            onSubmit={handleSubmit}
            className={submitted ? 'hidden' : 'space-y-4'}
            noValidate
          >
            <input type="hidden" name="_subject" value="New BloomVibe3D DFY Client Lead!" />
            <input type="hidden" name="_template" value="table" />
            <input type="hidden" name="_captcha" value="false" />

            <p className="text-sm leading-relaxed text-[#57534E]">
              Launch a custom mobile-first interactive web app paired with an automated content &amp; traffic setup.
            </p>

            <div>
              <label htmlFor="inq-name" className="mb-1 block text-xs font-medium text-[#57534E]">
                Full Name
              </label>
              <input
                id="inq-name"
                data-testid="inq-name-input"
                type="text"
                name="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jordan Taylor"
                className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder-[#A8A29E] outline-none focus:border-[#1C1917]/40"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="inq-email" className="mb-1 block text-xs font-medium text-[#57534E]">
                  Email Address
                </label>
                <input
                  id="inq-email"
                  data-testid="inq-email-input"
                  type="email"
                  name="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder-[#A8A29E] outline-none focus:border-[#1C1917]/40"
                />
              </div>

              <div>
                <label htmlFor="inq-contact" className="mb-1 block text-xs font-medium text-[#57534E]">
                  WhatsApp / Telegram Username
                </label>
                <input
                  id="inq-contact"
                  data-testid="inq-contact-input"
                  type="text"
                  name="contact"
                  required
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="+44 7700 900123 or @username"
                  className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder-[#A8A29E] outline-none focus:border-[#1C1917]/40"
                />
              </div>
            </div>

            <div>
              <label htmlFor="inq-package" className="mb-1 block text-xs font-medium text-[#57534E]">
                Preferred Package ($39 International / ₹2,999 India)
              </label>
              <select
                id="inq-package"
                data-testid="inq-package-select"
                name="package"
                value={packageTier}
                onChange={(e) => setPackageTier(e.target.value)}
                className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] outline-none focus:border-[#1C1917]/40"
              >
                {PACKAGE_OPTIONS.map((pkg) => (
                  <option key={pkg} value={pkg}>
                    {pkg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="inq-notes" className="mb-1 block text-xs font-medium text-[#57534E]">
                Project Notes (Optional)
              </label>
              <textarea
                id="inq-notes"
                data-testid="inq-notes-input"
                name="message"
                rows={3}
                maxLength={MAX_PARAM_LENGTH}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Share your niche, custom domain idea, or preferred package notes..."
                className="w-full resize-none rounded-xl border border-[#E7E5E4] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder-[#A8A29E] outline-none focus:border-[#1C1917]/40"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-[#BE123C]/25 bg-[#FFF1F2] px-3 py-2 text-xs text-[#BE123C]">
                {error}
              </p>
            )}

            <button
              type="submit"
              data-testid="inq-submit-btn"
              className="btn-vibe flex min-h-[46px] w-full items-center justify-center rounded-full bg-[#1C1917] px-4 py-3 text-sm font-medium text-[#FFFFFF] hover:bg-[#292524]"
            >
              Send Inquiry ($39 / ₹2,999 Setup)
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
