from kit import *
from exam_sheets import ANSWER, EXAM, WRITING, answer_sheet, art, exam_sheet, writing_sheet

EX_CSS = '''<style>
.ehead{display:grid;grid-template-columns:340px minmax(0,1fr);gap:56px;align-items:center;padding:28px 0 12px}
.qsheet{background:var(--obj);color:var(--oink);border:1px solid #E3E8F2;border-radius:22px;padding:32px 36px;box-shadow:0 30px 60px -40px rgba(29,78,137,.5)}
.qsheet .ins{font-size:16px;font-weight:600;color:#1D4E89}
.qsheet .pas{margin:16px 0 22px;padding:18px 20px;border:1px solid #E3E8F2;border-radius:14px;font-size:18px;line-height:1.85}
.qsheet .qq{font-size:19px;font-weight:600;display:flex;gap:10px;line-height:1.5}
.opt{display:flex;align-items:center;gap:14px;min-height:56px;padding:10px 16px;border-radius:16px;border:1.5px solid #E3E8F2;font-size:18px;font-weight:500;margin-top:10px;background:#fff}
.opt b{width:30px;height:30px;border-radius:50%;border:1.6px solid #9FB4D3;display:grid;place-items:center;font-size:14px;color:#1D4E89;flex:none}
.opt.on{border-color:#5B3FE4;background:#F4F1FF}.opt.on b{background:#5B3FE4;border-color:#5B3FE4;color:#fff}
.opt.ok{border-color:#1F8A5B;background:#EAF8F1}.opt.ok b{background:#1F8A5B;border-color:#1F8A5B;color:#fff}
.opt.bad{border-color:#D23B5A;background:#FFF0F3}.opt.bad b{background:#D23B5A;border-color:#D23B5A;color:#fff}
.opt .tag{margin-left:auto;font-size:14px;font-weight:600}
.att{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:40px;max-width:1248px;margin:0 auto;padding:32px 24px 24px;align-items:start}
.xbar{position:sticky;bottom:0;z-index:20;background:var(--page);border-top:1px solid var(--line)}
.xbar>div{max-width:1248px;margin:0 auto;padding:12px 24px;display:flex;align-items:center;gap:12px}
.legend{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:13px;color:var(--ink2)}
.legend i{display:inline-block;width:12px;height:12px;border-radius:4px;margin-right:6px;vertical-align:-1px}
.lvl{display:flex;align-items:center;gap:28px}
.explain{border-radius:20px;background:var(--mist);padding:20px 22px}
@media (max-width:719px){
 .ehead{grid-template-columns:minmax(0,1fr);gap:20px;padding-top:12px}
 .att{grid-template-columns:minmax(0,1fr);padding:16px 16px 8px;gap:20px}
 .qsheet{padding:18px 16px;border-radius:18px}.qsheet .pas{font-size:16px;padding:14px;line-height:1.8}.qsheet .qq{font-size:17px}
 .opt{font-size:16px;min-height:52px}
 .xbar>div{padding:10px 16px}
 .lvl{gap:18px}}
</style>'''


OPEN = [('TOPIK I kỳ 102', 'Thi thử cả đề, câu 23 trên 70', 'Còn 38 phút', 33),
        ('TOPIK II kỳ 91', 'Luyện tập phần Nghe, câu 12 trên 50', 'Không giới hạn giờ', 24)]


# Trang Luyện thi: bản vẽ chủ dự án duyệt ngày 2026-12-23 (docs/plans/2026-12-23-exam-hub-stage-design.md). Một khối tối giữ việc chính, hai thẻ màu nhạt,
# phần còn lại phẳng. Tên `data-part` viết tay cho khớp màn thật (features/exams/ui/exam-hub-*.tsx).
HUB_MX = ("url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath d='M5.6 22.4V9.6l5.27 6.93 5.27-6.93 10.26 12.8M26.4 9.6l-10.26 12.8' "
          "fill='none' stroke='%23fff' stroke-opacity='.05' stroke-width='3.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")")
