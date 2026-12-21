"""The defect log: one YAML file per defect in docs/defects/, loaded and checked here.

Two axes keep the classification honest. `kind` says what sort of mistake it was (technical or business). `found_by` says who caught it
(the working agent, a test, the gate, a review, or the user). "A defect the user caught" is a view over `found_by: user`, whatever the
kind: a technical defect and a business defect can both be reported by the user, and those are the ones worth reading first, because
every check we had missed them.

Analysis v2 (owner 2026-11-25, the way a Japanese quality process works): a defect is not a list of symptoms but an analysis. It names the DIRECT cause
(the mechanism that produced the symptom, 直接原因), walks "why" down to the ROOT cause (なぜなぜ分析 → 根本原因), says why it ESCAPED our checks (流出原因),
puts the mechanism in a closed PATTERN list (so the same bug in another place is recognised by its pattern, not by luck), judges whether the fix can DEGRADE
something else (デグレ確認), and records the SIMILAR-PLACES check (横展開): the search that was run and what each hit became. Entries that predate v2 are
listed in tools/defect-log/legacy-entries.txt, a list that only shrinks.
"""
from __future__ import annotations

import datetime as dt
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml

DEFECTS_DIR = Path('docs/defects')

KINDS: dict[str, str] = {
    'technical': 'Lỗi kỹ thuật: code, dữ liệu, hiệu năng, công cụ, hoặc cách làm/kiểm chứng của agent (không phải luật nghiệp vụ).',
    'business': 'Lỗi nghiệp vụ: hành vi sai so với luật nghiệp vụ, đặc tả hoặc quyết định của chủ dự án (phải dẫn được luật).',
}

FOUND_BY: dict[str, str] = {
    'agent': 'Agent tự phát hiện (đọc code, đo đạc, chụp ảnh, tự soát)',
    'test': 'Test (unit hoặc e2e) báo đỏ',
    'gate': 'Gate (typecheck, lint, build, CI)',
    'review': 'Review hoặc QA của người/agent khác',
    'user': 'Người dùng hoặc chủ dự án báo',
}

STATUSES: dict[str, str] = {
    'OPEN': 'Chưa sửa',
    'FIXED': 'Đã sửa',
    'WONT_FIX': 'Không sửa (đã cân nhắc, ghi lý do ở root_cause)',
    'NOT_A_BUG': 'Không phải lỗi của sản phẩm (báo động giả, ghi nguyên nhân ở root_cause)',
}

SEVERITIES: dict[str, str] = {
    'critical': 'Mất dữ liệu, sai điểm/tiến độ, không dùng được',
    'major': 'Hỏng một luồng, hoặc người dùng thấy rõ',
    'minor': 'Nhỏ, có đường vòng, hoặc chỉ ảnh hưởng nội bộ',
}

# The class names the kind of mistake, so a lesson can be found by what went wrong, not only where. Closed list: add one here, with its
# meaning, when none fits; do not invent a new word in an entry.
CLASSES: dict[str, dict[str, str]] = {
    'technical': {
        'async-state': 'Trạng thái bất đồng bộ: đang tải bị coi là rỗng, race, dữ liệu cũ hiện ra, thứ tự các lần đọc',
        'data-scope': 'Đọc quá rộng hoặc quá hẹp, hoặc đổi phạm vi đọc mà bỏ sót nơi dùng',
        'ui-regression': 'Giao diện lệch sau khi sửa: cỡ, khoảng cách, căn chỉnh, tràn, dính viền',
        'bulk-edit': 'Sửa hàng loạt bằng script/regex làm hỏng chỗ không định sửa',
        'verification-gap': 'Kiểm chứng sai hoặc thiếu: ảnh gây hiểu lầm, chưa chụp, đo sai, báo xong khi chưa kiểm',
        'performance': 'Hiệu năng: giả định nhanh hơn mà đo không đúng, hoặc chậm đi',
        'data-integrity': 'Dữ liệu sai, mất, trùng, không đồng bộ',
        'security': 'Bảo mật, quyền, rò rỉ',
        'a11y': 'Truy cập: nhãn, focus, tương phản',
        'compat': 'Trình duyệt, thiết bị, môi trường chạy',
        'tooling': 'Dùng sai công cụ, lệnh, môi trường',
        'other': 'Không thuộc nhóm nào ở trên (dùng hiếm, thêm nhóm nếu lặp lại)',
    },
    'business': {
        'rule-violation': 'Hành vi trái với một luật nghiệp vụ đã có',
        'rule-ambiguity': 'Luật chưa rõ hoặc mâu thuẫn nên làm sai: kèm cách luật được làm rõ',
        'rule-gap': 'Luật chưa có cho tình huống này',
        'scope-miss': 'Thiếu hoặc thừa chức năng so với phạm vi đã chốt',
        'other': 'Không thuộc nhóm nào ở trên',
    },
}

