"""Ba tờ giấy của trang Luyện thi (S23, chủ dự án duyệt 2026-12-23): tờ đề, phiếu trả lời, giấy viết và bút chì.

Mỗi hàm trả về (bề rộng, chiều cao, html) của cả hình, đo theo hộp bao đã xoay: các lớp xoè quanh cùng một tâm nên đặt hộp vào giữa khung là
khoảng hở trên và dưới bằng nhau, không lớp nào nhô ra. Màu giấy của hai thẻ lấy từ biến CSS của `.xh` (s_exams.py) để chế độ tối đổi sang giấy tối.
"""
from math import cos, radians, sin

EXAM = {'phone': dict(w=92, h=124, d=4, back=-5, small=True), 'desk': dict(w=236, h=296, d=4, back=-5)}
ANSWER = {'phone': dict(w=76, h=96, d=6, head=18, dot=5, gap=3, row=6, fs=9), 'desk': dict(w=116, h=148, d=6, head=26, dot=8, gap=4, row=9, fs=12)}
WRITING = {'phone': dict(w=76, h=96, d=6, head=18, cell=12, fs=9, tfs=8, pen=60), 'desk': dict(w=116, h=148, d=6, head=26, cell=18, fs=12, tfs=12, pen=92)}
PEN_TURN = 136
BUBBLES = (1, 3, 0, 2, 1, 0, 3, 2, 2, 1, 3, 0)
LETTERS = ('', '한', '국', '의', '', '사', '계', '절', '은', '', '저', '마', '다', '', '')


def turned(w, h, d):
    a, b = radians(d), radians(abs(d))
    return w * cos(a) + h * sin(b), h * cos(a) + w * sin(b)


def layer(W, H, w, h, d, css, inner=''):
    return (f'<span style="position:absolute;left:{(W - w) / 2:.1f}px;top:{(H - h) / 2:.1f}px;width:{w}px;height:{h}px;transform:rotate({d}deg);'
            f'display:block;overflow:hidden;{css}">{inner}</span>')


def line(w, h=7):
    return f'<i style="display:block;width:{w};height:{h}px;border-radius:99px;background:#E1E8F2"></i>'


def exam_sheet(w, h, d, back, badge='', small=False):
    boxes = turned(w, h, d), turned(w, h, back)
    W, H = max(b[0] for b in boxes), max(b[1] for b in boxes)
    radius, dot = (12, 9) if small else (16, 26)

    def option(n):
        return (f'<span style="display:flex;align-items:center;gap:{5 if small else 8}px"><b style="width:{dot}px;height:{dot}px;flex:none;border-radius:50%;'
                f'border:1px solid #9FB4D3;display:grid;place-items:center;font-size:14px;font-weight:500;color:#1D4E89">{"" if small else n}</b>'
                f'{line("100%", 5) if small else line("66%")}</span>')

    options = ''.join(option(n) for n in (1, 2, 3, 4))
    if small:
        inner = (f'<span style="display:flex;flex-direction:column;height:100%;padding:10px"><i style="display:block;flex:none;width:32px;height:6px;border-radius:99px;'
                 f'background:rgba(29,78,137,.7)"></i><i style="display:block;flex:none;border-top:2px solid rgba(29,78,137,.5);margin:7px 0"></i>'
                 f'<span style="flex:none;display:grid;gap:4px">{line("100%", 5)}{line("70%", 5)}</span>'
                 f'<span style="flex:none;display:grid;gap:4px;margin-top:7px;padding:5px 6px;border:1px solid #E3E8F2;border-radius:5px">{line("96%", 5)}{line("78%", 5)}</span>'
                 f'<span style="flex:none;display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:auto">{options}</span></span>')
    else:
        inner = (f'<span style="display:flex;flex-direction:column;height:100%;padding:18px 20px"><span style="display:flex;align-items:center;justify-content:space-between">'
                 f'<span style="display:flex;align-items:center;height:26px;padding:0 10px;border-radius:99px;font-size:14px;font-weight:500;background:#DEEBFC;color:#1D4E89;'
                 f'white-space:nowrap">{badge}</span>{line("56px")}</span><i style="display:block;height:5px;flex:none;border-top:2px solid rgba(29,78,137,.6);'
                 f'border-bottom:1px solid rgba(29,78,137,.35);margin:12px 0 14px"></i><span style="display:flex;gap:8px">{line("16px")}'
                 f'<span style="flex:1;display:grid;gap:8px">{line("100%")}{line("60%")}</span></span>'
                 f'<span style="display:grid;gap:8px;margin-top:14px;padding:12px 14px;border:1px solid #E3E8F2;border-radius:8px">{"".join(line(x) for x in ("96%", "90%", "94%", "58%"))}</span>'
                 f'<span style="display:grid;grid-template-columns:1fr 1fr;gap:12px 14px;margin-top:auto">{options}</span></span>')
    behind = layer(W, H, w, h, back, f'border-radius:{radius}px;background:#CFE2FA')
    front = layer(W, H, w, h, d, f'border-radius:{radius}px;background:var(--obj);border:1px solid #E3E8F2;box-shadow:0 6px 16px -8px rgba(15,23,70,.35)', inner)
    return W, H, behind + front


