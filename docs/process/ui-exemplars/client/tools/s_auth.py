from kit import *

AUTH_CSS = '''<style>
.desk{position:relative;width:600px;height:560px;margin:8px auto 0}
.desk>*{position:absolute}
.desk .pin{z-index:4}
.deskbox{flex:1;display:flex;align-items:center;justify-content:center}
@media (max-width:719px){.deskbox{display:none}}
</style>'''


def desk():
    return f'''<div class="deskbox"><div class="desk">
  <div style="left:0;top:36px;transform:rotate(-5deg)">{paper(size="md", second=False)}</div>
  <div style="left:400px;top:0;transform:rotate(6deg)">{book("train", caption=False)}</div>
  <div style="left:300px;top:290px;transform:rotate(-3deg)">{flashcard("국수", "guk-su", size="sm flat", foot=("Nhớ nghĩa không?", "Lật"))}</div>
  <div style="left:10px;top:384px;width:280px;transform:rotate(2deg)">{ticket(CLASSES[0], notch="var(--mist)")}</div>
  <span class="pin chip c-exam" style="left:24px;top:4px">{ic("exam", 15, 2.2)}Thi thử TOPIK</span>
  <span class="pin chip c-story" style="left:420px;top:246px">{ic("book", 15, 2.2)}Truyện có chú giải</span>
  <span class="pin chip c-vocab" style="left:330px;top:486px">{ic("cards", 15, 2.2)}Thẻ ôn đúng lúc</span>
  <span class="pin chip c-class" style="left:196px;top:360px">{ic("users", 15, 2.2)}Lớp học</span></div></div>'''


def auth(form):
    left = f'''<aside class="authl">{logo(28)}
  <h1 class="h1 s mt40" style="max-width:560px">Từ vựng, đề thi, truyện và lớp học ở cùng một nơi.</h1>
  <p class="lead mt16" style="max-width:520px">Ôn thẻ đúng lúc sắp quên, luyện đề TOPIK như thật, đọc truyện có dịch song song và làm bài giáo viên giao.</p>{desk()}<div class="hide-d mt16"><div class="cl gap8">{chip("Thẻ ôn đúng lúc", "vocab", "cards")}{chip("Thi thử TOPIK", "exam", "exam")}{chip("Truyện có chú giải", "story", "book")}{chip("Lớp học", "class", "users")}</div></div></aside>'''
    return AUTH_CSS + page(f'<div class="authbox">{left}<div class="authr"><div class="authf">{form}</div></div></div>', mode='auth')


@screen('S01', 'Đăng nhập', '/login', 'Vào app', 'SCR-C-SHELL (auth)', 'Vào app', 'Bên trái giới thiệu đủ bốn trụ cột bằng vật thể; bên phải là form.')
def s01():
    return auth(f'''<h2 class="h1 s">Đăng nhập</h2><p class="meta">Chào mừng quay lại. Việc đang dở vẫn chờ bạn.</p>
  {field("E-mail", "maya@example.com", kind="focus")}{field("Mật khẩu", "••••••••••", end=ic("eye", 20))}
  <a class="more" style="align-self:flex-end">Quên mật khẩu</a>{btn("Đăng nhập", "p", full=True)}
  <p class="meta" style="text-align:center">Chưa có tài khoản? <a class="lk" style="font-weight:600">Tạo tài khoản</a></p>''')


@screen('S02', 'Tạo tài khoản', '/register', 'Vào app', 'SCR-C-SHELL (auth)', 'Vào app')
def s02():
    return auth(f'''<h2 class="h1 s">Tạo tài khoản</h2><p class="meta">Miễn phí. Dữ liệu học lưu trên máy và đồng bộ khi có mạng.</p>
  {field("E-mail", ph="ban@example.com")}{field("Mật khẩu", ph="Ít nhất 8 ký tự", end=ic("eye", 20), hint="Dùng chữ và số, tránh mật khẩu đã dùng ở nơi khác.")}
  {field("Nhập lại mật khẩu", ph="Nhập lại để chắc chắn")}{btn("Tạo tài khoản", "p", full=True)}
  <p class="meta" style="text-align:center">Đã có tài khoản? <a class="lk" style="font-weight:600">Đăng nhập</a></p>''')


@screen('S03', 'Quên mật khẩu', '/forgot-password', 'Vào app', 'SCR-C-SHELL (auth)', 'Vào app')
def s03():
    return auth(f'''<a class="more" style="color:var(--ink2)">{ic("cl", 16, 2.6)}Đăng nhập</a><h2 class="h1 s">Quên mật khẩu</h2>
  <p class="meta">Nhập e-mail đã đăng ký. Chúng tôi gửi một liên kết để đặt mật khẩu mới.</p>{field("E-mail", "maya@example.com")}
  {btn("Gửi liên kết", "p", full=True)}{tip("Sau khi gửi: “Nếu e-mail này có tài khoản, liên kết sẽ tới trong vài phút.” Không nói e-mail có tồn tại hay không.", "mail", "exam")}''')


@screen('S04', 'Đặt mật khẩu mới', '/reset-password', 'Vào app', 'SCR-C-SHELL (auth)', 'Vào app')
def s04():
    return auth(f'''<h2 class="h1 s">Đặt mật khẩu mới</h2><p class="meta">Cho tài khoản maya@example.com</p>
  {field("Mật khẩu mới", "••••••••••", end=ic("eye", 20), kind="focus", hint="Ít nhất 8 ký tự.")}{field("Nhập lại mật khẩu mới", ph="Nhập lại")}
  {btn("Lưu mật khẩu", "p", full=True)}''')
