import type { BloomTemplate } from '../types';
import { formatTemplateNumber } from '../data/templates';
import { escapeHtml } from './security';

export function generateHtmlCode(template: BloomTemplate): string {
  const { primary, secondary, accent, stem, bgFrom, bgTo } = template.palette;
  const num = formatTemplateNumber(template.id);
  const safeName = escapeHtml(template.name);
  const safeHeadline = escapeHtml(template.headline);
  const safeSubtitle = escapeHtml(template.subtitle);
  const safeMessage = escapeHtml(template.defaultMessage);
  const safeYes = escapeHtml(template.yesLabel ?? 'Yes 💖');
  const safeNo = escapeHtml(template.noLabel ?? 'No 😅');

  if (template.kind === 'uncatchable') {
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>#${num} ${safeName} — BloomVibe3D</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      background: radial-gradient(circle at top, ${bgFrom}, ${bgTo});
      color: #faf3f5;
      font-family: system-ui, -apple-system, sans-serif;
      overflow: hidden;
      padding: 20px;
    }
    .card {
      position: relative;
      width: min(460px, 100%);
      min-height: 360px;
      padding: 36px 28px;
      border-radius: 28px;
      text-align: center;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 220, 232, 0.18);
      backdrop-filter: blur(18px);
    }
    h1 { font-size: 2rem; margin-bottom: 10px; color: ${secondary}; }
    p { opacity: 0.84; margin-bottom: 32px; line-height: 1.5; }
    .arena { position: relative; height: 150px; }
    button {
      border: 0; border-radius: 999px; padding: 14px 28px;
      font-weight: 700; font-size: 1rem; cursor: pointer;
      transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }
    #yesBtn {
      background: linear-gradient(135deg, ${primary}, ${secondary});
      color: #160c17;
      box-shadow: 0 12px 28px -10px ${primary};
    }
    #noBtn {
      position: absolute;
      right: 16%;
      top: 52px;
      background: rgba(255,255,255,0.12);
      color: #faf3f5;
      border: 1px solid rgba(255,255,255,0.25);
    }
  </style>
</head>
<body>
  <div class="card">
    <h1>${safeHeadline}</h1>
    <p>${safeSubtitle}</p>
    <div class="arena" id="arena">
      <button id="yesBtn">${safeYes}</button>
      <button id="noBtn">${safeNo}</button>
    </div>
  </div>
  <script>
    const yesBtn = document.getElementById('yesBtn');
    const noBtn = document.getElementById('noBtn');
    const arena = document.getElementById('arena');
    const lines = ["Too slow!", "Can't catch me!", "Only YES works!", "Error 404: No missing!"];
    let tries = 0;

    function escapeNo(event) {
      if (event) event.preventDefault();
      tries += 1;
      const maxX = Math.max(0, arena.clientWidth - noBtn.offsetWidth - 8);
      const maxY = Math.max(0, arena.clientHeight - noBtn.offsetHeight - 8);
      noBtn.style.left = Math.round(Math.random() * maxX) + 'px';
      noBtn.style.top = Math.round(Math.random() * maxY) + 'px';
      noBtn.textContent = lines[(tries - 1) % lines.length];
      yesBtn.style.transform = 'scale(' + Math.min(1.6, 1 + tries * 0.1) + ')';
    }

    ['mouseenter', 'pointerdown', 'touchstart', 'focus'].forEach((evt) => {
      noBtn.addEventListener(evt, escapeNo, { passive: false });
    });

    yesBtn.addEventListener('click', () => {
      const card = document.querySelector('.card');
      const h1 = document.createElement('h1');
      h1.textContent = 'Best decision ever!';
      const p = document.createElement('p');
      p.textContent = ${JSON.stringify(template.defaultMessage)};
      card.replaceChildren(h1, p);
    });
  </script>
