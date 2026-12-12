"""
PyGrace AI — Hardened Python Sandbox & Concept Analyzer
Validates student Python scripts via AST inspection before isolated execution.
"""

import ast
import builtins
import copy
import io
import json
import sys
import time
import traceback
from contextlib import redirect_stdout, redirect_stderr
from typing import Any, Dict, List, Set

ALLOWED_MODULES: Set[str] = {
    "math",
    "statistics",
    "json",
    "collections",
    "random",
    "datetime",
    "itertools",
    "functools",
    "typing",
    "dataclasses",
    "decimal",
    "fractions",
    "string",
}

FORBIDDEN_NAMES: Set[str] = {
    "open",
    "eval",
    "exec",
    "compile",
    "__import__",
    "globals",
    "locals",
    "vars",
    "dir",
    "getattr",
    "setattr",
    "delattr",
    "hasattr",
    "breakpoint",
    "exit",
    "quit",
    "memoryview",
}


class SafetyVisitor(ast.NodeVisitor):
    def __init__(self) -> None:
        self.errors: List[str] = []
        self.concepts: Dict[str, bool] = {
            "variables": False,
            "dataTypes": False,
            "conditionals": False,
            "loops": False,
            "functions": False,
            "lists": False,
            "dictionaries": False,
        }

    def visit_Import(self, node: ast.Import) -> None:
        for alias in node.names:
            root_mod = alias.name.split(".")[0]
            if root_mod not in ALLOWED_MODULES:
                self.errors.append(
                    f"Line {node.lineno}: Module '{alias.name}' is restricted in the Grade Analyzer sandbox."
                )
        self.generic_visit(node)

    def visit_ImportFrom(self, node: ast.ImportFrom) -> None:
        if node.module:
            root_mod = node.module.split(".")[0]
            if root_mod not in ALLOWED_MODULES:
                self.errors.append(
                    f"Line {node.lineno}: Import from '{node.module}' is restricted in the Grade Analyzer sandbox."
                )
        self.generic_visit(node)

    def visit_Attribute(self, node: ast.Attribute) -> None:
        if node.attr.startswith("__"):
            self.errors.append(
                f"Line {node.lineno}: Access to dunder attribute '{node.attr}' is not permitted."
            )
        self.generic_visit(node)

    def visit_Name(self, node: ast.Name) -> None:
        if node.id in FORBIDDEN_NAMES:
            self.errors.append(
                f"Line {node.lineno}: Built-in '{node.id}' is disabled in the Grade Analyzer sandbox."
            )
        self.generic_visit(node)

    def visit_Assign(self, node: ast.Assign) -> None:
        self.concepts["variables"] = True
        self.generic_visit(node)

    def visit_AnnAssign(self, node: ast.AnnAssign) -> None:
        self.concepts["variables"] = True
        self.generic_visit(node)

    def visit_Constant(self, node: ast.Constant) -> None:
        if isinstance(node.value, (int, float, str, bool)):
            self.concepts["dataTypes"] = True
        self.generic_visit(node)

    def visit_If(self, node: ast.If) -> None:
        self.concepts["conditionals"] = True
        self.generic_visit(node)

    def visit_IfExp(self, node: ast.IfExp) -> None:
        self.concepts["conditionals"] = True
        self.generic_visit(node)

    def visit_For(self, node: ast.For) -> None:
        self.concepts["loops"] = True
        self.generic_visit(node)

    def visit_While(self, node: ast.While) -> None:
        self.concepts["loops"] = True
        self.generic_visit(node)

    def visit_FunctionDef(self, node: ast.FunctionDef) -> None:
        self.concepts["functions"] = True
        self.generic_visit(node)

    def visit_List(self, node: ast.List) -> None:
        self.concepts["lists"] = True
        self.generic_visit(node)

    def visit_ListComp(self, node: ast.ListComp) -> None:
        self.concepts["lists"] = True
        self.concepts["loops"] = True
        self.generic_visit(node)

    def visit_Dict(self, node: ast.Dict) -> None:
        self.concepts["dictionaries"] = True
        self.generic_visit(node)

    def visit_DictComp(self, node: ast.DictComp) -> None:
        self.concepts["dictionaries"] = True
        self.concepts["loops"] = True
        self.generic_visit(node)


def make_safe_import():
    def safe_import(name, globals=None, locals=None, fromlist=(), level=0):
        root = name.split(".")[0]
        if root not in ALLOWED_MODULES:
            raise ImportError(f"Module '{name}' is not permitted in sandbox")
        return builtins.__import__(name, globals, locals, fromlist, level)

    return safe_import