HUB_CSS = """<style>
.xh{--sheet:#FFFFFF;--a-bd:#E3E8F2;--a-ink:#1D4E89;--a-ol:#9FB4D3;--w-bd:#DCD6EE;--w-gr:#C9BDF5;--w-ink:#191536;--tip:#1C1640;--era:#5B569C;--l1:rgba(25,21,54,.06);--l2:rgba(45,28,140,.12);
 --ac:#ECE7FD;--acf:#5B3FE4;--chip:#E9E7F2;--chipf:#5E5A7A;--pillar-exam:#DEEBFC;--pillar-vocab:#ECE7FD;--pillar-story:#FBE6DB;--pillar-class:#D9F0E6;--pillar-progress:#D6EFF1;padding-top:28px}
.app.dark .xh{--sheet:#1C1936;--a-bd:rgba(168,203,245,.26);--a-ink:#A8CBF5;--a-ol:rgba(168,203,245,.5);--w-bd:rgba(201,191,255,.26);--w-gr:rgba(201,191,255,.3);--w-ink:#F2F0FF;--tip:#8A84B0;--era:#918BD0;
 --l1:rgba(0,0,0,.3);--l2:rgba(0,0,0,.48);--ac:#26214A;--acf:#9E8EFF;--chip:#2A2547;--chipf:#B5B0D6;--pillar-exam:#222C53;--pillar-vocab:#302A5A;--pillar-story:#402A3A;--pillar-class:#1F3242;--pillar-progress:#1C304B}
.xh .h1{line-height:1.28;font-weight:600}.xh .h2,.xh .tt{font-weight:500}.xh .more{font-weight:500;font-size:14px;min-height:44px}
.xart{display:block;overflow:visible;flex:none;width:var(--W);height:var(--H)}.xart foreignObject{overflow:visible}.xbox{position:absolute;inset:0;color:#191536}.xm{display:none}
.xtop{display:grid;grid-template-columns:minmax(0,1fr) 352px;gap:44px 40px;margin-top:20px}
.xst{position:relative;height:400px;border-radius:24px;overflow:hidden;isolation:isolate;padding:32px 40px;display:flex;align-items:center;justify-content:space-between;color:#F2F0FF;background-color:#161144;
 background-image:radial-gradient(38% 64% at 72% 56%,rgba(59,130,214,.28),transparent),radial-gradient(42% 70% at 0% 100%,rgba(107,82,240,.24),transparent),radial-gradient(40% 60% at 100% 0%,rgba(107,82,240,.24),transparent)}
.xlift{border-radius:24px;box-shadow:0 1px 2px var(--l1),0 12px 24px -12px var(--l2),0 36px 60px -32px var(--l2)}
.xst::before{content:"";position:absolute;inset:0;z-index:-1;background-image:linear-gradient(to right,rgba(255,255,255,.06) 1px,transparent 1px),linear-gradient(to bottom,rgba(255,255,255,.06) 1px,transparent 1px);background-size:40px 40px;
 -webkit-mask-image:radial-gradient(70% 90% at 72% 50%,#000 25%,transparent 80%);mask-image:radial-gradient(70% 90% at 72% 50%,#000 25%,transparent 80%)}
.xst::after{content:"";position:absolute;inset:0;z-index:-1;border-radius:24px;background:HUB_MX -300px -190px/900px 900px no-repeat;box-shadow:inset 0 1px 0 rgba(255,255,255,.14)}
.xw{width:380px;align-self:stretch;display:flex;flex-direction:column;align-items:flex-start}
.xlb{height:28px;padding:0 12px;border-radius:999px;display:inline-flex;align-items:center;font-size:14px;font-weight:500;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#C2BDE3}
.xt{font-size:40px;line-height:1.28;font-weight:600;letter-spacing:-.025em;margin-top:14px}
.xmeta{font-size:18px;line-height:1.6;margin-top:2px;color:#C2BDE3}
.xsc{display:flex;flex-wrap:wrap;align-items:baseline;column-gap:12px;margin-top:auto}.xsc b{font-size:80px;line-height:1;font-weight:600;letter-spacing:-.03em}.xsc span{font-size:18px;white-space:nowrap;color:#C2BDE3}
.xbar{width:360px;height:12px;margin-top:14px;border-radius:99px;overflow:hidden;background:rgba(201,191,255,.28)}.xbar span{display:block;height:100%;border-radius:99px;background:#B3A6FF}
.xgo{display:flex;flex-wrap:wrap;align-items:center;gap:4px 24px;margin-top:24px}
.xgo .btn.p{background:#6B52F0;font-weight:500;padding:0 24px;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 14px 26px -12px rgba(107,82,240,.35),inset 0 -3px 0 rgba(0,0,0,.2)}
.xoth{display:inline-flex;align-items:center;gap:4px;min-height:52px;font-size:16px;font-weight:500;white-space:nowrap}
.xq{display:flex;flex-direction:column;justify-content:space-between}
.xq a{display:flex;align-items:center;gap:14px;min-height:60px}.xq .ti{position:relative;width:44px;height:44px;border-radius:13px;display:grid;place-items:center;flex:none}
.xq b{display:block;font-size:16px;line-height:1.35;font-weight:500}.xq em{display:block;font-style:normal;font-size:14px;line-height:1.45;margin-top:2px;color:var(--ink2)}.xq u{display:none}
.xf{grid-column:1/-1}.xf-g{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:12px}
.xc{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:204px;padding:28px 32px;border-radius:24px;background:var(--pillar-exam)}.xc.w{background:var(--ac)}
.xcw{align-self:stretch;display:flex;flex-direction:column;align-items:flex-start}
.xcw b{font-size:40px;line-height:1.28;font-weight:600;letter-spacing:-.025em}.xcw em{font-style:normal;font-size:16px;line-height:1.6;color:var(--ink2)}.xcw em:first-of-type{margin-top:4px}
.xcw i{font-style:normal;margin-top:auto;padding-top:8px;display:inline-flex;align-items:center;gap:4px;font-size:16px;font-weight:500;color:var(--acf)}.xbr{display:none}
.xgoal{display:flex;align-items:center;gap:16px;padding:16px 0;margin-top:48px;border:1px solid var(--line);border-width:1px 0}
.xgoal .tt{font-size:16px;line-height:1.35}.xgoal .ti{width:44px;height:44px;border-radius:13px;display:grid;place-items:center;flex:none}.xgoal>div{flex:1;display:flex;align-items:center;justify-content:space-between;gap:16px}
.xgoal .btn{height:44px;padding:0 20px;font-weight:500;border-width:1px}
.xg{display:grid;grid-template-columns:1fr 1fr;gap:56px;margin-top:48px}.xg .xhd{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:44px}.xg .meta{margin-top:2px}
.xg .rows{margin-top:16px}.xh .row{gap:16px;min-height:72px}.xh .row .go{color:var(--lk)}.xh .row .hide-d{display:none}.xhis{margin-top:48px}.xh .row .end{font-size:14px;color:var(--ink2)}
.xtg{display:flex;gap:8px}.xtg a{height:36px;padding:0 12px;border-radius:999px;display:flex;align-items:center;font-size:14px;font-weight:500;background:var(--chip);color:var(--chipf)}.xtg .on{background:var(--ac);color:var(--acf)}
.xh .chip{font-size:14px;font-weight:500;background:var(--chip);color:var(--ink)}
@media (max-width:719px){
 .xh{padding-top:16px}.xm{display:block}.xd{display:none}.xart{width:var(--w);height:var(--h)}
 .xtop{grid-template-columns:minmax(0,1fr);gap:28px;margin-top:0}.xq{order:3}
 .xst{height:auto;padding:20px 20px 8px;display:block}.xst .xart{position:absolute;right:20px;top:44px}
 .xst::after{background-position:-150px -40px;background-size:420px 420px}
 .xw{width:auto}.xt{font-size:22px;line-height:28px;letter-spacing:-.01em;width:170px}.xmeta{font-size:14px;line-height:20px;margin-top:4px;width:160px}
 .xsc{column-gap:8px;margin-top:18px}.xsc b{font-size:56px}.xsc span{font-size:15px}.xbar{width:100%;margin-top:12px}
 .xgo{flex-flow:column;align-items:stretch;gap:4px;margin-top:16px;width:100%}.xoth{justify-content:space-between;min-height:44px;font-size:14px}
 .xq{display:grid;grid-template-columns:repeat(3,1fr);gap:20px 8px}.xq a{flex-direction:column;gap:8px;min-height:0;text-align:center}.xq .ti{width:52px;height:52px;border-radius:14px}
 .xq b{font-size:14px;line-height:1.3}.xq em{display:none}.xq u{position:absolute;top:-6px;right:-8px;display:grid;place-items:center;min-width:24px;height:24px;padding:0 6px;border:2px solid var(--page);border-radius:99px;background:var(--ac);color:var(--acf);font-size:14px;font-weight:500;text-decoration:none}
 .xf-g{gap:12px}.xc{min-height:220px;padding:16px;flex-direction:column;align-items:flex-end}.xcw{align-self:flex-start}
 .xcw b{font-size:22px;line-height:28px;letter-spacing:-.01em}.xcw em{font-size:14px;line-height:1.45}.xcw em:first-of-type{margin-top:0}.xcw .xn,.xcw i,.xdot{display:none}.xbr{display:inline}
 .xgoal{align-items:flex-start;margin-top:28px}.xgoal .tt{font-size:15px}.xgoal>div{display:block}.xgoal .btn{margin-top:12px}
 .xg{grid-template-columns:minmax(0,1fr);gap:28px;margin-top:28px}.xg .xhd{min-height:24px}.xg .xhd .more{margin:-10px 0}.xg .xtg{margin-top:12px}.xg .rows{margin-top:12px}
 .xg .xhd.f{display:contents}.xhis{margin-top:28px}.xh .row{align-items:flex-start}.xhis .row{align-items:center}.xh .row .hide-d{display:block;margin-top:6px}.xh .row .rb{flex:1}.xh .row .go{align-self:center}
}
</style>""".replace('HUB_MX', HUB_MX)
HUB_SHORTCUTS = [('zap', 'exam', 'Luyện nhanh', '5 phút, ưu tiên câu từng sai', ''), ('layers', 'vocab', 'Câu sai', '12 câu đến hạn ôn hôm nay', '12'), ('trophy', 'yel', 'Đấu trường', 'Thi theo đợt, có chứng nhận', ''),
                 ('compass', 'progress', 'Đo trình độ', 'Ước lượng cấp hiện tại', ''), ('pen', 'story', 'Luyện viết', 'Viết trên giấy ô, có nhận xét', ''), ('headphones', 'class', 'Luyện nghe', 'Chép chính tả từng câu', '')]
