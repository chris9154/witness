import json
import math
import struct
from pathlib import Path
from typing import NamedTuple

import numpy as np

from ._arrays import to_array, to_tensor

MAGIC = b"CBPACK01"
HEADER = struct.Struct("<8s3Q")
PAGE = 4096
ITEM_SIZE = 4


class Field(NamedTuple):
    part: str
    name: str
    stored_type: str
    tensor_type: str
    shape: tuple


FIELDS = {
    f"{field.part}.{field.name}": field
    for field in (
        Field("t3", "speaker_emb", "f4", "f4", (1, 256)),
        Field("t3", "cond_prompt_speech_tokens", "i4", "i8", (1, None)),
        Field("t3", "emotion_adv", "f4", "f4", (1, 1, 1)),
        Field("gen", "prompt_token", "i4", "i8", (1, None)),
        Field("gen", "prompt_token_len", "i4", "i8", (1,)),
        Field("gen", "prompt_feat", "f4", "f4", (1, None, 80)),
        Field("gen", "embedding", "f4", "f4", (1, 192)),
    )
}


def read(path):
    pack = Path(path).read_bytes()
    if len(pack) < PAGE or not pack.startswith(MAGIC):
        raise ValueError(f"{path} is not a voice pack")
    _, index_length, data_start, length = HEADER.unpack_from(pack)
    if (
        length != len(pack)
        or not PAGE <= data_start <= length
        or data_start % PAGE
        or index_length > data_start - HEADER.size
    ):
        raise ValueError(f"{path} has a damaged header")
    entries = _entries(pack[HEADER.size : HEADER.size + index_length])
    if entries is None:
        raise ValueError(f"{path} does not hold each part of a voice once")
    if entries[0].get("offset") != data_start:
        raise ValueError(f"{path} has a damaged index")
    parts = {"t3": {}, "gen": {}}
    end_of_last = data_start
    for entry in entries:
        field = FIELDS[entry["name"]]
        if not _is_sound(entry, field, end_of_last, length):
            raise ValueError(f"{path} is damaged at {entry['name']}")
        end_of_last = entry["offset"] + entry["bytes"]
        count = math.prod(entry["shape"])
        stored = np.frombuffer(pack, "<" + field.stored_type, count, entry["offset"])
        array = stored.reshape(entry["shape"]).astype(field.tensor_type)
        parts[field.part][field.name] = to_tensor(array)
    return parts


def write(path, parts):
    entries = []
    body = b""
    for name, field in FIELDS.items():
        value = parts[field.part].get(field.name)
        if value is None:
            raise ValueError(f"The voice has no {field.name}")
        array = to_array(value, "<" + field.stored_type)
        if field.name == "emotion_adv":
            array = array.reshape(1, 1, 1)
        entries.append(
            {
                "name": name,
                "dtype": _dtype_name(field),
                "shape": array.shape,
                "offset": PAGE + len(body),
                "bytes": array.nbytes,
            }
        )
        body += _padded(array.tobytes())
    index = json.dumps({"tensors": entries}, separators=(",", ":")).encode()
    header = HEADER.pack(MAGIC, len(index), PAGE, PAGE + len(body))
    Path(path).write_bytes(_padded(header + index) + body)


def _entries(index):
    try:
        entries = json.loads(index)["tensors"]
        names = sorted(entry["name"] for entry in entries)
    except (KeyError, TypeError, ValueError):
        return None
    return entries if names == sorted(FIELDS) else None


def _is_sound(entry, field, end_of_last, pack_length):
    shape, offset, size = entry.get("shape"), entry.get("offset"), entry.get("bytes")
    return (
        entry.get("dtype") == _dtype_name(field)
        and _has_shape(shape, field.shape)
        and type(offset) is int
        and type(size) is int
        and size == math.prod(shape) * ITEM_SIZE
        and offset % PAGE == 0
        and end_of_last <= offset <= pack_length - size
    )


def _has_shape(shape, expected):
    return (
        isinstance(shape, list)
        and len(shape) == len(expected)
        and all(type(size) is int and size > 0 for size in shape)
        and all(want in (None, size) for size, want in zip(shape, expected))
    )


def _dtype_name(field):
    return field.stored_type[0] + "32"


def _padded(data):
    return data + bytes(-len(data) % PAGE)
