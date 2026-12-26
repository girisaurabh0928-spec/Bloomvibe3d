import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import type { ClientInquiry } from '../types';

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
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanContact = contact.trim();
    const cleanNotes = notes.trim();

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
      className="fixed inset-0 z-[75] flex items-center justify-center bg-[#07040a]/84 p-3 backdrop-blur-md sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inquiry-modal-title"
    >
      <div className="animate-modal-3d modal-safe-h flex w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/12 bg-[#140d18] shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div>
            <p className="text-xs font-medium text-[#f5d6ba]">Global DFY Setup · $39 / ₹2,999</p>
            <h2 id="inquiry-modal-title" className="font-display text-lg font-semibold text-white sm:text-xl">
              🚀 Want Your Own Viral Website &amp; AI Traffic Agent Setup?
            </h2>
          </div>

          <button
            type="button"
            onClick={(e) => {
              onVibe(e);
              onClose();
            }}
            aria-label="Close inquiry modal"
            className="btn-vibe flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-[#e5dce1] hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {submitted && (
            <div data-testid="inquiry-confirmation" className="space-y-4 py-6 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-[#f45b84]" />
              <p className="font-display text-xl font-semibold leading-snug text-white sm:text-2xl">
                ✅ Inquiry Submitted! Complete the quick verification if prompted, and we will reply within 2 hours.
              </p>
              <p className="text-sm leading-relaxed text-[#d4c3cb]">
                Thanks, {submitted.name}. Your reference is{' '}
                <span className="font-mono-code text-[#f5d6ba]">{submitted.id}</span> for{' '}
                <span className="text-white">{submitted.packageTier}</span>.
              </p>
              <button
                type="button"
                onClick={(e) => {
                  onVibe(e);
                  onClose();
                }}
                className="btn-vibe btn-rose-glow min-h-[46px] rounded-xl px-6 py-2.5 text-sm font-semibold text-white"
              >
                Back to BloomVibe3D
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

            <p className="text-sm leading-relaxed text-[#d4c3cb]">
              Launch a custom mobile-first viral interactive web app paired with an automated AI content &amp; traffic agent setup.
            </p>

            <div>
              <label htmlFor="inq-name" className="mb-1 block text-xs font-medium text-[#e9dce2]">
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
                className="w-full rounded-xl border border-white/14 bg-[#1d1324] px-3.5 py-2.5 text-sm text-white placeholder-[#8e7c86] outline-none focus:border-[#f45b84]"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="inq-email" className="mb-1 block text-xs font-medium text-[#e9dce2]">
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
                  className="w-full rounded-xl border border-white/14 bg-[#1d1324] px-3.5 py-2.5 text-sm text-white placeholder-[#8e7c86] outline-none focus:border-[#f45b84]"
                />
              </div>

              <div>
                <label htmlFor="inq-contact" className="mb-1 block text-xs font-medium text-[#e9dce2]">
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
                  className="w-full rounded-xl border border-white/14 bg-[#1d1324] px-3.5 py-2.5 text-sm text-white placeholder-[#8e7c86] outline-none focus:border-[#f45b84]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="inq-package" className="mb-1 block text-xs font-medium text-[#e9dce2]">
                Preferred Package ($39 International / ₹2,999 India)
              </label>
              <select
                id="inq-package"
                data-testid="inq-package-select"
                name="package"
                value={packageTier}
                onChange={(e) => setPackageTier(e.target.value)}
                className="w-full rounded-xl border border-white/14 bg-[#1d1324] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#f45b84]"
              >
                {PACKAGE_OPTIONS.map((pkg) => (
                  <option key={pkg} value={pkg}>
                    {pkg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="inq-notes" className="mb-1 block text-xs font-medium text-[#e9dce2]">
                Project Notes (Optional)
              </label>
              <textarea
                id="inq-notes"
                data-testid="inq-notes-input"
                name="message"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Share your niche, custom domain idea, or preferred package notes..."
                className="w-full resize-none rounded-xl border border-white/14 bg-[#1d1324] px-3.5 py-2.5 text-sm text-white placeholder-[#8e7c86] outline-none focus:border-[#f45b84]"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-rose-400/35 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              data-testid="inq-submit-btn"
              className="btn-vibe btn-rose-glow flex min-h-[48px] w-full items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold text-white"
            >
              Send Inquiry ($39 / ₹2,999 Setup)
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
