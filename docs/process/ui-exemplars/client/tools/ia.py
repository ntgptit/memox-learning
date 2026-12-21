from kit import *
from routes import GROUPS, TEMPLATES, DESK_NAV, AVATAR_MENU, CHANGES

IA_CSS = '''<style>
.ia{max-width:1480px;margin:0 auto;padding:40px 32px 56px}
.chrome{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:32px;margin-top:32px;align-items:start}
.chrome>div{min-width:0}
.dbar{border:1px solid var(--line);border-radius:18px;background:var(--surface);height:64px;display:flex;align-items:center;gap:18px;padding:0 18px;box-shadow:0 16px 30px -24px rgba(25,21,54,.4)}
.dbar .nav a{height:34px;font-size:14px;padding:0 12px}
.dd{margin:10px 0 0 auto;width:260px;border:1px solid var(--line);border-radius:18px;background:var(--surface);padding:8px;box-shadow:0 24px 40px -28px rgba(25,21,54,.45)}
.dd a{display:flex;align-items:center;height:38px;padding:0 12px;border-radius:10px;font-size:14px;font-weight:600}
.phone{width:300px;border:1px solid var(--line);border-radius:34px;padding:10px;background:var(--surface);box-shadow:0 24px 40px -28px rgba(25,21,54,.45)}
.phone .scr{border-radius:26px;overflow:hidden;border:1px solid var(--line);height:420px;display:flex;flex-direction:column}
.phone .tb{height:46px;display:flex;align-items:center;gap:4px;padding:0 6px 0 12px;border-bottom:1px solid var(--line);font-weight:800}
.phone .bd{flex:1;padding:14px;display:flex;flex-direction:column;gap:10px;background:var(--mist)}
.phone .bd i{display:block;height:10px;border-radius:9px;background:var(--line)}
.phone .tabs{height:58px;display:grid;grid-template-columns:repeat(5,1fr);border-top:1px solid var(--line)}
.phone .tabs a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:11px;font-weight:600;color:var(--ink3)}
.phone .tabs a.on{color:var(--lk)}
.changes{margin-top:28px;display:grid;grid-template-columns:repeat(5,1fr);gap:16px}
.changes div{padding:14px 16px;border-radius:16px;background:var(--mist);font-size:14px;line-height:1.5;color:var(--ink2)}
.changes b{display:block;color:var(--ink);font-size:13px;margin-bottom:4px}
.map{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;margin-top:40px;align-items:start}
.grp{border:1px solid var(--line);border-radius:24px;padding:20px;background:var(--surface)}
.grp .gh{display:flex;align-items:center;gap:12px}
.grp .gh .lic{width:40px;height:40px;border-radius:12px}
.grp .gd{font-size:14px;color:var(--ink2);margin-top:10px;line-height:1.5}
.rt{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:4px 10px;padding:10px 0;border-top:1px solid var(--line);align-items:start}
.rt:first-of-type{margin-top:12px}
.rt .sid{font-weight:800;font-size:14px;color:var(--lk);padding-top:1px}
.rt .nm{font-weight:700;font-size:15px}
.rt code{display:block;font-family:'Be Vietnam Pro';font-size:13px;color:var(--ink3);word-break:break-all;margin-top:1px}
.rt .chip{height:24px;font-size:12px}
.tpls{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-top:20px}
.tpls div{border:1px solid var(--line);border-radius:18px;padding:14px 16px;font-size:14px;line-height:1.5;color:var(--ink2)}
.tpls b{display:block;color:var(--ink);font-size:15px;margin-bottom:4px}
@media (max-width:719px){.ia{padding:20px 16px 40px}.chrome{grid-template-columns:minmax(0,1fr)}.dbar{overflow-x:auto}.dbar .dsearch{display:none}
 .changes,.map,.tpls{grid-template-columns:minmax(0,1fr)}.phone{margin:0 auto}.rt code{font-size:14px}}
</style>'''

ST = {'MỚI': 'progress', 'CHUYỂN': 'gray', 'ẨN': 'gray'}


