import json
import os
import signal
import sys
import time
from pathlib import Path

HERE = Path(os.environ["STAND_IN"])
NOTICES = {
    "differs": ("may-differ", "The sound may differ"),
    "elsewhere": ("fallback", "So the processor does this"),
}
ERRORS = {
    "break": ("failed", "The GPU is gone"),
    "no card": ("no-card", "No graphics card here. Or speak without it: --device cpu"),
    "no pack": ("failed", "This makes it: witness get v3 --device cpu"),
    "option": ("option", "--min-p has to be from 0 to 1"),
}


def tell(event, message, **fields):
    line = json.dumps({"event": event, "message": message, **fields})
    print(line, file=sys.stderr, flush=True)


def fail(code, message, exit_code=1, **fields):
    tell("error", message, code=code, **fields)
    sys.exit(exit_code)


def note(line):
    with open(HERE / "log", "a", encoding="utf-8") as log:
        log.write(line + "\n")


def option(name, default=None):
    return arguments[arguments.index(name) + 1] if name in arguments else default


def answer_devices():
    if "STAND_IN_HANGS" in os.environ:
        note("asked for the device")
        time.sleep(20)
    kind = option("--device") or os.environ.get("WITNESS_DEVICE") or "auto"
    if kind == "auto":
        kind = os.environ.get("STAND_IN_CARD", "cpu")
    title = "the processor" if kind == "cpu" else "the test card"
    print(json.dumps({"event": "device", "message": title, "kind": kind, "title": title}))


def get():
    model = arguments[1]
    if model == "turbo":
        fail("failed", "Cannot reach huggingface.co")
    if "--from" in arguments:
        tell("progress", "Making a pack")
        print(os.environ.get("STAND_IN_CONVERTED", os.environ["WITNESS_MODELS"]))
        return
    tell("progress", "Loading a file")
    pack = {"english": "t3", "v3": "t3-v3", "convert": "voice"}[model]
    (Path(os.environ["WITNESS_MODELS"]) / f"{pack}.cbw").touch()


def wait_for_the_end():
    def end(*_):
        time.sleep(0.3)
        note("ended in good order")
        sys.exit(143)

    signal.signal(signal.SIGTERM, end)
    note("at work")
    time.sleep(20)


def make_voice():
    source = Path(arguments[1])
    if source.name == "short.wav":
        fail("short-recording", "This model needs a longer recording")
    content = source.read_bytes()
    if content in (b"nano", b"turbo") and content.decode() != option("--model"):
        fail("other-model", "The voice file belongs to another model")


def write_output():
    output = Path(option("-o"))
    is_voice = output.suffix in (".cbv", ".pt")
    voice = (HERE / "models/voices/default.cbv").read_bytes()
    output.write_bytes(voice if is_voice else bytes(4) + b"\0\0\0\x3f")


arguments = sys.argv[1:]
text = sys.stdin.buffer.read().decode()
if "--events" not in arguments:
    sys.exit("the stand-in only speaks in events")
arguments.remove("--events")

if arguments[0] == "devices":
    answer_devices()
    sys.exit()

call = {
    "arguments": arguments,
    "text": text,
    "models": os.environ["WITNESS_MODELS"],
    "exact": os.environ.get("WITNESS_EXACT"),
}
note(json.dumps(call))
if arguments[0] == "get":
    get()
    sys.exit()
if text == "wait":
    wait_for_the_end()
if text in ERRORS:
    code, message = ERRORS[text]
    more = {"exit_code": 2, "option": "min-p"} if code == "option" else {}
    fail(code, message, **more)
if text in NOTICES:
    code, message = NOTICES[text]
    tell("notice", message, code=code)
if arguments[0] == "voice":
    make_voice()
write_output()
