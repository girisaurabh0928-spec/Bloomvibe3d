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
      "Just a quiet reminder that you don't have to carry the weight of the world alone. You mean more to me than words could ever hold—take a deep breath, I'm always in your corner.",
  },
  {
    id: 'apology',
    label: 'Apology / Mending',
    message:
      "I messed up, and I hate that things feel distant between us. You mean way too much to me—whenever you're ready, I'm here to listen with an open heart.",
  },
  {
    id: 'late-night',
    label: 'Late-Night Thought',
    message:
      "It's late, the room is quiet, and I couldn't stop thinking about you. I hope your mind feels softer tonight and you know how deeply you're loved.",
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
