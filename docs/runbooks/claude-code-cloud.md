# Claude Code trên môi trường cloud

> Chuyển từ `CLAUDE.md` mục "Quy trình mỗi việc" (2026-12-08).

Container cloud không tự cài plugin từ settings của repo. Setup script của môi trường cloud "StudyBloom" cài plugin Superpowers:

```bash
claude plugin marketplace add "obra/superpowers#v7.0.2"
claude plugin install superpowers@superpowers-dev --scope user
```

Phiên không thấy skill `superpowers:*` thì chạy hai lệnh trên, báo chủ dự án và mở phiên mới (plugin chỉ nạp khi phiên khởi động).

File local (`.claude/settings.local.json`, `~/.claude/...`) mất khi container bị thu hồi; cài đặt cần giữ lâu dài phải nằm trong `.claude/settings.json` (có commit) hoặc setup script của môi trường.