HUB_ICONS = {
    'zap': '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    'layers': '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
    'trophy': '<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2"/><path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2"/><path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"/>',
    'compass': '<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/>',
    'pen': '<path d="M13 21h8"/><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>',
    'headphones': '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
    'target': '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
}
HUB_TROPHY = ('<svg viewBox="0 0 28 28" width="32" height="32" aria-hidden="true" data-part="row/rlead/lic/svg" style="transform:rotate(-4deg)"><path d="M8.5 7.5H6.2a3 3 0 0 0 0 6h2.8M19.5 7.5h2.3a3 3 0 0 1 0 6H19" fill="none" '
              'stroke="#DDA81E" stroke-width="2.2" stroke-linecap="round"/><rect x="12.4" y="16" width="3.2" height="5" fill="#DDA81E"/><rect x="8.8" y="20.2" width="10.4" height="3.6" rx="1.2" fill="#DDA81E"/>'
              '<path d="M8 4.5h12v6.5a6 6 0 0 1-12 0z" fill="#F4D24C"/><path d="M17 4.5h3v6.5a6 6 0 0 1-4.2 5.7A6 6 0 0 0 17 13z" fill="#DDA81E" opacity=".45"/></svg>')


def hub_icon(name, part, size=20):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" '
            f'aria-hidden="true" data-part="{part}">{HUB_ICONS[name]}</svg>')


