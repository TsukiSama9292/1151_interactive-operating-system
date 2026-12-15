#!/usr/bin/env python3
# 產生 20 張機會卡的原創 SVG 示意圖（1200×675，扁平插畫）。
# 輸出 public/assets/cards/card-*.svg，並回寫 card-assets.json 的 bytes。
# 執行：python3 scripts/gen_card_art.py
import json
from pathlib import Path
from html import escape

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "assets" / "cards"
OUT.mkdir(parents=True, exist_ok=True)
W, H = 1200, 675
FONT = "Noto Sans TC, Microsoft JhengHei, PingFang TC, sans-serif"

def t(x, y, s, size=28, fill="#ffffff", weight=700, anchor="start", opacity=1.0, spacing=0):
    return (f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{size}" font-weight="{weight}" '
            f'fill="{fill}" text-anchor="{anchor}" opacity="{opacity}" letter-spacing="{spacing}">{escape(s)}</text>')

def cloud(x, y, s=1, fill="#ffffff", op=.75):
    return (f'<g transform="translate({x} {y}) scale({s})" fill="{fill}" opacity="{op}">'
            f'<ellipse cx="0" cy="0" rx="58" ry="24"/><ellipse cx="-38" cy="8" rx="34" ry="18"/>'
            f'<ellipse cx="40" cy="8" rx="42" ry="20"/><ellipse cx="4" cy="-14" rx="34" ry="20"/></g>')

def sun(x, y, r, fill="#ffe6a3", op=.95):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" opacity="{op}"/>'

def frame(label, accent, body, sky1="#16233c", sky2="#35527a", sun_color="#ffd98a", stamp="原創示意圖"):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{sky1}"/><stop offset="1" stop-color="{sky2}"/></linearGradient>
  <linearGradient id="scrim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#08101e" stop-opacity="0"/><stop offset="1" stop-color="#08101e" stop-opacity=".82"/></linearGradient>
  <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="{accent}" stop-opacity=".55"/><stop offset="1" stop-color="{accent}" stop-opacity="0"/></radialGradient>
</defs>
<rect width="{W}" height="{H}" fill="url(#sky)"/>
{body}
<rect y="{H-150}" width="{W}" height="150" fill="url(#scrim)"/>
<rect x="42" y="{H-96}" width="10" height="46" rx="5" fill="{accent}"/>
{t(68, H-60, label, 34, "#ffffff", 800)}
{t(68, H-26, "AI 素養・時事抉擇卡", 20, "#c9d6e8", 500)}
<g transform="translate({W-52} {H-88})">
  <rect x="-210" y="0" width="210" height="46" rx="23" fill="#ffffff" opacity=".12"/>
  <circle cx="-184" cy="23" r="7" fill="{accent}"/>
  {t(-166, 30, stamp, 19, "#e8eef8", 600)}
</g>
</svg>'''

def card_23_01():
    body = f'''
{sun(930, 150, 92, "#ffe6b0", .9)}
{cloud(210, 140, 1.1, "#dfe9ff", .4)}
{cloud(980, 250, .8, "#dfe9ff", .3)}
<path d="M0 470 Q180 430 360 468 T760 460 T1200 470 V675 H0 Z" fill="#1b2c49"/>
<path d="M120 520 Q300 480 520 515 T980 505 L1040 675 H80 Z" fill="#223a5f"/>
<g transform="translate(600 330)">
  <circle cx="0" cy="-150" r="80" fill="#f6f1e4"/>
  <path d="M-54 -150 Q0 -208 54 -150 L46 -118 Q0 -150 -46 -118 Z" fill="#f6f1e4"/>
  <path d="M-95 -70 Q-135 -20 -120 80 L-62 92 L-42 -52 Z" fill="#fbf8ef"/>
  <path d="M95 -70 Q135 -20 120 80 L62 92 L42 -52 Z" fill="#fbf8ef"/>
  <path d="M-70 -64 Q0 -98 70 -64 L84 86 Q0 126 -84 86 Z" fill="#ffffff"/>
  <path d="M-70 -30 Q0 -58 70 -30 M-76 6 Q0 -24 76 6 M-80 44 Q0 14 80 44 M-82 78 Q0 48 82 78" stroke="#d9d2c2" stroke-width="9" fill="none" opacity=".8"/>
  <rect x="54" y="-10" width="78" height="132" rx="14" fill="#121b2b"/>
  <rect x="62" y="0" width="62" height="100" rx="6" fill="#5b7fb5"/>
  <circle cx="84" cy="26" r="12" fill="#ffe6b0"/>
  <path d="M68 48 L118 48 L108 90 L78 90 Z" fill="#f6f1e4"/>
  <rect x="90" y="122" width="14" height="10" fill="#e8eef8"/>
</g>
<g opacity=".9">{t(150, 250, "AI 生成", 34, "#ffcf6e", 800)}{t(150, 292, "不是新聞照", 26, "#e8eef8", 600)}</g>
'''
    return frame("教宗白色羽絨衣：假圖跑得比查證快", "#ffb648", body, "#141d36", "#3c4f79", "#ffe6b0")

def card_23_04():
    body = f'''
{sun(960, 130, 80, "#ffbc7a", .9)}
{cloud(240, 150, 1, "#ffd9c4", .35)}
<g opacity=".35" stroke="#ff9e6b" stroke-width="3">
  <path d="M80 470 H1120 M80 520 H1120 M80 570 H1120"/>
</g>
<g transform="translate(600 340)">
  <rect x="-250" y="-150" width="500" height="300" rx="26" fill="#1a2440" stroke="#ff9e6b" stroke-width="4"/>
  <path d="M-210 -70 L-140 -110 L-70 -60 L0 -130 L70 -80 L140 -150 L210 -110" stroke="#ff6b5e" stroke-width="10" fill="none" stroke-linecap="round"/>
  <circle cx="210" cy="-110" r="12" fill="#ff6b5e"/>
  <rect x="-210" y="10" width="420" height="16" rx="8" fill="#33456c"/>
  <rect x="-210" y="56" width="260" height="16" rx="8" fill="#33456c"/>
  <g transform="translate(-150 112)">
    <rect x="-54" y="-26" width="108" height="88" rx="14" fill="#ff9e6b"/>
    <path d="M-32 -26 V-48 Q0 -78 32 -48 V-26" stroke="#ffd9c4" stroke-width="10" fill="none"/>
    <rect x="-38" y="-4" width="76" height="12" rx="6" fill="#1a2440"/>
    <rect x="-38" y="20" width="52" height="10" rx="5" fill="#1a2440"/>
  </g>
  <g transform="translate(130 128)">
    {t(-30, 8, "5 天", 44, "#ffd9c4", 900, "middle")}
    {t(-30, 40, "開除 → 回鍋", 22, "#ffd9c4", 600, "middle")}
  </g>
