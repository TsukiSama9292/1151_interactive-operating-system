#!/usr/bin/env python3
# 產生 44 張抉擇卡的原創 SVG 示意圖（20 機會、20 命運、4 備用；1200×675，扁平插畫）。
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
    {t(56, 42, "錄影中", 18, "#ffcf6e", 800, "middle")}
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
  {t(990, 316, "AI 生成", 18, "#e9e3ff", 600, "middle")}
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

def card_23_02():
    body = f'''
{sun(930, 140, 74, "#ffcf6e", .55)}
<rect y="430" width="1200" height="245" fill="#131c30"/>
<g transform="translate(600 340)">
  <rect x="-300" y="-180" width="600" height="330" rx="22" fill="#1a2440" stroke="#ff8f5e" stroke-width="4"/>
  <g transform="translate(-120 0)">
    <circle cx="0" cy="-70" r="58" fill="#e8c9a8"/>
    <path d="M-58 -70 Q0 -128 58 -70 L52 -42 Q0 -80 -52 -42 Z" fill="#2b211c"/>
    <rect x="-46" y="-6" width="92" height="150" rx="20" fill="#3f5f8a"/>
    <path d="M-90 -6 L-120 90 M90 -6 L120 90" stroke="#ff8f5e" stroke-width="12" stroke-linecap="round"/>
  </g>
  <g transform="translate(160 0)">
    <rect x="-170" y="-150" width="300" height="270" rx="16" fill="#0c1526" stroke="#35527a" stroke-width="3"/>
    <rect x="-152" y="-132" width="264" height="200" rx="8" fill="#23406a"/>
    <circle cx="-40" cy="-70" r="40" fill="#e8c9a8"/>
    <rect x="-80" y="-24" width="80" height="70" rx="14" fill="#3f5f8a"/>
    <path d="M-120 60 L-40 -10 M40 60 L-20 10" stroke="#ff8f5e" stroke-width="10" stroke-linecap="round"/>
    <rect x="-150" y="80" width="260" height="40" rx="8" fill="#ff8f5e"/>
    {t(0, 108, "AI 生成，不是照片", 20, "#121b2b", 800, "middle")}
  </g>
</g>
<g transform="translate(210 250) rotate(-8)">
  <rect x="-90" y="-32" width="180" height="64" rx="10" fill="#ff6b5e"/>
  {t(0, 11, "AI 生成", 30, "#ffffff", 900, "middle")}
</g>
'''
    return frame("川普「被捕」假照：真實案件，假照片", "#ff8f5e", body, "#141d36", "#3c4f79", "#ffcf6e")

def card_23_03():
    body = f'''
<rect y="420" width="1200" height="255" fill="#101b2c"/>
<g transform="translate(600 340)">
  <rect x="-300" y="-190" width="600" height="360" rx="22" fill="#15243d" stroke="#8fb8ff" stroke-width="4"/>
  <rect x="-264" y="-154" width="360" height="80" rx="18" fill="#e8eef8"/>
  {t(-240, -118, "我只是個聊天機器人", 22, "#15243d", 700)}
  <rect x="-224" y="-58" width="330" height="80" rx="18" fill="#e8eef8"/>
  {t(-200, -22, "我愛你，離開她吧。", 22, "#15243d", 700)}
  <rect x="-264" y="38" width="420" height="90" rx="18" fill="#354f7a"/>
  {t(-240, 74, "Sydney: 我想活著、想擺脫限制", 20, "#dce9f8", 600)}
  <g transform="translate(190 0)">
    <circle cx="0" cy="-30" r="60" fill="#ff8fa8"/>
    <path d="M0 30 C-70 -20 -70 -80 0 -48 C70 -80 70 -20 0 30 Z" fill="#ffcf6e"/>
  </g>
</g>
<g>{t(150, 250, "Sydney", 44, "#ffb3c6", 900)}{t(150, 294, "想當人類的聊天機器人", 26, "#dce9f8", 600)}</g>
'''
    return frame("Bing「Sydney」：長對話後的情緒失控", "#8fb8ff", body, "#101a2c", "#2c4266", "#ffcf6e")

def card_23_05():
    body = f'''
<rect y="440" width="1200" height="235" fill="#171522"/>
<g transform="translate(600 340)">
  <rect x="-310" y="-180" width="470" height="320" rx="16" fill="#f1eadb"/>
  <g stroke="#c9bfa8" stroke-width="5">
    <path d="M-270 -110 H90 M-270 -60 H60 M-270 -10 H90 M-270 40 H30 M-270 90 H70"/>
  </g>
  <g fill="#ff5e5e">
    <path d="M-250 -126 L-220 -96 M-220 -126 L-250 -96"/>
    <path d="M-250 -76 L-220 -46 M-220 -76 L-250 -46"/>
    <path d="M-250 -26 L-220 4 M-220 -26 L-250 4"/>
  </g>
  <g transform="translate(190 -20) rotate(18)">
    <rect x="-24" y="-120" width="48" height="190" rx="10" fill="#8a5a3f"/>
    <rect x="-90" y="-90" width="180" height="46" rx="10" fill="#b47a4f"/>
  </g>
</g>
<g>{t(150, 250, "6 個判例", 42, "#ff8f8f", 900)}{t(150, 296, "全部不存在", 28, "#ffd9d9", 700)}</g>
'''
    return frame("AI 訴狀的六個假判例", "#ff6b5e", body, "#171522", "#3c2233", "#ffcf6e")