def nth(name, index):
    return name if index == 0 else f'{name}-{index + 1}'


def hub_row(part, title, sub, end):
    return (f'<a class="row" data-part="{part}"><span class="rlead" data-part="{part}/rlead">{mini_sheet()}</span><span class="rb" data-part="{part}/rb"><span class="tt" data-part="{part}/rb/tt">{title}</span>'
            f'<span class="st" data-part="{part}/rb/st">{sub}</span><span class="end hide-d">{end}</span></span><span class="end hide-m" data-part="{part}/end">{end}</span>'
            f'<span class="go" data-part="{part}/go">{ic("cr", 20, 2)}</span></a>')


def hub_card(part, title, levels, count, sheet, tone=''):
    return (f'<a class="xc {tone}" data-part="{part}"><span class="xcw" data-part="{part}/stack"><b data-part="{part}/stack/h2">{title}</b>'
            f'<em data-part="{part}/stack/meta">{levels}<span class="xdot" data-part="{part}/stack/meta/dot">. </span><br class="xbr">Nghe, Đọc</em><em class="xn" data-part="{part}/stack/meta-2">{count}</em>'
            f'<i data-part="{part}/stack/more">Xem đề {ic("cr", 18, 2.2)}</i></span>{sheet}</a>')


def hub_shortcut(part, icon, tone, title, sub, due):
    count = f'<u data-part="{part}/ti/due">{due}</u>' if due else ''
    tile = hub_icon(icon, f'{part}/ti/svg')
    return (f'<a data-part="{part}"><span class="ti c-{tone}" data-part="{part}/ti">{tile}{count}</span>'
            f'<span data-part="{part}/w"><b data-part="{part}/tt">{title}</b><em data-part="{part}/st">{sub}</em></span></a>')


@screen('S23', 'Luyện thi', '/exams', 'Luyện thi', 'SCR-C-EXAM-HUB', 'Khu: trang gốc', 'Khối tối giữ một việc: bài dở bắt đầu gần nhất, không có thì đề mới nhất chưa làm. Hình nằm trọn trong khung. Chủ dự án duyệt 2026-12-23.')
def s23():
    answer = art('fmts/fmt/scl', answer_sheet(**ANSWER['desk']), answer_sheet(**ANSWER['phone']))
    writing = art('fmts/fmt-2/scl', writing_sheet(**WRITING['desk']), writing_sheet(**WRITING['phone']))
    paper_stage = art('band/scl', exam_sheet(badge='Cả đề', **EXAM['desk']), exam_sheet(**EXAM['phone']))
    stage = f"""<div class="xlift"><section class="xst" data-part="band"><div class="xw"><span class="xlb" data-part="band/lb">Đang làm dở</span><h2 class="xt" data-part="band/h2">TOPIK I kỳ 102</h2>
  <p class="xmeta" data-part="band/meta">Làm bài thi cả đề. <span style="white-space:nowrap" data-part="band/meta/time">Còn 38 phút</span></p><p class="xsc num" data-part="band/score"><b data-part="band/score/b">23</b><span data-part="band/score/u">trên 70 câu</span></p>
  <div class="xbar" data-part="band/bar"><span style="width:33%" data-part="band/bar/fill"></span></div>
  <div class="xgo"><a class="btn p" data-part="band/btn">Làm tiếp</a><a class="xoth" data-part="band/more">1 bài dở khác {ic("cr", 18, 2.2)}</a></div></div>
  {paper_stage}</section></div>"""
    quick = ''.join(hub_shortcut('quick/' + nth('q', n), *each) for n, each in enumerate(HUB_SHORTCUTS))
    tests = [('TOPIK I kỳ 103', '70 câu, 100 phút', 'Chưa làm'), ('TOPIK II kỳ 103', '104 câu, 180 phút', 'Chưa làm'), ('TOPIK I kỳ 102', '70 câu, 100 phút', '<span class="chip" data-part="g2/rows/row-3/end/chip">Đang làm</span>')]
    practice = [('Đề luyện tập 05', '40 câu, 60 phút', 'Chưa làm'), ('Đề luyện tập 04', '30 câu, 40 phút', '2 lượt, cao nhất 29/30'), ('Đề luyện tập 03', '40 câu, 60 phút', 'Chưa làm')]
    rows = [''.join(hub_row(f'g2/{name}/' + nth('row', n), *each) for n, each in enumerate(group)) for name, group in (('rows', tests), ('rows-2', practice))]
    chips = '<div class="xtg" data-part="g2/sh/filter"><a class="on">Tất cả</a><a>Nghe</a><a>Đọc</a></div>'
    body = f"""<div class="wrap xh"><h1 class="h1 hide-m" data-part="ph/h1">Luyện thi</h1>
  <div class="xtop">{stage}<nav class="xq" data-part="quick">{quick}</nav>
  <section class="xf" data-part="fmts"><h2 class="h2" data-part="fmts/h2">Chọn loại đề</h2><div class="xf-g">{hub_card("fmts/fmt", "TOPIK I", "Cấp 1–2", "20 đề đang mở", answer)}{hub_card("fmts/fmt-2", "TOPIK II", "Cấp 3–6", "15 đề đang mở", writing, "w")}</div></section></div>
  <section class="xgoal" data-part="goal"><span class="ti c-exam" data-part="goal/ti">{hub_icon("target", "goal/ti/svg")}</span><div><div><h2 class="tt" data-part="goal/tt">Đặt mục tiêu và ngày thi</h2>
  <p class="meta" data-part="goal/st">Biết còn thiếu bao nhiêu điểm và nên luyện dạng nào</p></div><a class="btn s" data-part="goal/btn">Đặt mục tiêu</a></div></section>
  <div class="xg" data-part="g2"><section><div class="xhd" data-part="g2/sh"><h2 class="h2" data-part="g2/sh/h2">Đề thi mới nhất</h2><div class="hide-m">{chips}</div></div><p class="meta" data-part="g2/sh/meta">Các đề thi mới nhất. Đủ danh sách ở từng loại đề phía trên</p>
  <div class="hide-d">{chips}</div><div class="rows" data-part="g2/rows">{rows[0]}</div></section>
  <section><div class="xhd" data-part="g2/sh-2"><h2 class="h2" data-part="g2/sh-2/h2">Đề luyện tập</h2><a class="more" data-part="g2/sh-2/more">Xem thêm {ic("cr", 16, 2)}</a></div><p class="meta" data-part="g2/sh-2/meta">Kiểm tra từng câu, xem lời giải ngay</p>
  <div class="rows" data-part="g2/rows-2">{rows[1]}</div></section></div>
  <div class="rows xhis"><a class="row" data-part="row"><span class="lic c-yel" data-part="row/rlead/lic">{HUB_TROPHY}</span><span class="rb" data-part="row/rb"><span class="tt" data-part="row/rb/tt">Lịch sử thi</span><span class="st" data-part="row/rb/st">3 bài đã nộp</span></span>
  <span class="go" data-part="row/end/go">{ic("cr", 20, 2)}</span></a></div></div>"""
    return HUB_CSS + page(body, active='thi', mtitle='Luyện thi')