</g>
<g>{t(150, 250, "CEO", 40, "#ffbc7a", 900)}{t(150, 294, "五天體驗營", 28, "#ffe9d9", 600)}</g>
'''
    return frame("Sam Altman 的五天雲霄飛車", "#ff8f5e", body, "#241428", "#5e3044", "#ffbc7a")

def card_23_06():
    body = f'''
{sun(900, 150, 86, "#ffe6a3", .85)}
{cloud(230, 120, 1, "#fff3d4", .4)}
<rect y="460" width="1200" height="215" fill="#2b3f5e"/>
<g transform="translate(600 355)">
  <rect x="-270" y="-120" width="540" height="260" rx="16" fill="#d8c8a6"/>
  <path d="M-300 -120 L0 -220 L300 -120 Z" fill="#b4432f"/>
  <rect x="-40" y="-150" width="80" height="70" fill="#f4ead2"/>
  <circle cx="0" cy="-115" r="18" fill="#b4432f"/>
  <g>
    <rect x="-230" y="-60" width="210" height="150" rx="12" fill="#15233b"/>
    <rect x="-214" y="-44" width="178" height="102" rx="4" fill="#4f7fab"/>
    <path d="M-190 -10 H-70 M-190 18 H-110 M-190 46 H-140" stroke="#dce9f8" stroke-width="8" stroke-linecap="round"/>
    <rect x="-120" y="66" width="70" height="8" rx="4" fill="#8fa3bd"/>
  </g>
  <g transform="translate(120 -8)">
    <circle cx="0" cy="0" r="76" fill="#b4432f"/>
    <rect x="-54" y="-10" width="108" height="20" rx="10" fill="#fff3d4"/>
    {t(0, 62, "AI 報告", 22, "#fff3d4", 700, "middle")}
  </g>
  <g transform="translate(230 -106) rotate(18)">
    <rect x="-16" y="-52" width="32" height="104" rx="8" fill="#ffd37a"/>
    <rect x="-44" y="-20" width="88" height="40" rx="8" fill="#ffd37a"/>
  </g>
</g>
<g>{t(150, 250, "校園", 40, "#ffd37a", 900)}{t(150, 294, "封鎖 ChatGPT", 28, "#fff3d4", 600)}</g>
'''
    return frame("紐約市學校禁用 ChatGPT", "#f0b35a", body, "#1a2436", "#3b5578", "#ffe6a3")

def card_23_09():
    body = f'''
{sun(980, 120, 64, "#fff0b8", .8)}
{cloud(220, 130, .9, "#ffd9b0", .3)}
<rect y="430" width="1200" height="245" fill="#2a1b30"/>
<g opacity=".9">
  <rect x="80" y="330" width="220" height="150" rx="10" fill="#7a3f45"/>
  <rect x="90" y="300" width="200" height="34" rx="6" fill="#b4432f"/>
  {t(190, 326, "夜市", 24, "#fff3d4", 800, "middle")}
  <rect x="900" y="310" width="220" height="170" rx="10" fill="#6a4a35"/>
  <rect x="910" y="280" width="200" height="34" rx="6" fill="#b8823c"/>
  {t(1010, 306, "小吃", 24, "#fff3d4", 800, "middle")}
</g>
<g>
  <path d="M410 470 Q600 430 790 470" stroke="#ffcf6e" stroke-width="4" fill="none"/>
  <g>
    <circle cx="470" cy="390" r="18" fill="#ff6b5e"/><circle cx="560" cy="405" r="18" fill="#ffcf6e"/>
    <circle cx="650" cy="400" r="18" fill="#7ec8a4"/><circle cx="740" cy="390" r="18" fill="#ff9e6b"/>
    <path d="M470 390 V470 M560 405 V470 M650 400 V470 M740 390 V470" stroke="#5c3a2e" stroke-width="3"/>
  </g>
</g>
<g transform="translate(600 300)">
  <path d="M-96 -96 Q0 -150 96 -96 L78 90 Q0 132 -78 90 Z" fill="#12141c"/>
  <path d="M-96 -96 L-140 -22 L-92 8 M96 -96 L140 -22 L92 8" fill="#12141c"/>
  <path d="M-60 -70 Q0 -92 60 -70 M-58 -30 Q0 -52 58 -30 M-54 10 Q0 -12 54 10 M-50 50 Q0 28 50 50" stroke="#3a3f52" stroke-width="6" fill="none"/>
  <rect x="-10" y="-90" width="20" height="174" fill="#3a3f52"/>
  <path d="M-18 -58 Q0 -72 18 -58 L12 44 Q0 56 -12 44 Z" fill="#e8eef8"/>
</g>
<g>{t(150, 250, "仁來瘋", 40, "#ffcf6e", 900)}{t(150, 294, "皮衣與夜市", 28, "#ffe9d9", 600)}</g>
'''
    return frame("黃仁勳的皮衣與夜市「仁來瘋」", "#ffb04a", body, "#261828", "#58303f", "#ffcf6e")

def card_23_10():
    body = f'''
{sun(950, 135, 72, "#c7b8ff", .7)}
<g opacity=".5" stroke="#8f7bd8" stroke-width="2">
  <path d="M80 180 H1120 M80 260 H1120 M80 340 H1120"/>
