"""Names every block and element of a concept screen with `data-part`, for the SP suite (tools/sp/run.mjs pairs the concept and the real screen by it).

The name is the path of named ancestors, joined by "/": `sec/rows/row-2/tt`. A part's own name is its first class that is not a state or spacing class
(MODIFIERS), else its tag; siblings with the same own name under one parent are numbered from the second (`row`, `row-2`). Plain `<div>` wrappers
without a class, `.wrap` and `<main>` (layout) are not parts (their children belong to the nearest named ancestor). An `<svg>` is one part; nothing inside it is named. The root
`.app` wrapper is not a part. A `data-part` written by hand is kept, and its children are named under it.

Only the attribute is added, so the screen renders the same pixels (proved by shooting every screen before and after, see screen-compare.md).
The real screens of M24 (24.2) put the same names on the matching elements: docs/runbooks/screen-compare.md, "Luật đặt tên data-part".
"""
from html.parser import HTMLParser

# State and spacing classes: they say how a part looks now, not what it is.
MODIFIERS = {'on', 'cur', 'done', 'ok', 'bad', 'dis', 'del', 'kr', 'sm', 'lg', 'hide-d', 'hide-m', 'mt', 'mt8', 'mt12', 'mt16', 'mt24', 'mt32'}
MODIFIER_PREFIXES = ('c-', 't-')
# Tags that are a part even without a class (text, media, controls, landmarks); any other tag without a class is a transparent wrapper.
NAMED_TAGS = {'h1', 'h2', 'h3', 'h4', 'p', 'a', 'button', 'img', 'input', 'label', 'svg', 'b', 'span', 'i', 'li', 'ul', 'ol', 'strong', 'em', 'small',
              'textarea', 'select', 'table', 'tr', 'td', 'th', 'nav', 'header', 'footer', 'section', 'main', 'aside'}
# Layout wrappers: the width and gutter of the page, not parts of a screen; their children are named under the nearest named ancestor.
TRANSPARENT = {'wrap', 'main'}
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
SKIP = {'html', 'head', 'body', 'script', 'style', 'title', 'meta', 'link', 'br', 'hr'}


def own_name(tag, classes):
    for name in classes:
        if name not in MODIFIERS and not name.startswith(MODIFIER_PREFIXES):
            return name
    return tag if tag in NAMED_TAGS else None


class _Namer(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=False)
        self.source = source
        self.line_starts = [0]
        for index, char in enumerate(source):
            if char == '\n':
                self.line_starts.append(index + 1)
        self.inserts = []  # (offset of the tag's end, ' data-part="..."')
        # One frame per open element: [tag, path of the part or None, {own name: count} of its named children, in svg]
        self.stack = [['#root', '', {}, False]]

    def _parent(self):
        for frame in reversed(self.stack):
            if frame[1] is not None:
                return frame
        return self.stack[0]

    def _open(self, tag, attrs, void):
        in_svg = self.stack[-1][3]
        path = None
        attributes = dict(attrs)
        classes = (attributes.get('class') or '').split()
        if not in_svg and tag not in SKIP and 'app' not in classes:
            parent = self._parent()
            given = attributes.get('data-part')
            if given is not None:
                path = given
            else:
                name = own_name(tag, classes)
                if name is not None and name not in TRANSPARENT:
                    counts = parent[2]
                    counts[name] = counts.get(name, 0) + 1
                    label = name if counts[name] == 1 else f'{name}-{counts[name]}'
                    path = f'{parent[1]}/{label}' if parent[1] else label
                    text = self.get_starttag_text()
                    start = self.line_starts[self.getpos()[0] - 1] + self.getpos()[1]
                    end = start + len(text) - (2 if text.endswith('/>') else 1)
                    self.inserts.append((end, f' data-part="{path}"'))
        if not void:
            self.stack.append([tag, path, {}, in_svg or tag == 'svg'])

    def handle_starttag(self, tag, attrs):
        self._open(tag, attrs, tag in VOID)

    def handle_startendtag(self, tag, attrs):
        self._open(tag, attrs, True)

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, 0, -1):
            if self.stack[index][0] == tag:
                del self.stack[index:]
                return


def add_parts(html):
    """`html` with a `data-part` on every part (see the module doc)."""
    namer = _Namer(html)
    namer.feed(html)
    namer.close()
    out = html
    for offset, text in sorted(namer.inserts, reverse=True):
        out = out[:offset] + text + out[offset:]
    return out