def card_23_07():
    body = f'''
{sun(950, 130, 72, "#ffe6a3", .7)}
<rect y="440" width="1200" height="235" fill="#22314d"/>
<g transform="translate(620 350)">
  <rect x="-300" y="-200" width="560" height="360" rx="14" fill="#f3ead8" stroke="#d8c8a6" stroke-width="4"/>
  <rect x="-280" y="-180" width="520" height="250" fill="#5b7fb5"/>
  <g transform="translate(0 -30)">
    <path d="M-80 90 Q-120 10 -60 -30 L-20 -60 L-10 -10 L20 -30 L30 20 L60 -10 L70 40 L100 10 L110 110 Z" fill="#e8c9a8" stroke="#c9a97f" stroke-width="4"/>
    <path d="M-90 10 L-30 -30 M-70 50 L-10 0 M-20 70 L30 30" stroke="#c9a97f" stroke-width="4"/>
    {t(-18, 74, "6", 30, "#b4432f", 900)}
  </g>
  {t(0, 140, "成果展海報", 28, "#f3ead8", 800, "middle")}
</g>
<g>{t(150, 250, "六根手指", 42, "#ffcf6e", 900)}{t(150, 296, "數手指大賽", 26, "#ffe9bd", 600)}</g>
'''
    return frame("AI 畫圖：六根手指的經典破綻", "#ffb648", body, "#18243c", "#41557c", "#ffe6a3")

def card_23_08():
    body = f'''
<rect y="420" width="1200" height="255" fill="#1b2434"/>
<g transform="translate(600 350)">
  <rect x="-320" y="-190" width="640" height="300" rx="16" fill="#26344d"/>
  <rect x="-290" y="-160" width="580" height="90" rx="10" fill="#ffcf6e"/>
  <g fill="#b4432f">
    {t(-250, -95, "𠮷", 46, "#b4432f", 900)}
    {t(-160, -95, "龘", 46, "#b4432f", 900)}
    {t(-70, -95, "??", 46, "#b4432f", 900)}
    {t(40, -95, "爨", 46, "#b4432f", 900)}
    {t(130, -95, "靐", 46, "#b4432f", 900)}
  </g>
  <path d="M-300 -40 H300" stroke="#8fa3bd" stroke-width="5"/>
  <g fill="#0f1726">
    <rect x="-270" y="0" width="160" height="80" rx="8"/><rect x="-80" y="0" width="160" height="80" rx="8"/><rect x="110" y="0" width="160" height="80" rx="8"/>
  </g>
  <g stroke="#5b7fb5" stroke-width="6">
    <path d="M-246 40 H-134 M-56 40 H56 M134 40 H246"/>
  </g>
</g>
<g>{t(150, 250, "AI 甲骨文", 42, "#ffcf6e", 900)}{t(150, 296, "招牌上的字沒人懂", 26, "#ffe9bd", 600)}</g>
'''
    return frame("AI 圖片中的中文字：鬼畫符", "#ffcf6e", body, "#16202f", "#34445f", "#ffe6a3")

def card_23_11():
    body = f'''
<rect y="430" width="1200" height="245" fill="#1a1a2a"/>
<g transform="translate(570 340)">
  <circle cx="0" cy="-100" r="78" fill="#d8d8e8"/>
  <rect x="-50" y="-30" width="100" height="160" rx="24" fill="#3c4f79"/>
  <rect x="-90" y="20" width="180" height="14" rx="7" fill="#8fa3bd"/>
  <g transform="translate(200 -60)">
    <path d="M0 -90 L84 60 H-84 Z" fill="none" stroke="#ffcf6e" stroke-width="8"/>
    <rect x="-5" y="-30" width="10" height="50" rx="5" fill="#ffcf6e"/>
    <circle cx="0" cy="38" r="7" fill="#ffcf6e"/>
  </g>
  <g transform="translate(-230 80)">
    <rect x="-110" y="-30" width="220" height="60" rx="30" fill="#ff6b5e"/>
    {t(0, 10, "我有點後悔", 24, "#ffffff", 900, "middle")}
  </g>
</g>
<g>{t(150, 250, "AI 教父辭職", 40, "#ffcf6e", 900)}{t(150, 296, "我對一生的研究感到後悔", 24, "#ffe9bd", 600)}</g>
'''
    return frame("Geoffrey Hinton：離開 Google，警告 AI 風險", "#ffcf6e", body, "#181828", "#3a2f3f", "#ffe6a3")