</g>
<g transform="translate(600 340)">
  <rect x="-270" y="-170" width="540" height="340" rx="24" fill="#17132b" stroke="#8f7bd8" stroke-width="3"/>
  <g transform="translate(-170 20)">
    <circle cx="0" cy="-50" r="58" fill="#2b2350"/>
    <path d="M-36 -50 Q0 -96 36 -50 L28 -18 Q0 -46 -28 -18 Z" fill="#b9a7ff"/>
    <rect x="-28" y="6" width="56" height="70" rx="10" fill="#b9a7ff"/>
  </g>
  <g transform="translate(170 20)">
    <circle cx="0" cy="-50" r="58" fill="#2b2350"/>
    <path d="M-36 -50 Q0 -96 36 -50 L28 -18 Q0 -46 -28 -18 Z" fill="#7ec8e3"/>
    <rect x="-28" y="6" width="56" height="70" rx="10" fill="#7ec8e3"/>
  </g>
  <g transform="translate(0 10)">
    <rect x="-34" y="-60" width="68" height="120" rx="34" fill="#2b2350" stroke="#8f7bd8" stroke-width="3"/>
    <path d="M-16 -30 H16 M-16 0 H16 M-16 30 H16" stroke="#c7b8ff" stroke-width="5" stroke-linecap="round"/>
    <path d="M0 60 V100" stroke="#8f7bd8" stroke-width="6"/>
  </g>
  <g opacity=".9">
    <path d="M-250 -110 v70 M-226 -90 v100 M-202 -120 v80 M-178 -100 v120 M178 -100 v120 M202 -120 v80 M226 -90 v100 M250 -110 v70" stroke="#ffcf6e" stroke-width="6" stroke-linecap="round"/>
  </g>
</g>
<g>{t(150, 250, "AI 克隆", 40, "#c7b8ff", 900)}{t(150, 294, "Drake 的聲音", 28, "#e9e3ff", 600)}</g>
'''
    return frame("AI 假 Drake 歌曲：葛萊美先給門票、再撤門票", "#a58cff", body, "#141026", "#3b2c63", "#c7b8ff")

def card_24_02():
    body = f'''
{sun(930, 140, 80, "#ffd37a", .8)}
<g transform="translate(600 350)">
  <rect x="-300" y="-180" width="600" height="340" rx="24" fill="#f4e3c8"/>
  <rect x="-280" y="-160" width="560" height="300" rx="12" fill="#7a3f45"/>
  <g transform="translate(0 10)">
    <ellipse cx="0" cy="70" rx="200" ry="52" fill="#d9b891"/>
    <path d="M-200 60 Q-180 -50 0 -60 Q180 -50 200 60 Q0 120 -200 60 Z" fill="#ffffff"/>
    <g stroke="#e2c79f" stroke-width="12" fill="none" stroke-linecap="round">
      <path d="M-150 10 Q-90 -10 -30 20 T90 10"/>
      <path d="M-140 36 Q-70 8 -10 42 T120 28"/>
    </g>
    <circle cx="-64" cy="-6" r="8" fill="#b4432f"/>
    <circle cx="34" cy="18" r="8" fill="#b4432f"/>
  </g>
  <g transform="translate(0 -130)">
    <circle cx="-40" cy="0" r="46" fill="#b98a64"/>
    <path d="M-86 -2 Q-40 -54 6 -2" fill="#2b1d18"/>
    <circle cx="-58" cy="-4" r="5" fill="#1b1110"/><circle cx="-22" cy="-4" r="5" fill="#1b1110"/>
    <path d="M-70 18 Q-40 42 -10 18" stroke="#6b3a2a" stroke-width="5" fill="none"/>
    <path d="M-90 22 Q-120 90 -80 110 M10 22 Q40 90 0 110" stroke="#7ec8a4" stroke-width="12" fill="none"/>
  </g>
  <g transform="translate(220 -110) rotate(20)">
    <rect x="-12" y="-60" width="24" height="130" rx="6" fill="#c9d6e8"/>
    <path d="M-12 -60 L-44 -26 L-30 -12 L-6 -44 Z" fill="#e8eef8"/>
    <path d="M-4 40 L-28 90 M4 40 L28 90 M0 40 V92" stroke="#c9d6e8" stroke-width="7"/>
  </g>
  <g transform="translate(-248 -150)">
    <rect x="0" y="0" width="112" height="66" rx="8" fill="#121b2b"/>
    <rect x="10" y="10" width="92" height="46" rx="4" fill="#4f7fab"/>
    {t(56, 42, "REC", 20, "#ffcf6e", 800, "middle")}
  </g>
</g>
<g>{t(150, 250, "威爾史密斯", 40, "#ffd37a", 900)}{t(150, 294, "吃麵測試", 28, "#fff3d4", 600)}</g>
'''
    return frame("威爾史密斯吃義大利麵：AI 影片的地下圖靈測試", "#e6a45e", body, "#241a1f", "#5b3b44", "#ffd37a")

def card_24_03():
    body = f'''
<rect width="1200" height="675" fill="#0d1226"/>
<g opacity=".85">
  <path d="M0 675 L430 330 L560 330 L1200 675 Z" fill="#141b38"/>
  <path d="M0 675 L360 390 L470 390 L900 675 Z" fill="#1c2549"/>
  <path d="M1200 675 L770 330 L640 330 L0 675 Z" fill="#10172f"/>
</g>
<g stroke="#ff6b9e" stroke-width="3" opacity=".7">
  <path d="M440 330 L300 675 M560 330 L720 675 M640 330 L980 675 M770 330 L520 675"/>
  <path d="M330 430 H870 M270 520 H930 M200 610 H1000"/>
</g>
<g>
  <rect x="120" y="180" width="160" height="220" rx="10" fill="#1c2549" stroke="#5ad1ff" stroke-width="3"/>
  {t(200, 240, "東京", 34, "#5ad1ff", 800, "middle")}
  {t(200, 290, "23:47", 26, "#ffcf6e", 600, "middle")}
  <rect x="900" y="210" width="180" height="150" rx="10" fill="#1c2549" stroke="#ff6b9e" stroke-width="3"/>
  {t(990, 275, "AI", 44, "#ff6b9e", 900, "middle")}
  {t(990, 316, "GENERATED", 16, "#e9e3ff", 600, "middle")}
