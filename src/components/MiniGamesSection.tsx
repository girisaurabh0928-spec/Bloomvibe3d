import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Link2, RotateCcw, Sparkles } from 'lucide-react';
import { buildShareUrl } from '../utils/shareLink';
import { playCelebrationChord, playChime, playEscapeBoop } from '../utils/audio';
import { triggerConfettiCelebration, triggerVibeBurst } from './ParticleBurstOverlay';

type MiniGameId =
  | 'custom-question'
  | 'love-quiz'
  | 'truth-dare'
  | 'petal-pull'
  | 'memory-match'
  | 'scratch-card'
  | 'date-roulette'
  | 'catch-hearts'
  | 'secret-cipher'
  | 'hug-meter';

interface MiniGameTab {
  id: MiniGameId;
  title: string;
}

const MINI_GAMES: MiniGameTab[] = [
  { id: 'custom-question', title: '1. Custom No-Escape' },
  { id: 'love-quiz', title: '2. Love Quiz' },
  { id: 'truth-dare', title: '3. Truth or Dare' },
  { id: 'petal-pull', title: '4. Petal Pull' },
  { id: 'memory-match', title: '5. Heart Match' },
  { id: 'scratch-card', title: '6. Scratch Note' },
  { id: 'date-roulette', title: '7. Date Roulette' },
  { id: 'catch-hearts', title: '8. Catch Hearts' },
  { id: 'secret-cipher', title: '9. Love Cipher' },
  { id: 'hug-meter', title: '10. Hug Meter' },
];

interface MiniGamesSectionProps {
  onLaunchCustomYesLock: (params: {
    toName: string;
    fromName: string;
    question: string;
    yesLabel: string;
    noLabel: string;
    successMessage: string;
  }) => void;
}

const QUIZ_QUESTIONS = [
  {
    q: 'Ideal Sunday evening together?',
    options: ['Cosy movie & takeaway', 'Golden hour walk & coffee', 'Cooking pasta with jazz', 'Stargazing road trip'],
  },
  {
    q: 'How do you show love loudest?',
    options: ['Long thoughtful hugs', 'Surprise little gifts', 'Sweet late-night texts', 'Making them laugh nonstop'],
  },
  {
    q: 'Best first-date energy?',
    options: ['Playful banter immediately', 'Quiet museum wandering', 'Trying wild street food', 'Arcade rematch'],
  },
];

const TRUTH_DARE = [
  'Truth: What was the very first tiny thing that made you smile about me?',
  'Dare: Send a 5-second voice note saying your favourite memory of us.',
  'Truth: Which love song secretly makes you think of me every time?',
  'Dare: Pick our next coffee spot or dinner night right now.',
  'Truth: What is one nickname you secretly love hearing?',
  'Dare: Give me a 20-second uninterrupted hug next time we meet.',
];

const DATE_IDEAS = [
  'Candlelit homemade pasta & playlist',
  'Sunset picnic with strawberries',
  'Late-night gelato & city walk',
  'Board game tournament + snacks',
  'Indie cinema & iced matcha',
  'Rooftop mocktails under string lights',
];

const MEMORY_SYMBOLS = ['🌹', '💘', '🦋', '✨', '🌙', '💍'];

