import functools
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import tempfile
import threading
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from serve import InvitationHandler, discover_songs


class SongServerTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.root = Path(self.temporary.name)
        self.songs = self.root / "song"
        self.songs.mkdir()
        handler = functools.partial(InvitationHandler, directory=str(self.root))
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.base = f"http://127.0.0.1:{self.server.server_port}"

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join()
        self.temporary.cleanup()

    def test_discovery_is_sorted_encoded_and_excludes_non_audio(self):
        for name in ("b.MP3", "A song #1.wav", "தமிழ்.m4a", "notes.txt", ".hidden.mp3"):
            (self.songs / name).write_bytes(b"0123456789")
        (self.songs / "nested.mp3").mkdir()
        (self.songs / "alias.mp3").symlink_to(self.songs / "b.MP3")
        tracks = discover_songs(self.root)
        self.assertEqual([track["name"] for track in tracks], ["A song #1.wav", "b.MP3", "தமிழ்.m4a"])
        self.assertEqual(tracks[0]["url"], "song/A%20song%20%231.wav")
        for track in tracks:
            with urlopen(f'{self.base}/{track["url"]}') as response:
                self.assertEqual(response.read(), b"0123456789")

    def test_endpoint_detects_files_added_after_startup(self):
        with urlopen(f"{self.base}/api/songs") as response:
            self.assertEqual(json.load(response), {"tracks": []})
            self.assertEqual(response.headers["Cache-Control"], "no-store")
        (self.songs / "new.mp3").write_bytes(b"music")
        with urlopen(f"{self.base}/api/songs") as response:
            self.assertEqual(json.load(response)["tracks"][0]["name"], "new.mp3")

    def test_missing_folder_reports_failure(self):
        self.songs.rmdir()
        with self.assertRaises(HTTPError) as caught:
            urlopen(f"{self.base}/api/songs")
        with caught.exception as response:
            self.assertEqual(response.code, 500)

    def test_audio_byte_ranges(self):
        (self.songs / "test.wav").write_bytes(b"0123456789")
        for value, body, content_range in (
            ("bytes=2-5", b"2345", "bytes 2-5/10"),
            ("bytes=7-", b"789", "bytes 7-9/10"),
            ("bytes=-3", b"789", "bytes 7-9/10"),
            ("bytes=0-99", b"0123456789", "bytes 0-9/10"),
        ):
            with self.subTest(value=value):
                request = Request(f"{self.base}/song/test.wav", headers={"Range": value})
                with urlopen(request) as response:
                    self.assertEqual(response.status, 206)
                    self.assertEqual(response.headers["Content-Range"], content_range)
                    self.assertEqual(response.read(), body)

    def test_invalid_ranges(self):
        (self.songs / "test.wav").write_bytes(b"0123456789")
        for value in ("bytes=12-", "bytes=5-2", "bytes=-0", "bytes=-", "bytes=0-1,4-5", "invalid"):
            with self.subTest(value=value):
                request = Request(f"{self.base}/song/test.wav", headers={"Range": value})
                with self.assertRaises(HTTPError) as caught:
                    urlopen(request)
                with caught.exception as response:
                    self.assertEqual(response.code, 416)
                    self.assertEqual(response.headers["Content-Range"], "bytes */10")


if __name__ == "__main__":
    unittest.main()
