import { useMemo, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { BloomTemplate } from '../types';
import { formatTemplateNumber } from '../data/templates';
import { generateHtmlCode, generatePythonCode } from '../utils/codeGenerator';
import { CodeModalMediumRectAd } from './AdsterraUnits';
import { canPerformThrottledAction } from '../utils/security';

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
    if (!canPerformThrottledAction('code_copy')) return;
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
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#1C1917]/40 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="code-modal-title"
    >
      <div className="animate-modal-3d modal-safe-h flex w-full max-w-4xl flex-col overflow-hidden rounded-[20px] border border-[#E7E5E4] bg-[#FFFFFF] shadow-xl">
        {/* Editor top bar */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E7E5E4] bg-[#FAF7F2] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="font-mono-code text-[11px] text-[#78716C]">
              {headerLabel ?? `#${formatTemplateNumber(template.id)}`}
            </p>
            <h2
              id="code-modal-title"
              className="font-editorial-italic truncate text-xl font-normal text-[#1C1917] sm:text-2xl"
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
            className="btn-vibe flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E7E5E4] bg-[#FFFFFF] text-[#57534E] hover:bg-[#F5F5F4] hover:text-[#1C1917]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* File tabs + Copy CTA */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E5E4] bg-[#FFFFFF] px-4 py-2.5 sm:px-5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                onVibe(e);
                setTab('html');
              }}
              className={`btn-vibe min-h-[34px] rounded-full px-3.5 py-1 text-xs font-medium whitespace-nowrap ${
                tab === 'html'
                  ? 'bg-[#1C1917] text-[#FFFFFF]'
                  : 'border border-[#E7E5E4] bg-[#FAF7F2] text-[#57534E] hover:text-[#1C1917]'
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
              className={`btn-vibe min-h-[34px] rounded-full px-3.5 py-1 text-xs font-medium whitespace-nowrap ${
                tab === 'python'
                  ? 'bg-[#1C1917] text-[#FFFFFF]'
                  : 'border border-[#E7E5E4] bg-[#FAF7F2] text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {tabLabels?.[1] ?? 'Python Turtle'}
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="btn-vibe flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#1C1917] px-4 py-1.5 text-xs font-medium text-[#FFFFFF] whitespace-nowrap hover:bg-[#292524]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Code Copied' : 'Copy Code'}</span>
          </button>
        </div>

        {/* Scrollable code viewport + 300x250 Medium Rectangle ad right below */}
        <div className="flex-1 overflow-y-auto">
          <div
            className={`${
              customSnippets ? 'max-h-[38dvh]' : 'max-h-[52dvh]'
            } overflow-auto bg-[#1C1917] p-4 font-mono-code text-[12px] leading-relaxed text-[#E7E5E4] sm:p-5 sm:text-[13px]`}
          >
            <pre className="m-0">
              <code>
                {lines.map((line, idx) => (
                  <div key={idx} className="flex gap-4 whitespace-pre">
                    <span className="w-7 shrink-0 select-none text-right text-[#78716C]">
                      {idx + 1}
                    </span>
                    <span className="min-w-0 flex-1">{renderHighlightedLine(line, tab, idx)}</span>
                  </div>
                ))}
              </code>
            </pre>
          </div>

          {/* Adsterra 300x250 Medium Rectangle Banner */}
          <div className="safe-pb border-t border-[#E7E5E4] bg-[#FAF7F2] px-4 py-4">
            <CodeModalMediumRectAd />
          </div>
        </div>
      </div>
    </div>
  );
}