</g>
<g transform="translate(610 430)">
  <circle cx="0" cy="-150" r="34" fill="#f0c9a6"/>
  <path d="M-34 -150 Q0 -196 34 -150 L30 -124 Q0 -150 -30 -124 Z" fill="#2b1d18"/>
  <path d="M-46 -120 Q0 -146 46 -120 L58 40 L-58 40 Z" fill="#b4432f"/>
  <path d="M-58 40 L-80 150 M58 40 L80 150" stroke="#2b2350" stroke-width="18" stroke-linecap="round"/>
  <path d="M-34 -104 L-110 10 M34 -104 L110 10" stroke="#f0c9a6" stroke-width="12" stroke-linecap="round"/>
</g>
<g opacity=".9">{t(150, 250, "不存在的", 40, "#5ad1ff", 900)}{t(150, 294, "東京街道", 28, "#e9e3ff", 600)}</g>
'''
    return frame("Sora「東京散步」：一分鐘的 AI 影片震撼彈", "#4fc3f7", body, "#080d1e", "#1a2350", "#5ad1ff")

def card_24_06():
    body = f'''
{sun(940, 140, 88, "#ffe6a3", .9)}
<g opacity=".6" stroke="#ffcf6e" stroke-width="2">
  <path d="M120 430 L280 250 L440 380 L600 210 L760 380 L920 240 L1080 430" fill="none"/>
  <circle cx="280" cy="250" r="8" fill="#ffcf6e"/><circle cx="600" cy="210" r="8" fill="#ffcf6e"/><circle cx="920" cy="240" r="8" fill="#ffcf6e"/>
</g>
<g transform="translate(600 340)">
  <circle cx="0" cy="-40" r="150" fill="#b8823c"/>
  <circle cx="0" cy="-40" r="128" fill="#ffd37a"/>
  <path d="M0 -168 L36 -90 L120 -78 L60 -22 L76 62 L0 22 L-76 62 L-60 -22 L-120 -78 L-36 -90 Z" fill="#b8823c" opacity=".3"/>
  <circle cx="0" cy="-40" r="56" fill="#b8823c"/>
  {t(0, -24, "AI", 40, "#fff3d4", 900, "middle")}
  <path d="M-128 -40 H128" stroke="#b8823c" stroke-width="5" opacity=".4"/>
  <path d="M0 -168 V88" stroke="#b8823c" stroke-width="5" opacity=".4"/>
</g>
<g>
  <path d="M230 470 Q300 380 370 470 Q300 560 230 470 Z" fill="#7ec8a4" opacity=".9"/>
  <path d="M830 470 Q900 380 970 470 Q900 560 830 470 Z" fill="#7ec8a4" opacity=".9"/>
  <path d="M300 470 H900" stroke="#5ad1ff" stroke-width="4" stroke-dasharray="10 12" opacity=".7"/>
</g>
<g>{t(150, 250, "諾貝爾", 40, "#ffd37a", 900)}{t(150, 294, "也有 AI", 28, "#fff3d4", 600)}</g>
'''
    return frame("AI 拿下諾貝爾獎：物理獎與化學獎都有它", "#d8a24a", body, "#1b1a2e", "#4a4163", "#ffd37a")

def card_24_07():
    body = f'''
{sun(930, 130, 76, "#9fe3c8", .7)}
<g transform="translate(600 350)">
  <rect x="-300" y="-170" width="600" height="330" rx="24" fill="#102a2a" stroke="#5ad1a8" stroke-width="3"/>
  <g transform="translate(-140 0)">
    <rect x="-18" y="-100" width="36" height="120" rx="18" fill="#5ad1a8"/>
    <path d="M-50 -20 Q-50 40 0 40 Q50 40 50 -20" stroke="#5ad1a8" stroke-width="8" fill="none"/>
    <path d="M0 40 V90 M-34 90 H34" stroke="#5ad1a8" stroke-width="8" stroke-linecap="round"/>
  </g>
  <g transform="translate(140 0)">
    <rect x="-18" y="-100" width="36" height="120" rx="18" fill="#ffcf6e"/>
    <path d="M-50 -20 Q-50 40 0 40 Q50 40 50 -20" stroke="#ffcf6e" stroke-width="8" fill="none"/>
    <path d="M0 40 V90 M-34 90 H34" stroke="#ffcf6e" stroke-width="8" stroke-linecap="round"/>
  </g>
  <g transform="translate(0 -120)">
    <rect x="-92" y="-58" width="184" height="110" rx="14" fill="#1c3e3a"/>
    <path d="M-52 22 Q-20 -18 12 10 T60 -6" stroke="#5ad1a8" stroke-width="5" fill="none"/>
    <path d="M-52 44 Q-10 10 22 36" stroke="#ffcf6e" stroke-width="5" fill="none"/>
  </g>
  <g opacity=".7">
    <rect x="-260" y="80" width="180" height="12" rx="6" fill="#2b5a50"/>
    <rect x="-260" y="106" width="120" height="12" rx="6" fill="#2b5a50"/>
    <rect x="80" y="80" width="180" height="12" rx="6" fill="#2b5a50"/>
    <rect x="140" y="106" width="120" height="12" rx="6" fill="#2b5a50"/>
  </g>
</g>
<g>{t(150, 250, "兩個 AI", 40, "#5ad1a8", 900)}{t(150, 294, "主持人", 28, "#d8fff0", 600)}</g>
'''
    return frame("NotebookLM 的兩個 AI 主持人", "#4fd1a5", body, "#0e2426", "#24504a", "#7ef0c8")

def card_24_12():
    body = f'''
<g>
  <circle cx="600" cy="330" r="250" fill="#1b2b45"/>
  <circle cx="600" cy="330" r="238" fill="#e8f2ff" opacity=".12"/>
  <circle cx="600" cy="330" r="220" fill="#dcecff" opacity=".1"/>
</g>
<g opacity=".8">
  <circle cx="420" cy="210" r="6" fill="#ffffff"/><circle cx="740" cy="180" r="5" fill="#ffffff"/><circle cx="820" cy="330" r="7" fill="#ffffff"/><circle cx="360" cy="400" r="5" fill="#ffffff"/>