def execute_sandbox(payload: Dict[str, Any]) -> Dict[str, Any]:
    code: str = payload.get("code", "")
    students: List[Dict[str, Any]] = payload.get("students", [])
    rubric: Dict[str, Any] = payload.get("rubric", {})
    stdin_lines: List[str] = payload.get("stdinLines", [])

    if len(code) > 25000:
        return {
            "ok": False,
            "stdout": "",
            "stderr": "Code exceeds maximum size limit (25,000 characters).",
            "durationMs": 0,
            "concepts": {},
            "checks": [],
        }

    try:
        tree = ast.parse(code, filename="grade_analyzer.py", mode="exec")
    except SyntaxError as exc:
        return {
            "ok": False,
            "stdout": "",
            "stderr": f"SyntaxError on line {exc.lineno}: {exc.msg}\n{exc.text or ''}",
            "durationMs": 0,
            "concepts": {
                "variables": False,
                "dataTypes": False,
                "conditionals": False,
                "loops": False,
                "functions": False,
                "lists": False,
                "dictionaries": False,
            },
            "checks": [],
        }

    visitor = SafetyVisitor()
    visitor.visit(tree)

    if visitor.errors:
        return {
            "ok": False,
            "stdout": "",
            "stderr": "\n".join(visitor.errors),
            "durationMs": 0,
            "concepts": visitor.concepts,
            "checks": [],
        }

    input_iter = iter(stdin_lines)

    def safe_input(prompt: str = "") -> str:
        if prompt:
            print(prompt, end="")
        try:
            val = next(input_iter)
            print(val)
            return str(val)
        except StopIteration:
            return ""

    safe_builtins: Dict[str, Any] = {
        name: getattr(builtins, name)
        for name in [
            "abs", "all", "any", "bool", "dict", "enumerate", "filter", "float",
            "format", "frozenset", "int", "isinstance", "len", "list", "map",
            "max", "min", "pow", "print", "range", "repr", "reversed", "round",
            "set", "slice", "sorted", "str", "sum", "tuple", "type", "zip",
            "Exception", "ValueError", "TypeError", "KeyError", "IndexError",
            "ZeroDivisionError",
        ]
    }
    safe_builtins["__import__"] = make_safe_import()
    safe_builtins["input"] = safe_input

    exec_globals: Dict[str, Any] = {
        "__builtins__": safe_builtins,
        "__name__": "__main__",
        "student_records": copy.deepcopy(students),
        "grading_rubric": copy.deepcopy(rubric),
    }

    stdout_buf = io.StringIO()
    stderr_buf = io.StringIO()

    start = time.perf_counter()
    ok = True
    try:
        compiled = compile(tree, "grade_analyzer.py", "exec")
        with redirect_stdout(stdout_buf), redirect_stderr(stderr_buf):
            exec(compiled, exec_globals, exec_globals)
    except Exception:
        ok = False
        stderr_buf.write(traceback.format_exc(limit=6))
    duration_ms = round((time.perf_counter() - start) * 1000, 2)

    stdout_text = stdout_buf.getvalue()[:32768]
    stderr_text = stderr_buf.getvalue()[:16384]

    # Run automated Week 1 objective checks
    checks: List[Dict[str, Any]] = []
    has_core_constructs = all(
        visitor.concepts[k]
        for k in ["variables", "conditionals", "loops", "functions", "lists", "dictionaries"]
    )
    checks.append({
        "label": "Core Python constructs (variables, conditionals, loops, functions, lists, dicts)",
        "passed": has_core_constructs,
    })

    produced_report = len(stdout_text.strip()) > 20 and any(
        kw in stdout_text.lower() for kw in ["total", "average", "avg", "grade", "pass", "fail"]
    )
    checks.append({
        "label": "Prints performance report with totals, averages, grades, and pass/fail status",
        "passed": ok and produced_report,
    })

    # Optional function signature verification if defined
    grade_fn = exec_globals.get("calculate_grade") or exec_globals.get("determine_grade")
    if callable(grade_fn):
        try:
            g_high = grade_fn(92)
            g_low = grade_fn(28)
            fn_ok = isinstance(g_high, (str, tuple)) and isinstance(g_low, (str, tuple))
            checks.append({
                "label": f"Grade function verified on sample inputs (92 -> {g_high}, 28 -> {g_low})",
                "passed": fn_ok,
            })
        except Exception as fn_err:
            checks.append({
                "label": f"Grade function callable check failed: {fn_err}",
                "passed": False,
            })

    return {
        "ok": ok,
        "stdout": stdout_text,
        "stderr": stderr_text,
        "durationMs": duration_ms,
        "concepts": visitor.concepts,
        "checks": checks,
        "pythonVersion": f"{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}",
    }


def main() -> None:
    raw = sys.stdin.read()
    if not raw.strip():
        print(json.dumps({"ok": False, "stderr": "Empty request payload"}))
        sys.exit(1)
    payload = json.loads(raw)
    result = execute_sandbox(payload)
    print(json.dumps(result))


if __name__ == "__main__":
    main()
