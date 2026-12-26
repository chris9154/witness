import os
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

SECONDS = 60
SECONDS_TO_END = 15


def free_port():
    with socket.create_server(("127.0.0.1", 0)) as server:
        return server.getsockname()[1]


def ask(page, method, path):
    request = urllib.request.Request(page + path, method=method, headers={"Origin": page})
    with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(request) as answer:
        return answer.read().decode()


def wait_for(page):
    for _ in range(SECONDS * 10):
        try:
            return ask(page, "GET", "/api/download")
        except urllib.error.URLError:
            time.sleep(0.1)
    raise AssertionError("the page does not open")


def wait_until_it_ends(connection):
    connection.settimeout(SECONDS_TO_END)
    try:
        while connection.recv(4096):
            pass
    except ConnectionResetError:
        pass


def stop_ends_curl(page, silent_proxy):
    ask(page, "POST", "/api/download?model=nano")
    connection, _ = silent_proxy.accept()
    with connection:
        assert '"running"' in ask(page, "GET", "/api/download")
        ask(page, "POST", "/api/download/stop")
        wait_until_it_ends(connection)
    for _ in range(SECONDS * 10):
        if '"idle"' in ask(page, "GET", "/api/download"):
            return
        time.sleep(0.1)
    raise AssertionError("the page still loads")


def main(program):
    port = free_port()
    page = f"http://127.0.0.1:{port}"
    with (
        tempfile.TemporaryDirectory() as models,
        socket.create_server(("127.0.0.1", 0)) as silent_proxy,
    ):
        silent_proxy.settimeout(SECONDS)
        proxy = f"http://127.0.0.1:{silent_proxy.getsockname()[1]}"
        environment = os.environ | {"WITNESS_MODELS": models, "https_proxy": proxy}
        command = [program, "serve", "--no-open", "--device", "cpu", "--port", str(port)]
        server = subprocess.Popen(command, env=environment)
        try:
            wait_for(page)
            for _ in range(2):
                stop_ends_curl(page, silent_proxy)
        finally:
            server.kill()
            server.wait()
    print("ok: Stop ends curl")


main(os.path.abspath(sys.argv[1]))