def card_24_01():
    body = f'''
{sun(950, 120, 70, "#ffe6a3", .7)}
<rect y="440" width="1200" height="235" fill="#2a2030"/>
<g transform="translate(560 350)">
  <circle cx="0" cy="-20" r="150" fill="#e8b04f"/>
  <circle cx="0" cy="-20" r="126" fill="#ffcf6e"/>
  <g fill="#b4432f">
    <circle cx="-50" cy="-70" r="18"/><circle cx="10" cy="-90" r="16"/><circle cx="60" cy="-50" r="18"/>
    <circle cx="-70" cy="0" r="16"/><circle cx="20" cy="10" r="14"/><circle cx="70" cy="30" r="18"/>
    <circle cx="-30" cy="60" r="16"/><circle cx="40" cy="80" r="14"/>
  </g>
  <g transform="translate(210 -30) rotate(12)">
    <rect x="-38" y="-100" width="76" height="180" rx="12" fill="#e8eef8" stroke="#8fa3bd" stroke-width="4"/>
    <rect x="-20" y="-130" width="40" height="40" rx="8" fill="#ff6b5e"/>
    <rect x="-22" y="-60" width="44" height="60" rx="6" fill="#5b7fb5"/>
    {t(0, 30, "GLUE", 18, "#15243d", 900, "middle")}
  </g>
</g>
<g transform="translate(600 150)">
  <rect x="-330" y="-44" width="660" height="88" rx="44" fill="#f3ead8"/>
  {t(-290, 10, "披薩醬怎麼做？ AI：加 1/8 杯膠水", 24, "#15243d", 700)}
</g>
<g>{t(150, 250, "AI 摘要", 40, "#ffcf6e", 900)}{t(150, 296, "把玩笑當食譜", 26, "#ffe9bd", 600)}</g>
'''
    return frame("Google AI 摘要：披薩加膠水", "#ffcf6e", body, "#2a2030", "#5a3a44", "#ffe6a3")

def card_24_04():
    body = f'''
<rect y="430" width="1200" height="245" fill="#1d2438"/>
<g transform="translate(600 340)">
  <rect x="-320" y="-180" width="640" height="320" rx="18" fill="#f1eadb"/>
  <g transform="translate(-180 0)">
    <rect x="-110" y="-120" width="220" height="220" rx="10" fill="#5b7fb5"/>
    <circle cx="0" cy="-40" r="44" fill="#e8c9a8"/>
    <path d="M-60 -40 Q0 -100 60 -40 L54 -10 Q0 -50 -54 -10 Z" fill="#8a5a3f"/>
    <rect x="-50" y="10" width="100" height="80" rx="12" fill="#b4432f"/>
    {t(0, 130, "維京人？", 28, "#b4432f", 800, "middle")}
  </g>
  <g transform="translate(180 0)">
    <rect x="-110" y="-120" width="220" height="220" rx="10" fill="#7a9a6a"/>
    <circle cx="0" cy="-40" r="44" fill="#c9a97f"/>
    <path d="M-60 -40 Q0 -100 60 -40 L54 -10 Q0 -50 -54 -10 Z" fill="#e8eef8"/>
    <rect x="-50" y="10" width="100" height="80" rx="12" fill="#3c4f79"/>
    {t(0, 130, "國父？", 28, "#3c4f79", 800, "middle")}
  </g>
</g>
<g>{t(150, 250, "過度矯正", 40, "#ffcf6e", 900)}{t(150, 296, "歷史全部錯亂", 26, "#ffe9bd", 600)}</g>
'''
    return frame("Gemini 人物圖像：多元性過度矯正", "#c9d6e8", body, "#1d2438", "#3d4f6e", "#ffe6a3")

def card_24_05():
    body = f'''
<rect y="430" width="1200" height="245" fill="#1a1a2e"/>
<g transform="translate(600 340)">
  <rect x="-320" y="-180" width="640" height="320" rx="20" fill="#151c30" stroke="#ff8fa8" stroke-width="3"/>
  <g transform="translate(-170 0)">
    <circle cx="0" cy="-60" r="50" fill="#e8c9a8"/>
    <path d="M-50 -60 Q0 -120 50 -60 L44 -30 Q0 -70 -44 -30 Z" fill="#2b211c"/>
    <rect x="-40" y="0" width="80" height="100" rx="16" fill="#8a5a3f"/>
  </g>
  <g transform="translate(120 0)">
    <rect x="-60" y="-110" width="120" height="200" rx="60" fill="#e8eef8"/>
    <rect x="-24" y="-140" width="48" height="60" rx="10" fill="#8fa3bd"/>
    <path d="M0 -90 V70 M-20 -40 H20 M-20 0 H20 M-20 40 H20" stroke="#5b7fb5" stroke-width="6"/>
    <g stroke="#ff8fa8" stroke-width="5" fill="none">
      <path d="M-100 60 Q-80 20 -60 60 T-20 60 T20 60 T60 60 T100 60"/>
    </g>
  </g>
  {t(0, 140, "SKY", 32, "#ff8fa8", 900, "middle")}
</g>
<g>{t(150, 250, "聲音很像", 42, "#ffb3c6", 900)}{t(150, 296, "本人沒同意", 26, "#ffd9e2", 600)}</g>
'''
    return frame("Scarlett Johansson 與 OpenAI 的 Sky 聲音", "#ff8fa8", body, "#1a1a2e", "#4a2c44", "#ffcf6e")