@screen('S24', 'Đề theo format', '/exams/formats/$formatId', 'Luyện thi', 'SCR-C-EXAM-LIST', 'Khu: danh sách', 'Mới xuất bản trước, phân trang ở server; mỗi đề kèm dấu vết của chính người học.')
def s24():
    data = [('TOPIK II kỳ 96', 'Có lời giải, lời thoại, từ vựng', chip('Mới', 'gray')), ('TOPIK II kỳ 93', 'Có lời giải, lời thoại', '<span class="meta">Chưa làm</span>'),
            ('TOPIK II kỳ 91', 'Có lời giải, lời thoại, từ vựng', '<span class="meta">2 lượt, cao nhất 187</span>'), ('TOPIK II kỳ 89', 'Có lời giải', chip('Đang làm', 'accent')),
            ('TOPIK II kỳ 87', 'Có lời giải, lời thoại', '<span class="meta">1 lượt, 166</span>'), ('TOPIK II kỳ 85', 'Có lời giải', '<span class="meta">Chưa làm</span>')]
    rows = ''.join(row(t, f'104 câu, 180 phút. {s}', f'{e}{ic("cr", 18, 2.4, "lk")}', mini_sheet(), cls='wrapm') for t, s, e in data)
    sk = ''.join(chip(t, 'exam', i) for t, i in (('Nghe 50 câu, 60 phút', 'headph'), ('Đọc 50 câu, 70 phút', 'doc'), ('Viết 4 câu, 50 phút', 'pencil')))
    body = f'''<section class="wrap" style="max-width:960px"><a class="more hide-m" style="color:var(--ink2);margin-top:28px">{ic("cl", 16, 2.6)}Luyện thi</a>
  <h1 class="h1 mt8 hide-m">TOPIK II</h1><p class="lead mt8">Trung và cao cấp, cấp 3 đến 6. Điểm tối đa 300.</p><div class="cl gap8 mt16">{sk}</div>
  <div class="mt32">{seg(["Đề thi, 9", "Đề luyện tập, 6"], 0)}</div><div class="rows mt24">{rows}</div>
  <div class="mt24" style="text-align:center">{btn("Xem thêm đề", "s", "m")}</div></section>'''
    return EX_CSS + page(body, active='thi', mtitle='TOPIK II', mback=True, mactions='')


