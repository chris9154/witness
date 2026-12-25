import os
import sys
from pathlib import Path

from . import _devices
from ._program import ProgramError, run

last_opened = None


def default_folder():
    named = os.environ.get("WITNESS_MODELS")
    if named:
        return Path(named)
    if sys.platform == "win32":
        data = Path(os.environ.get("LOCALAPPDATA") or Path.home() / "AppData" / "Local")
    else:
        data = Path.home() / ".local" / "share"
    return data / "witness" / "models"


def download(packs, model, device):
    folder = default_folder()
    if _missing(folder, packs) and not _is_offline():
        _get(model, *_devices.arguments(device))
    return folder


def open_folder(folder, packs, model, device, checkpoint, is_custom=False):
    global last_opened
    folder = Path(folder)
    source = folder / checkpoint
    if source.exists():
        folder = _convert(source, model, device)
    elif is_custom or _missing(folder, packs) and any(folder.glob("*.safetensors")):
        raise FileNotFoundError(2, "No such file or directory", str(source))
    missing = _missing(folder, packs)
    if missing:
        raise FileNotFoundError(
            f"{folder} lacks {', '.join(missing)}. "
            f"This downloads and makes them: {_get_command(model, device)}"
        )
    last_opened = folder
    return folder


def _is_offline():
    return os.environ.get("HF_HUB_OFFLINE", "").upper() in ("1", "ON", "YES", "TRUE")


def _missing(folder, packs):
    alternatives = [(pack,) if isinstance(pack, str) else pack for pack in packs]
    return [
        names[0] for names in alternatives if not any((folder / name).exists() for name in names)
    ]


def _convert(checkpoint, model, device):
    answer = _get(model, *_devices.arguments(device), "--from", checkpoint).rstrip("\r\n")
    if not answer:
        raise ProgramError(f"witness get --from {checkpoint} named no folder")
    return Path(answer)


def _get(model, *arguments):
    return run("get", model, *arguments, models=default_folder(), on_progress=_show)


def _get_command(model, device):
    return " ".join(["witness get", model, *_devices.arguments(device)])


def _show(message):
    print(message, file=sys.stderr, flush=True)