</g>
<g transform="translate(600 390)">
  <path d="M-220 30 Q-170 -70 -60 -40 Q0 -100 70 -40 Q180 -70 220 30 L210 90 Q0 150 -210 90 Z" fill="#f4f7ff"/>
  <path d="M-210 60 Q0 120 210 60" stroke="#c9d6e8" stroke-width="10" fill="none"/>
  <g transform="translate(0 40)">
    <path d="M-48 -70 H48 L40 70 Q0 90 -40 70 Z" fill="#b4432f"/>
    <path d="M-48 -46 H48" stroke="#fff3d4" stroke-width="8"/>
    <path d="M-48 -70 Q0 -100 48 -70" stroke="#e8eef8" stroke-width="6" fill="none"/>
  </g>
  <g transform="translate(-150 -40)">
    <path d="M-30 -40 L30 -40 L36 30 L-36 30 Z" fill="#b4432f"/>
    <circle cx="-16" cy="42" r="12" fill="#1b2b45"/><circle cx="16" cy="42" r="12" fill="#1b2b45"/>
    <path d="M-30 -40 Q0 -62 30 -40" stroke="#e8eef8" stroke-width="6" fill="none"/>
  </g>
</g>
<g>{t(150, 250, "AI 聖誕廣告", 40, "#c9d6e8", 900)}{t(150, 294, "沒有靈魂？", 28, "#e8eef8", 600)}</g>
'''
    return frame("可口可樂 AI 聖誕廣告", "#b7c9e8", body, "#14243d", "#3a5a7e", "#e8f2ff")

def card_25_01():
    body = f'''
<rect y="420" width="1200" height="255" fill="#101d33"/>
<g transform="translate(600 330)">
  <rect x="-280" y="-170" width="560" height="330" rx="22" fill="#15243d" stroke="#5ad1ff" stroke-width="3"/>
  <g>
    <rect x="-240" y="-130" width="140" height="250" rx="12" fill="#0c1526" stroke="#35527a" stroke-width="3"/>
    <rect x="-215" y="-105" width="90" height="12" rx="6" fill="#5ad1ff"/><rect x="-215" y="-75" width="90" height="12" rx="6" fill="#5ad1ff"/>
    <rect x="-215" y="-45" width="90" height="12" rx="6" fill="#5ad1ff"/><rect x="-215" y="-15" width="90" height="12" rx="6" fill="#5ad1ff"/>
    <circle cx="-170" cy="70" r="12" fill="#ff6b5e"/>
  </g>
  <g transform="translate(90 0)">
    <rect x="-120" y="-120" width="240" height="220" rx="16" fill="#0c1526" stroke="#ff6b5e" stroke-width="3"/>
    {t(0, -40, "503", 78, "#ff6b5e", 900, "middle")}
    {t(0, 10, "伺服器繁忙", 26, "#e8eef8", 700, "middle")}
    {t(0, 48, "請稍後再試", 20, "#8fa3bd", 500, "middle")}
  </g>
</g>
<g opacity=".8">
  <circle cx="180" cy="250" r="7" fill="#5ad1ff"/><circle cx="220" cy="300" r="5" fill="#5ad1ff"/><circle cx="980" cy="240" r="7" fill="#5ad1ff"/><circle cx="1020" cy="290" r="5" fill="#5ad1ff"/>
</g>
<g>{t(150, 250, "低價模型", 40, "#5ad1ff", 900)}{t(150, 294, "大排隊", 28, "#d8f4ff", 600)}</g>
'''
    return frame("DeepSeek R1 與「伺服器繁忙」", "#4fc3f7", body, "#0b1528", "#234066", "#7ee0ff")

def card_25_03():
    body = f'''
<rect width="1200" height="675" fill="#bcd9e8"/>
<circle cx="930" cy="150" r="82" fill="#fff3c4"/>
<path d="M0 470 Q180 380 360 440 T720 420 T1200 460 V675 H0 Z" fill="#7eb37a"/>
<path d="M0 530 Q220 450 430 510 T840 490 T1200 530 V675 H0 Z" fill="#5c8f5e"/>
<g fill="#ffffff" opacity=".7">
  <ellipse cx="260" cy="220" rx="90" ry="34"/><ellipse cx="330" cy="240" rx="70" ry="26"/>
  <ellipse cx="820" cy="260" rx="100" ry="34"/><ellipse cx="900" cy="280" rx="70" ry="24"/>
</g>
<g transform="translate(600 360)">
  <path d="M-300 60 Q-220 -20 -140 20 Q-60 -50 30 10 Q120 -40 210 20 Q280 -10 320 50 L320 140 H-300 Z" fill="#2f5f45"/>
  <path d="M-170 60 L-130 -10 L-90 60 Z" fill="#3f7a55"/>
  <path d="M100 60 L150 -20 L200 60 Z" fill="#3f7a55"/>
  <g transform="translate(0 -30)">
    <rect x="-18" y="-130" width="36" height="170" rx="18" fill="#7a4b3a"/>
    <path d="M-18 -100 Q-90 -120 -120 -60 Q-90 -20 -18 -50" fill="#e8eef8"/>
    <path d="M18 -100 Q90 -120 120 -60 Q90 -20 18 -50" fill="#e8eef8"/>
    <path d="M-18 -100 L-60 -70 L-18 -50" fill="#c9d6e8"/>
    <path d="M18 -100 L60 -70 L18 -50" fill="#c9d6e8"/>
  </g>
  <g transform="translate(230 -40) rotate(18)">
    <rect x="-14" y="-70" width="28" height="150" rx="8" fill="#8a5a3f"/>
    <path d="M-14 -70 L-52 -34 L-34 -16 L-8 -50 Z" fill="#ffcf6e"/>
  </g>
  <path d="M-300 140 Q0 190 320 140" stroke="#c9d6e8" stroke-width="8" fill="none" opacity=".5"/>
