import { useMemo, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { BloomTemplate } from '../types';
import { formatTemplateNumber } from '../data/templates';
import { generateHtmlCode, generatePythonCode } from '../utils/codeGenerator';
import { CodeModalMediumRectAd } from './AdsterraUnits';

interface CodeModalProps {
  template: BloomTemplate;
  onClose: (event?: React.MouseEvent<HTMLButtonElement>) => void;
  onVibe: (event: React.MouseEvent<HTMLButtonElement>) => void;
  headerLabel?: string;
  modalTitle?: string;
  tabLabels?: [string, string];
  customSnippets?: [string, string];
}

/**
 * Lightweight, safe syntax highlighter rendering React spans (no dangerouslySetInnerHTML).
 */
function renderHighlightedLine(line: string, lang: 'html' | 'python', lineIdx: number) {
  const trimmed = line.trim();
  if ((lang === 'python' && trimmed.startsWith('#')) || trimmed.startsWith('//')) {
    return <span className="text-[#7e8a9c] italic">{line}</span>;
  }

  const tokens = line.split(/("[^"]*"|'[^']*'|\b(?:const|let|var|function|return|def|import|for|if|else|in|min|max|True|False|document|window|requestAnimationFrame|async|await)\b|<\/?[a-zA-Z0-9-]+>?)/g);

  return (
    <>
      {tokens.map((tok, i) => {
        if (!tok) return null;
        if ((tok.startsWith('"') && tok.endsWith('"')) || (tok.startsWith("'") && tok.endsWith("'"))) {
          return (
            <span key={`${lineIdx}-${i}`} className="text-[#f5c88c]">
              {tok}
            </span>
          );
        }
        if (tok.startsWith('<')) {
          return (
            <span key={`${lineIdx}-${i}`} className="text-[#ff85a8]">
              {tok}
            </span>
          );
        }
        if (/^(const|let|var|function|return|def|import|for|if|else|in|min|max|True|False|document|window|requestAnimationFrame|async|await)$/.test(tok)) {
          return (
            <span key={`${lineIdx}-${i}`} className="text-[#9ecbff]">
              {tok}
            </span>
          );
        }
        return <span key={`${lineIdx}-${i}`}>{tok}</span>;
      })}
    </>
  );
}

export function CodeModal({
  template,
  onClose,
  onVibe,
  headerLabel,
  modalTitle,
  tabLabels,
  customSnippets,
}: CodeModalProps) {
  const [tab, setTab] = useState<'html' | 'python'>('html');
  const [copied, setCopied] = useState(false);

  const code = useMemo(() => {
    if (customSnippets) {
      return tab === 'html' ? customSnippets[0] : customSnippets[1];
    }
    return tab === 'html' ? generateHtmlCode(template) : generatePythonCode(template);
  }, [template, tab, customSnippets]);

  const lines = useMemo(() => code.split('\n'), [code]);

  const handleCopy = async (e: React.MouseEvent<HTMLButtonElement>) => {
    onVibe(e);
    let copiedOk = false;
    try {
      await Promise.race([
        navigator.clipboard.writeText(code).then(() => {
          copiedOk = true;
        }),
        new Promise<void>((resolve) => window.setTimeout(resolve, 250)),
      ]);
    } catch {
      copiedOk = false;
    }
    if (!copiedOk) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = code;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        // Ignore clipboard restriction
      }
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      data-testid="shared-code-modal"
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#07040a]/82 p-3 backdrop-blur-md sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="code-modal-title"
    >
      <div className="animate-modal-3d modal-safe-h flex w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#14141d] shadow-2xl">
        {/* Editor top bar */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#1a1a26] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="font-mono-code text-[11px] text-[#f5d6ba]">
              {headerLabel ?? `#${formatTemplateNumber(template.id)}`}
            </p>
            <h2
              id="code-modal-title"
              className="truncate text-sm font-semibold text-[#faf3f5] sm:text-base"
            >
              {modalTitle ?? template.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={(e) => {
              onVibe(e);
              onClose(e);
            }}
            aria-label="Close code preview"
            className="btn-vibe flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-[#e5dce1] hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* File tabs + Copy CTA */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 bg-[#161620] px-4 py-2.5 sm:px-5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                onVibe(e);
                setTab('html');
              }}
              className={`btn-vibe min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                tab === 'html'
                  ? 'bg-[#2a2135] text-[#ffd1dc] ring-1 ring-[#f45b84]/45'
                  : 'text-[#a89aa4] hover:bg-white/5 hover:text-white'
              }`}
            >
              {tabLabels?.[0] ?? 'HTML / CSS / JS'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                onVibe(e);
                setTab('python');
              }}
              className={`btn-vibe min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                tab === 'python'
                  ? 'bg-[#2a2135] text-[#f5d6ba] ring-1 ring-[#f5d6ba]/45'
                  : 'text-[#a89aa4] hover:bg-white/5 hover:text-white'
              }`}
            >
              {tabLabels?.[1] ?? 'Python Turtle'}
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="btn-vibe btn-rose-glow flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Code Copied!' : '📋 Copy Code'}</span>
          </button>
        </div>

        {/* Scrollable code viewport + 300x250 Medium Rectangle ad right below */}
        <div className="flex-1 overflow-y-auto">
          <div
            className={`${
              customSnippets ? 'max-h-[38dvh]' : 'max-h-[52dvh]'
            } overflow-auto bg-[#0f0f17] p-4 font-mono-code text-[12px] leading-relaxed text-[#e8e3ec] sm:p-5 sm:text-[13px]`}
          >
            <pre className="m-0">
              <code>
                {lines.map((line, idx) => (
                  <div key={idx} className="flex gap-4 whitespace-pre">
                    <span className="w-7 shrink-0 select-none text-right text-[#585a70]">
                      {idx + 1}
                    </span>
                    <span className="min-w-0 flex-1">{renderHighlightedLine(line, tab, idx)}</span>
                  </div>
                ))}
              </code>
            </pre>
          </div>

          {/* Adsterra 300x250 Medium Rectangle Banner */}
          <div className="safe-pb border-t border-white/8 bg-[#14141d] px-4 py-4">
            <CodeModalMediumRectAd />
          </div>
        </div>
      </div>
    </div>
  );
}
