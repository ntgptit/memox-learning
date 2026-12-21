"""Bộ khối chung cho các màn concept của site học (một file HTML responsive mỗi màn). Tên app lấy từ APP_NAME."""
import os

ROOT = os.path.dirname(os.path.abspath(__file__))
# Font cài cục bộ để chụp ảnh không cần mạng: `npm i --no-save` trong thư mục này, hoặc trỏ SB_NODE_MODULES tới node_modules có sẵn.
NM = os.environ.get('SB_NODE_MODULES', os.path.join(ROOT, 'node_modules'))
FS = f'{NM}/@fontsource/be-vietnam-pro'
KRF = f'{NM}/@fontsource-variable/noto-sans-kr'
WEIGHTS = ('400', '500', '600', '700', '800', '400-italic', '500-italic')
WHITE_BG = {'noodles', 'laptop', 'ticket', 'book', 'suitcase', 'pencil'}


def fonts_css(portable):
    if portable or not os.path.isdir(FS):
        cdn = 'https://cdn.jsdelivr.net/npm'
        return ''.join(f"@import url('{cdn}/@fontsource/be-vietnam-pro@5/{w}.css');" for w in WEIGHTS) + \
            f"@import url('{cdn}/@fontsource-variable/noto-sans-kr@5/index.css');"
    out = ''.join(open(f'{FS}/{w}.css').read().replace('./files', f'file://{FS}/files') for w in WEIGHTS)
    return out + open(f'{KRF}/index.css').read().replace('./files', f'file://{KRF}/files').replace(' Variable', '')


# ---------- icons (24 viewBox, stroke) ----------
I = dict(
    home='<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
    cards='<rect x="3" y="7" width="14" height="13" rx="2"/><path d="M7 4h12a2 2 0 0 1 2 2v11"/>',
    exam='<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="M9 11h6M9 15h4"/>',
    book='<path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2z"/><path d="M22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z"/>',
    users='<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8"/><path d="M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
    search='<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21"/>',
    bell='<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    cr='<path d="M9 6l6 6-6 6"/>', cl='<path d="M15 6l-6 6 6 6"/>', cd='<path d="M6 9l6 6 6-6"/>',
    x='<path d="M6 6l12 12M18 6 6 18"/>', plus='<path d="M12 5v14M5 12h14"/>', check='<path d="M5 12.5l4.5 4.5L19 7"/>',
    more='<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>',
    spk='<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>',
    flip='<path d="M4 4v5h5"/><path d="M20 20v-5h-5"/><path d="M5.6 15A7 7 0 0 0 18 17.5"/><path d="M18.4 9A7 7 0 0 0 6 6.5"/>',
    clock='<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', flag='<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    note='<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    grid='<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>',
    filter='<path d="M4 6h16M7 12h10M10 18h4"/>', sort='<path d="M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3"/>',
    down='<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/>', up='<path d="M12 20V9"/><path d="M7 14l5-5 5 5"/><path d="M5 4h14"/>',
    sliders='<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    help='<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14"/><path d="M12 17.2v.1"/>',
    chat='<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>', chart='<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    play='<path d="M7 5v14l12-7z" fill="currentColor"/>', pause='<path d="M8 5v14M16 5v14"/>',
    heart='<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
    comment='<path d="M4 5h16v11H9l-5 4z"/>',
    translate='<path d="M4 5h8M8 3v2M6 5c0 4 2.5 7 6 8M10 5c-.5 3.5-3 6.5-6 8"/><path d="M13 21l4-9 4 9M14.5 18h5"/>',
    eye='<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    lock='<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    mail='<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    link='<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    copy='<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    cal='<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    trophy='<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6"/>',
    pencil='<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    trash='<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    userplus='<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6"/>',
    logout='<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>', moon='<path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5z"/>',
    text='<path d="M3 18l5-12 5 12M4.8 14h6.4"/><path d="M15.5 10.5h4v7.5"/><path d="M19.5 14h-2.3a2 2 0 0 0 0 4h2.3"/>',
    keyboard='<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    shield='<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>', target='<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    newcard='<rect x="3" y="6" width="14" height="15" rx="2"/><path d="M10 10.5v6M7 13.5h6M7 3h12a2 2 0 0 1 2 2v12"/>',
    headph='<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
    doc='<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>', bookmark='<path d="M6 3h12v18l-6-4-6 4z"/>',
    refresh='<path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4"/>', send='<path d="M4 12l16-8-6 16-3-7z"/>',
    image='<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5-8 8"/>',
    swap='<path d="M7 7h13l-3-3M17 17H4l3 3"/>', list='<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    archive='<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10h14V9M10 13h4"/>', key='<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>',
    wifi='<path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0M12 19.5h.01"/>',
    menu='<path d="M4 7h16M4 12h16M4 17h16"/>', info='<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
    globe='<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
)


