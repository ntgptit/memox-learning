"""Tests of parts.py: python3 -m unittest discover -s docs/process/ui-exemplars/client/tools -p 'test_*.py'"""
import os, re, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import add_parts


def parts_of(html):
    return re.findall(r'data-part="([^"]+)"', add_parts(html))


class AddParts(unittest.TestCase):
    def test_names_follow_the_blocks_and_number_repeated_siblings(self):
        html = ('<div class="app"><div class="sec"><div class="sh"><h2 class="h2">Thẻ</h2></div>'
                '<div class="rows"><div class="row"><div class="tt">a</div></div><div class="row"><div class="tt">b</div></div></div></div></div>')
        self.assertEqual(parts_of(html), ['sec', 'sec/sh', 'sec/sh/h2', 'sec/rows', 'sec/rows/row', 'sec/rows/row/tt', 'sec/rows/row-2', 'sec/rows/row-2/tt'])

    def test_state_and_spacing_classes_are_not_names_and_plain_wrappers_are_transparent(self):
        html = '<div class="app"><div class="seg"><a class="on">A</a><a>B</a></div><div><p class="mt16 lead">x</p></div></div>'
        self.assertEqual(parts_of(html), ['seg', 'seg/a', 'seg/a-2', 'lead'])

    def test_layout_wrappers_wrap_and_main_are_transparent(self):
        html = '<div class="app"><main><div class="wrap"><div class="dhead"><h1 class="h1">x</h1></div></div></main></div>'
        self.assertEqual(parts_of(html), ['dhead', 'dhead/h1'])

    def test_an_svg_is_one_part_and_its_inside_is_not_named(self):
        html = '<div class="app"><a class="btn p"><svg class="i"><path d="M0"/><g class="x"></g></svg><span>Ôn tập</span></a><img class="co" src="a.png"></div>'
        self.assertEqual(parts_of(html), ['btn', 'btn/i', 'btn/span', 'co'])

    def test_a_name_set_by_hand_is_kept_and_named_children_follow_it(self):
        html = '<div class="app"><div class="panel" data-part="today"><b>3</b></div></div>'
        out = add_parts(html)
        self.assertEqual(out.count('data-part='), 2)
        self.assertEqual(parts_of(html), ['today', 'today/b'])

    def test_nothing_but_the_attribute_changes(self):
        html = '<div class="app"><p class="lead" style="color:red">x &amp; y</p><br><input class="fi" value="1"/></div>'
        out = add_parts(html)
        self.assertEqual(re.sub(r' data-part="[^"]*"', '', out), html)


if __name__ == '__main__':
    unittest.main()