</g>
<g>{t(150, 250, "Ghiblification", 36, "#2f5f45", 900)}{t(150, 294, "全網洗版", 28, "#3f7a55", 700)}</g>
'''
    return frame("吉卜力風洗版：Ghiblification", "#7eb37a", body, "#a9cfe3", "#cfe7f2", "#fff3c4")

def card_25_05():
    body = f'''
{sun(930, 140, 78, "#9fe3c8", .7)}
<g transform="translate(600 360)">
  <rect x="-300" y="-170" width="600" height="330" rx="22" fill="#12222b" stroke="#5ad1a8" stroke-width="3"/>
  <g transform="translate(-120 0)">
    <rect x="-130" y="-90" width="260" height="180" rx="12" fill="#0a1620" stroke="#35527a" stroke-width="3"/>
    <rect x="-108" y="-66" width="216" height="132" rx="6" fill="#16303a"/>
    <g stroke="#5ad1a8" stroke-width="6" stroke-linecap="round">
      <path d="M-70 -30 L-92 -6 L-70 18"/><path d="M70 -30 L92 -6 L70 18"/><path d="M-10 -34 L10 26"/>
    </g>
  </g>
  <g transform="translate(200 -80)">
    <path d="M-120 -80 H80 Q120 -80 120 -40 V20 Q120 60 80 60 H-80 L-130 100 L-118 40 Q-120 40 -120 20 Z" fill="#e8eef8"/>
    {t(-80, -8, "幫我改", 22, "#16303a", 700)}
    {t(-80, 26, "正式專案", 22, "#16303a", 700)}
  </g>
  <g transform="translate(200 100)">
    <rect x="-120" y="-40" width="240" height="80" rx="12" fill="#1c3e3a"/>
    {t(-96, -4, "測試", 20, "#5ad1a8", 700)}
    {t(-96, 26, "型別檢查", 20, "#ffcf6e", 700)}
    <circle cx="86" cy="0" r="16" fill="none" stroke="#ff6b5e" stroke-width="4"/>
  </g>
</g>
<g>{t(150, 250, "Vibe Coding", 38, "#5ad1a8", 900)}{t(150, 294, "年度代表詞", 28, "#d8fff0", 600)}</g>
'''
    return frame("Vibe Coding：用嘴寫程式，成為 2025 年度代表詞", "#4fd1a5", body, "#0d1b22", "#264a4a", "#7ef0c8")

def card_25_07():
    body = f'''
{sun(930, 130, 76, "#ffcf6e", .75)}
<g transform="translate(600 355)">
  <rect x="-280" y="-170" width="560" height="330" rx="22" fill="#241b33" stroke="#ff9e6b" stroke-width="3"/>
  <g transform="translate(-120 0)">
    <rect x="-120" y="-140" width="240" height="280" rx="18" fill="#e8eef8"/>
    <rect x="-104" y="-124" width="208" height="190" rx="12" fill="#ffd9c4"/>
    <path d="M-104 -30 Q0 40 104 -30 V66 H-104 Z" fill="#ffb08a"/>
    <circle cx="0" cy="-54" r="46" fill="#f0c9a6"/>
    <path d="M-46 -54 Q0 -104 46 -54 L40 -28 Q0 -58 -40 -28 Z" fill="#2b1d18"/>
    <rect x="-30" y="0" width="60" height="58" rx="14" fill="#4f7fab"/>
    <path d="M-104 96 H104" stroke="#c9d6e8" stroke-width="4"/>
  </g>
  <g transform="translate(170 0)">
    <rect x="-100" y="-130" width="200" height="260" rx="28" fill="#121b2b" stroke="#ff9e6b" stroke-width="4"/>
    <rect x="-84" y="-112" width="168" height="200" rx="12" fill="#5b7fb5"/>
    <rect x="-100" y="-130" width="200" height="54" rx="24" fill="#121b2b"/>
    <circle cx="0" cy="116" r="14" fill="none" stroke="#ff9e6b" stroke-width="4"/>
    <g transform="translate(0 20)">
      <circle cx="0" cy="-40" r="34" fill="#ffd9c4"/>
      <rect x="-24" y="0" width="48" height="58" rx="12" fill="#ffcf6e"/>
    </g>
  </g>
</g>
<g>{t(150, 250, "Nano Banana", 36, "#ffb08a", 900)}{t(150, 294, "全班公仔", 28, "#ffe9d9", 600)}</g>
'''
    return frame("Nano Banana 3D 公仔照", "#ff9e6b", body, "#22182e", "#4d2f4a", "#ffcf6e")

def card_26_01():
    body = f'''
{sun(940, 140, 78, "#ffcf6e", .8)}
<g transform="translate(600 350)">
  <rect x="-300" y="-170" width="600" height="330" rx="22" fill="#151c2e" stroke="#ffcf6e" stroke-width="3"/>
  <g transform="translate(-130 0)">
    <rect x="-150" y="-80" width="300" height="130" rx="10" fill="#1f6b4f"/>
    <g fill="#ffcf6e">
      <rect x="-128" y="-58" width="20" height="86" rx="4"/><rect x="-96" y="-58" width="20" height="86" rx="4"/>
      <rect x="-64" y="-58" width="20" height="86" rx="4"/><rect x="-32" y="-58" width="20" height="86" rx="4"/>
      <rect x="0" y="-58" width="20" height="86" rx="4"/><rect x="32" y="-58" width="20" height="86" rx="4"/>
      <rect x="64" y="-58" width="20" height="86" rx="4"/><rect x="96" y="-58" width="20" height="86" rx="4"/>
    </g>
    <path d="M-150 -80 H150 M-150 50 H150" stroke="#0d3f2d" stroke-width="8"/>
    <rect x="-60" y="62" width="120" height="16" rx="8" fill="#ffcf6e"/>
  </g>
  <g transform="translate(170 -60)">
    <rect x="-150" y="-50" width="300" height="100" rx="50" fill="#e8eef8"/>
    {t(0, 12, "RAM ALTMAN", 34, "#151c2e", 900, "middle", 2)}
  </g>
  <g transform="translate(170 80)">
    <rect x="-150" y="-30" width="300" height="60" rx="30" fill="#ffcf6e" opacity=".15"/>
    {t(0, 8, "我希望大家有很多 RAM", 22, "#ffcf6e", 700, "middle")}
  </g>