</body>
</html>`;
  }

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>#${num} ${safeName} — BloomVibe3D</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      background: radial-gradient(circle at 50% 35%, ${bgFrom}, ${bgTo});
      color: #faf3f5;
      font-family: Georgia, serif;
      overflow: hidden;
    }
    canvas { width: min(560px, 96vw); height: min(560px, 78dvh); display: block; }
    .note {
      position: fixed; bottom: 28px; text-align: center;
      padding: 0 20px; text-shadow: 0 4px 20px rgba(0,0,0,0.6);
    }
    .note h1 { color: ${secondary}; font-size: clamp(1.5rem, 4vw, 2.2rem); }
    .note p { margin-top: 8px; opacity: 0.85; font-family: system-ui, sans-serif; }
  </style>
</head>
<body>
  <canvas id="bloom"></canvas>
  <div class="note">
    <h1>${safeHeadline}</h1>
    <p>${safeMessage}</p>
  </div>
  <script>
    const canvas = document.getElementById('bloom');
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 560, h = 560;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    const start = performance.now();
    function drawFlower(cx, cy, radius, petals, open) {
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < petals; i++) {
        const angle = (Math.PI * 2 * i) / petals + open * 0.25;
        ctx.save();
        ctx.rotate(angle);
        ctx.scale(open, open);
        ctx.fillStyle = i % 2 === 0 ? '${primary}' : '${secondary}';
        ctx.globalAlpha = 0.86;
        ctx.beginPath();
        ctx.ellipse(0, -radius * 0.52, radius * 0.28, radius * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '${accent}';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.22 * open, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function frame(now) {
      const t = (now - start) / 1000;
      const stemP = Math.min(1, t / 2);
      const bloomP = Math.max(0, Math.min(1, (t - 1.6) / 2.6));
      const sway = Math.sin(t * 1.4) * 6 * bloomP;
      ctx.clearRect(0, 0, w, h);

      const stems = ${template.stemCount};
      for (let i = 0; i < stems; i++) {
        const spread = (i - (stems - 1) / 2) * 38;
        const tx = w / 2 + spread + sway;
        const ty = 175 + Math.abs(spread) * 0.35;
        const cy = 470 + (ty - 470) * stemP;
        const cx = w / 2 + (tx - w / 2) * stemP;

        ctx.strokeStyle = '${stem}';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(w / 2, 480);
        ctx.quadraticCurveTo(w / 2 + spread * 0.3, 340, cx, cy);
        ctx.stroke();

        if (bloomP > 0.02) {
          drawFlower(cx, cy, 42 - Math.abs(spread) * 0.08, ${template.petalCount}, bloomP);
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  </script>
</body>
</html>`;
}

export function generatePythonCode(template: BloomTemplate): string {
  const { primary, secondary, accent, stem, bgTo } = template.palette;
  const num = formatTemplateNumber(template.id);

  return `# #${num} ${template.name} — BloomVibe3D
# Run locally with Python 3 (built-in turtle module, zero installs needed)

import math
import turtle

screen = turtle.Screen()
screen.title("#${num} ${template.name} — BloomVibe3D")
screen.bgcolor("${bgTo}")
screen.setup(width=760, height=720)
screen.tracer(0)

pen = turtle.Turtle()
pen.hideturtle()
pen.speed(0)

def draw_stem(x_offset, height, progress):
    pen.penup()
    pen.goto(0, -240)
    pen.pendown()
    pen.color("${stem}")
    pen.pensize(4)
    steps = 30
    for i in range(1, int(steps * progress) + 1):
        t = i / steps
        x = x_offset * (t ** 1.2) + math.sin(t * 2.4) * 8
        y = -240 + height * t
        pen.goto(x, y)
    return pen.pos()

def draw_flower(cx, cy, radius, petals, open_ratio):
    for i in range(petals):
        angle = (2 * math.pi * i) / petals
        px = cx + math.cos(angle) * radius * 0.55 * open_ratio
        py = cy + math.sin(angle) * radius * 0.55 * open_ratio
        pen.penup()
        pen.goto(px, py)
        pen.color("${primary}" if i % 2 == 0 else "${secondary}")
        pen.dot(max(2, int(radius * 0.62 * open_ratio)))
    pen.penup()
    pen.goto(cx, cy)
    pen.color("${accent}")
    pen.dot(max(2, int(radius * 0.36 * open_ratio)))

def render_bloom(frame=0):
    pen.clear()
    stem_p = min(1.0, frame / 45.0)
    bloom_p = max(0.0, min(1.0, (frame - 30) / 55.0))
    sway = math.sin(frame * 0.06) * 8 * bloom_p

    offsets = [(-110 + i * (220 / max(1, ${template.stemCount} - 1))) for i in range(${template.stemCount})]
    for idx, off in enumerate(offsets):
        tip_x, tip_y = draw_stem(off + sway, 320 - abs(off) * 0.55, stem_p)
        if bloom_p > 0.02:
            draw_flower(tip_x, tip_y, 44 - abs(off) * 0.08, ${template.petalCount}, bloom_p)

    pen.penup()
    pen.goto(0, -295)
    pen.color("${secondary}")
    pen.write("${template.headline}", align="center", font=("Georgia", 20, "bold"))
    screen.update()
    screen.ontimer(lambda: render_bloom(frame + 1), 32)

render_bloom()
screen.mainloop()`;
}
