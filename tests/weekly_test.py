"""Tests of the weekly reading. No network, and nothing is ever sent.

    python -m unittest discover -s tests -p "*_test.py"
"""
import contextlib
import io
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'tools'))
import weekly as K  # noqa: E402

page = lambda body: f'<html><header>Menu</header><main>{body}</main></html>'.encode()
RULE = '<p>You must score at least {} points based on five factors.</p><p>You need a language test.</p>'


class Reading(unittest.TestCase):
    def test_old_and_new_sentences_side_by_side(self):
        old, new = K.text_of(page(RULE.format(60) + '<p>Last updated: December 1, 2026</p>')), K.text_of(page(RULE.format(65) + '<p>Last updated: January 9, 2027</p>'))
        self.assertEqual(K.compare_text(old, new), ['- You must score at least 60 points based on five factors.', '+ You must score at least 65 points based on five factors.'])
        self.assertEqual(K.compare_text(old, old), [])
        self.assertEqual(K.compare_text([], [f'line {i}' for i in range(90)])[-1], '(30 more lines)')

    def test_a_page_is_the_same_only_if_its_sentences_are(self):
        a = K.mark(page(RULE.format(60)))
        self.assertEqual(a, K.mark(page('<div>' + RULE.format(60) + '</div><p>Updated: January 2, 2027</p>')))
        self.assertNotEqual(a, K.mark(page(RULE.format(65))))

    def test_nothing_private_can_be_published(self):
        self.assertEqual(K.private('Skilled Worker Overseas now needs 65 of 100 points.'), [])
        for slash in ('\\', '/'):
            self.assertTrue(K.private('see ' + slash.join(['C:', 'Users', 'someone', 'notes.txt'])))

    def test_only_pages_on_the_list_can_be_marked_as_read(self):
        keep = K.WEEK, K.CACHE
        with tempfile.TemporaryDirectory() as d, contextlib.redirect_stdout(io.StringIO()):
            K.CACHE, K.WEEK = Path(d), Path(d) / 'week.json'
            try:
                K.keep({'date': '2027-01-04', 'news': '', 'open': {'https://www.canada.ca/a': {'ids': ['cec'], 'day': '2027-01-03', 'mark': 'abc'}}, 'read': {}})
                with self.assertRaises(SystemExit):
                    K.read(['https://www.canada.ca/b'])
                K.read(['https://www.canada.ca/a', 'news'])
                self.assertEqual((K.week()['read'], K.week()['news']), ({'https://www.canada.ca/a': 'abc'}, '2027-01-04'))
            finally:
                K.WEEK, K.CACHE = keep


if __name__ == '__main__':
    unittest.main()