def ic(name, s=20, w=2, cls=''):
    return (f'<svg class="i {cls}" width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="{w}" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{I[name]}</svg>')


_uid = [0]


def _id(prefix):
    _uid[0] += 1
    return f'{prefix}{_uid[0]}'


# ---------- nhận diện sau 24.N1 (ADR 0007; chủ dự án chọn 2026-12-10): bỏ hồng, Tiến độ xanh mòng két, mức thuộc thanh 5 đoạn, chữ "n nấc", logo B ----------
APP_NAME = 'MemoX'
# Logo B: chữ lồng MX. Nét M và X chung chân phải của M; một màu, không 3D, không gradient.
MX_PATH = 'M6.5 22.5V10l4.75 6.2L16 10v12.5M16 10l9.5 12.5M25.5 10 16 22.5'
# Favicon riêng (16, 32 px): M và X tách nhau một khe để ở 16 px không đọc thành "MK".
MX_FAVICON_PATH = 'M5 23V10l4.2 5.6L13.4 10v13M17.4 10l9.6 13M27 10l-9.6 13'


def logo_mark(size=26, color='var(--logo)', bare=False):
    """Dấu (mark) 32×32 một màu: ô bo góc, nét MX khoét bằng mask (nền nhìn xuyên qua). `bare`: chỉ nét chữ, đặt trên nền màu của icon app."""
    if bare:
        inner = f'<path d="{MX_PATH}" fill="none" stroke="{color}" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/>'
    else:
        m = _id('lm')
        inner = (f'<defs><mask id="{m}"><rect width="32" height="32" fill="#fff"/>'
                 f'<path d="{MX_PATH}" fill="none" stroke="#000" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></mask></defs>'
                 f'<rect x="2" y="2" width="28" height="28" rx="8" fill="{color}" mask="url(#{m})"/>')
    return f'<svg width="{size}" height="{size}" viewBox="0 0 32 32" aria-hidden="true">{inner}</svg>'


def favicon_svg(size, color='#5B3FE4'):
    """Favicon: ô tím, nét MX tách khe khoét trong suốt (kênh alpha), góc ngoài trong suốt."""
    m = _id('fv')
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg"><defs><mask id="{m}"><rect width="32" height="32" fill="#fff"/>'
            f'<path d="{MX_FAVICON_PATH}" fill="none" stroke="#000" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></mask></defs>'
            f'<rect x="1" y="1" width="30" height="30" rx="7" fill="{color}" mask="url(#{m})"/></svg>')


def wordmark(mono=False):
    x = f'<span class="wx">X</span>' if not mono else 'X'
    return f'<span class="wm">{APP_NAME[:-1]}{x}</span>'


def logo(size=26, cls=''):
    return f'<a class="logo {cls}">{logo_mark(size)}{wordmark()}</a>'


# ---------- mức thuộc 5 nấc (ADR 0007 mục 2): mỗi nấc 20 % tiến độ, chưa đủ một nấc tính 0 ----------
MASTERY_LABELS = dict(vi=('5 nấc', '4 nấc', '3 nấc', '2 nấc', '1 nấc', '0 nấc'), en=('5 of 5', '4 of 5', '3 of 5', '2 of 5', '1 of 5', '0 of 5'))