# The technical pattern names the MECHANISM, whatever the screen: two defects with the same pattern are the same bug in two places. Each pattern carries
# the standard way to look for its siblings (the 横展開 recipe) that the fix must run. Closed list: add one, with its recipe, when none fits.
PATTERNS: dict[str, dict[str, str]] = {
    'default-behaviour-unoverridden': {
        'meaning': 'Một mặc định của framework/trình duyệt/thư viện làm việc không mong muốn và code không ghi đè (router cuộn lên đầu, thanh cuộn hiện, vai trò ARIA mặc định).',
        'recipe': 'Liệt kê MỌI nơi gọi cùng API hoặc dùng cùng primitive (rg theo tên hàm/tùy chọn); mỗi nơi phải truyền phần ghi đè hoặc có lý do không cần.',
    },
    'transient-state-as-stable': {
        'meaning': 'Trạng thái thoáng qua hoặc trung gian bị coi là trạng thái cuối: đang tải = rỗng, offline thoáng lúc mở app, lần vẽ đầu tiên.',
        'recipe': 'Tìm MỌI nơi đọc cùng nguồn trạng thái (hook/store) và kiểm từng nơi có giữ trễ hoặc chờ lần đọc đầu; ghi lại giá trị thấy trong vài giây đầu.',
    },
    'unstable-dependency-loop': {
        'meaning': 'Effect/memo/callback phụ thuộc vào thứ đổi danh tính mỗi lần vẽ, gây vòng lặp hoặc chớp.',
        'recipe': 'rg các effect có hàm do hook trả về trong mảng phụ thuộc; kiểm hook đó có trả hàm ổn định không.',
    },
    'shared-change-unchecked-consumers': {
        'meaning': 'Sửa một thành phần/token/luật dùng chung mà không xem hết nơi dùng nó, làm hỏng chỗ khác.',
        'recipe': 'Liệt kê mọi nơi import hoặc dùng ký hiệu vừa đổi; xem ảnh trước/sau của từng màn dùng nó (lab và app thật).',
    },
    'partial-rollout': {
        'meaning': 'Sửa hoặc áp một luật ở một số nơi nhưng bỏ sót nơi khác cùng kiểu.',
        'recipe': 'Chạy lại truy vấn tìm mẫu CŨ sau khi sửa: phải còn 0 kết quả, hoặc mỗi kết quả có lý do được ghi.',
    },
    'bulk-edit-collateral': {
        'meaning': 'Script/regex sửa hàng loạt làm hỏng cả chỗ không định sửa.',
        'recipe': 'Xem diff theo từng loại hunk; chạy lại script trên bản sao và so; đếm số chỗ trước và sau.',
    },
    'contract-mismatch': {
        'meaning': 'Hai phía của một hợp đồng bất đồng về tên, hình dạng hoặc ý nghĩa (khoá payload, chữ ký RPC, id i18n, snapshot).',
        'recipe': 'Tìm mọi nơi tạo và mọi nơi đọc hợp đồng đó, so từng cặp; thêm kiểm tra tự động nếu có thể.',
    },
    'access-control-gap': {
        'meaning': 'Thiếu cổng quyền hoặc điều kiện ở một đường trong nhiều đường ghi/đọc cùng tài nguyên.',
        'recipe': 'Liệt kê mọi hàm/đường ghi vào tài nguyên đó và kiểm từng đường có cổng giống nhau.',
    },
    'environment-assumption': {
        'meaning': 'Code hoặc test giả định một API/nền tảng luôn có (matchMedia, TTY, cách nạp module) trong khi môi trường khác không có.',
        'recipe': 'rg các chỗ khác dùng cùng API ngoài vùng được bảo vệ; chạy thử ở môi trường thiếu API đó.',
    },
    'evidence-misleading': {
        'meaning': 'Bằng chứng kiểm chứng đo hoặc cho thấy sai thứ: ảnh fullPage làm thanh cố định lệch, bộ đếm tính cả lab.',
        'recipe': 'Chạy lại cùng phép kiểm trên một ví dụ thứ hai và hỏi: có thể nào nó vẫn xanh khi sản phẩm sai không?',
    },
    'unmeasured-assumption': {
        'meaning': 'Một khẳng định về hiệu năng hoặc hành vi được coi là đúng mà chưa đo trên dữ liệu thật.',
        'recipe': 'Đo trên dữ liệu thật hoặc gần thật trước khi chọn; ghi số đo vào mục.',
    },
    'requirement-misread': {
        'meaning': 'Lời yêu cầu có hai cách hiểu và agent dựng cách hiểu sai, không hỏi lại và không phủ cả hai trong concept.',
        'recipe': 'Ghi mọi cách hiểu vào BRIEF; bộ concept phủ từng cách hiểu hoặc hỏi một câu trước khi dựng; kiểm các BRIEF khác còn câu mơ hồ tương tự.',
    },
    'visual-hierarchy-gap': {
        'meaning': 'Một phần tử được thêm hoặc dời mà không thiết kế lại hình dạng ở chỗ mới: thiếu phân cách, nhấn, căn hàng với phần bên cạnh.',
        'recipe': 'Chụp mọi màn dùng cùng mẫu bố cục/thành phần và nhìn riêng phần tử ở chỗ mới; đo mép của các phần tử cùng hàng.',
    },
    'implicit-state-clobbered': {
        'meaning': 'Trạng thái ngầm (biến FOUND của PL/pgSQL, biến toàn cục, cache) được đọc sau khi một thao tác khác đã ghi đè nó.',
        'recipe': 'Tìm mọi chỗ đọc cùng loại trạng thái ngầm (rg tên biến/hàm) và kiểm giữa chỗ ghi và chỗ đọc không có thao tác nào ghi đè; lưu vào biến rõ tên ngay khi cần.',
    },
    'verification-scope-gap': {
        'meaning': 'Các kiểm tra đã chạy không phủ chỗ thay đổi rơi vào: chạy test một thư mục mà guard quét toàn repo, thiếu ảnh app thật, snapshot hay môi trường khác.',
        'recipe': 'Liệt kê mọi kiểm tra có thể bắt lỗi này (guard toàn repo, test:db, ảnh app thật, môi trường thiếu API) và chạy hết các cái mà diff có thể chạm tới, không chỉ cái gần file.',
    },
    'spec-rule-gap': {
        'meaning': 'Luật nghiệp vụ hoặc đặc tả thiếu hay mơ hồ cho tình huống này nên làm sai.',
        'recipe': 'Tìm mọi nơi áp cùng luật/đặc tả; làm rõ luật ở một chỗ duy nhất rồi đối chiếu từng nơi.',
    },
}