@screen('S25', 'Trang đề', '/exams/$examId', 'Luyện thi', 'SCR-C-EXAM-DETAIL (+TAB-OVERVIEW/HISTORY/WORDS)', 'Chi tiết', 'Ba tab Tổng quan, Lịch sử, Từ vựng. Số liệu so trong cùng phạm vi (cả đề, Nghe, Đọc).')
def s25():
    kv = ''.join(f'<div><div class="meta">{k}</div><div class="h3 num" style="font-size:22px;margin-top:2px">{v}</div></div>' for k, v in (
        ('Số lượt, đã nộp', '3, 2'), ('Tỉ lệ đúng', '64%'), ('Tỉ lệ trả lời', '92%'), ('Cao nhất', '187'), ('Trung bình', '176'), ('Gần nhất', '181'),
        ('Tổng thời gian', '5:12:40'), ('Hoạt động gần nhất', '2 ngày trước')))
    marks = ''.join(row(t, s, go(''), f'<span class="lic c-yel">{ic("flag", 20)}</span>') for t, s in (
        ('Câu 12, Nghe', 'Ghi chú: nghe nhầm 어제 với 어재'), ('Câu 47, Đọc', 'Câu khó nhất, sai 2 lần'), ('Câu 50, Đọc', 'Bỏ trống ở cả hai lượt')))
    head = scaled(paper(fmt='TOPIK II', head='제96회 듣기', size='md', second=False), 320, 300, 1, 'hide-m')
    body = f'''<section class="band"><div class="wrap"><a class="more hide-m" style="color:var(--ink2);padding-top:28px">{ic("cl", 16, 2.6)}TOPIK II</a>
  <div class="ehead">{head}<div><div class="cl gap8">{chip("Đề thi", "gray")}{chip("Có lời giải", "gray")}{chip("Lời thoại", "gray")}{chip("Từ vựng", "gray")}</div>
  <h1 class="h1 mt16">TOPIK II kỳ 96</h1><p class="lead mt8">Nghe 50 câu trong 60 phút, Đọc 50 câu trong 70 phút, Viết 4 câu trong 50 phút.</p>
  <div class="cl mt24">{btn("Thi thử cả đề", "p", chev=True)}{btn("Thi một phần", "s")}{btn("Tải về máy", "g", icon="down")}</div>
  <p class="meta mt12">Đồng hồ thi thử không dừng được. Bấm bắt đầu sẽ hỏi lại.</p></div></div></div></section>
  <section class="wrap"><div class="mt24">{utabs(["Tổng quan", "Lịch sử, 3", "Từ vựng, 86"], 0)}</div>
  <div class="cl mt24" style="justify-content:space-between">{seg(["Cả đề", "Nghe", "Đọc"], 0)}<span class="meta hide-m">So các lượt cùng phạm vi</span></div>
  <div class="g4 mt24" style="row-gap:24px">{kv}</div>
  <div class="sec" style="padding-top:40px">{sh("Đã đánh dấu và ghi chú", more("Tất cả 5"))}<div class="rows">{marks}</div></div></section>'''
    return EX_CSS + page(body, active='thi', mtitle='TOPIK II kỳ 96', mback=True, mactions=f'<a class="icb">{ic("down", 21)}</a>')


@screen('S26', 'Bài đang làm dở', '/exams/open', 'Luyện thi', 'SCR-C-EXAM-OPEN', 'Khu: danh sách', 'Bỏ lượt nằm trong menu ⋯, có xác nhận.')
def s26():
    rows = ''.join(f'''<div class="row wrapm" style="align-items:flex-start;padding:20px 0">{scaled(paper(fmt=t.split(" kỳ")[0], head="제102회 읽기", size="md", second=False), 96, 90, .3, "hide-m")}<span class="hide-d">{mini_sheet()}</span>
  <div class="rb"><div class="tt">{t}</div><div class="st">{s}</div><div class="mt12" style="max-width:360px">{bar(p, "exam")}</div><div class="meta mt8">{r}</div></div>
  <div class="end">{btn("Làm tiếp", "p", "m")}<a class="rbtn">{ic("more", 20)}</a></div></div>''' for t, s, r, p in OPEN)
    body = f'''<section class="wrap" style="max-width:960px"><a class="more hide-m" style="color:var(--ink2);margin-top:28px">{ic("cl", 16, 2.6)}Luyện thi</a>
  <h1 class="h1 s mt8 hide-m">Đang làm dở</h1><div class="rows mt24">{rows}</div>
  <div class="mt24">{tip("Câu trả lời lưu ngay trên máy và tự gửi khi có mạng. Lượt thi thử quá hạn sẽ được chấm phần đã lưu.", "wifi", "exam")}</div></section>'''
    return EX_CSS + page(body, active='thi', mtitle='Đang làm dở', mback=True, mactions='')


def qsheet(states):
    opts = ''.join(f'<div class="opt {c}"><b>{n}</b><span class="kr">{t}</span>{tag}</div>' for n, t, c, tag in states)
    return f'''<div class="qsheet"><div class="ins kr">[41~42] 다음을 읽고 물음에 답하십시오.</div>
  <div class="pas kr">저는 지난주에 친구와 같이 부산에 갔습니다. 바다를 보고 시장에서 생선을 먹었습니다. 날씨가 좋아서 사진도 많이 찍었습니다. 다음에는 가족과 같이 가고 싶습니다.</div>
  <div class="qq"><b>41.</b><span class="kr">이 사람은 왜 사진을 많이 찍었습니까?</span></div>{opts}</div>'''


