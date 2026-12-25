import contextlib
import json
import logging
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import warnings
from pathlib import Path

logger = logging.getLogger("witness")
OPTION = re.compile(r"--([a-z][a-z-]*)")
PROCESSOR_ADVICE = re.compile(r": --device cpu$", re.MULTILINE)

_logged_once = set()


class ProgramError(RuntimeError):
    def __init__(self, message, code="failed"):
        super().__init__(message)
        self.code = code


def find_program():
    named = os.environ.get("WITNESS")
    if named:
        return named
    name = "witness.exe" if sys.platform == "win32" else "witness"
    built = Path(__file__).resolve().parents[2] / "build" / name
    found = str(built) if built.exists() else shutil.which("witness")
    if not found:
        raise FileNotFoundError(
            "The program witness is not in PATH. "
            "The environment variable WITNESS can name it"
        )
    return found


def run(
    *arguments,
    models=None,
    text="",
    environment=None,
    on_progress=logger.debug,
    time_limit=None,
):
    command = [find_program(), *map(str, arguments), "--events"]
    variables = {**os.environ, **(environment or {})}
    if models:
        variables["WITNESS_MODELS"] = str(models)
    with tempfile.TemporaryFile() as given, tempfile.TemporaryFile() as answer:
        given.write(text.encode())
        given.seek(0)
        process = subprocess.Popen(
            command, env=variables, stdin=given, stdout=answer, stderr=subprocess.PIPE
        )
        try:
            with _time_limit(process, time_limit):
                failure = _follow(process.stderr, on_progress)
                process.communicate()
        except BaseException:
            _end(process)
            raise
        if process.returncode:
            raise _error(failure, process.returncode)
        answer.seek(0)
        return os.fsdecode(answer.read())


def log_once(message):
    if message not in _logged_once:
        _logged_once.add(message)
        logger.warning(message)


def _follow(lines, on_progress):
    failure = {}
    for line in lines:
        event = _parse(line)
        message = event["message"]
        if event["event"] == "error":
            failure = event if "code" in event else failure or event
        elif event["event"] != "notice":
            if message:
                on_progress(message)
        elif event["code"] == "may-differ":
            warnings.warn(message, stacklevel=_levels_to_caller())
        else:
            log_once(message)
    return failure


def _parse(line):
    try:
        event = json.loads(line)
        if isinstance(event, dict) and "event" in event:
            return {"message": "", **event}
    except ValueError:
        pass
    return {"event": "error", "message": line.decode(errors="replace").strip()}


def _error(failure, exit_code):
    message = failure.get("message") or f"witness ended with {exit_code}"
    if failure.get("code") == "option":
        return ValueError(OPTION.sub(lambda name: name[1].replace("-", "_"), message))
    message = PROCESSOR_ADVICE.sub(': device="cpu"', message)
    return ProgramError(message, failure.get("code", "failed"))


@contextlib.contextmanager
def _time_limit(process, seconds):
    if seconds is None:
        yield
        return
    expired = threading.Event()

    def stop():
        expired.set()
        with contextlib.suppress(OSError):
            process.kill()

    timer = threading.Timer(seconds, stop)
    timer.start()
    try:
        yield
    finally:
        timer.cancel()
    if expired.is_set():
        raise TimeoutError(f"witness gave no answer within {seconds} seconds")


def _end(process):
    if process.returncode is not None:
        return
    if sys.platform != "win32":
        process.terminate()
    if process.stderr.closed:
        process.wait()
    else:
        process.communicate()


def _levels_to_caller():
    package = __name__.partition(".")[0]
    level = 1
    frame = sys._getframe(1)
    while frame.f_back and frame.f_globals.get("__name__", "").partition(".")[0] == package:
        frame = frame.f_back
        level += 1
    return level
