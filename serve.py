import functools
import http.server


class NoStoreHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


if __name__ == '__main__':
    http.server.test(
        HandlerClass=functools.partial(NoStoreHandler, directory='.'),
        port=8871,
        bind='127.0.0.1',
    )
