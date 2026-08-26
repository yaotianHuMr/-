#!/usr/bin/env python3
"""Embed this repo's REST API files into a Visual Studio Code.lnk shortcut."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

try:
    import pylnk3
except ImportError:  # pragma: no cover
    sys.stderr.write("需要 pylnk3：pip install pylnk3\n")
    raise


DEFAULT_CODE_EXE = r"D:\软件\Microsoft VS Code\Code.exe"
DEFAULT_WORK_DIR = r"D:\软件\Microsoft VS Code"
API_RELATIVE = r"src\api\admin.http"
WORKSPACE_RELATIVE = "web-system-admin.code-workspace"
DESCRIPTION = "后台管理系统 API - Visual Studio Code REST Client"


def embed(
    output: Path,
    template: Path | None,
    code_exe: str,
    work_dir: str | None,
    arguments: str,
) -> Path:
    if template and template.is_file():
        lnk = pylnk3.parse(str(template))
    else:
        lnk = pylnk3.for_file(code_exe, work_dir=work_dir)

    lnk.arguments = arguments
    lnk.description = DESCRIPTION
    if work_dir:
        lnk.work_dir = work_dir
    output.parent.mkdir(parents=True, exist_ok=True)
    lnk.save(str(output))
    return output


def main() -> int:
    repo_root = Path(__file__).resolve().parents[1]
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=repo_root / "Visual Studio Code.lnk",
        help="生成的快捷方式路径",
    )
    parser.add_argument(
        "-t",
        "--template",
        type=Path,
        default=None,
        help="可选：已有的 Visual Studio Code.lnk，在其上写入参数",
    )
    parser.add_argument(
        "--code-exe",
        default=DEFAULT_CODE_EXE,
        help="Code.exe 路径",
    )
    parser.add_argument(
        "--work-dir",
        default=None,
        help="快捷方式工作目录；默认沿用模板或 VS Code 安装目录",
    )
    args = parser.parse_args()

    arguments = f"{WORKSPACE_RELATIVE} {API_RELATIVE}"
    work_dir = args.work_dir
    if work_dir is None and not (args.template and args.template.is_file()):
        work_dir = DEFAULT_WORK_DIR

    output = embed(
        args.output,
        args.template,
        args.code_exe,
        work_dir,
        arguments,
    )
    parsed = pylnk3.parse(str(output))
    print(f"wrote: {output}")
    print(f"target: {parsed.path}")
    print(f"arguments: {parsed.arguments}")
    print(f"work_dir: {parsed.work_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
