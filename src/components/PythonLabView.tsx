import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Download,
  FileCode2,
  Play,
  RotateCcw,
  Terminal,
} from 'lucide-react';
import type {
  PythonExecutionResult,
  SandboxConceptFlags,
} from '../types/platform.ts';

interface PythonLabViewProps {
  initialCode: string;
  pythonVersion: string;
  onExecuteCode: (
    code: string,
    stdinLines: string[]
  ) => Promise<PythonExecutionResult>;
  onResetCode: () => Promise<string>;
}

const CONCEPT_LABELS: { key: keyof SandboxConceptFlags; label: string }[] = [
  { key: 'variables', label: 'Variables' },
  { key: 'dataTypes', label: 'Data Types' },
  { key: 'conditionals', label: 'Conditionals' },
  { key: 'loops', label: 'Loops' },
  { key: 'functions', label: 'Functions' },
  { key: 'lists', label: 'Lists' },
  { key: 'dictionaries', label: 'Dictionaries' },
];

const INTERACTIVE_INPUT_SNIPPET = `"""
Interactive Student Grade Analyzer (using input(), lists, dicts, functions)
Provide sample lines in the Stdin panel on the right, e.g.:
  Priya Venkataraman
  88, 92, 79, 85, 90
"""

def calculate_grade(avg):
    if avg >= 90:
        return "A+"
    elif avg >= 80:
        return "A"
    elif avg >= 70:
        return "B"
    elif avg >= 50:
        return "C"
    elif avg >= 40:
        return "D"
    return "F"

student_name = input("Student Name: ").strip() or "Sample Student"
raw_scores = input("Comma-separated marks: ").strip() or "82, 76, 91, 84, 79"

marks_list = [float(item.strip()) for item in raw_scores.split(",") if item.strip()]
total_marks = sum(marks_list)
average_marks = round(total_marks / len(marks_list), 2) if marks_list else 0.0
grade = calculate_grade(average_marks)
status = "Pass" if average_marks >= 40 and all(m >= 35 for m in marks_list) else "Fail"

report = {
    "name": student_name,
    "marks": marks_list,
    "total": total_marks,
    "average": average_marks,
    "grade": grade,
    "status": status,
}

print("\\n--- Student Performance Report ---")
for key, val in report.items():
    print(f"{key.title():<10}: {val}")
`;

