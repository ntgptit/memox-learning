"""Ba tờ giấy của trang Luyện thi (S23, chủ dự án duyệt 2026-12-23): tờ đề trong khối tối, phiếu trả lời và giấy viết trên hai thẻ.

`exam_sheet` trả về (bề rộng, chiều cao, html) của cả hình, đo theo hộp bao đã xoay: các lớp xoè quanh cùng một tâm nên đặt hộp vào giữa khung là
khoảng hở trên và dưới bằng nhau, không lớp nào nhô ra. Hai tờ trên thẻ là SVG nét mảnh, lấy màu giấy và màu nét từ biến CSS để đổi theo chế độ tối.
"""
from math import cos, radians, sin

ANSWERS = (1, 3, 0, 2)
EXAM = {'phone': dict(w=92, h=124, d=4, back=-5, small=True), 'desk': dict(w=236, h=296, d=4, back=-5)}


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


PAPER = 'M7 0h32l15 15v46a7 7 0 0 1-7 7H7a7 7 0 0 1-7-7V7a7 7 0 0 1 7-7z'
FOLDED_CORNER = 'M39 0v10a5 5 0 0 0 5 5h10'
GRID_LINES = 'M8 21.5h38v37.5H8zM20.67 21.5v37.5M33.33 21.5v37.5M8 34h38M8 46.5h38'


def line_sheet(part, ink, inner):
    """Tờ giấy nét mảnh trên thẻ loại đề (chủ dự án 2026-12-23: bản có dải đậm và bút chì trông nặng)."""
    return (f'<svg class="xls" data-part="{part}" viewBox="0 0 62 74" aria-hidden="true"><g transform="translate(31 37) rotate(6) translate(-27 -34)" fill="none" '
            f'stroke="{ink}" stroke-linecap="round" stroke-linejoin="round"><path d="{PAPER}" fill="var(--sheet)" fill-opacity=".6" stroke="none"/>'
            f'<g opacity=".5" stroke-width="1.4"><path d="{PAPER}"/><path d="{FOLDED_CORNER}"/></g><path d="M8 12h16" stroke-opacity=".7" stroke-width="3.2"/>{inner}</g></svg>')


def answer_sheet(part, ink):
    def bubble(row, choice):
        at = f'cx="{20.5 + 8.4 * choice:.1f}" cy="{25 + 10 * row}"'
        return f'<circle {at} r="3.1" fill="{ink}" stroke="none"/>' if choice == ANSWERS[row] else f'<circle {at} r="2.6" stroke-opacity=".5" stroke-width="1.1"/>'

    rows = ''.join(f'<path d="M8 {25 + 10 * row}h5" stroke-opacity=".45" stroke-width="2"/>' + ''.join(bubble(row, k) for k in range(4)) for row in range(len(ANSWERS)))
    return line_sheet(part, ink, rows)


def writing_sheet(part, ink):
    letters = ''.join(f'<text class="kr" x="{8 + 12.67 * (k + .5):.1f}" y="28.1" text-anchor="middle" dominant-baseline="central" font-size="9.5" font-weight="600" fill="{ink}" stroke="none">{x}</text>'
                      for k, x in enumerate('한국어'))
    return line_sheet(part, ink, f'<path d="{GRID_LINES}" stroke-opacity=".35" stroke-width="1.1"/>{letters}')


def art(part, desk, phone):
    """Một <svg> mang tên `part`, trong có hai bản (máy tính, điện thoại): bộ SP coi cả hình là một phần, không đặt tên cho nét bên trong."""
    (W, H, large), (w, h, small) = desk, phone
    return (f'<svg class="xart" data-part="{part}" aria-hidden="true" style="--W:{W:.1f}px;--H:{H:.1f}px;--w:{w:.1f}px;--h:{h:.1f}px">'
            f'<foreignObject class="xd" width="100%" height="100%"><div class="xbox">{large}</div></foreignObject>'
            f'<foreignObject class="xm" width="100%" height="100%"><div class="xbox">{small}</div></foreignObject></svg>')