def card_paper(w, edge):
    return f'border-radius:{10 if w > 100 else 7}px;background:var(--sheet);border:1px solid {edge};box-shadow:0 6px 14px -8px rgba(29,40,120,.3)'


def paper_head(w, head, colour, fs, text):
    return (f'<span class="kr" style="display:flex;align-items:center;height:{head}px;padding:0 {round(w * .08)}px;background:{colour};color:#fff;'
            f'font-size:{fs}px;font-weight:600;white-space:nowrap">{text}</span>')


def answer_sheet(w, h, d, head, dot, gap, row, fs):
    W, H = turned(w, h, d)
    column = dot * 4 + gap * 3
    ring = 1.3 if dot > 6 else 1

    def bubble(on):
        return (f'<i style="width:{dot}px;height:{dot}px;border-radius:50%;flex:none;'
                f'{"background:var(--a-ink)" if on else f"box-shadow:inset 0 0 0 {ring}px var(--a-ol)"}"></i>')

    rows = ''.join(f'<span style="display:flex;gap:{gap}px">{"".join(bubble(k == filled) for k in range(4))}</span>' for filled in BUBBLES)
    inner = (paper_head(w, head, '#1D4E89', fs, '답안지') + f'<span style="display:grid;grid-template-columns:{column}px {column}px;justify-content:space-evenly;'
             f'align-content:center;row-gap:{row}px;height:{h - head - 2}px">{rows}</span>')
    return W, H, layer(W, H, w, h, d, card_paper(w, 'var(--a-bd)'), inner)


def writing_sheet(w, h, d, head, cell, fs, tfs, pen):
    sw, sh = turned(w, h, d)
    # Ngòi bút ở đầu ô thứ năm của dòng ba, đổi sang toạ độ của cả hình.
    lx, ly = (w - cell * 5) / 2 + cell * 3.95 - w / 2, head + (h - head - cell * 6) / 2 + cell * 2.62 - h / 2
    c, s, C, S = cos(radians(d)), sin(radians(d)), cos(radians(PEN_TURN)), sin(radians(PEN_TURN))
    tip, top, half = (178 / 190 - .5) * pen, (.5 - 7 / 190) * pen, 10 * pen / 190
    cx, cy = sw / 2 + lx * c - ly * s + tip * S, sh / 2 + lx * s + ly * c - tip * C
    corners = [(cx + x * C - y * S, cy + x * S + y * C) for x, y in ((-half, -top), (half, -top), (0, tip))]
    left, upper = min(0, *(p[0] for p in corners)), min(0, *(p[1] for p in corners))
    W, H = max(sw, *(p[0] for p in corners)) - left, max(sh, *(p[1] for p in corners)) - upper
    cells = ''.join(f'<span style="border-right:1px solid var(--w-gr);border-bottom:1px solid var(--w-gr);display:grid;place-items:center;font-size:{tfs}px;line-height:1;'
                    f'font-weight:500;color:var(--w-ink)">{letter}</span>' for letter in LETTERS + ('',) * 15)
    inner = (paper_head(w, head, '#5B3FE4', fs, '쓰기') + f'<span style="display:grid;place-items:center;height:{h - head - 2}px"><span class="kr" style="display:grid;'
             f'grid-template-columns:repeat(5,{cell}px);grid-auto-rows:{cell}px;border-top:1px solid var(--w-gr);border-left:1px solid var(--w-gr)">{cells}</span></span>')
    width = pen * 34 / 190
    pencil = (f'<svg viewBox="0 0 34 190" width="{width:.1f}" height="{pen}" style="position:absolute;left:{cx - width / 2 - left:.1f}px;top:{cy - pen / 2 - upper:.1f}px;'
              f'transform:rotate({PEN_TURN}deg);filter:drop-shadow(-3px -3px 3px rgba(40,20,90,.16))"><path d="M7 22h20v122H7z" fill="#F4D24C"/><path d="M20 22h7v122h-7z" fill="#F9E389"/>'
              f'<path d="M7 22h7v122H7z" fill="#DDA81E"/><path d="M7 144h20l-10 34z" fill="#F1EADC"/><path d="M13.4 166h7.2L17 178z" fill="var(--tip)"/>'
              f'<path d="M7 12a5 5 0 0 1 5-5h10a5 5 0 0 1 5 5v6H7z" fill="var(--era)"/><path d="M7 16h20v8H7z" fill="#9FB4D3"/></svg>')
    paper = f'<span style="position:absolute;left:{-left:.1f}px;top:{-upper:.1f}px;width:{sw:.1f}px;height:{sh:.1f}px">{layer(sw, sh, w, h, d, card_paper(w, "var(--w-bd)"), inner)}</span>'
    return W, H, paper + pencil


def art(part, desk, phone):
    """Một <svg> mang tên `part`, trong có hai bản (máy tính, điện thoại): bộ SP coi cả hình là một phần, không đặt tên cho nét bên trong."""
    (W, H, large), (w, h, small) = desk, phone
    return (f'<svg class="xart" data-part="{part}" aria-hidden="true" style="--W:{W:.1f}px;--H:{H:.1f}px;--w:{w:.1f}px;--h:{h:.1f}px">'
            f'<foreignObject class="xd" width="100%" height="100%"><div class="xbox">{large}</div></foreignObject>'
            f'<foreignObject class="xm" width="100%" height="100%"><div class="xbox">{small}</div></foreignObject></svg>')
