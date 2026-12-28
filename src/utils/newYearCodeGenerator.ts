import { buildNewYearShareMessage } from '../data/newYear2027';
import { escapeHtml, isSafeHttpUrl, sanitizeShareText } from './security';

export function generateNewYearEmbedHtml(shareUrl: string, message: string): string {
  const verifiedUrl = isSafeHttpUrl(shareUrl) ? shareUrl : 'https://bloomvibe3d.app/?theme=newyear2027';
  const safeUrl = escapeHtml(verifiedUrl);
  const safeMsg = escapeHtml(sanitizeShareText(message, 140));
  return `<!-- BloomVibe3D — Happy New Year 2027 3D Waterfront Show -->
<div style="max-width:920px;margin:0 auto;border-radius:20px;overflow:hidden;background:#04050a;border:1px solid rgba(255,212,102,0.28);box-shadow:0 24px 64px rgba(0,0,0,0.65);">
  <iframe
    src="${safeUrl}"
    title="Happy New Year 2027 — 3D Waterfront Fireworks"
    width="100%"
    height="540"
    style="display:block;border:0;background:#04050a;"
    allow="autoplay; fullscreen"
    loading="lazy"
  ></iframe>
  <div style="padding:14px 18px;text-align:center;color:#fff6dc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:14px;">
    ${safeMsg}
  </div>
</div>`;
}

export function generateNewYearShareCode(shareUrl: string, message: string): string {
  const verifiedUrl = isSafeHttpUrl(shareUrl) ? shareUrl : 'https://bloomvibe3d.app/?theme=newyear2027';
  const safeMsg = sanitizeShareText(message, 140);
  const formatted = buildNewYearShareMessage(verifiedUrl, safeMsg);
  return `// Shareable New Year 2027 Gift Box Link
const NEW_YEAR_2027_URL = "${verifiedUrl.replace(/"/g, '\\"')}";

// Ready-to-send WhatsApp / DM message
const SHARE_MESSAGE = \`
${formatted.replace(/`/g, '\\`')}
\`;`;
}
