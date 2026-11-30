"""Offline behavioral checks using the same-version official yt-dlp wheel."""
import importlib.util
import pathlib
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
sys.path.insert(0, sys.argv.pop(1))
root = pathlib.Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('nyacatch_vimeo', root / 'plugins/nyacatch/yt_dlp_plugins/extractor/nyacatch_vimeo.py')
plugin = importlib.util.module_from_spec(spec)
spec.loader.exec_module(plugin)


class VimeoAdapterTest(unittest.TestCase):
    def setUp(self):
        self.ie = object.__new__(plugin._NyaCatchVimeoIE)

    def test_primary_success_does_not_change_source(self):
        with patch.object(plugin._VimeoIE, '_real_extract', return_value={'id': '76979871'}) as extract:
            self.assertEqual(self.ie._real_extract('https://vimeo.com/76979871')['id'], '76979871')
            extract.assert_called_once_with('https://vimeo.com/76979871')

    def test_only_web_client_requirement_uses_player_and_preserves_access_parameters(self):
        source = 'https://www.vimeo.com/76979871?h=a%2Fb&share=one%2Btwo#t=3'
        with patch.object(plugin._VimeoIE, '_real_extract', side_effect=[plugin.ExtractorError('The web client only works when logged-in'), {'id': '76979871'}]) as extract:
            self.assertEqual(self.ie._real_extract(source)['id'], '76979871')
            self.assertEqual([c.args[0] for c in extract.call_args_list], [source, 'https://player.vimeo.com/video/76979871?h=a%2Fb&share=one%2Btwo#t=3'])

    def test_private_password_removed_and_network_errors_do_not_retry(self):
        for message in ['This video is private', 'This video is password protected', 'HTTP Error 403', 'Unable to download webpage', 'Video does not exist']:
            with self.subTest(message=message), patch.object(plugin._VimeoIE, '_real_extract', side_effect=plugin.ExtractorError(message)) as extract:
                with self.assertRaises(plugin.ExtractorError):
                    self.ie._real_extract('https://vimeo.com/76979871')
                self.assertEqual(extract.call_count, 1)

    def test_untrusted_and_nonstandard_paths_do_not_change_to_player(self):
        for source in ['https://vimeo.com.evil.test/76979871', 'https://user@vimeo.com/76979871', 'https://vimeo.com:444/76979871', 'https://vimeo.com/76979871/unlisted-hash', 'https://vimeo.com/channels/test/76979871', 'https://player.vimeo.com/video/76979871', 'https://vimeo.com/%377979871']:
            with self.subTest(source=source):
                self.assertIsNone(plugin._player_url(source))

    def test_player_failure_remains_failure(self):
        with patch.object(plugin._VimeoIE, '_real_extract', side_effect=[plugin.ExtractorError('The web client only works when logged-in'), plugin.ExtractorError('This video is private')]) as extract:
            with self.assertRaisesRegex(plugin.ExtractorError, 'private'):
                self.ie._real_extract('https://vimeo.com/76979871')
            self.assertEqual(extract.call_count, 2)


if __name__ == '__main__':
    unittest.main()