REGRESSION_RISKS: dict[str, str] = {
    'none': 'Không ảnh hưởng nơi nào khác (đã kiểm phạm vi sửa)',
    'low': 'Có thể ảnh hưởng nhỏ, đã có test hoặc ảnh phủ',
    'medium': 'Đụng mã dùng chung hoặc hành vi nhiều nơi: bắt buộc có test/ảnh làm bằng chứng',
    'high': 'Đổi hành vi cốt lõi: bắt buộc có test/ảnh và chủ dự án biết',
}

SIMILAR_ACTIONS: dict[str, str] = {
    'fixed': 'Chỗ tương tự đã được sửa trong cùng thay đổi',
    'not_applicable': 'Chỗ tương tự nhưng không bị lỗi (ghi lý do vì sao)',
    'follow_up': 'Chỗ tương tự còn lỗi, chưa sửa trong thay đổi này (bắt buộc có ref tới mục theo dõi)',
}

PREVENTION_TYPES: dict[str, str] = {
    'test': 'Test hồi quy đã thêm (ghi đường dẫn ở ref)',
    'guard': 'Máy kiểm chạy trong lint/gate (check-structure, token guard...)',
    'convention': 'Quy ước ghi vào AGENTS.md, CLAUDE.md, skill hoặc docs',
    'process': 'Cách làm khi thực hiện task (kiểm chứng gì, đo thế nào, hỏi ai)',
    'tooling': 'Script hoặc công cụ hỗ trợ',
}