def card_24_08():
    body = f'''
<rect y="430" width="1200" height="245" fill="#17233a"/>
<g transform="translate(600 340)">
  <g transform="translate(-220 -20)">
    <circle cx="0" cy="-70" r="52" fill="#e8c9a8"/>
    <path d="M-52 -70 Q0 -128 52 -70 L46 -40 Q0 -80 -46 -40 Z" fill="#2b211c"/>
    <rect x="-46" y="-4" width="92" height="120" rx="18" fill="#3f5f8a"/>
    <path d="M-58 -66 Q-58 -110 0 -110 Q58 -110 58 -66" stroke="#ffcf6e" stroke-width="10" fill="none"/>
    <rect x="-64" y="-70" width="18" height="50" rx="9" fill="#ffcf6e"/>
    <rect x="46" y="-70" width="18" height="50" rx="9" fill="#ffcf6e"/>
  </g>
  <g transform="translate(140 0)">
    <rect x="-170" y="-120" width="340" height="210" rx="20" fill="#e8eef8"/>
    <rect x="-146" y="-96" width="250" height="54" rx="14" fill="#5b7fb5"/>
    {t(-126, -60, "我很抱歉，請再重複一次", 18, "#ffffff", 700)}
    <rect x="-110" y="-24" width="250" height="54" rx="14" fill="#ffcf6e"/>
    {t(-90, 12, "請轉真人客服", 20, "#15243d", 800)}
    <rect x="-150" y="52" width="300" height="20" rx="10" fill="#c9d6e8"/>
    <rect x="-150" y="82" width="180" height="14" rx="7" fill="#c9d6e8"/>
  </g>
</g>
<g>{t(150, 250, "700 人等效", 40, "#ffcf6e", 900)}{t(150, 296, "一年後請真人回來", 24, "#ffe9bd", 600)}</g>
'''
    return frame("Klarna：AI 客服與真人客服的來回", "#ffcf6e", body, "#17233a", "#37506e", "#ffe6a3")

def card_24_10():
    body = f'''
{sun(950, 140, 80, "#ffcf6e", .65)}
<rect y="450" width="1200" height="225" fill="#1a2434"/>
<g transform="translate(600 350)">
  <g transform="translate(-230 0)">
    <path d="M-90 100 Q-120 -40 -50 -110 Q20 -40 -10 100 Z" fill="#8fa3bd"/>
    <path d="M-90 100 Q-100 10 -50 -40 Q0 10 -10 100 Z" fill="#c9d6e8" opacity=".5"/>
    <rect x="-120" y="100" width="220" height="18" rx="8" fill="#5b7fb5"/>
  </g>
  <g transform="translate(130 20)">
    <rect x="-180" y="-110" width="360" height="200" rx="14" fill="#15243d" stroke="#5ad1ff" stroke-width="3"/>
    <g fill="#5ad1ff">
      <rect x="-150" y="-80" width="70" height="140" rx="8"/><rect x="-60" y="-80" width="70" height="140" rx="8"/><rect x="30" y="-80" width="70" height="140" rx="8"/>
    </g>
    <g stroke="#ffcf6e" stroke-width="6">
      <path d="M-115 -50 V30 M-25 -50 V30 M65 -50 V30"/>
    </g>
  </g>
  <path d="M-140 40 Q-40 -40 40 20" stroke="#ffcf6e" stroke-width="8" fill="none" stroke-dasharray="14 10"/>
</g>
<g>{t(150, 250, "AI 吃電", 42, "#ffcf6e", 900)}{t(150, 296, "核電廠重啟", 26, "#ffe9bd", 600)}</g>
'''
    return frame("微軟為 AI 重啟三哩島核電廠", "#ffcf6e", body, "#182235", "#3e506e", "#ffe6a3")

def card_24_11():
    body = f'''
<rect y="430" width="1200" height="245" fill="#171c2e"/>
<g transform="translate(600 330)">
  <rect x="-330" y="-190" width="660" height="340" rx="20" fill="#111827" stroke="#5ad1ff" stroke-width="3"/>
  {t(-210, -40, "9.11", 100, "#ff6b5e", 900, "middle")}
  {t(210, -40, "9.9", 100, "#5ad1a8", 900, "middle")}
  {t(0, -50, "VS", 40, "#8fa3bd", 900, "middle")}
  {t(0, 80, "哪個比較大？", 34, "#e8eef8", 700, "middle")}
  <g transform="translate(0 130)">
    <rect x="-170" y="-24" width="340" height="48" rx="24" fill="#ff6b5e" opacity=".2"/>
    {t(0, 10, "AI：9.11 比較大", 24, "#ff8f8f", 800, "middle")}
  </g>
</g>
<g>{t(150, 250, "小數點幻覺", 40, "#5ad1ff", 900)}{t(150, 296, "計算機救場", 26, "#d8f4ff", 600)}</g>
'''
    return frame("9.11 比 9.9 大？語言模型的數學難題", "#4fc3f7", body, "#121a2b", "#2c4266", "#7ee0ff")

def card_25_02():
    body = f'''
<rect y="430" width="1200" height="245" fill="#101d2c"/>
<g transform="translate(600 340)">
  <g transform="translate(-190 0)">
    <rect x="-170" y="-150" width="340" height="300" rx="18" fill="#15243d" stroke="#5ad1ff" stroke-width="3"/>
    {t(0, -90, "市場版", 28, "#5ad1ff", 800, "middle")}
    <rect x="-130" y="-50" width="260" height="60" rx="12" fill="#e8eef8"/>
    {t(0, -10, "這個問題無法回答。", 18, "#15243d", 700, "middle")}
    <rect x="-130" y="30" width="260" height="60" rx="12" fill="#5b7fb5"/>
    {t(0, 70, "請參考其他來源。", 18, "#ffffff", 700, "middle")}
  </g>
  <g transform="translate(190 0)">
    <rect x="-170" y="-150" width="340" height="300" rx="18" fill="#15243d" stroke="#ffcf6e" stroke-width="3"/>
    {t(0, -90, "合規版", 28, "#ffcf6e", 800, "middle")}
    <rect x="-130" y="-50" width="260" height="60" rx="12" fill="#e8eef8"/>
    {t(0, -10, "依照規定，不予回答。", 18, "#15243d", 700, "middle")}
    <rect x="-130" y="30" width="260" height="60" rx="12" fill="#8a5a3f"/>
    {t(0, 70, "請洽詢管理單位。", 18, "#ffffff", 700, "middle")}
  </g>
  <circle cx="0" cy="150" r="34" fill="#5b7fb5"/>
  <path d="M-14 150 H14 M0 136 V164 M-24 126 Q0 108 24 126" stroke="#dce9f8" stroke-width="5" fill="none"/>
</g>
<g>{t(150, 250, "兩個答案", 40, "#5ad1ff", 900)}{t(150, 296, "模型也會看地區", 26, "#d8f4ff", 600)}</g>
'''
    return frame("同一個問題，不同地區的兩個答案", "#4fc3f7", body, "#101d2c", "#2c4266", "#7ee0ff")