def mastery_level(pct):
    """Luật của ADR 0007 mục 2: 20 %/nấc, chưa đủ một nấc tính 0."""
    return max(0, min(5, int(pct // 20)))


def mastery_label(n, lang='vi'):
    return MASTERY_LABELS[lang][5 - n]


def mastery(n, size=22):
    """Mức thuộc của một thẻ (hàng S16, S22, S37; bộ thẻ không dùng): thanh 5 đoạn (rộng 2.6·size). Đoạn đầy màu --lk; đoạn rỗng nền --track viền 1 px --ink3 (đạt 3:1 với nền sáng, tối, trắng, --field)."""
    h = max(6, round(size / 3.6))
    gap = 2 if size < 24 else 3
    w = round(size * 2.6)
    seg = (w - 4 * gap) / 5
    full = lambda x: f'<rect x="{x:.1f}" y="0" width="{seg:.1f}" height="{h}" rx="1.5" fill="var(--lk)"/>'
    empty = lambda x: f'<rect x="{x + .5:.1f}" y=".5" width="{seg - 1:.1f}" height="{h - 1}" rx="1.2" fill="var(--track)" stroke="var(--ink3)" stroke-width="1"/>'
    rects = ''.join((full if i < n else empty)(i * (seg + gap)) for i in range(5))
    return f'<svg class="mastery" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="Mức thuộc {n} trên 5">{rects}</svg>'



def mastery_captioned(n, size=22):
    """Mức thuộc của một thẻ có chữ "n nấc" thấy được dưới thanh (hàng S16, S22; DESIGN.md: thanh 5 đoạn và chữ "n nấc"; UI-C-003). Chữ ẩn với trình đọc màn hình vì thanh đã có tên."""
    return f'<span class="mcap">{mastery(n, size)}<span class="mcap-t" aria-hidden="true">{mastery_label(n)}</span></span>'

# ---------- chuỗi ngày: tím (--lk), không còn màu nhấn phụ riêng ----------
def streak_icon(size=22):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.6 2.6c.5 3.2 2.6 4.7 4.2 6.6a7.1 7.1 0 0 1 1.7 4.7 '
            f'6.5 6.5 0 0 1-13 0c0-2.4 1-4.1 2.4-5.5.2 1.7 1 2.8 2.2 3.2-.2-3.6.6-6.4 2.5-9z" fill="var(--lk)"/>'
            f'<path d="M12 21.4a3.3 3.3 0 0 1-3.3-3.3c0-1.7 1.2-2.7 2.3-3.9.4 1.1 1.3 1.7 2.1 1.8.9.6 2.2 1.5 2.2 3.1a3.3 3.3 0 0 1-3.3 2.3z" fill="#fff" opacity=".55"/></svg>')


def streak_day(size=22):
    """Ngày đã học trong tuần (S06): ô tròn tím có dấu tích (dấu ngoài màu, WCAG 1.4.1)."""
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="var(--p)"/>'
            f'<path d="M7.5 12.4l3 3 6-6.2" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>')


# ---------- minh hoạ đất sét tiết chế (IllustrationScene ảnh lớn, IllustrationEmblem ảnh nhỏ; ADR 0007 mục 5; cách vẽ: skill tactile-clay-svg) ----------
def _clay_defs(p):
    g = lambda n, a, b, x2='0.2': (f'<linearGradient id="{p}{n}" x1="0" y1="0" x2="{x2}" y2="1"><stop offset="0%" style="stop-color:var({a})"/>'
                                   f'<stop offset="100%" style="stop-color:var({b})"/></linearGradient>')
    return '<defs>' + g('pri', '--clay-2', '--clay-1') + g('pap', '--clay-cream', '--clay-paper-2', '0') + g('pop', '--clay-pop', '--clay-pop-deep') + g('ok', '--clay-ok-light', '--clay-ok') + '</defs>'


def illustration(kind='done', size=140):
    """IllustrationScene, Loại A (140×120). `done`: xong vòng ôn (chồng thẻ, thẻ giấy nổi, dấu tích xanh)."""
    p = _id('il')
    h = round(size * 120 / 140)
    body = (f'<ellipse class="ground-shadow" cx="70" cy="107" rx="44" ry="7.5" fill="var(--shadow-ink)" opacity="0.11"/>'
            f'<g transform="rotate(-3 64 78)"><rect x="20" y="60" width="86" height="40" rx="15" fill="var(--clay-1)"/>'
            f'<rect x="22" y="53" width="84" height="39" rx="14" fill="url(#{p}pri)"/><rect x="29" y="55.5" width="70" height="3.2" rx="1.6" fill="#FFFFFF" opacity="0.26"/></g>'
            f'<g class="float-card" transform="rotate(4 70 44)"><rect x="38" y="18" width="66" height="50" rx="13" fill="url(#{p}pap)" stroke="var(--clay-line)" stroke-width="1.5"/>'
            f'<rect x="45" y="21" width="52" height="2.5" rx="1.25" fill="#FFFFFF" opacity="0.75"/><rect x="48" y="31" width="34" height="9" rx="4.5" fill="url(#{p}pop)"/>'
            f'<rect x="48" y="46" width="42" height="5" rx="2.5" fill="var(--clay-1)" opacity="0.32"/><rect x="48" y="55" width="26" height="5" rx="2.5" fill="var(--clay-1)" opacity="0.2"/></g>'
            f'<g class="float-badge"><circle cx="106" cy="66.5" r="15" fill="var(--clay-ok-deep)"/><circle cx="106" cy="64" r="15" fill="url(#{p}ok)"/>'
            f'<circle cx="101" cy="58.5" r="3.8" fill="#FFFFFF" opacity="0.32"/>'
            f'<path d="M99.5 64.5 L104 69 L112.5 60" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>')
    return f'<svg class="illus" width="{size}" height="{h}" viewBox="0 0 140 120" aria-hidden="true">{_clay_defs(p)}{body}</svg>'


def img(name, cls='', style=''):
    blend = 'mix-blend-mode:multiply;' if name in WHITE_BG else ''
    return f'<img class="{cls}" src="../img/{name}.png" alt="" style="{blend}{style}">'


# ---------- small pieces ----------
def btn(label, kind='p', size='', icon=None, chev=False, full=False, cls=''):
    lead = ic(icon, 20 if size != 'sm' else 18) if icon else ''
    tail = ic('cr', 18, 2.6) if chev else ''
    return f'<a class="btn {kind} {size} {"full" if full else ""} {cls}">{lead}<span>{label}</span>{tail}</a>'


def chip(label, tone='gray', icon=None):
    return f'<span class="chip c-{tone}">{ic(icon, 15, 2.2) if icon else ""}{label}</span>'


def more(label, href='#'):
    return f'<a class="more" href="{href}">{label}{ic("cr", 16, 2.6)}</a>'


def sh(title, right='', sub=''):
    s = f'<p class="meta" style="margin-top:4px">{sub}</p>' if sub else ''
    return f'<div class="sh"><div><h2 class="h2">{title}</h2>{s}</div>{right}</div>'


def bar(pct, tone='p'):
    return f'<div class="bar"><i class="t-{tone}" style="width:{pct}%"></i></div>'


def avatar(t, tone='vocab', s=36):
    return f'<span class="av a-{tone}" style="width:{s}px;height:{s}px;font-size:{round(s * .4)}px">{t}</span>'


def avatars(items, s=30, extra=None):
    out = ''.join(f'<span class="av a-{tone}" style="width:{s}px;height:{s}px;font-size:{round(s * .4)}px">{t}</span>' for t, tone in items)
    if extra:
        out += f'<span class="av a-gray" style="width:{s}px;height:{s}px;font-size:{round(s * .36)}px">+{extra}</span>'
    return f'<span class="avs">{out}</span>'


def row(title, sub='', end='', lead='', cls='', tt_cls=''):
    """cls 'wrapm': trên điện thoại phần cuối xuống dòng dưới tiêu đề."""
    lead_html = f'<div class="rlead">{lead}</div>' if lead else ''
    sub_html = f'<div class="st">{sub}</div>' if sub else ''
    return f'<div class="row {cls}">{lead_html}<div class="rb"><div class="tt {tt_cls}">{title}</div>{sub_html}</div><div class="end">{end}</div></div>'


def go(label='', icon='cr'):
    return f'<span class="go">{label}{ic(icon, 18, 2.4)}</span>'


def syl(ch, tone):
    return f'<span class="syl c-{tone} kr">{ch}</span>'


def seg(items, active=0, cls=''):
    return '<div class="seg ' + cls + '">' + ''.join(f'<a class="{"on" if i == active else ""}">{t}</a>' for i, t in enumerate(items)) + '</div>'


def utabs(items, active=0):
    return '<div class="utabs">' + ''.join(f'<a class="{"on" if i == active else ""}">{t}</a>' for i, t in enumerate(items)) + '</div>'


def stat(v, label, tone=''):
    return f'<div class="stat"><b class="{tone}">{v}</b><span>{label}</span></div>'


def field(label, value='', hint='', ph='', kind='text', end='', cls=''):
    v = f'<span class="fv">{value}</span>' if value else f'<span class="fph">{ph}</span>'
    h = f'<div class="fh">{hint}</div>' if hint else ''
    return f'<label class="field {cls}"><span class="fl">{label}</span><span class="fi {kind}">{v}{end}</span>{h}</label>'


def toggle(on=True):
    return f'<span class="tg {"on" if on else ""}"><i></i></span>'


def tip(text, icon='info', tone='exam'):
    return f'<div class="tip c-{tone}">{ic(icon, 18)}<span>{text}</span></div>'


# ---------- the four pillar objects ----------
def flashcard(word, roman, deck='Món ăn Hàn Quốc', size='hero', chip_html='', foot=('Bạn còn nhớ nghĩa không?', 'Lật thẻ'), kr=True, back=None):
    fam = 'kr' if kr else ''
    b = back or '<div class="b2"></div><div class="b1"></div>'
    f1 = f'<span class="q">{foot[0]}</span>' if foot[0] else ''
    f2 = f'<span class="fl2">{ic("flip", 18, 2.2)}{foot[1]}</span>' if foot[1] else ''
    return f'''<div class="fc {size}">{b}<div class="f">
  <div class="fh"><span class="dk">{deck}</span><span class="spk">{ic("spk", 21)}</span></div><div class="rule"></div>
  <div class="w {fam}">{word}</div><div class="ro">{roman}</div>
  <div class="ft">{f1}{f2}</div></div>{chip_html}</div>'''


def glass(inner, style=''):
    return f'<div class="glass" style="{style}">{inner}</div>'


def bubbles(sel=None, n=4, labels=None):
    out = ''
    for i in range(n):
        on = ' on' if sel == i else ''
        lab = f'<span class="kr">{labels[i]}</span>' if labels else '<i></i>'
        out += f'<span class="ob{on}"><b>{"①②③④"[i]}</b>{lab}</span>'
    return out


def paper(fmt='TOPIK I', head='제102회 읽기', q='23', text='다음을 읽고 (  )에 들어갈 말로 가장 알맞은 것을 고르십시오.',
          opts=('가는데', '가려고', '가거나', '가더니'), sel=1, size='hero', chip_html='', lines=3, passage=None, second=True):
    ps = passage or ''.join(f'<i style="width:{w}%"></i>' for w in (96, 88, 92, 60)[:lines])
    q2 = f'<div class="q2"><div class="eq"><b>{int(q) + 1}.</b><span class="kr">다음 글의 내용과 같은 것을 고르십시오.</span></div><div class="opts">{bubbles(None, 4)}</div></div>' if second else ''
    return f'''<div class="ep {size}"><div class="s2"></div><div class="s1"></div><div class="sheet">
  <div class="eh"><span class="chip c-exam">{fmt}</span><span class="kr en">{head}</span></div><div class="dl"></div>
  <div class="eq"><b>{q}.</b><span class="kr">{text}</span></div><div class="psg">{ps}</div>
  <div class="opts">{bubbles(sel, 4, opts)}</div>{q2}</div>{chip_html}</div>'''


def mini_sheet(tone='exam'):
    return f'<span class="msh c-{tone}"><span><i></i><i></i><i style="width:60%"></i><em></em></span></span>'


STORIES = dict(
    train=dict(ko='강릉행 기차표', vi='Tấm vé đi Gangneung', lv='Sơ cấp 2', tint='exam', img='train-ticket', ch=12, at=3, fav=214),
    umbrella=dict(ko='노란 우산', vi='Chiếc ô vàng', lv='Sơ cấp 1', tint='yel', img='umbrella', ch=8, at=8, fav=388),
    tea=dict(ko='할머니의 찻집', vi='Tiệm trà của bà', lv='Trung cấp 1', tint='story', img='tea', ch=15, at=0, fav=96),
    door=dict(ko='세 번째 문', vi='Cánh cửa thứ ba', lv='Trung cấp 2', tint='vocab', img='door', ch=20, at=6, fav=152),
    produce=dict(ko='아침 시장', vi='Chợ sáng', lv='Sơ cấp 2', tint='class', img='produce', ch=10, at=0, fav=61),
    stetho=dict(ko='인턴 일기', vi='Nhật ký thực tập', lv='Trung cấp 2', tint='exam', img='stetho', ch=18, at=0, fav=133),
    suitcase=dict(ko='서울에 온 첫날', vi='Ngày đầu ở Seoul', lv='Sơ cấp 1', tint='story', img='suitcase', ch=6, at=0, fav=420),
    book=dict(ko='도서관의 비밀', vi='Bí mật thư viện', lv='Trung cấp 1', tint='yel', img='book', ch=14, at=0, fav=77),
)


def book(key, size='m', caption=True, progress=True):
    s = STORIES[key]
    cap = ''
    if caption:
        prog = ''
        if progress and s['at']:
            done = s['at'] >= s['ch']
            label = 'Đã đọc hết' if done else f'Chương {s["at"]} trên {s["ch"]}'
            prog = f'<div class="bk-p"><span>{label}</span>{bar(round(100 * s["at"] / s["ch"]), "story")}</div>'
        else:
            prog = f'<div class="bk-p"><span>{s["ch"]} chương, {s["lv"].lower()}</span></div>'
        cap = f'<div class="bk-t">{s["vi"]}</div>{prog}'
    return f'''<div class="bkw {size}"><div class="bk c-{s["tint"]}"><span class="lv">{s["lv"]}</span>
  <div class="kt kr">{s["ko"]}</div>{img(s["img"], "bo")}</div>{cap}</div>'''


CLASSES = [
    dict(code='2A', name='Lớp Sơ cấp 2A', teacher='Cô Lan', n=18, tone='class', task='Đề luyện tập 05, phần Đọc', due='Hạn 21:00 hôm nay', urgent=True,
         people=[('H', 'exam'), ('T', 'story'), ('N', 'progress'), ('Q', 'yel')]),
    dict(code='T3', name='Luyện thi TOPIK II tối thứ Ba', teacher='Thầy Minh', n=24, tone='exam', task='Thi thử TOPIK II kỳ 96', due='Hạn thứ Sáu, 11/12', urgent=False,
         people=[('A', 'class'), ('V', 'vocab'), ('L', 'story'), ('K', 'progress')]),
]


def ticket(c, size='m', notch='var(--page)', task=True):
    due = f'<span class="chip {"c-accent" if c["urgent"] else "c-gray"}">{ic("clock", 15, 2.2)}{c["due"]}</span>'
    return f'''<div class="tk {size}" style="--notch:{notch}"><div class="tk-l c-{c["tone"]}"><span class="mono">{c["code"]}</span></div>
  <div class="tk-r"><div class="tk-n">{c["name"]}</div><div class="meta">{c["teacher"]}, {c["n"]} học viên</div>
  <div class="tk-f">{avatars(c["people"], 26, c["n"] - 4)}</div>
  {f'<div class="tk-task"><span class="meta">Bài giao: <b>{c["task"]}</b></span>{due}</div>' if task else ''}</div></div>'''


DECKS = [
    dict(name='Món ăn Hàn Quốc', pair='KO → VI', word='김치찌개', kr=True, img='noodles', total=12, due=6, new=2, learned=4, tint='#E7F1FF', e1='#D5E5FB', e2='#C4D8F4'),
    dict(name='Business English', pair='EN → VI', word='agenda', kr=False, img='laptop', total=4, due=3, new=0, learned=1, tint='#FFEDE3', e1='#F9DECF', e2='#F1CDBB'),
    dict(name='Giao thông công cộng', pair='KO → VI', word='지하철', kr=True, img='ticket', total=5, due=2, new=3, learned=0, tint='#E3F6EE', e1='#CFEBDF', e2='#BCDFD0'),
    dict(name='Japanese N3', pair='JA → EN', word='挑戦', kr=True, img=None, total=3, due=3, new=0, learned=0, tint='#FFF4D2', e1='#F8E7B4', e2='#EFD993', more='成長, 学ぶ'),
    dict(name='Du lịch Seoul', pair='KO → VI', word='여행', kr=True, img='suitcase', total=24, due=0, new=10, learned=8, tint='#F1E9FF', e1='#E4D8FA', e2='#D6C6F3'),
]


def learned_percent(d):
    """Phần trăm thẻ đã thuộc của bộ (chủ dự án 2026-12-10): đã thuộc ÷ tổng thẻ, làm tròn; bộ không có thẻ là 0."""
    return round(100 * d.get('learned', 0) / d['total']) if d['total'] else 0


def cover(d, size='m', caption=True):
    fam = 'kr' if d['kr'] else ''
    im = img(d['img'], 'co') if d['img'] else ''
    mo = f'<div class="cmore {fam}">{d["more"]}</div>' if d.get('more') else ''
    noimg = '' if d['img'] else ' noimg'
    cap = ''
    if caption:
        due = f'<b class="lk">{d["due"]} cần ôn</b>' if d['due'] else (f'{d["new"]} thẻ mới' if d['new'] else 'đã ôn xong')
        # Bộ thẻ: "Đã thuộc N %" với thanh tiến độ thường (N = thẻ đã thuộc ÷ tổng thẻ, làm tròn); thanh 5 đoạn chỉ cho từng thẻ.
        pct = learned_percent(d)
        cap = f'<div class="cv-t">{d["name"]}</div><div class="cv-s"><span>{d["total"]} thẻ, {due}</span></div><div class="cv-m"><span>Đã thuộc {pct}%</span>{bar(pct)}</div>'
    return f'''<div class="cvw {size}"><div class="cv{noimg}" style="background:{d["tint"]};box-shadow:0 7px 0 -3px {d["e1"]},0 14px 0 -7px {d["e2"]}">
  <span class="pr">{d["pair"]}</span><div class="cw {fam}">{d["word"]}</div>{mo}{im}</div>{cap}</div>'''


# ---------- shell ----------
SECTIONS = [('hoc', 'Học', 'home'), ('the', 'Bộ thẻ', 'cards'), ('thi', 'Luyện thi', 'exam'), ('truyen', 'Truyện', 'book'), ('lop', 'Lớp học', 'users')]


def dnav(active, teacher=False):
    items = SECTIONS + ([('day', 'Giảng dạy', 'users')] if teacher else [])
    links = ''.join(f'<a class="{"on" if k == active else ""}">{t}</a>' for k, t, _ in items)
    return f'''<header class="dnav"><div class="wrap">{logo(26)}<nav class="nav">{links}</nav>
  <div class="dsearch">{ic("search", 18)}<span>Tìm thẻ, bộ thẻ, đề, truyện</span></div>
  <a class="icb">{ic("bell", 21)}<i class="dot"></i></a>{avatar("M", "vocab", 36)}</div></header>'''


def mbar(title=None, back=False, actions=None):
    if back:
        left = f'<a class="icb mback">{ic("cl", 22, 2.2)}</a><span class="t">{title}</span>'
    elif title:
        left = f'<span class="t big">{title}</span>'
    else:
        left = f'{logo(24)}<span class="t"></span>'
    if actions is None:
        actions = f'<a class="icb">{ic("search", 21)}</a><a class="icb">{ic("bell", 21)}<i class="dot"></i></a><a class="icb">{avatar("M", "vocab", 32)}</a>'
    return f'<div class="mbar">{left}{actions}</div>'


def mtabs(active):
    return '<nav class="mtabs">' + ''.join(f'<a class="{"on" if k == active else ""}"><span class="pi">{ic(i, 22)}</span>{t}</a>' for k, t, i in SECTIONS) + '</nav>'


def focusbar(title, right='', left_icon='x', progress=None, center=''):
    prog = f'<div class="fprog">{bar(progress)}</div>' if progress is not None else ''
    return f'''<div class="fbar"><div class="fwrap"><a class="icb">{ic(left_icon, 22, 2.2)}</a><div class="fmid"><span class="ft2">{title}</span>{center}</div>
  <div class="fr">{right}</div></div>{prog}</div>'''


def page(body, mode='app', active='hoc', mtitle=None, mback=False, mactions=None, tabs=True, teacher=False, dark=False, cls='', footer=True):
    """mode: app (top nav + phone bar + tabs), form (top nav, phone bar with back, no tabs), focus (own bar), auth."""
    top = ''
    if mode in ('app', 'form'):
        top = dnav(active, teacher) + mbar(mtitle, mback, mactions)
    tab = mtabs(active) if (mode == 'app' and tabs) else ''
    foot = '<footer class="foot"><div class="wrap"><span class="logo sm">' + logo_mark(20) + wordmark() + '</span><span class="meta">Học từ vựng, luyện thi TOPIK, đọc truyện và học cùng lớp.</span></div></footer>' if (mode == 'app' and footer) else ''
    return f'<div class="app {mode} {cls} {"dark" if dark else ""}">{top}<main>{body}</main>{foot}{tab}</div>'


def html(title, body, portable=False):
    return f'''<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title><style>{fonts_css(portable)}{open(os.path.join(ROOT, "kit.css")).read()}</style></head><body>{body}</body></html>'''


def ring(pct, size=24, tone='#5B3FE4'):
    r = 9
    c = 2 * 3.14159 * r
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="{r}" fill="none" stroke="var(--line)" stroke-width="3.5"/>'
            f'<circle cx="12" cy="12" r="{r}" fill="none" stroke="{tone}" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="{c * pct / 100:.1f} {c:.1f}" transform="rotate(-90 12 12)"/></svg>')


def rbtn(icon, off=False, label=''):
    if label:
        return f'<a class="btn s m">{label}{ic(icon, 18, 2.4)}</a>'
    return f'<a class="rbtn {"off" if off else ""}">{ic(icon, 20, 2.4)}</a>'


def dots(n, on):
    return '<span class="dots">' + ''.join(f'<i class="{"on" if i == on else ""}"></i>' for i in range(n)) + '</span>'


SCREENS = []


def screen(sid, name, route, section, reg, tpl, note='', dark=False):
    def deco(fn):
        SCREENS.append(dict(id=sid, name=name, route=route, section=section, reg=reg, tpl=tpl, note=note, fn=fn, dark=dark))
        return fn
    return deco


def scaled(inner, w, h, s, cls=''):
    """Đặt một vật thể to vào ô nhỏ bằng scale (giữ đúng tỉ lệ của vật thể gốc)."""
    return f'<div class="scl {cls}" style="width:{w}px;height:{h}px;position:relative;flex:none"><div style="position:absolute;left:0;top:0;transform:scale({s});transform-origin:top left">{inner}</div></div>'
