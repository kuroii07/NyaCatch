"""Retry a public Vimeo watch URL through the official player when required.

The primary extractor keeps working first. Password, private, unavailable and
permission errors remain errors; no cookies or access hashes are removed.
"""
import re
from urllib.parse import urlsplit, urlunsplit

from yt_dlp.extractor.vimeo import VimeoIE as _VimeoIE
from yt_dlp.utils import ExtractorError


def _player_url(source):
    try:
        url = urlsplit(source)
        if (url.scheme not in ('http', 'https') or url.username or url.password
                or url.port is not None
                or url.hostname not in ('vimeo.com', 'www.vimeo.com')):
            return None
    except ValueError:
        return None
    match = re.fullmatch(r'/([1-9][0-9]{0,19})/?', url.path)
    if not match:
        return None
    return urlunsplit(('https', 'player.vimeo.com', '/video/' + match[1],
                       url.query, url.fragment))


class _NyaCatchVimeoIE(_VimeoIE, plugin_name='nyacatch_public_player'):
    def _real_extract(self, url):
        try:
            return super()._real_extract(url)
        except ExtractorError as error:
            player = _player_url(url)
            if not player or 'The web client only works when logged-in' not in str(error):
                raise
            return super()._real_extract(player)
