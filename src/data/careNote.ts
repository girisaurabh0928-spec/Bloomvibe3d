import { sanitizeRecipientName } from './seasonalHub';
import { sanitizeCareNote } from '../utils/security';

export interface CareNotePreset {
  id: 'deep-care' | 'apology' | 'late-night';
  label: string;
  message: string;
}

export const CARE_NOTE_PRESETS: readonly CareNotePreset[] = [
  {
    id: 'deep-care',
    label: 'Deep Care',
    message:
      "just a quiet reminder that i'm always in your corner. take a deep breath—you're doing better than you think.",
  },
  {
    id: 'apology',
    label: 'Apology / Mending',
    message:
      "i messed up, and i hate that things feel distant between us. you mean way too much to me—let's talk whenever you're ready.",
  },
  {
    id: 'late-night',
    label: 'Late-Night Thought',
    message:
      "it's late and i was thinking about you. hope your heart feels light tonight.",
  },
];

export const DEFAULT_CARE_NOTE_MESSAGE = CARE_NOTE_PRESETS[0].message;

export function buildCareNoteShareUrl(
  origin: string,
  noteMessage: string,
  recipientName: string,
): string {
  const safeNote = sanitizeCareNote(noteMessage) || DEFAULT_CARE_NOTE_MESSAGE;
  const safeTo = sanitizeRecipientName(recipientName);
  const params = new URLSearchParams();
  if (safeTo) params.set('to', safeTo);
  params.set('note', safeNote);
  return `${origin}/sorry-3d-rose?${params.toString()}`;
}