def palette(mode='attempt'):
    cells = ''
    for i in range(31, 71):
        c = ''
        if mode == 'attempt':
            c = 'cur' if i == 41 else ('done' if i < 41 and i not in (36, 39) else '')
            c += ' mk' if i in (38, 47) else ''
        else:
            c = 'bad' if i in (35, 41, 47, 52, 58, 63) else ('' if i in (50, 69) else 'ok')
            c += ' mk' if i in (38, 47) else ''
        cells += f'<a class="{c}">{i}</a>'
    leg = ('<i style="background:var(--navbg)"></i>Đã trả lời', '<i style="background:var(--p)"></i>Đang xem', '<i style="background:var(--field)"></i>Chưa trả lời') if mode == 'attempt' else \
        ('<i style="background:var(--okbg)"></i>Đúng', '<i style="background:var(--badbg)"></i>Sai', '<i style="background:var(--field)"></i>Bỏ trống')
    return f'''<aside class="panel hide-m"><div class="cl" style="justify-content:space-between"><h2 class="h3">Phần Đọc, câu 31 đến 70</h2></div>
  <div class="qgrid mt16">{cells}</div><div class="legend mt16">{"".join(f"<span>{x}</span>" for x in leg)}<span><i style="background:var(--flag);border-radius:50%"></i>Đánh dấu</span></div>
  <div class="hr"></div><div class="cl gap8 meta">{ic("check", 18, 2.4, "ok")}Đã lưu trên máy, 0 câu chờ gửi</div></aside>'''


@screen('S27', 'Làm bài', '/exams/attempts/$attemptId', 'Luyện thi', 'SCR-C-EXAM-ATTEMPT, SCR-C-EXAM-PALETTE, SCR-C-EXAM-NOTE', 'Tập trung', 'Thi thử: chọn là lưu, không phản hồi. Luyện tập: thêm nút Kiểm tra từng câu.')
def s27():
    states = [('①', '바다가 좋아서', '', ''), ('②', '날씨가 좋아서', 'on', ''), ('③', '친구가 좋아서', '', ''), ('④', '생선이 맛있어서', '', '')]
    bar_top = focusbar('TOPIK I kỳ 102', f'<span class="timer">{ic("clock", 18, 2.4)}38:20</span>{btn("Nộp bài", "p", "sm")}', center=f'<span class="hide-m">{chip("Đọc", "gray")}</span>')
    tools = f'<div class="cl gap8 mt16">{btn("Đánh dấu", "s", "sm", "flag")}{btn("Ghi chú", "s", "sm", "note")}</div>'
    xbar = f'''<div class="xbar"><div>{btn("Câu trước", "s", "m icm", "cl")}<span class="sp"></span><span class="meta num hide-m" style="font-weight:600">Câu 41, đã trả lời 23 trên 70</span>
  <a class="btn s m hide-d" style="min-width:0">{ic("grid", 20)}<span>41 trên 70</span></a><span class="sp"></span>{btn("Câu sau", "s", "m icm", chev=True)}</div></div>'''
    body = f'''{bar_top}<div class="att"><div>{qsheet(states)}{tools}</div>{palette()}</div>{xbar}'''
    return EX_CSS + page(body, mode='focus')


@screen('S28', 'Kết quả bài thi', '/exams/attempts/$attemptId/result', 'Luyện thi', 'SCR-C-EXAM-RESULT', 'Kết quả', 'Cấp độ ước tính chỉ có ở thi thử cả đề; điểm luôn kèm điểm tối đa của phạm vi.')
def s28():
    trend = ''.join(f'<div><i class="{"on" if i == 2 else ""}" style="height:{h}%"></i></div>' for i, h in enumerate((58, 70, 84)))
    body = f'''<section class="band"><div class="wrap" style="max-width:1040px;padding:40px 24px 48px">
  <div class="cl" style="justify-content:space-between;gap:28px;align-items:center"><div><div class="meta" style="font-weight:600">TOPIK I kỳ 102, thi thử cả đề</div>
  <div class="score mt12"><b class="num">168</b><span>trên 200 điểm</span></div><p class="lead mt12">Cao hơn lượt trước 13 điểm. Ước tính đạt cấp 2.</p></div>
  <div class="medal"><div style="text-align:center"><span style="font-size:14px">Cấp</span><br><b>2</b></div></div></div>
  <div class="cl mt32">{btn("Xem lại bài", "p", chev=True)}{btn("Làm lại", "s")}</div></div></section>
  <section class="wrap sec" style="max-width:1040px"><div class="g2"><div>{sh("Từng phần")}<div class="rows">
  {row("Nghe", "24 trên 30 câu đúng", '<b class="num" style="font-size:20px">82<span class="meta"> / 100</span></b>', f'<span class="lic c-exam">{ic("headph", 22)}</span>')}
  {row("Đọc", "31 trên 40 câu đúng, bỏ trống 2", '<b class="num" style="font-size:20px">86<span class="meta"> / 100</span></b>', f'<span class="lic c-exam">{ic("doc", 22)}</span>')}</div>
  <div class="stats mt32">{stat("79%", "Tỉ lệ đúng")}{stat("68 trên 70", "Đã trả lời")}{stat("1:32:10", "Thời gian")}</div></div>
  <div>{sh("Ba lượt gần nhất", "", "Cùng phạm vi cả đề")}<div class="chartbars" style="height:180px">{trend}</div>
  <div class="chartx"><span>142, 21/11</span><span>155, 30/11</span><span>168, hôm nay</span></div>
  <p class="meta mt16">Cấp độ là ước tính theo thang điểm của đề, không phải kết quả chính thức.</p></div></div></section>'''
    return EX_CSS + page(body, active='thi', mtitle='Kết quả', mback=True, mactions='', tabs=False, footer=False)