ID_PATTERN = re.compile(r'^(\d{4}-\d{2}-\d{2})-[a-z0-9]+(?:-[a-z0-9]+)*$')
KEBAB = re.compile(r'^[a-z0-9]+(?:-[a-z0-9]+)*$')

REQUIRED = ('id', 'title', 'status', 'kind', 'found_by', 'severity', 'area', 'class', 'symptom', 'detection', 'prevention')
OPTIONAL = ('root_cause', 'fix', 'escape', 'reported', 'rules', 'files', 'refs', 'tags',
            'analysis_version', 'direct_cause', 'why_chain', 'pattern', 'regression', 'similar', 'recurrence_of')
KNOWN = set(REQUIRED) | set(OPTIONAL)
TEXT_FIELDS = ('title', 'symptom', 'detection', 'root_cause', 'fix', 'escape', 'reported', 'direct_cause')
ANALYSIS_VERSION = 2
MIN_WHYS = 3
LEGACY_PATH = Path('tools/defect-log/legacy-entries.txt')


@dataclass
class Defect:
    path: Path
    data: dict[str, Any]

    def __getitem__(self, key: str) -> Any:
        return self.data.get(key)

    @property
    def id(self) -> str:
        return str(self.data.get('id', self.path.stem))

    @property
    def date(self) -> str:
        match = ID_PATTERN.match(self.id)
        return match.group(1) if match else ''


@dataclass
class Loaded:
    defects: list[Defect] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


def load(root: Path) -> Loaded:
    """Reads every docs/defects/*.yaml (a file whose name starts with "_" is a template and is skipped)."""
    loaded = Loaded()
    directory = root / DEFECTS_DIR
    if not directory.is_dir():
        return loaded
    for path in sorted(directory.glob('*.yaml')):
        if path.name.startswith('_'):
            continue
        try:
            data = yaml.safe_load(path.read_text(encoding='utf-8'))
        except yaml.YAMLError as error:
            loaded.errors.append(f'{path.name}: not valid YAML ({error})')
            continue
        if not isinstance(data, dict):
            loaded.errors.append(f'{path.name}: must be a YAML mapping')
            continue
        loaded.defects.append(Defect(path, data))
    return loaded


def _text(value: Any) -> str | None:
    return value.strip() if isinstance(value, str) and value.strip() else None