</g>
<g>{t(150, 250, "Ram Altman", 40, "#ffcf6e", 900)}{t(150, 294, "記憶體風波", 28, "#fff3d4", 600)}</g>
'''
    return frame("Altman 記憶體風波與「Ram Altman」", "#ffc857", body, "#101828", "#33405c", "#ffe08a")

def card_26_04():
    body = f'''
{sun(930, 140, 76, "#9fe3c8", .7)}
<g transform="translate(600 350)">
  <rect x="-300" y="-170" width="600" height="330" rx="22" fill="#111f28" stroke="#5ad1a8" stroke-width="3"/>
  <g transform="translate(-160 0)">
    <rect x="-100" y="-120" width="200" height="240" rx="16" fill="#0a1620" stroke="#35527a" stroke-width="3"/>
    <g fill="#1c3e3a">
      <rect x="-78" y="-96" width="156" height="44" rx="6"/><rect x="-78" y="-36" width="156" height="44" rx="6"/><rect x="-78" y="24" width="156" height="44" rx="6"/>
    </g>
    <g fill="#5ad1a8">
      <circle cx="-62" cy="-74" r="6"/><circle cx="62" cy="-74" r="6"/><circle cx="-62" cy="-14" r="6"/><circle cx="62" cy="-14" r="6"/>
    </g>
  </g>
  <g transform="translate(170 -50)">
    <rect x="-150" y="-80" width="300" height="160" rx="10" fill="#e8eef8"/>
    <path d="M-120 -40 H120 M-120 -10 H80 M-120 20 H110 M-120 50 H60" stroke="#8fa3bd" stroke-width="7" stroke-linecap="round"/>
    {t(0, 76, "只租不賣", 28, "#b4432f", 900, "middle")}
  </g>
  <g transform="translate(250 110)">
    <circle cx="0" cy="0" r="34" fill="none" stroke="#ffcf6e" stroke-width="8"/>
    <path d="M0 -34 V0 L24 16" stroke="#ffcf6e" stroke-width="8" stroke-linecap="round"/>
  </g>
  <g transform="translate(0 100)">
    {t(-240, 0, "所有權", 22, "#5ad1a8", 700)}
    {t(-120, 0, "位置", 22, "#5ad1a8", 700)}
    {t(0, 0, "終端用戶", 22, "#5ad1a8", 700)}
  </g>
</g>
<g>{t(150, 250, "只租不賣", 40, "#5ad1a8", 900)}{t(150, 294, "追蹤晶片流向", 28, "#d8fff0", 600)}</g>
'''
    return frame("輝達 AI 系統「只租不賣」", "#4fd1a5", body, "#0c1a20", "#24484a", "#7ef0c8")

def card_26_06():
    body = f'''
<rect width="1200" height="675" fill="#1a1430"/>
<path d="M0 460 Q300 400 600 450 T1200 440 V675 H0 Z" fill="#241b40"/>
<circle cx="360" cy="250" r="130" fill="#ffb648" opacity=".85"/>
<circle cx="840" cy="250" r="130" fill="#7ec8e3" opacity=".75"/>
<g transform="translate(600 320)">
  <circle cx="0" cy="0" r="170" fill="#0f0b1c" stroke="#ffcf6e" stroke-width="4"/>
  <circle cx="0" cy="0" r="150" fill="#241b40"/>
  <path d="M0 0 L0 -110 M0 0 L96 54 M0 0 L-96 54" stroke="#ffcf6e" stroke-width="10" stroke-linecap="round"/>
  <circle cx="0" cy="0" r="14" fill="#ffcf6e"/>
  <g>
    {t(0, -130, "9", 20, "#ffcf6e", 700, "middle")}{t(0, 162, "18", 20, "#7ec8e3", 700, "middle")}
    {t(146, 4, "12", 20, "#ffcf6e", 700, "middle")}{t(-146, 4, "24", 20, "#7ec8e3", 700, "middle")}
  </g>
</g>
<g transform="translate(240 470)">
  <rect x="-90" y="-40" width="180" height="80" rx="40" fill="#ffb648"/>
  {t(0, 10, "尖峰 +350%", 22, "#241b40", 800, "middle")}
</g>
<g transform="translate(960 470)">
  <rect x="-90" y="-40" width="180" height="80" rx="40" fill="#7ec8e3"/>
  {t(0, 10, "離峰半價", 22, "#10202b", 800, "middle")}
</g>
<g>{t(150, 250, "AI 尖峰電費", 40, "#ffcf6e", 900)}{t(150, 294, "排程大作戰", 28, "#fff3d4", 600)}</g>
'''
    return frame("DeepSeek 峰谷定價：尖峰漲 350%", "#ffb648", body, "#141026", "#3b2b58", "#ffcf6e")

def card_24_09():
    body = f'''
{sun(940, 140, 76, "#ff9e6b", .8)}
<g transform="translate(600 350)">
  <rect x="-300" y="-170" width="600" height="330" rx="22" fill="#1b1420" stroke="#ff9e6b" stroke-width="3"/>
  <g transform="translate(-150 0)">
    <circle cx="0" cy="0" r="92" fill="#ff6b4a"/>
    <path d="M0 -58 L18 -10 L70 0 L30 36 L42 88 L0 58 L-42 88 L-30 36 L-70 0 L-18 -10 Z" fill="#fff3d4"/>
  </g>
  <g transform="translate(90 -60)">
    <rect x="-100" y="-70" width="200" height="140" rx="10" fill="#e8eef8"/>
    <path d="M-70 -34 H70 M-70 -4 H50 M-70 26 H64" stroke="#8fa3bd" stroke-width="7" stroke-linecap="round"/>
    {t(0, 58, "授權訓練", 20, "#b4432f", 800, "middle")}
  </g>
  <g transform="translate(180 90)">
    <circle cx="-36" cy="0" r="40" fill="#ffcf6e"/>
    <circle cx="36" cy="0" r="40" fill="#ffcf6e"/>
    {t(-36, 10, "$", 38, "#5a3a18", 900, "middle")}
    {t(36, 10, "$", 38, "#5a3a18", 900, "middle")}
  </g>
  <g transform="translate(0 112)">
    {t(-180, 0, "每年 6,000 萬美元", 24, "#ffcf6e", 800)}
  </g>