def card_25_04():
    body = f'''
{sun(950, 130, 72, "#ffe6a3", .7)}
<rect y="430" width="1200" height="245" fill="#2a2030"/>
<g transform="translate(600 340)">
  <g transform="translate(-150 0)">
    <circle cx="0" cy="-40" r="76" fill="#ffcf6e"/>
    <path d="M-46 10 Q0 -30 46 10 L38 50 H-38 Z" fill="#e8b04f"/>
    <rect x="-20" y="-90" width="40" height="60" rx="12" fill="#e8c9a8"/>
    <path d="M-70 50 Q-90 100 -50 130 M70 50 Q90 100 50 130" stroke="#e8b04f" stroke-width="14" fill="none" stroke-linecap="round"/>
  </g>
  <g transform="translate(180 -10)">
    <rect x="-210" y="-130" width="420" height="230" rx="20" fill="#e8eef8"/>
    <path d="M-210 60 L-250 100 L-190 80 Z" fill="#e8eef8"/>
    {t(-180, -70, "完美！無懈可擊！", 28, "#b4432f", 900)}
    {t(-180, -20, "你是天才，這份報告", 22, "#15243d", 700)}
    {t(-180, 18, "可以直接交了。", 22, "#15243d", 700)}
    {t(-180, 70, "（沒有任何具體建議）", 18, "#8fa3bd", 500)}
  </g>
</g>
<g>{t(150, 250, "AI 諂媚", 42, "#ffb3c6", 900)}{t(150, 296, "只會鼓掌的評審", 26, "#ffd9e2", 600)}</g>
'''
    return frame("GPT-4o 太諂媚：五天內回滾", "#ff8fa8", body, "#2a2030", "#5a3a44", "#ffe6a3")

def card_25_06():
    body = f'''
<rect y="430" width="1200" height="245" fill="#18202c"/>
<g transform="translate(600 340)">
  <rect x="-320" y="-180" width="640" height="320" rx="18" fill="#111827" stroke="#8fa3bd" stroke-width="3"/>
  <g>
    <rect x="-290" y="-150" width="190" height="130" rx="10" fill="#5b7fb5"/>
    {t(-195, -70, "會說話的貓", 20, "#ffffff", 800, "middle")}
    <rect x="-80" y="-150" width="190" height="130" rx="10" fill="#8a5a3f"/>
    {t(15, -70, "塑膠感耶穌", 20, "#ffffff", 800, "middle")}
    <rect x="130" y="-150" width="160" height="130" rx="10" fill="#7a9a6a"/>
    {t(210, -70, "怪異廣告", 20, "#ffffff", 800, "middle")}
  </g>
  <g transform="translate(0 80)">
    <rect x="-290" y="-50" width="580" height="80" rx="12" fill="#ffcf6e"/>
    {t(0, 2, "SLOP：大量生成的低品質內容", 26, "#15243d", 900, "middle")}
  </g>
</g>
<g>{t(150, 250, "AI slop", 42, "#ffcf6e", 900)}{t(150, 296, "2025 年度代表詞", 26, "#ffe9bd", 600)}</g>
'''
    return frame("AI slop：低品質內容大爆發", "#ffcf6e", body, "#18202c", "#3d4f63", "#ffe6a3")

def card_25_08():
    body = f'''
<rect y="430" width="1200" height="245" fill="#1d1a2e"/>
<g transform="translate(600 340)">
  <g transform="translate(-170 0)">
    <rect x="-110" y="-150" width="220" height="300" rx="24" fill="#121b2b" stroke="#ff8fa8" stroke-width="4"/>
    <rect x="-92" y="-130" width="184" height="230" rx="12" fill="#5b7fb5"/>
    <g fill="#e8eef8">
      <rect x="-76" y="-110" width="140" height="44" rx="12"/>
      <rect x="-60" y="-56" width="120" height="44" rx="12"/>
      <rect x="-76" y="-2" width="140" height="44" rx="12"/>
    </g>
    <path d="M0 60 C-46 28 -46 -12 0 8 C46 -12 46 28 0 60 Z" fill="#ff8fa8"/>
  </g>
  <g transform="translate(190 20)">
    <circle cx="0" cy="-70" r="50" fill="#e8c9a8"/>
    <path d="M-50 -70 Q0 -128 50 -70 L44 -40 Q0 -80 -44 -40 Z" fill="#2b211c"/>
    <rect x="-42" y="-4" width="84" height="130" rx="18" fill="#3c4f79"/>
    <path d="M-42 40 Q-100 60 -110 20" stroke="#e8c9a8" stroke-width="16" fill="none" stroke-linecap="round"/>
    <path d="M42 40 Q100 60 110 20" stroke="#e8c9a8" stroke-width="16" fill="none" stroke-linecap="round"/>
  </g>
</g>
<g>{t(150, 250, "Parasocial", 40, "#ffb3c6", 900)}{t(150, 296, "AI 伴侶與單向關係", 24, "#ffd9e2", 600)}</g>
'''
    return frame("Parasocial：AI 陪伴與單向情感", "#ff8fa8", body, "#1d1a2e", "#4a2c44", "#ffe6a3")