export const PythonLabView: React.FC<PythonLabViewProps> = ({
  initialCode,
  pythonVersion,
  onExecuteCode,
  onResetCode,
}) => {
  const [code, setCode] = useState(initialCode);
  const [stdinText, setStdinText] = useState('Priya Venkataraman\n88, 92, 79, 85, 90');
  const [running, setRunning] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [result, setResult] = useState<PythonExecutionResult | null>(null);

  useEffect(() => {
    setCode(initialCode);
  }, [initialCode]);

  // Run initial code once when entering Python Lab so user sees real output immediately
  useEffect(() => {
    let active = true;
    const runInitial = async () => {
      setRunning(true);
      try {
        const res = await onExecuteCode(
          initialCode,
          stdinText.split('\n')
        );
        if (active) setResult(res);
      } finally {
        if (active) setRunning(false);
      }
    };
    runInitial();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRun = async () => {
    setRunning(true);
    try {
      const res = await onExecuteCode(code, stdinText.split('\n'));
      setResult(res);
    } finally {
      setRunning(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      const fresh = await onResetCode();
      setCode(fresh);
      const res = await onExecuteCode(fresh, stdinText.split('\n'));
      setResult(res);
    } finally {
      setResetting(false);
    }
  };

  const handleLoadInteractiveTemplate = async () => {
    setCode(INTERACTIVE_INPUT_SNIPPET);
    setRunning(true);
    try {
      const res = await onExecuteCode(
        INTERACTIVE_INPUT_SNIPPET,
        stdinText.split('\n')
      );
      setResult(res);
    } finally {
      setRunning(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = code.slice(0, start) + '    ' + code.slice(end);
      setCode(next);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      });
    }
  };

  const lineCount = code.split('\n').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Interactive Workbench · VS Code & Google Colab Ready
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            Python Lab & Notebook Exporter
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href="/api/export/python"
            download="student_grade_analyzer.py"
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4 text-slate-500" />
            Export .py (VS Code)
          </a>
          <a
            href="/api/export/ipynb"
            download="Student_Grade_Analyzer.ipynb"
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <FileCode2 className="w-4 h-4 text-slate-500" />
            Export .ipynb (Colab)
          </a>
          <button
            type="button"
            onClick={handleRun}
            disabled={running}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            {running ? 'Running...' : 'Run Python'}
          </button>
        </div>
      </div>

      {/* Two-zone IDE Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Python Editor */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs text-slate-200">
                student_grade_analyzer.py
              </span>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                {lineCount} lines
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLoadInteractiveTemplate}
                className="px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded transition-colors cursor-pointer"
              >
                Load input() Demo
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={resetting}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {resetting ? 'Resetting...' : 'Reset Starter'}
              </button>
            </div>
          </div>

          <div className="relative">
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={handleKeyDown}
              spellCheck={false}
              aria-label="Python code editor"
              className="w-full h-[540px] p-4 bg-slate-900 text-slate-100 font-mono text-xs sm:text-[13px] leading-6 resize-none focus:outline-none"
            />
          </div>

          <div className="px-4 py-2.5 border-t border-slate-800 bg-slate-950/60 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <span>
              Tip: <code className="text-slate-200">student_records</code> is pre-loaded from your Grade Analyzer cohort.
            </span>
            <span className="font-mono">Tab = 4 spaces</span>
          </div>
        </div>

        {/* Right Zone: Execution Console, Concept Coverage & Stdin */}
        <div className="lg:col-span-5 space-y-6">
          {/* Console Output */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-mono text-slate-200">
                <Terminal className="w-3.5 h-3.5 text-slate-400" />
                Output Console
              </div>
              {result && (
                <span
                  className={`text-xs font-mono tabular-nums ${
                    result.ok ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {result.ok ? 'Exit 0' : 'Error'} · {result.durationMs} ms
                </span>
              )}
            </div>

            <div className="p-4 h-72 overflow-auto font-mono text-xs leading-relaxed">
              {running ? (
                <p className="text-slate-400">Executing Python script...</p>
              ) : result ? (
                <>
                  {result.stdout && (
                    <pre className="text-slate-100 whitespace-pre-wrap break-words">
                      {result.stdout}
                    </pre>
                  )}
                  {result.stderr && (
                    <pre className="text-red-400 whitespace-pre-wrap break-words mt-2">
                      {result.stderr}
                    </pre>
                  )}
                  {!result.stdout && !result.stderr && (
                    <p className="text-slate-400">
                      Script finished with no console output. Add print() statements to display your report.
                    </p>
                  )}
                </>
              ) : (
                <p className="text-slate-400">Click Run Python to execute your script.</p>
              )}
            </div>
          </div>

          {/* Concept Verification */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Python Concept Coverage
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Verified automatically via Python AST analysis on every run.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {CONCEPT_LABELS.map((item) => {
                const detected = result?.concepts?.[item.key] ?? false;
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between py-1.5 px-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  >
                    <span className="font-medium text-slate-800">{item.label}</span>
                    {detected ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Used
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Circle className="w-3.5 h-3.5" />
                        Missing
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {result && result.checks.length > 0 && (
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <div className="text-xs font-semibold text-slate-700">
                  Automated Verification
                </div>
                {result.checks.map((chk, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 text-xs text-slate-700"
                  >
                    {chk.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <span>{chk.label}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Stdin Input Panel */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <label
              htmlFor="python-stdin"
              className="block text-xs font-semibold text-slate-700"
            >
              Standard Input Lines (for <code className="font-mono">input()</code> calls)
            </label>
            <p className="text-xs text-slate-500 mt-0.5 mb-2.5">
              Each line below is supplied sequentially if your Python script calls <code className="font-mono">input()</code>.
            </p>
            <textarea
              id="python-stdin"
              rows={3}
              value={stdinText}
              onChange={(e) => setStdinText(e.target.value)}
              className="w-full px-3 py-2 font-mono text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