def validate_one(defect: Defect) -> list[str]:
    """Every problem of one entry, each as "<file>: <what to fix>". Empty when the entry is complete."""
    name = defect.path.name
    data = defect.data
    errors: list[str] = []

    def bad(message: str) -> None:
        errors.append(f'{name}: {message}')

    for key in sorted(set(data) - KNOWN):
        bad(f'unknown field "{key}" (known: {", ".join(sorted(KNOWN))})')
    for key in REQUIRED:
        if data.get(key) in (None, '', [], {}):
            bad(f'"{key}" is required')

    identifier = data.get('id')
    if identifier is not None:
        match = ID_PATTERN.match(str(identifier))
        if match is None:
            bad('"id" must be YYYY-MM-DD-kebab-slug')
        else:
            try:
                dt.date.fromisoformat(match.group(1))
            except ValueError:
                bad(f'"id" has an impossible date {match.group(1)}')
        if str(identifier) != defect.path.stem:
            bad(f'"id" ({identifier}) must equal the file name ({defect.path.stem})')

    kind = data.get('kind')
    if kind is not None and kind not in KINDS:
        bad(f'"kind" must be one of {sorted(KINDS)}')
    if data.get('found_by') is not None and data['found_by'] not in FOUND_BY:
        bad(f'"found_by" must be one of {sorted(FOUND_BY)}')
    if data.get('status') is not None and data['status'] not in STATUSES:
        bad(f'"status" must be one of {sorted(STATUSES)}')
    if data.get('severity') is not None and data['severity'] not in SEVERITIES:
        bad(f'"severity" must be one of {sorted(SEVERITIES)}')
    klass = data.get('class')
    if klass is not None and kind in CLASSES and klass not in CLASSES[kind]:
        bad(f'"class" {klass!r} is not a {kind} class (one of {sorted(CLASSES[kind])})')

    for key in TEXT_FIELDS:
        value = data.get(key)
        if value is None:
            continue
        if _text(value) is None:
            bad(f'"{key}" must be non-empty text')
        elif 'TODO' in value:
            bad(f'"{key}" still has a TODO')

    area = data.get('area')
    if area is not None:
        if not isinstance(area, list) or not all(isinstance(item, str) and KEBAB.match(item) for item in area):
            bad('"area" must be a list of kebab-case names (a feature folder or a domain, e.g. decks, study, database)')
    for key in ('files', 'refs', 'rules', 'tags'):
        value = data.get(key)
        if value is not None and (not isinstance(value, list) or not all(_text(item) for item in value)):
            bad(f'"{key}" must be a list of non-empty strings')
    tags = data.get('tags')
    if isinstance(tags, list) and not all(isinstance(tag, str) and KEBAB.match(tag) for tag in tags):
        bad('"tags" must be kebab-case')

    prevention = data.get('prevention')
    if prevention is not None:
        if not isinstance(prevention, list) or not prevention:
            bad('"prevention" must be a list of {type, what}')
        else:
            for index, item in enumerate(prevention, start=1):
                if not isinstance(item, dict) or set(item) - {'type', 'what', 'ref'}:
                    bad(f'prevention #{index} must be {{type, what, ref?}}')
                    continue
                if item.get('type') not in PREVENTION_TYPES:
                    bad(f'prevention #{index}: "type" must be one of {sorted(PREVENTION_TYPES)}')
                if _text(item.get('what')) is None:
                    bad(f'prevention #{index}: "what" must say concretely what stops this from happening again')
                elif 'TODO' in item['what']:
                    bad(f'prevention #{index}: "what" still has a TODO')

    status = data.get('status')
    if status == 'FIXED':
        for key in ('root_cause', 'fix'):
            if _text(data.get(key)) is None:
                bad(f'"{key}" is required when status is FIXED')
    if status in ('WONT_FIX', 'NOT_A_BUG') and _text(data.get('root_cause')) is None:
        bad(f'"root_cause" is required when status is {status} (say why nothing is changed)')
    if kind == 'business' and not data.get('rules'):
        bad('a business defect must cite the rule it breaks in "rules" (BR id, docs/product/business-rules.md section, or a decision)')
    if data.get('found_by') == 'user':
        for key in ('reported', 'escape'):
            if _text(data.get(key)) is None:
                bad(f'"{key}" is required when found_by is user ("reported": the user\'s own words; "escape": why no check of ours caught it)')
    errors.extend(validate_analysis(defect))
    return errors


def is_v2(defect: Defect) -> bool:
    return defect.data.get('analysis_version') == ANALYSIS_VERSION