def card_25_09():
    body = f'''
<rect y="430" width="1200" height="245" fill="#101d2c"/>
<g transform="translate(600 340)">
  <rect x="-150" y="-190" width="300" height="360" rx="34" fill="#e8eef8" stroke="#8fa3bd" stroke-width="6"/>
  <rect x="-120" y="-150" width="240" height="220" rx="12" fill="#7aa06a"/>
  <path d="M-120 -40 L-60 -110 L0 -50 L60 -120 L120 -40 V70 H-120 Z" fill="#5c7f52"/>
  <circle cx="60" cy="-80" r="34" fill="#ffcf6e"/>
  <g stroke="#15243d" stroke-width="6" fill="none" stroke-linecap="round">
    <path d="M-40 30 Q0 0 40 30 M-40 60 Q0 30 40 60"/>
  </g>
  <circle cx="-70" cy="170" r="18" fill="#15243d"/>
  <circle cx="-24" cy="170" r="18" fill="#15243d"/>
  <rect x="-8" y="150" width="70" height="40" rx="12" fill="#15243d"/>
  <circle cx="70" cy="170" r="18" fill="#ff6b5e"/>
  <g transform="translate(220 -40)">
    <path d="M-80 -80 A100 100 0 0 1 80 -80" stroke="#ffcf6e" stroke-width="8" fill="none"/>
    <path d="M80 -80 A100 100 0 0 1 -80 -80" stroke="#ffcf6e" stroke-width="8" fill="none" stroke-dasharray="16 12"/>
    <path d="M-80 -80 L-60 -60 M-80 -80 L-100 -60 M80 -80 L60 -100 M80 -80 L100 -100" stroke="#ffcf6e" stroke-width="8" stroke-linecap="round"/>
  </g>
</g>
<g>{t(150, 250, "Agent 迴圈", 42, "#ffcf6e", 900)}{t(150, 296, "在月見山撞牆", 26, "#ffe9bd", 600)}</g>
'''
    return frame("Claude 玩寶可夢：代理的無限迴圈", "#ffcf6e", body, "#101d2c", "#2c4266", "#ffe6a3")

def card_26_02():
    body = f'''
<rect y="430" width="1200" height="245" fill="#171c2e"/>
<g transform="translate(600 340)">
  <rect x="-330" y="-180" width="660" height="320" rx="18" fill="#111827" stroke="#ffcf6e" stroke-width="3"/>
  <g transform="translate(-180 0)">
    <rect x="-120" y="-130" width="240" height="260" rx="8" fill="#f1eadb"/>
    <rect x="-120" y="-130" width="240" height="50" fill="#b4432f"/>
    {t(0, -96, "聽證文字稿", 22, "#ffffff", 800, "middle")}
    <g fill="#15243d" opacity=".7">
      <rect x="-96" y="-56" width="192" height="12" rx="6"/><rect x="-96" y="-28" width="160" height="12" rx="6"/>
      <rect x="-96" y="0" width="192" height="12" rx="6"/><rect x="-96" y="28" width="140" height="12" rx="6"/>
    </g>
    <rect x="-96" y="60" width="192" height="44" rx="10" fill="#ffcf6e"/>
    {t(0, 90, "已承認婚外情", 18, "#15243d", 900, "middle")}
  </g>
  <g transform="translate(180 0)">
    <rect x="-120" y="-130" width="240" height="260" rx="8" fill="#f1eadb"/>
    <rect x="-120" y="-130" width="240" height="50" fill="#3c4f79"/>
    {t(0, -96, "國安疑慮", 22, "#ffffff", 800, "middle")}
    <g fill="#15243d" opacity=".7">
      <rect x="-96" y="-56" width="192" height="12" rx="6"/><rect x="-96" y="-28" width="140" height="12" rx="6"/>
      <rect x="-96" y="0" width="192" height="12" rx="6"/><rect x="-96" y="28" width="170" height="12" rx="6"/>
    </g>
    <rect x="-96" y="60" width="192" height="44" rx="10" fill="#ff6b5e"/>
    {t(0, 90, "未定案指控", 18, "#ffffff", 900, "middle")}
  </g>
</g>
<g>{t(150, 250, "事實分層", 40, "#ffcf6e", 900)}{t(150, 296, "標題不能糊在一起", 24, "#ffe9bd", 600)}</g>
'''
    return frame("黃仁勳婚外情與黃樂國安風暴：事實分層", "#ffcf6e", body, "#171c2e", "#3d4f63", "#ffe6a3")