</g>
<g>{t(150, 250, "你的廢文", 40, "#ff9e6b", 900)}{t(150, 294, "每年值多少？", 28, "#ffe9d9", 600)}</g>
'''
    return frame("Reddit 每年 6,000 萬美元授權", "#ff8f5e", body, "#1d1220", "#4d2a3a", "#ffcf6e")

def card_ever_02():
    body = f'''
{sun(930, 140, 76, "#c7b8ff", .7)}
<g transform="translate(600 350)">
  <rect x="-300" y="-170" width="600" height="330" rx="22" fill="#19162b" stroke="#a58cff" stroke-width="3"/>
  <g transform="translate(-100 0)">
    <rect x="-150" y="-130" width="300" height="280" rx="10" fill="#f4ead2"/>
    <path d="M-110 -90 H110 M-110 -50 H86 M-110 -10 H110 M-110 30 H70 M-110 70 H100 M-110 110 H54" stroke="#8fa3bd" stroke-width="9" stroke-linecap="round"/>
    <g fill="#b4432f">
      <rect x="-120" y="-104" width="8" height="28" rx="4"/><rect x="-120" y="-64" width="8" height="28" rx="4"/>
      <rect x="-120" y="-24" width="8" height="28" rx="4"/><rect x="-120" y="16" width="8" height="28" rx="4"/>
    </g>
    {t(-80, -58, "首先", 22, "#7a3f45", 700)}
    {t(-80, -18, "其次", 22, "#7a3f45", 700)}
    {t(-80, 22, "最後", 22, "#7a3f45", 700)}
    {t(-80, 102, "總而言之", 22, "#7a3f45", 700)}
  </g>
  <g transform="translate(210 20)">
    <rect x="-90" y="-130" width="180" height="260" rx="18" fill="#e8eef8"/>
    <rect x="-68" y="-108" width="136" height="70" rx="8" fill="#c7b8ff"/>
    {t(0, -64, "2,000 字", 24, "#19162b", 900, "middle")}
    <rect x="-68" y="-18" width="136" height="12" rx="6" fill="#8fa3bd"/>
    <rect x="-68" y="10" width="100" height="12" rx="6" fill="#8fa3bd"/>
    <rect x="-68" y="38" width="120" height="12" rx="6" fill="#8fa3bd"/>
    <rect x="-68" y="66" width="80" height="12" rx="6" fill="#8fa3bd"/>
  </g>
</g>
<g>{t(150, 250, "首先、其次", 38, "#c7b8ff", 900)}{t(150, 294, "最後⋯⋯", 28, "#e9e3ff", 600)}</g>
'''
    return frame("「首先、其次、最後」作文模板", "#a58cff", body, "#141126", "#3b2c63", "#c7b8ff")

def card_ever_03():
    body = f'''
{sun(930, 140, 76, "#ff9e9e", .7)}
<g transform="translate(600 350)">
  <rect x="-300" y="-170" width="600" height="330" rx="22" fill="#1d1420" stroke="#ff8f8f" stroke-width="3"/>
  <g transform="translate(-140 0)">
    <rect x="-100" y="-120" width="200" height="240" rx="34" fill="#e8eef8"/>
    <circle cx="-46" cy="-44" r="14" fill="#1d1420"/><circle cx="46" cy="-44" r="14" fill="#1d1420"/>
    <path d="M-42 20 Q0 56 42 20" stroke="#1d1420" stroke-width="10" fill="none" stroke-linecap="round"/>
    <rect x="-56" y="74" width="112" height="18" rx="9" fill="#ff8f8f"/>
  </g>
  <g transform="translate(170 -70)">
    <path d="M-140 -80 H80 Q120 -80 120 -40 V20 Q120 60 80 60 H-80 L-130 100 L-118 40 Q-120 40 -120 20 Z" fill="#fff3d4"/>
    {t(-96, -18, "你太棒了！", 28, "#b4432f", 900)}
    {t(-96, 22, "非常有洞察力", 20, "#7a3f45", 700)}
  </g>
  <g transform="translate(200 110)">
    <rect x="-120" y="-30" width="240" height="60" rx="30" fill="#1c3e3a"/>
    {t(-92, 8, "反對意見？", 22, "#5ad1a8", 700)}
    {t(76, 8, "0", 26, "#ff8f8f", 900, "middle")}
  </g>
</g>
<g>{t(150, 250, "無腦附和", 40, "#ff9e9e", 900)}{t(150, 294, "不是評審", 28, "#ffe0e0", 600)}</g>
'''
    return frame("「還需要我幫你什麼嗎？」與無腦附和", "#ff8f8f", body, "#1a1018", "#4a2433", "#ffb3b3")

scenes = {
  "card-23-01": card_23_01,
  "card-23-04": card_23_04,
  "card-23-06": card_23_06,
  "card-23-09": card_23_09,
  "card-23-10": card_23_10,
  "card-24-02": card_24_02,
  "card-24-03": card_24_03,
  "card-24-06": card_24_06,
  "card-24-07": card_24_07,
  "card-24-12": card_24_12,
  "card-25-01": card_25_01,
  "card-25-03": card_25_03,
  "card-25-05": card_25_05,
  "card-25-07": card_25_07,
  "card-26-01": card_26_01,
  "card-26-04": card_26_04,
  "card-26-06": card_26_06,
  "card-24-09": card_24_09,
  "card-ever-02": card_ever_02,
  "card-ever-03": card_ever_03,
}
for cid, fn in scenes.items():
    svg = fn()
    (OUT / f"{cid}.svg").write_text(svg, encoding="utf-8")
    print(cid, len(svg.encode("utf-8")))

# manifest 的 bytes 以實際檔案為準，避免重跑後契約測試失準。
manifest_path = ROOT / "src" / "data" / "card-assets.json"
if manifest_path.exists():
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    for asset in manifest.get("assets", []):
        file = OUT / f"{asset['id']}.svg"
        if file.exists():
            asset["bytes"] = file.stat().st_size
    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"updated {manifest_path.relative_to(ROOT)}")