def validate_analysis(defect: Defect) -> list[str]:
    """The v2 analysis: direct cause, why-chain, pattern, regression check, similar-places check. Only for entries that declare analysis_version: 2."""
    data = defect.data
    name = defect.path.name
    errors: list[str] = []

    def bad(message: str) -> None:
        errors.append(f'{name}: {message}')

    version = data.get('analysis_version')
    if version is None:
        for key in ('direct_cause', 'why_chain', 'pattern', 'regression', 'similar'):
            if data.get(key) is not None:
                bad(f'"{key}" belongs to the v2 analysis: add "analysis_version: {ANALYSIS_VERSION}"')
        return errors
    if version != ANALYSIS_VERSION:
        return [f'{name}: "analysis_version" must be {ANALYSIS_VERSION}']

    pattern = data.get('pattern')
    if pattern is None:
        bad(f'"pattern" is required (one of {sorted(PATTERNS)}): name the mechanism, so the same bug elsewhere is recognised')
    elif pattern not in PATTERNS:
        bad(f'"pattern" {pattern!r} is not a known pattern (one of {sorted(PATTERNS)}; add one to PATTERNS with its recipe when none fits)')

    status = data.get('status')
    closing = status in ('FIXED', 'WONT_FIX', 'NOT_A_BUG')
    if _text(data.get('direct_cause')) is None and closing:
        bad('"direct_cause" is required: the mechanism that produced the symptom (the line, the default, the state), not the symptom itself')
    if data.get('found_by') in ('user', 'review') and _text(data.get('escape')) is None:
        bad('"escape" is required when a person found it: why our checks let it out')

    whys = data.get('why_chain')
    if whys is not None and (not isinstance(whys, list) or not all(_text(item) for item in whys)):
        bad('"why_chain" must be a list of non-empty strings, each answering "why?" for the one before')
    elif status == 'FIXED' and (not isinstance(whys, list) or len(whys) < MIN_WHYS):
        bad(f'"why_chain" needs at least {MIN_WHYS} whys when FIXED (symptom ← direct cause ← … ← root cause); stopping at the first answer finds the trigger, not the root')
    if status == 'FIXED':
        if data.get('regression') is None:
            bad('"regression" is required when FIXED: {risk, affected, verified}')
        if data.get('similar') is None:
            bad('"similar" is required when FIXED: {query, results[], note?}: the search for the same bug elsewhere')

    regression = data.get('regression')
    if regression is not None:
        if not isinstance(regression, dict) or set(regression) - {'risk', 'affected', 'verified', 'ref'}:
            bad('"regression" must be {risk, affected, verified, ref?}')
        else:
            if regression.get('risk') not in REGRESSION_RISKS:
                bad(f'regression.risk must be one of {sorted(REGRESSION_RISKS)}')
            for key in ('affected', 'verified'):
                if _text(regression.get(key)) is None:
                    bad(f'regression.{key} is required ("affected": what else uses the changed code or behaviour; "verified": how it was checked)')
            if regression.get('risk') in ('medium', 'high') and _text(regression.get('ref')) is None:
                bad('regression.ref (a test or a screenshot path) is required when risk is medium or high')

    similar = data.get('similar')
    if similar is not None:
        if not isinstance(similar, dict) or set(similar) - {'query', 'results', 'note'}:
            bad('"similar" must be {query, results, note?}')
        else:
            if _text(similar.get('query')) is None:
                bad('similar.query is required: the exact search that was run (an rg command, a list of files), so anyone can repeat it')
            results = similar.get('results')
            if not isinstance(results, list):
                bad('similar.results must be a list (empty when the search found no sibling)')
            else:
                if not results and _text(similar.get('note')) is None:
                    bad('similar.note is required when results is empty: say what the search covered and why nothing else needs a change')
                for index, item in enumerate(results, start=1):
                    if not isinstance(item, dict) or set(item) - {'where', 'action', 'note', 'ref'}:
                        bad(f'similar.results #{index} must be {{where, action, note, ref?}}')
                        continue
                    if _text(item.get('where')) is None:
                        bad(f'similar.results #{index}: "where" is required (a path or a screen)')
                    if item.get('action') not in SIMILAR_ACTIONS:
                        bad(f'similar.results #{index}: "action" must be one of {sorted(SIMILAR_ACTIONS)}')
                    if _text(item.get('note')) is None:
                        bad(f'similar.results #{index}: "note" is required (what was found there and what was decided)')
                    if item.get('action') == 'follow_up' and _text(item.get('ref')) is None:
                        bad(f'similar.results #{index}: a follow_up needs "ref" (the defect or plan entry that tracks it)')
    errors.extend(_analysis_honesty(defect, similar, regression))
    return errors


UNCHECKED = re.compile(r'chưa\s+(xem|rà|kiểm|đo|chụp|chạy)|not\s+(checked|reviewed|measured)|haven.t\s+(checked|reviewed)', re.IGNORECASE)