function shuffleArray<T>(items: T[]): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function MiniGamesSection({ onLaunchCustomYesLock }: MiniGamesSectionProps) {
  const [active, setActive] = useState<MiniGameId>('custom-question');

  // 1. Custom Question + Uncatchable No Builder (all fields optional!)
  const [cqTo, setCqTo] = useState('');
  const [cqFrom, setCqFrom] = useState('');
  const [cqQuestion, setCqQuestion] = useState('');
  const [cqYes, setCqYes] = useState('');
  const [cqNo, setCqNo] = useState('');
  const [cqSuccess, setCqSuccess] = useState('');
  const [cqLink, setCqLink] = useState('');
  const [cqCopied, setCqCopied] = useState(false);

  // 2. Love Quiz
  const [quizStep, setQuizStep] = useState(0);
  const [quizScore, setQuizScore] = useState<number | null>(null);

  // 3. Truth or Dare
  const [tdPrompt, setTdPrompt] = useState(TRUTH_DARE[0]);

  // 4. Petal Pull
  const [petalsLeft, setPetalsLeft] = useState(7);

  // 5. Memory Match
  const [cards, setCards] = useState<Array<{ id: number; symbol: string; matched: boolean }>>(() =>
    shuffleArray([...MEMORY_SYMBOLS, ...MEMORY_SYMBOLS]).map((symbol, id) => ({
      id,
      symbol,
      matched: false,
    })),
  );
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);

  // 6. Scratch Card
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [scratchRevealed, setScratchRevealed] = useState(false);

  // 7. Date Roulette
  const [dateResult, setDateResult] = useState(DATE_IDEAS[0]);
  const [spinning, setSpinning] = useState(false);

  // 8. Catch Hearts arcade
  const [catchRunning, setCatchRunning] = useState(false);
  const [catchScore, setCatchScore] = useState(0);
  const [catchTime, setCatchTime] = useState(15);
  const [heartPos, setHeartPos] = useState({ x: 45, y: 45 });

  // 9. Secret Cipher
  const [cipherGuess, setCipherGuess] = useState('');
  const [cipherSolved, setCipherSolved] = useState(false);

  // 10. Hug Meter
  const [hugLevel, setHugLevel] = useState(82);

  // Initialize scratch card surface when selected
  useEffect(() => {
    if (active !== 'scratch-card') return;
    const canvas = scratchCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    setScratchRevealed(false);
    const grad = ctx.createLinearGradient(0, 0, 320, 120);
    grad.addColorStop(0, '#c89fa9');
    grad.addColorStop(0.5, '#f5d6ba');
    grad.addColorStop(1, '#c89fa9');
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 320, 120);
    ctx.fillStyle = '#241422';
    ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Scratch here to reveal your note', 160, 65);
  }, [active]);

  // Catch Hearts timer
  useEffect(() => {
    if (!catchRunning) return;
    const timer = window.setInterval(() => {
      setCatchTime((prev) => {
        if (prev <= 1) {
          setCatchRunning(false);
          playCelebrationChord();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [catchRunning]);

  const handleScratch = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.buttons !== 1 && e.pointerType === 'mouse') return;
    const canvas = scratchCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 320;
    const y = ((e.clientY - rect.top) / rect.height) * 120;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();
    setScratchRevealed(true);
  };

  const handleBuildCustomLink = () => {
    const q = cqQuestion.trim() || 'Will you stay mine forever?';
    const msg = cqSuccess.trim() || 'I knew you would always pick Yes! Love you endlessly.';
    const to = cqTo.trim() || 'My Love';
    const from = cqFrom.trim() || 'Yours Always';
    const url = buildShareUrl(
      window.location.origin,
      {
        templateId: '001',
        toName: to,
        message: `${q} — ${msg}`,
        fromName: from,
      },
      window.location.pathname,
    );
    const params = new URLSearchParams();
    params.set('q', q);
    if (cqYes.trim()) params.set('y', cqYes.trim());
    if (cqNo.trim()) params.set('n', cqNo.trim());
    const fullUrl = `${url}&${params.toString()}`;
    setCqLink(fullUrl);
    playChime(1.1);
  };

  const handleCopyCustom = async () => {
    if (!cqLink) return;
    try {
      await navigator.clipboard.writeText(cqLink);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = cqLink;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCqCopied(true);
    window.setTimeout(() => setCqCopied(false), 1800);
  };

  const handleMemoryFlip = (idx: number) => {
    if (flipped.length >= 2 || flipped.includes(idx) || cards[idx].matched) return;
    playChime(1 + idx * 0.03);
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = nextFlipped;
      if (cards[a].symbol === cards[b].symbol) {
        playCelebrationChord();
        setCards((prev) =>
          prev.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c)),
        );
        setFlipped([]);
      } else {
        window.setTimeout(() => setFlipped([]), 650);
      }
    }
  };

  const resetMemory = () => {
    setCards(
      shuffleArray([...MEMORY_SYMBOLS, ...MEMORY_SYMBOLS]).map((symbol, id) => ({
        id,
        symbol,
        matched: false,
      })),
    );
    setFlipped([]);
    setMoves(0);
  };

  const handleSpinDate = () => {
    if (spinning) return;
    setSpinning(true);
    playChime(1.08);
    let ticks = 0;
    const iv = window.setInterval(() => {
      setDateResult(DATE_IDEAS[ticks % DATE_IDEAS.length]);
      ticks += 1;
      if (ticks > 9) {
        window.clearInterval(iv);
        setDateResult(DATE_IDEAS[Math.floor(Math.random() * DATE_IDEAS.length)]);
        setSpinning(false);
        playCelebrationChord();
      }
    }, 85);
  };

  return (
    <section id="mini-games" className="section-perf-contain scroll-mt-24 pt-14">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl font-semibold tracking-tight text-[#faf3f5]">
            10 Interactive Mini-Games
          </h2>
          <p className="mt-1 text-sm text-[#cbbcc3]">
            Build your own custom uncatchable &ldquo;No&rdquo; question or play nine bite-sized romantic games together.
          </p>
        </div>
      </div>

      {/* Horizontal mini-game selector */}
      <div className="no-scrollbar -mx-4 mb-5 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {MINI_GAMES.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={(e) => {
              playChime(1.02);
              triggerVibeBurst(e.clientX, e.clientY, 8, false);
              setActive(g.id);
            }}
            className={`btn-vibe min-h-[38px] shrink-0 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-medium ${
              active === g.id
                ? 'btn-rose-glow text-white'
                : 'border border-white/10 bg-[#1a1120]/85 text-[#d8c8d0] hover:border-white/25 hover:text-white'
            }`}
          >
            {g.title}
          </button>
        ))}
      </div>

      {/* Active Mini-Game Stage */}
      <div className="card-surface rounded-3xl p-5 sm:p-7">
        {active === 'custom-question' && (
          <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
            <div className="space-y-3.5">
              <h3 className="font-display text-2xl font-semibold text-[#ffd8e2]">
                Custom Question + Uncatchable No Builder
              </h3>
              <p className="text-sm text-[#cbbcc3]">
                Every field below is optional — leave anything blank to use romantic defaults and generate an instant shareable link.
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="cq-to" className="mb-1 block text-xs text-[#e6d7de]">
                    To (Optional)
                  </label>
                  <input
                    id="cq-to"
                    type="text"
                    value={cqTo}
                    onChange={(e) => setCqTo(e.target.value)}
                    placeholder="e.g. Sophie"
                    className="w-full rounded-xl border border-white/12 bg-[#0f0913] px-3 py-2 text-sm text-white placeholder-[#7f6d78] outline-none focus:border-[#f45b84]"
                  />
                </div>
                <div>
                  <label htmlFor="cq-from" className="mb-1 block text-xs text-[#e6d7de]">
                    From (Optional)
                  </label>
                  <input
                    id="cq-from"
                    type="text"
                    value={cqFrom}
                    onChange={(e) => setCqFrom(e.target.value)}
                    placeholder="e.g. Liam"
                    className="w-full rounded-xl border border-white/12 bg-[#0f0913] px-3 py-2 text-sm text-white placeholder-[#7f6d78] outline-none focus:border-[#f45b84]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cq-question" className="mb-1 block text-xs text-[#e6d7de]">
                  Your Custom Question (Optional)
                </label>
                <input
                  id="cq-question"
                  type="text"
                  value={cqQuestion}
                  onChange={(e) => setCqQuestion(e.target.value)}
                  placeholder="Will you stay mine forever?"
                  className="w-full rounded-xl border border-white/12 bg-[#0f0913] px-3 py-2 text-sm text-white placeholder-[#7f6d78] outline-none focus:border-[#f45b84]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="cq-yes" className="mb-1 block text-xs text-[#e6d7de]">
                    Yes Button Label (Optional)
                  </label>
                  <input
                    id="cq-yes"
                    type="text"
                    value={cqYes}
                    onChange={(e) => setCqYes(e.target.value)}
                    placeholder="Yes, Always 💖"
                    className="w-full rounded-xl border border-white/12 bg-[#0f0913] px-3 py-2 text-sm text-white placeholder-[#7f6d78] outline-none focus:border-[#f45b84]"
                  />
                </div>
                <div>
                  <label htmlFor="cq-no" className="mb-1 block text-xs text-[#e6d7de]">
                    No Button Label (Optional)
                  </label>
                  <input
                    id="cq-no"
                    type="text"
                    value={cqNo}
                    onChange={(e) => setCqNo(e.target.value)}
                    placeholder="No 😅"
                    className="w-full rounded-xl border border-white/12 bg-[#0f0913] px-3 py-2 text-sm text-white placeholder-[#7f6d78] outline-none focus:border-[#f45b84]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cq-success" className="mb-1 block text-xs text-[#e6d7de]">
                  Message Revealed After Yes (Optional)
                </label>
                <textarea
                  id="cq-success"
                  rows={2}
                  value={cqSuccess}
                  onChange={(e) => setCqSuccess(e.target.value)}
                  placeholder="I knew you would always pick Yes! Love you endlessly."
                  className="w-full resize-none rounded-xl border border-white/12 bg-[#0f0913] px-3 py-2 text-sm text-white placeholder-[#7f6d78] outline-none focus:border-[#f45b84]"
                />
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#100914] p-5">
              <div>
                <p className="text-xs font-medium text-[#f5d6ba]">Live Preview</p>
                <p className="font-display mt-2 text-2xl font-semibold text-white">
                  {cqQuestion.trim() || 'Will you stay mine forever?'}
                </p>
                <p className="mt-1 text-xs text-[#cbbcc3]">
                  For {cqTo.trim() || 'My Love'} · From {cqFrom.trim() || 'Yours Always'}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() =>
                    onLaunchCustomYesLock({
                      toName: cqTo.trim() || 'My Love',
                      fromName: cqFrom.trim() || 'Yours Always',
                      question: cqQuestion.trim() || 'Will you stay mine forever?',
                      yesLabel: cqYes.trim() || 'Yes 💖',
                      noLabel: cqNo.trim() || 'No 😅',
                      successMessage:
                        cqSuccess.trim() ||
                        'I knew you would always pick Yes! Love you endlessly.',
                    })
                  }
                  className="btn-vibe btn-rose-glow min-h-[44px] rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Launch Yes-Lock Test
                </button>
                <button
                  type="button"
                  onClick={handleBuildCustomLink}
                  className="btn-vibe btn-code-glow flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-medium text-[#f5d6ba]"
                >
                  <Link2 className="h-4 w-4" />
                  <span>Generate Link</span>
                </button>
              </div>

              {cqLink && (
                <div className="flex items-center gap-2 rounded-xl border border-[#f5d6ba]/25 bg-[#1b1222] p-2.5">
                  <span className="font-mono-code min-w-0 flex-1 truncate text-xs text-[#e5d9e0]">
                    {cqLink}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCustom}
                    className="btn-vibe flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#f45b84] px-2.5 text-xs font-semibold text-white"
                  >
                    {cqCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{cqCopied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {active === 'love-quiz' && (
          <div className="mx-auto max-w-xl text-center">
            {quizScore !== null ? (
              <div className="space-y-4 py-4">
                <p className="font-mono-code text-4xl font-semibold text-[#f5d6ba]">
                  {quizScore}% Match
                </p>
                <p className="text-sm text-[#d8c8d0]">
                  Certified hopeless romantics — flowers and late-night snacks are officially mandatory.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuizStep(0);
                    setQuizScore(null);
                  }}
                  className="btn-vibe btn-rose-glow min-h-[42px] rounded-xl px-5 py-2 text-sm font-semibold text-white"
                >
                  Retake Quiz
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="font-mono-code text-xs text-[#f5d6ba]">
                  Question {quizStep + 1} / {QUIZ_QUESTIONS.length}
                </p>
                <h3 className="font-display text-2xl font-semibold text-white">
                  {QUIZ_QUESTIONS[quizStep].q}
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {QUIZ_QUESTIONS[quizStep].options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        playChime(1.05);
                        if (quizStep + 1 >= QUIZ_QUESTIONS.length) {
                          setQuizScore(94 + Math.floor(Math.random() * 6));
                          playCelebrationChord();
                          triggerConfettiCelebration();
                        } else {
                          setQuizStep((s) => s + 1);
                        }
                      }}
                      className="btn-vibe btn-code-glow min-h-[46px] rounded-xl px-4 py-2.5 text-sm text-[#f5eef1]"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {active === 'truth-dare' && (
          <div className="mx-auto max-w-xl space-y-5 py-2 text-center">
            <h3 className="font-display text-2xl font-semibold text-[#ffd8e2]">
              Truth or Dare Romance
            </h3>
            <p className="rounded-2xl border border-white/10 bg-[#0f0913] px-5 py-6 text-base leading-relaxed text-white">
              {tdPrompt}
            </p>
            <button
              type="button"
              onClick={() => {
                playChime(1.12);
                setTdPrompt(TRUTH_DARE[Math.floor(Math.random() * TRUTH_DARE.length)]);
              }}
              className="btn-vibe btn-rose-glow min-h-[46px] rounded-xl px-6 py-2.5 text-sm font-semibold text-white"
            >
              Spin Next Prompt
            </button>
          </div>
        )}

        {active === 'petal-pull' && (
          <div className="mx-auto max-w-md space-y-4 py-2 text-center">
            <h3 className="font-display text-2xl font-semibold text-white">
              {petalsLeft === 0
                ? 'Confirmed: Loves You Completely! 💖'
                : petalsLeft % 2 === 1
                  ? 'Loves me...'
                  : 'Loves me SO much!'}
            </h3>
            <p className="font-mono-code text-xs text-[#f5d6ba]">
              Petals remaining: {petalsLeft}
            </p>
            <button
              type="button"
              onClick={(e) => {
                if (petalsLeft === 0) {
                  setPetalsLeft(7);
                  playChime(1);
                } else {
                  setPetalsLeft((p) => p - 1);
                  triggerVibeBurst(e.clientX, e.clientY, 12, petalsLeft === 1);
                  if (petalsLeft === 1) playCelebrationChord();
                  else playChime(0.95 + (7 - petalsLeft) * 0.06);
                }
              }}
              className="btn-vibe btn-rose-glow min-h-[48px] rounded-xl px-7 py-3 text-sm font-semibold text-white"
            >
              {petalsLeft === 0 ? 'Regrow Flower' : 'Pluck One Petal'}
            </button>
          </div>
        )}

        {active === 'memory-match' && (
          <div className="mx-auto max-w-md space-y-4 text-center">
            <div className="flex items-center justify-between">
              <span className="font-mono-code text-xs text-[#f5d6ba]">Moves: {moves}</span>
              <button
                type="button"
                onClick={resetMemory}
                className="flex items-center gap-1 text-xs font-medium text-[#e5dce1] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Shuffle</span>
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2.5">
              {cards.map((card, i) => {
                const isOpen = card.matched || flipped.includes(i);
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => handleMemoryFlip(i)}
                    className={`btn-vibe flex h-16 items-center justify-center rounded-xl text-2xl ${
                      isOpen
                        ? 'border border-[#f45b84]/50 bg-[#2b172c]'
                        : 'border border-white/10 bg-[#120b17] text-[#cbbcc3]'
                    }`}
                  >
                    {isOpen ? card.symbol : '•'}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {active === 'scratch-card' && (
          <div className="mx-auto max-w-sm space-y-3 text-center">
            <h3 className="font-display text-2xl font-semibold text-white">
              Hidden Compliment Card
            </h3>
            <div className="relative mx-auto h-[120px] w-full max-w-[320px] overflow-hidden rounded-2xl border border-[#f5d6ba]/35 bg-[#1b1020]">
              <div className="flex h-full items-center justify-center px-5 text-sm font-medium text-[#ffd8e2]">
                &ldquo;You make ordinary days feel quietly unforgettable.&rdquo;
              </div>
              <canvas
                ref={scratchCanvasRef}
                width={320}
                height={120}
                onPointerMove={handleScratch}
                onPointerDown={handleScratch}
                className="absolute inset-0 h-full w-full cursor-pointer touch-none"
              />
            </div>
            <p className="text-xs text-[#cbbcc3]">
              {scratchRevealed ? 'Keep scratching to reveal every word!' : 'Drag across the gold foil above.'}
            </p>
          </div>
        )}

        {active === 'date-roulette' && (
          <div className="mx-auto max-w-lg space-y-4 py-2 text-center">
            <h3 className="font-display text-2xl font-semibold text-[#f5d6ba]">
              Date Night Roulette
            </h3>
            <div className="rounded-2xl border border-white/12 bg-[#0f0913] px-5 py-6 text-lg font-medium text-white">
              {dateResult}
            </div>
            <button
              type="button"
              onClick={handleSpinDate}
              className="btn-vibe btn-rose-glow min-h-[46px] rounded-xl px-7 py-2.5 text-sm font-semibold text-white"
            >
              {spinning ? 'Spinning...' : 'Spin Tonight’s Date'}
            </button>
          </div>
        )}

        {active === 'catch-hearts' && (
          <div className="mx-auto max-w-md space-y-3 text-center">
            <div className="flex items-center justify-between font-mono-code text-xs text-[#f5d6ba]">
              <span>Score: {catchScore}</span>
              <span>Time: {catchTime}s</span>
            </div>
            <div className="relative h-48 overflow-hidden rounded-2xl border border-white/12 bg-[#0f0913]">
              {catchRunning ? (
                <button
                  type="button"
                  onClick={(e) => {
                    playEscapeBoop();
                    setCatchScore((s) => s + 1);
                    triggerVibeBurst(e.clientX, e.clientY, 10, false);
                    setHeartPos({
                      x: 10 + Math.random() * 76,
                      y: 12 + Math.random() * 70,
                    });
                  }}
                  style={{ left: `${heartPos.x}%`, top: `${heartPos.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 text-3xl transition-all duration-150"
                  aria-label="Catch heart"
                >
                  💖
                </button>
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3">
                  <p className="text-sm text-[#e6d7de]">
                    {catchTime === 0 ? `You caught ${catchScore} hearts!` : 'Catch as many glowing hearts in 15 seconds.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCatchScore(0);
                      setCatchTime(15);
                      setCatchRunning(true);
                    }}
                    className="btn-vibe btn-rose-glow min-h-[42px] rounded-xl px-5 py-2 text-sm font-semibold text-white"
                  >
                    {catchTime === 0 ? 'Play Again' : 'Start Game'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {active === 'secret-cipher' && (
          <div className="mx-auto max-w-md space-y-4 text-center">
            <h3 className="font-display text-2xl font-semibold text-white">
              Love Cipher Decoder
            </h3>
            <p className="font-mono-code rounded-xl border border-white/10 bg-[#0f0913] px-4 py-3 text-lg tracking-widest text-[#f5d6ba]">
              UIF ZPV + NF
            </p>
            <p className="text-xs text-[#cbbcc3]">Hint: Shift every letter back by 1 (Caesar -1).</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={cipherGuess}
                onChange={(e) => setCipherGuess(e.target.value)}
                placeholder="Type decoded message..."
                className="flex-1 rounded-xl border border-white/12 bg-[#0f0913] px-3 py-2 text-sm text-white outline-none focus:border-[#f45b84]"
              />
              <button
                type="button"
                onClick={() => {
                  if (cipherGuess.trim().toLowerCase().includes('you')) {
                    setCipherSolved(true);
                    playCelebrationChord();
                    triggerConfettiCelebration();
                  } else {
                    playEscapeBoop();
                  }
                }}
                className="btn-vibe btn-rose-glow rounded-xl px-4 text-sm font-semibold text-white"
              >
                Decode
              </button>
            </div>
            {cipherSolved && (
              <p className="text-sm font-medium text-[#ff9bb5]">
                Decoded: &ldquo;THE YOU + ME&rdquo; — always better together!
              </p>
            )}
          </div>
        )}

        {active === 'hug-meter' && (
          <div className="mx-auto max-w-md space-y-4 py-2 text-center">
            <div className="flex items-center justify-center gap-2 text-[#f5d6ba]">
              <Sparkles className="h-4 w-4" />
              <span className="font-mono-code text-sm">Hug Strength: {hugLevel}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={hugLevel}
              onChange={(e) => setHugLevel(Number(e.target.value))}
              aria-label="Hug intensity"
              className="w-full accent-[#f45b84]"
            />
            <p className="text-sm text-[#e6d7de]">
              {hugLevel >= 90
                ? 'Bear-hug unlocked — ribs gently squished, heart 100% full.'
                : hugLevel >= 60
                  ? 'Warm long hoodie hug arriving in spirit right now.'
                  : 'Soft comforting forehead kiss and shoulder squeeze.'}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
