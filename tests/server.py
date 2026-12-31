"""Static server for browser tests, with room for concurrent asset requests."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class TestServer(ThreadingHTTPServer):
    request_queue_size = 128


if __name__ == '__main__':
    directory = Path(__file__).resolve().parent.parent.parent
    handler = partial(SimpleHTTPRequestHandler, directory=str(directory))
    TestServer(('127.0.0.1', 8173), handler).serve_forever()