def _analysis_honesty(defect: Defect, similar: object, regression: object) -> list[str]:
    """Checks that stop a box being ticked without the work: a place nobody looked at is not "not applicable", and a cited test must exist."""
    name = defect.path.name
    errors: list[str] = []
    if isinstance(similar, dict):
        for index, item in enumerate(similar.get('results') or [], start=1):
            if isinstance(item, dict) and item.get('action') == 'not_applicable' and UNCHECKED.search(str(item.get('note', ''))):
                errors.append(f'{name}: similar.results #{index}: a place that was not looked at is not "not_applicable": use "follow_up" with a ref, or look at it')
    refs = []
    if isinstance(regression, dict) and isinstance(regression.get('ref'), str):
        refs.append(regression['ref'])
    for item in defect.data.get('prevention') or []:
        if isinstance(item, dict) and item.get('type') in ('test', 'guard') and isinstance(item.get('ref'), str):
            refs.append(item['ref'])
    root = _repo_root(defect.path)
    for ref in refs:
        path = ref.split(':')[0].strip()
        if '/' in path and root is not None and not (root / path).exists():
            errors.append(f'{name}: ref {path} does not exist: a test or guard that is not in the repo prevents nothing')
    return errors


def _repo_root(entry: Path) -> Path | None:
    if not entry.exists():  # an entry built in memory (tests) has no tree to check refs against
        return None
    for parent in entry.resolve().parents:
        if (parent / 'docs' / 'defects').is_dir():
            return parent
    return None


def load_legacy(root: Path) -> list[str]:
    """Ids of entries that predate the v2 analysis and are allowed to lack it. The list only shrinks."""
    path = root / LEGACY_PATH
    if not path.exists():
        return []
    return [line.strip() for line in path.read_text(encoding='utf-8').splitlines() if line.strip() and not line.startswith('#')]


def check_legacy(loaded: 'Loaded', legacy: list[str]) -> list[str]:
    """An entry without the v2 analysis must be on the legacy list; an entry with it must not be."""
    errors: list[str] = []
    known = set(legacy)
    present = {d.id for d in loaded.defects}
    for d in loaded.defects:
        if is_v2(d) and d.id in known:
            errors.append(f'{d.path.name}: already has the v2 analysis: remove it from {LEGACY_PATH} (python3 -m defect_log legacy --shrink)')
        if not is_v2(d) and d.id not in known:
            errors.append(f'{d.path.name}: needs the v2 analysis ("analysis_version: {ANALYSIS_VERSION}" with direct_cause, why_chain, pattern, regression, similar); only entries on {LEGACY_PATH} may skip it')
    for identifier in sorted(known - present):
        errors.append(f'{LEGACY_PATH}: lists {identifier}, which does not exist (remove the line)')
    return errors


def validate(loaded: Loaded, legacy: list[str] | None = None) -> list[str]:
    """Every problem of the log. `legacy` is the list of v2-exempt ids; None skips that rule (tests of one entry)."""
    errors = list(loaded.errors)
    seen: dict[str, Path] = {}
    for defect in loaded.defects:
        errors.extend(validate_one(defect))
        if defect.id in seen:
            errors.append(f'{defect.path.name}: id {defect.id} is already used by {seen[defect.id].name}')
        seen[defect.id] = defect.path
    errors.extend(check_recurrence(loaded))
    if legacy is not None:
        errors.extend(check_legacy(loaded, legacy))
    return errors


def check_recurrence(loaded: 'Loaded') -> list[str]:
    """`recurrence_of` names an earlier entry with the same pattern: the bug came back, so the earlier prevention failed and "escape" must say why."""
    errors: list[str] = []
    by_id = {d.id: d for d in loaded.defects}
    for d in loaded.defects:
        earlier = d.data.get('recurrence_of')
        if earlier is None:
            continue
        name = d.path.name
        if earlier not in by_id:
            errors.append(f'{name}: recurrence_of {earlier!r} is not an entry')
            continue
        if earlier == d.id or by_id[earlier].id > d.id:
            errors.append(f'{name}: recurrence_of must name an EARLIER entry')
        if by_id[earlier].data.get('pattern') != d.data.get('pattern'):
            errors.append(f'{name}: recurrence_of {earlier} has another pattern: a recurrence is the same mechanism')
        if _text(d.data.get('escape')) is None:
            errors.append(f'{name}: "escape" is required for a recurrence: why did the prevention of {earlier} not stop it?')
    return errors