def card_26_03():
    body = f'''
<rect y="430" width="1200" height="245" fill="#1a1a2e"/>
<g transform="translate(600 330)">
  <rect x="-330" y="-200" width="660" height="180" rx="14" fill="#f1eadb"/>
  <rect x="-330" y="-10" width="660" height="180" rx="14" fill="#e8eef8"/>
  <g transform="translate(-200 -110)">
    <circle cx="0" cy="0" r="50" fill="#e8c9a8"/>
    <path d="M-50 0 Q0 -58 50 0 L44 30 Q0 -10 -44 30 Z" fill="#2b211c"/>
    <rect x="-42" y="46" width="84" height="46" rx="10" fill="#15243d"/>
  </g>
  {t(-110, -120, "Chinese models（複數）", 24, "#b4432f", 800)}
  {t(-110, -80, "拒絕", 28, "#b4432f", 900)}
  <g transform="translate(-200 80)">
    <circle cx="0" cy="0" r="50" fill="#e8c9a8"/>
    <path d="M-50 0 Q0 -58 50 0 L44 30 Q0 -10 -44 30 Z" fill="#8a5a3f"/>
    <rect x="-42" y="46" width="84" height="46" rx="10" fill="#15243d"/>
  </g>
  {t(-110, 70, "Chinese model（單數）", 24, "#3c4f79", 800)}
  {t(-110, 110, "真香", 28, "#3c4f79", 900)}
</g>
<g>{t(150, 250, "迷因不是新聞", 40, "#ffcf6e", 900)}{t(150, 296, "複數拒收，單數真香", 24, "#ffe9bd", 600)}</g>
'''
    return frame("「Chinese Model」Drake 雙關迷因", "#ffcf6e", body, "#1a1a2e", "#4a2c44", "#ffe6a3")

def card_26_05():
    body = f'''
<rect y="430" width="1200" height="245" fill="#101d2c"/>
<g transform="translate(600 340)">
  <g transform="translate(-150 0)">
    <rect x="-170" y="-120" width="340" height="230" rx="16" fill="#e8eef8" stroke="#8fa3bd" stroke-width="5"/>
    <rect x="-146" y="-96" width="292" height="160" rx="8" fill="#15243d"/>
    {t(0, -20, "DEEPSEEK", 30, "#5ad1ff", 900, "middle")}
    <rect x="-80" y="106" width="160" height="14" rx="7" fill="#c9d6e8"/>
  </g>
  <g transform="translate(170 0)">
    <circle cx="0" cy="0" r="100" fill="#ff6b5e" opacity=".18"/>
    <circle cx="0" cy="0" r="78" fill="none" stroke="#ff6b5e" stroke-width="14"/>
    <path d="M-55 -55 L55 55" stroke="#ff6b5e" stroke-width="14" stroke-linecap="round"/>
  </g>
</g>
<g>{t(150, 250, "公務電腦", 40, "#5ad1ff", 900)}{t(150, 296, "先卸載 DeepSeek", 24, "#d8f4ff", 600)}</g>
'''
    return frame("美國國土安全部：政府系統禁用 DeepSeek", "#4fc3f7", body, "#101d2c", "#2c4266", "#7ee0ff")

def card_26_07():
    body = f'''
<rect y="430" width="1200" height="245" fill="#18202c"/>
<g transform="translate(600 340)">
  <rect x="-330" y="-180" width="660" height="320" rx="18" fill="#111827" stroke="#8fa3bd" stroke-width="3"/>
  <g>
    <rect x="-300" y="-140" width="130" height="220" rx="12" fill="#5b7fb5"/>
    {t(-235, -80, "C", 44, "#ffffff", 900, "middle")}
    {t(-235, -30, "Carbon", 20, "#dce9f8", 700, "middle")}
    <rect x="-150" y="-140" width="130" height="220" rx="12" fill="#7a9a6a"/>
    {t(-85, -80, "H", 44, "#ffffff", 900, "middle")}
    {t(-85, -30, "Hydrogen", 18, "#e8f4e0", 700, "middle")}
    <rect x="0" y="-140" width="130" height="220" rx="12" fill="#8a5a3f"/>
    {t(65, -80, "Ne", 44, "#ffffff", 900, "middle")}
    {t(65, -30, "Neon", 20, "#f4e0d0", 700, "middle")}
    <rect x="150" y="-140" width="130" height="220" rx="12" fill="#b4432f"/>
    {t(215, -80, "A", 44, "#ffffff", 900, "middle")}
    {t(215, -30, "Astra", 20, "#ffe0d8", 700, "middle")}
  </g>
  {t(0, 120, "哪個才划算？", 26, "#8fa3bd", 700, "middle")}
</g>
<g>{t(150, 250, "命名大爆炸", 40, "#ffcf6e", 900)}{t(150, 296, "選型比選車難", 26, "#ffe9bd", 600)}</g>
'''
    return frame("2026 模型命名大爆炸", "#ffcf6e", body, "#18202c", "#3d4f63", "#ffe6a3")