def ia_fragment():
    nav = ''.join(f'<a class="{"on" if i == 0 else ""}">{t}</a>' for i, t in enumerate(DESK_NAV))
    dd = ''.join(f'<a>{t}</a>' for t in AVATAR_MENU)
    tabs = ''.join(f'<a class="{"on" if i == 0 else ""}">{ic(icn, 20)}{t}</a>' for i, (k, t, icn) in enumerate(SECTIONS))
    chrome = f'''<div class="chrome"><div><div class="meta" style="font-weight:700;margin-bottom:10px">Máy tính 1440: thanh trên, nội dung ≤ 1200 px</div>
  <div class="dbar"><span class="logo">{logo_mark(24)}{wordmark()}</span><nav class="nav">{nav}</nav><div class="dsearch" style="width:220px">{ic("search", 18)}Tìm thẻ, đề, truyện</div>
  <a class="icb">{ic("bell", 20)}<i class="dot"></i></a>{avatar("M", "vocab", 34)}</div>
  <div class="dd">{dd}</div><p class="meta mt12">* chỉ người có quyền dạy. ** chỉ admin. Chuông mở Thông báo; ô tìm mở Tìm thẻ.</p></div>
  <div><div class="meta" style="font-weight:700;margin-bottom:10px">Điện thoại 360: thanh trên và năm tab</div><div class="phone"><div class="scr">
  <div class="tb">{logo_mark(20)}<span style="flex:1">{wordmark()}</span><a class="icb">{ic("search", 19)}</a><a class="icb">{ic("bell", 19)}</a>{avatar("M", "vocab", 28)}</div>
  <div class="bd"><i style="width:40%"></i><i style="width:80%;height:16px"></i><span style="flex:1;border-radius:18px;background:#fff;border:1px solid var(--line)"></span><i style="width:60%"></i></div>
  <nav class="tabs">{tabs}</nav></div></div></div></div>'''
    changes = '<div class="changes">' + ''.join(f'<div><b>Thay đổi {i + 1}</b>{c}</div>' for i, c in enumerate(CHANGES)) + '</div>'
    groups = ''
    for name, tone, icn, desc, tab, routes in GROUPS:
        rows = ''
        for r, sid, nm, tpl, st in routes:
            tag = chip(st, ST[st]) if st else (chip(tpl, 'gray') if tpl else '')
            code = f'<code>{r}</code>' if r else ''
            rows += f'<div class="rt"><span class="sid">{sid}</span><div><div class="nm">{nm}</div>{code}</div>{tag}</div>'
        groups += f'''<div class="grp"><div class="gh"><span class="lic c-{tone}">{ic(icn, 20)}</span><div><div class="h3">{name}</div>
  <div class="sm">Tab điện thoại sáng: {tab}</div></div></div><div class="gd">{desc}</div>{rows}</div>'''
    tpls = '<div class="tpls">' + ''.join(f'<div><b>{n}</b>{d}</div>' for n, d in TEMPLATES) + '</div>'
    return f'''{IA_CSS}<section class="ia"><h1 class="h1 s">Router của site học</h1>
  <p class="lead mt8" style="max-width:980px">Năm khu giống nhau trên máy tính và điện thoại: Học, Bộ thẻ, Luyện thi, Truyện, Lớp học. Tiện ích nằm ở thanh trên. 51 màn, mỗi màn có bản máy tính 1440 và điện thoại 360.</p>
  {chrome}{changes}<div class="map">{groups}</div><h2 class="h2 mt40">Tám khuôn trang</h2>{tpls}</section>'''


if __name__ == '__main__':
    import os
    tools = os.path.dirname(os.path.abspath(__file__))
    for portable, root in ((False, os.path.join(tools, 'out')), (True, os.path.dirname(tools))):
        os.makedirs(root, exist_ok=True)
        open(f'{root}/router.html', 'w').write(html(f'Router của site học {APP_NAME}', f'<div class="app">{ia_fragment()}</div>', portable))
    print('ok')
