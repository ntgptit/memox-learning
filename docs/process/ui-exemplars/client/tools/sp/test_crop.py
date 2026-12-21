"""python3 -m unittest discover -s docs/process/ui-exemplars/client/tools/sp -p 'test_*.py'"""
import json, os, sys, tempfile, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
from crop import crop_all


class CropAll(unittest.TestCase):
    def test_cuts_each_part_from_the_full_page_or_the_viewport_with_a_2_px_margin(self):
        with tempfile.TemporaryDirectory() as out:
            full = Image.new('RGB', (200, 1000), (255, 255, 255))
            full.paste((255, 0, 0), (20, 600, 60, 640))  # a part at CSS (10, 300), 20 × 20, DSF 2
            full.save(f'{out}/c-cut.png')
            view = Image.new('RGB', (200, 400), (0, 0, 255))
            view.save(f'{out}/c-viewport.png')
            items = [
                {'name': 'sec', 'c': {'x': 10, 'y': 300, 'width': 20, 'height': 20, 'hidden': False, 'fixed': False}, 'r': {'missing': 'không có data-part'}},
                {'name': 'tabs', 'c': {'x': 0, 'y': 168, 'width': 100, 'height': 32, 'hidden': False, 'fixed': True}, 'r': {'missing': 'không có data-part'}},
                {'name': 'hidden', 'c': {'x': 0, 'y': 0, 'width': 0, 'height': 0, 'hidden': True, 'fixed': False}, 'r': {'missing': 'x'}},
            ]
            json.dump(items, open(f'{out}/data.json', 'w'))
            json.dump({'dsf': 2}, open(f'{out}/meta.json', 'w'))
            self.assertEqual(crop_all(out), 2)
            sec = Image.open(f'{out}/c-000.png')
            self.assertEqual(sec.size, (48, 48))
            self.assertEqual(sec.getpixel((24, 24)), (255, 0, 0))
            self.assertEqual(sec.getpixel((1, 1)), (255, 255, 255), 'the margin shows the page around the part')
            tabs = Image.open(f'{out}/c-001.png')
            self.assertEqual(tabs.size, (200, 68), 'clamped to the edges of the shot')
            self.assertEqual(tabs.getpixel((10, 10)), (0, 0, 255), 'a fixed part is cut from the viewport shot')
            self.assertFalse(os.path.exists(f'{out}/c-002.png'))
            self.assertFalse(os.path.exists(f'{out}/r-000.png'))


if __name__ == '__main__':
    unittest.main()