@screen('S29', 'Xem lại đáp án', '/exams/attempts/$attemptId/review', 'Luyện thi', 'SCR-C-EXAM-REVIEW', 'Tập trung', 'Lọc Sai, Chưa trả lời, Đúng, Đã đánh dấu; đáp án và lời giải chỉ hiện ở bài đã nộp.')
def s29():
    states = [('①', '바다가 좋아서', 'bad', '<span class="tag bad">Bạn chọn</span>'), ('②', '날씨가 좋아서', 'ok', '<span class="tag ok">Đáp án</span>'), ('③', '친구가 좋아서', '', ''), ('④', '생선이 맛있어서', '', '')]
    words = ''.join(chip(f'<span class="kr">{k}</span>&nbsp;{v}', 'gray') for k, v in (('날씨', 'thời tiết'), ('사진', 'ảnh'), ('찍다', 'chụp')))
    explain = f'''<div class="explain mt16"><h3 class="h3">Lời giải</h3><p class="body mt8">Câu thứ ba nói “<span class="kr">날씨가 좋아서 사진도 많이 찍었습니다</span>”: vì trời đẹp nên chụp nhiều ảnh. Đáp án ②.</p>
  <div class="cl gap8 mt12">{words}</div><div class="hr" style="margin:16px 0"></div><div class="cl gap8 meta">{ic("note", 18)}Ghi chú của bạn: đọc vội câu đầu nên chọn ①.</div></div>'''
    filt = seg(['Tất cả 70', 'Sai 13', 'Bỏ trống 2', 'Đúng 55', 'Đánh dấu 2'], 1)
    bar_top = focusbar('Xem lại: TOPIK I kỳ 102', btn('Kết quả', 's', 'sm'), left_icon='cl', center=f'<span class="hide-m">{chip("Đọc", "gray")}</span>')
    xbar = f'''<div class="xbar"><div>{btn("Câu sai trước", "s", "m icm", "cl")}<span class="sp"></span><span class="meta num" style="font-weight:600">Câu sai 3 trên 13</span><span class="sp"></span>{btn("Câu sai sau", "s", "m icm", chev=True)}</div></div>'''
    body = f'''{bar_top}<div class="wrap" style="padding-top:20px;overflow-x:auto">{filt}</div><div class="att" style="padding-top:20px"><div>{qsheet(states)}{explain}</div>{palette("review")}</div>{xbar}'''
    return EX_CSS + page(body, mode='focus')


@screen('S30', 'Lịch sử thi', '/exams/history', 'Luyện thi', 'SCR-C-EXAM-HISTORY', 'Khu: danh sách', 'Mọi đề của một format; lượt của bản đề cũ có nhãn riêng.')
def s30():
    data = [('TOPIK I kỳ 102', 'Thi thử cả đề, 1 giờ 32 phút, hôm nay', '168 / 200', chip('Cấp 2', 'gray')),
            ('TOPIK I kỳ 101', 'Luyện tập phần Đọc, 48 phút, 02/12', '31 / 40 câu', ''),
            ('TOPIK I kỳ 100', 'Thi thử cả đề, 1 giờ 37 phút, 30/11', '155 / 200', chip('Cấp 2', 'gray')),
            ('TOPIK I kỳ 99', 'Thi thử cả đề, 1 giờ 40 phút, 21/11', '142 / 200', chip('Bản đề cũ', 'gray'))]
    rows = ''.join(row(t, s, f'{c}<b class="num" style="font-size:17px">{sc}</b>', mini_sheet(), cls='wrapm') for t, s, sc, c in data)
    body = f'''<section class="wrap" style="max-width:960px"><a class="more hide-m" style="color:var(--ink2);margin-top:28px">{ic("cl", 16, 2.6)}Luyện thi</a>
  <h1 class="h1 s mt8 hide-m">Lịch sử thi</h1><div class="cl mt24" style="justify-content:space-between">{seg(["TOPIK I", "TOPIK II"], 0)}{seg(["Cả đề", "Nghe", "Đọc"], 0)}</div>
  <div class="stats mt32">{stat("168", "Cao nhất")}{stat("155", "Trung bình")}{stat("+13", "So với lượt trước", "ok")}</div>
  <div class="sec" style="padding-top:36px">{sh("Tháng 12 và tháng 11")}<div class="rows">{rows}</div></div></section>'''
    return EX_CSS + page(body, active='thi', mtitle='Lịch sử thi', mback=True, mactions='')