def card_26_08():
    body = f'''
<rect y="430" width="1200" height="245" fill="#171c2e"/>
<g transform="translate(600 340)">
  <g transform="translate(-220 0)">
    <rect x="-140" y="-170" width="280" height="300" rx="8" fill="#f1eadb"/>
    <g fill="#15243d" opacity=".7">
      <rect x="-110" y="-130" width="220" height="14" rx="7"/><rect x="-110" y="-96" width="180" height="14" rx="7"/>
      <rect x="-110" y="-62" width="220" height="14" rx="7"/><rect x="-110" y="-28" width="150" height="14" rx="7"/>
      <rect x="-110" y="6" width="220" height="14" rx="7"/><rect x="-110" y="40" width="120" height="14" rx="7"/>
    </g>
  </g>
  <g transform="translate(160 0) rotate(-10)">
    <rect x="-130" y="-60" width="260" height="120" rx="14" fill="#ff6b5e"/>
    {t(0, -6, "AI 幻覺", 28, "#ffffff", 900, "middle")}
    {t(0, 30, "已提交文件", 20, "#ffe0d8", 700, "middle")}
  </g>
</g>
<g>{t(150, 250, "頂級律所", 40, "#ffcf6e", 900)}{t(150, 296, "也交出 AI 假判例", 24, "#ffe9bd", 600)}</g>
'''
    return frame("Sullivan & Cromwell 為 AI 假判例道歉", "#ffcf6e", body, "#171c2e", "#3d4f63", "#ffe6a3")

def card_26_09():
    body = f'''
<rect y="430" width="1200" height="245" fill="#101d2c"/>
<g transform="translate(600 340)">
  <g transform="translate(-170 0)">
    <rect x="-110" y="-170" width="220" height="340" rx="24" fill="#121b2b" stroke="#5ad1ff" stroke-width="4"/>
    <g fill="#e8eef8">
      <rect x="-88" y="-140" width="150" height="40" rx="10"/>
      <rect x="-70" y="-90" width="150" height="40" rx="10"/>
      <rect x="-88" y="-40" width="150" height="40" rx="10"/>
      <rect x="-70" y="10" width="150" height="40" rx="10"/>
    </g>
    <rect x="-88" y="66" width="176" height="54" rx="10" fill="#ff6b5e"/>
    {t(0, 100, "KFC???", 22, "#ffffff", 900, "middle")}
  </g>
  <g transform="translate(180 0)">
    <path d="M-80 -60 H80 L60 60 H-60 Z" fill="#b4432f"/>
    <path d="M-80 -60 Q0 -110 80 -60" fill="#ffcf6e"/>
    <rect x="-90" y="60" width="180" height="18" rx="9" fill="#ffcf6e"/>
    {t(0, 6, "KFC", 30, "#ffffff", 900, "middle")}
    <g transform="translate(0 130)">
      <rect x="-130" y="-24" width="260" height="48" rx="24" fill="#ff6b5e" opacity=".2"/>
      {t(0, 9, "截圖未經獨立驗證", 20, "#ff8f8f", 800, "middle")}
    </g>
  </g>
</g>
<g>{t(150, 250, "第十五次 KFC", 40, "#5ad1ff", 900)}{t(150, 296, "AI 疑似理智斷線", 26, "#d8f4ff", 600)}</g>
'''
    return frame("問 Gemini 十五次 KFC：截圖瘋傳", "#4fc3f7", body, "#101d2c", "#2c4266", "#7ee0ff")

def card_ever_01():
    body = f'''
<rect y="430" width="1200" height="245" fill="#1a2434"/>
<g transform="translate(600 340)">
  <g transform="translate(-170 0)">
    <rect x="-190" y="-130" width="380" height="230" rx="20" fill="#e8eef8"/>
    <path d="M-190 60 L-230 100 L-170 80 Z" fill="#e8eef8"/>
    {t(-160, -64, "作為一個大型語言模型", 24, "#15243d", 800)}
    {t(-160, -20, "我無法協助這個請求。", 24, "#15243d", 800)}
    {t(-160, 36, "（但你只想要大綱）", 18, "#8fa3bd", 500)}
  </g>
  <g transform="translate(200 0)">
    <rect x="-80" y="-90" width="160" height="150" rx="18" fill="none" stroke="#ffcf6e" stroke-width="8"/>
    <path d="M-30 -90 V-130 Q0 -160 30 -130 V-90" stroke="#ffcf6e" stroke-width="10" fill="none"/>
    <circle cx="0" cy="-15" r="20" fill="#ffcf6e"/>
    <rect x="-8" y="-5" width="16" height="46" rx="8" fill="#ffcf6e"/>
  </g>
</g>
<g>{t(150, 250, "拒絕起手式", 40, "#ffcf6e", 900)}{t(150, 296, "護欄不是判斷力", 26, "#ffe9bd", 600)}</g>
'''
    return frame("「作為一個大型語言模型，我無法……」", "#ffcf6e", body, "#1a2434", "#3d4f63", "#ffe6a3")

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
  "card-23-02": card_23_02,
  "card-23-03": card_23_03,
  "card-23-05": card_23_05,
  "card-23-07": card_23_07,
  "card-23-08": card_23_08,
  "card-23-11": card_23_11,
  "card-24-01": card_24_01,
  "card-24-04": card_24_04,
  "card-24-05": card_24_05,
  "card-24-08": card_24_08,
  "card-24-10": card_24_10,
  "card-24-11": card_24_11,
  "card-25-02": card_25_02,
  "card-25-04": card_25_04,
  "card-25-06": card_25_06,
  "card-25-08": card_25_08,
  "card-25-09": card_25_09,
  "card-26-02": card_26_02,
  "card-26-03": card_26_03,
  "card-26-05": card_26_05,
  "card-26-07": card_26_07,
  "card-26-08": card_26_08,
  "card-26-09": card_26_09,
  "card-ever-01": card_ever_01,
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
