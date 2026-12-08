"""Serve the invitation and discover local songs without third-party packages."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
from urllib.parse import quote, urlsplit

ROOT = Path(__file__).resolve().parent.parent
AUDIO_EXTENSIONS = {".mp3", ".m4a", ".aac", ".ogg", ".oga", ".opus", ".wav", ".flac", ".webm"}


def discover_songs(directory):
    files = sorted((directory / "song").iterdir(), key=lambda path: (path.name.casefold(), path.name))
    return [
        {"name": path.name, "url": f"song/{quote(path.name, safe='')}"}
        for path in files
        if path.is_file() and not path.is_symlink()
        and not path.name.startswith(".") and path.suffix.lower() in AUDIO_EXTENSIONS
    ]


class InvitationHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if urlsplit(self.path).path != "/api/songs":
            return super().do_GET()
        try:
            payload = json.dumps({"tracks": discover_songs(Path(self.directory))}).encode()
        except OSError as error:
            self.log_error("Cannot read song folder: %s", error)
            self.send_error(500, "Cannot read the song folder")
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(payload)

    def send_head(self):
        self.range_remaining = None
        path = Path(self.translate_path(self.path))
        byte_range = self.headers.get("Range")
        if (not byte_range or path.parent != Path(self.directory) / "song"
                or path.suffix.lower() not in AUDIO_EXTENSIONS or not path.is_file()):
            return super().send_head()

        try:
            source = path.open("rb")
        except OSError as error:
            self.log_error("Cannot open song: %s", error)
            self.send_error(404, "Cannot open the song")
            return None

        # Safari and other media players request byte ranges, including suffix ranges.
        size = source.seek(0, 2)
        match = re.fullmatch(r"bytes=(\d*)-(\d*)", byte_range)
        start, end = 0, -1
        if match and any(match.groups()):
            first, last = match.groups()
            if first:
                start = int(first)
                end = min(int(last), size - 1) if last else size - 1
            elif int(last) > 0:
                start, end = max(0, size - int(last)), size - 1
        if not (0 <= start <= end < size):
            source.close()
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None

        self.range_remaining = end - start + 1
        source.seek(start)
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(str(path)))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(self.range_remaining))
        self.end_headers()
        return source

    def copyfile(self, source, outputfile):
        if self.range_remaining is None:
            return super().copyfile(source, outputfile)
        while self.range_remaining:
            chunk = source.read(min(64 * 1024, self.range_remaining))
            if not chunk:
                raise OSError("Song changed while its byte range was being sent")
            outputfile.write(chunk)
            self.range_remaining -= len(chunk)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8080)
    args = parser.parse_args()
    handler = partial(InvitationHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        print(f"Invitation: http://127.0.0.1:{server.server_port}", flush=True)
        print(f"Put audio files in {ROOT / 'song'}, then tap Music. Ctrl+C stops the preview.", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nPreview stopped.", flush=True)


if __name__ == "__main__":
    main()
