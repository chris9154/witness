import functools
import json
import os
import sys

from ._program import log_once, run

PROCESSOR = "cpu"
SECONDS_TO_ANSWER = 20
TORCH_DEVICES = (PROCESSOR, "cuda", "mps", "auto")

runs_unchanged_program = False


def checked(device):
    name = _type(device)
    if device is not None and name not in TORCH_DEVICES:
        raise RuntimeError(
            f"Expected one of cpu, cuda, mps device type at start of device string: {name}"
        )
    if name == "mps" and sys.platform != "darwin":
        print("MPS not available because this is not a Mac.")
        return PROCESSOR
    return device


def arguments(device):
    if os.environ.get("WITNESS_DEVICE") or _type(device) != PROCESSOR:
        return []
    card = _card()
    if card and runs_unchanged_program:
        log_once(
            f"The program asks for the processor; speaking on {card}. "
            "WITNESS_DEVICE=cpu keeps it on the processor."
        )
        return []
    if card:
        log_once(
            'Speaking on the processor, as device="cpu" says. '
            f'device="auto" or WITNESS_DEVICE=auto takes {card}, which is usually faster.'
        )
    return ["--device", PROCESSOR]


def uses_processor(device):
    chosen = _chosen(os.environ.get("WITNESS_DEVICE", ""), *arguments(device))
    return chosen["kind"] == PROCESSOR


def _type(device):
    return str(device).split(":")[0]


@functools.cache
def _card():
    try:
        chosen = _chosen("")
    except (OSError, RuntimeError):
        return None
    return None if chosen["kind"] == PROCESSOR else chosen["title"]


@functools.cache
def _chosen(variable, *options):
    answer = run(
        "devices",
        *options,
        environment={"WITNESS_DEVICE": variable},
        time_limit=SECONDS_TO_ANSWER,
    )
    return json.loads(answer)
