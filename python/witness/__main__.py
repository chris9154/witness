import importlib
import pkgutil
import runpy
import sys
from pathlib import Path

import witness
from witness import _devices

USAGE = """usage: python -m witness PROGRAM.py [ARGUMENTS]
       python -m witness -m MODULE [ARGUMENTS]
Runs a program written for Chatterbox with the classes of this package."""


def main():
    arguments = sys.argv[1:]
    if not arguments or arguments == ["-m"]:
        print(USAGE, file=sys.stderr)
        return 2
    runs_module = arguments[0] == "-m"
    if not runs_module and not Path(arguments[0]).exists():
        print(f"There is no {arguments[0]}", file=sys.stderr)
        return 1
    _devices.runs_unchanged_program = True
    replace_chatterbox()
    if runs_module:
        sys.argv = arguments[1:]
        runpy.run_module(arguments[1], run_name="__main__", alter_sys=True)
    else:
        sys.argv = arguments
        sys.path[0] = str(Path(arguments[0]).resolve().parent)
        runpy.run_path(arguments[0], run_name="__main__")
    return 0


def replace_chatterbox():
    sys.modules["chatterbox"] = witness
    for module in pkgutil.walk_packages(witness.__path__, "witness."):
        if module.name != "witness.__main__":
            name = "chatterbox" + module.name.removeprefix("witness")
            sys.modules[name] = importlib.import_module(module.name)


if __name__ == "__main__":
    sys.exit(main())
