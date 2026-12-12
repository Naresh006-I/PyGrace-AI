import { spawn } from 'child_process';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import type {
  AnalysisResult,
  GradeBand,
  GradingRubric,
  PythonExecutionResult,
  StudentInput,
  WorkspaceState,
} from './src/types/platform.ts';
import {
  createDefaultStore,
  DEFAULT_PYTHON_CODE,
  loadStore,
  saveStore,
  type PersistedStore,
} from './server/store.ts';

dotenv.config();

const PORT = 3000;
const PYTHON_DIR = path.resolve(process.cwd(), 'python');
const ANALYZER_SCRIPT = path.join(PYTHON_DIR, 'grade_analyzer.py');
const SANDBOX_SCRIPT = path.join(PYTHON_DIR, 'sandbox_runner.py');

function runPythonScript<T>(scriptPath: string, payload: unknown, timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const resolvedScript = path.resolve(scriptPath);
    if (!resolvedScript.startsWith(PYTHON_DIR + path.sep)) {
      reject(new Error('Invalid Python script path'));
      return;
    }

    const child = spawn('python3', ['-I', resolvedScript], {
      env: {
        PATH: '/usr/bin:/bin:/usr/local/bin',
        PYTHONIOENCODING: 'utf-8',
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill('SIGKILL');
        reject(new Error(`Python execution timed out after ${timeoutMs}ms`));
      }
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length < 262144) {
        stdout += chunk.toString('utf-8');
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < 65536) {
        stderr += chunk.toString('utf-8');
      }
    });

    child.on('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      if (code !== 0 && !stdout.trim()) {
        reject(new Error(stderr.trim() || `Python exited with code ${code}`));
        return;
      }
      try {
        const parsed = JSON.parse(stdout) as T;
        resolve(parsed);
      } catch {
        reject(new Error(stderr.trim() || 'Invalid JSON output from Python engine'));
      }
    });

    child.stdin.write(JSON.stringify(payload));
    child.stdin.end();
  });
}

async function computeAnalysis(store: PersistedStore): Promise<AnalysisResult> {
  return runPythonScript<AnalysisResult>(ANALYZER_SCRIPT, {
    students: store.students,
    subjects: store.subjects,
    rubric: store.rubric,
  });
}

async function buildWorkspaceResponse(store: PersistedStore): Promise<WorkspaceState> {
  const analysis = await computeAnalysis(store);
  return {
    subjects: store.subjects,
    rubric: store.rubric,
    rawStudents: store.students,
    analysis,
    pythonCode: store.pythonCode,
  };
}

function sanitizeMarks(
  rawMarks: unknown,
  subjects: string[]
): Record<string, number> {
  const sanitized: Record<string, number> = {};
  const inputObj =
    rawMarks && typeof rawMarks === 'object' && !Array.isArray(rawMarks)
      ? (rawMarks as Record<string, unknown>)
      : {};

  for (const subject of subjects) {
    const num = Number(inputObj[subject] ?? 0);
    if (!Number.isFinite(num)) {
      sanitized[subject] = 0;
    } else {
      sanitized[subject] = Math.round(Math.max(0, Math.min(100, num)) * 100) / 100;
    }
  }
  return sanitized;
}

function buildColabNotebook(pythonCode: string, store: PersistedStore): string {
  const embeddedRecords = JSON.stringify(
    store.students.map((s) => ({
      rollNumber: s.rollNumber,
      name: s.name,
      section: s.section,
      marks: s.marks,
    })),
    null,
    2
  );

  const notebook = {
    nbformat: 4,
    nbformat_minor: 0,
    metadata: {
      colab: {
        provenance: [],
        name: 'Student_Grade_Analyzer.ipynb',
      },
      kernelspec: {
        name: 'python3',
        display_name: 'Python 3',
      },
      language_info: {
        name: 'python',
      },
    },
    cells: [
      {
        cell_type: 'markdown',
        metadata: {},
        source: [
          '# Student Grade Analyzer Using Python\n',
          '\n',
          'Exported from **PyGrace AI** for Google Colab / Jupyter Notebook.\n',
          '- **Concepts covered**: Variables, Data Types, Conditionals, Loops, Functions, Lists, and Dictionaries.\n',
        ],
      },
      {
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: [
          '# Cohort dataset exported from PyGrace AI\n',
          `student_records = ${embeddedRecords}\n`,
        ],
      },
      {
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: pythonCode.split('\n').map((line, idx, arr) =>
          idx < arr.length - 1 ? `${line}\n` : line
        ),
      },
    ],
  };

  return JSON.stringify(notebook, null, 2);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', async (_req, res) => {
    try {
      const store = loadStore();
      const analysis = await computeAnalysis(store);
      res.json({
        ok: true,
        pythonVersion: analysis.pythonVersion,
        studentCount: store.students.length,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Health check failed',
      });
    }
  });

  app.get('/api/workspace', async (_req, res) => {
    try {
      const store = loadStore();
      const workspace = await buildWorkspaceResponse(store);
      res.json(workspace);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load workspace',
      });
    }
  });

  app.post('/api/students', async (req, res) => {
    try {
      const store = loadStore();
      const body = req.body as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const rollNumber = typeof body.rollNumber === 'string' ? body.rollNumber.trim() : '';
      const section = typeof body.section === 'string' ? body.section.trim() || 'A' : 'A';

      if (!name || name.length > 80) {
        res.status(400).json({ error: 'Student name is required (1–80 characters).' });
        return;
      }
      if (!rollNumber || rollNumber.length > 24) {
        res.status(400).json({ error: 'Roll number is required (1–24 characters).' });
        return;
      }

      const duplicate = store.students.some(
        (s) => s.rollNumber.toLowerCase() === rollNumber.toLowerCase()
      );
      if (duplicate) {
        res.status(409).json({ error: `Roll number "${rollNumber}" already exists in the cohort.` });
        return;
      }

      const newStudent: StudentInput = {
        id: `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        rollNumber: rollNumber.toUpperCase(),
        name,
        section: section.slice(0, 12),
        marks: sanitizeMarks(body.marks, store.subjects),
      };

      store.students.push(newStudent);
      saveStore(store);

      const workspace = await buildWorkspaceResponse(store);
      res.status(201).json(workspace);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to add student',
      });
    }
  });

  app.put('/api/students/:id', async (req, res) => {
    try {
      const store = loadStore();
      const targetId = req.params.id;
      const idx = store.students.findIndex((s) => s.id === targetId);
      if (idx === -1) {
        res.status(404).json({ error: 'Student record not found.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const name =
        typeof body.name === 'string' && body.name.trim()
          ? body.name.trim().slice(0, 80)
          : store.students[idx].name;
      const rollNumber =
        typeof body.rollNumber === 'string' && body.rollNumber.trim()
          ? body.rollNumber.trim().toUpperCase().slice(0, 24)
          : store.students[idx].rollNumber;
      const section =
        typeof body.section === 'string' && body.section.trim()
          ? body.section.trim().slice(0, 12)
          : store.students[idx].section;

      const conflict = store.students.some(
        (s, i) => i !== idx && s.rollNumber.toLowerCase() === rollNumber.toLowerCase()
      );
      if (conflict) {
        res.status(409).json({ error: `Roll number "${rollNumber}" belongs to another student.` });
        return;
      }

      store.students[idx] = {
        ...store.students[idx],
        name,
        rollNumber,
        section,
        marks: body.marks
          ? sanitizeMarks(body.marks, store.subjects)
          : store.students[idx].marks,
      };
      saveStore(store);

      const workspace = await buildWorkspaceResponse(store);
      res.json(workspace);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update student',
      });
    }
  });

  app.delete('/api/students/:id', async (req, res) => {
    try {
      const store = loadStore();
      const before = store.students.length;
      store.students = store.students.filter((s) => s.id !== req.params.id);
      if (store.students.length === before) {
        res.status(404).json({ error: 'Student record not found.' });
        return;
      }
      saveStore(store);
      const workspace = await buildWorkspaceResponse(store);
      res.json(workspace);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to delete student',
      });
    }
  });

  app.post('/api/cohort/reset', async (_req, res) => {
    try {
      const fresh = createDefaultStore();
      saveStore(fresh);
      const workspace = await buildWorkspaceResponse(fresh);
      res.json(workspace);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to reset cohort',
      });
    }
  });

  app.put('/api/subjects', async (req, res) => {
    try {
      const store = loadStore();
      const body = req.body as { subjects?: unknown };
      if (!Array.isArray(body.subjects) || body.subjects.length === 0 || body.subjects.length > 8) {
        res.status(400).json({ error: 'Provide between 1 and 8 subjects.' });
        return;
      }
      const cleaned = Array.from(
        new Set(
          body.subjects
            .filter((s): s is string => typeof s === 'string')
            .map((s) => s.trim().slice(0, 32))
            .filter(Boolean)
        )
      );
      if (cleaned.length === 0) {
        res.status(400).json({ error: 'At least one valid subject name is required.' });
        return;
      }

      store.subjects = cleaned;
      store.students = store.students.map((student) => {
        const updatedMarks: Record<string, number> = {};
        for (const sub of cleaned) {
          updatedMarks[sub] = typeof student.marks[sub] === 'number' ? student.marks[sub] : 0;
        }
        return { ...student, marks: updatedMarks };
      });

      saveStore(store);
      const workspace = await buildWorkspaceResponse(store);
      res.json(workspace);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update subjects',
      });
    }
  });

  app.put('/api/rubric', async (req, res) => {
    try {
      const store = loadStore();
      const body = req.body as Partial<GradingRubric>;
      const passMark = Number(body.passMark ?? store.rubric.passMark);
      const subjectPassMark = Number(body.subjectPassMark ?? store.rubric.subjectPassMark);
      const requireAllSubjectsPass =
        typeof body.requireAllSubjectsPass === 'boolean'
          ? body.requireAllSubjectsPass
          : store.rubric.requireAllSubjectsPass;

      if (!Number.isFinite(passMark) || passMark < 0 || passMark > 100) {
        res.status(400).json({ error: 'Pass mark must be between 0 and 100.' });
        return;
      }
      if (!Number.isFinite(subjectPassMark) || subjectPassMark < 0 || subjectPassMark > 100) {
        res.status(400).json({ error: 'Subject pass mark must be between 0 and 100.' });
        return;
      }

      let bands: GradeBand[] = store.rubric.bands;
      if (Array.isArray(body.bands) && body.bands.length >= 2) {
        bands = body.bands.map((b) => ({
          grade: String(b.grade || 'N/A').trim().slice(0, 4),
          minScore: Math.max(0, Math.min(100, Number(b.minScore) || 0)),
          gradePoint: Math.max(0, Math.min(10, Number(b.gradePoint) || 0)),
          label: String(b.label || 'Standard').trim().slice(0, 24),
        }));
      }

      store.rubric = {
        passMark,
        subjectPassMark,
        requireAllSubjectsPass,
        bands,
      };
      saveStore(store);

      const workspace = await buildWorkspaceResponse(store);
      res.json(workspace);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update rubric',
      });
    }
  });

  app.post('/api/python/execute', async (req, res) => {
    try {
      const store = loadStore();
      const body = req.body as {
        code?: unknown;
        stdinLines?: unknown;
        saveCode?: unknown;
      };
      if (typeof body.code !== 'string') {
        res.status(400).json({ error: 'Python source code string is required.' });
        return;
      }
      if (body.code.length > 25000) {
        res.status(400).json({ error: 'Code exceeds 25,000 character limit.' });
        return;
      }

      const stdinLines = Array.isArray(body.stdinLines)
        ? body.stdinLines.map((line) => String(line)).slice(0, 50)
        : [];

      if (body.saveCode !== false) {
        store.pythonCode = body.code;
        saveStore(store);
      }

      const result = await runPythonScript<PythonExecutionResult>(SANDBOX_SCRIPT, {
        code: body.code,
        students: store.students,
        rubric: store.rubric,
        stdinLines,
      });

      res.json(result);
    } catch (err) {
      res.status(500).json({
        ok: false,
        stdout: '',
        stderr: err instanceof Error ? err.message : 'Python execution failed',
        durationMs: 0,
        concepts: {
          variables: false,
          dataTypes: false,
          conditionals: false,
          loops: false,
          functions: false,
          lists: false,
          dictionaries: false,
        },
        checks: [],
      });
    }
  });

  app.post('/api/python/reset', async (_req, res) => {
    try {
      const store = loadStore();
      store.pythonCode = DEFAULT_PYTHON_CODE;
      saveStore(store);
      res.json({ pythonCode: store.pythonCode });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to reset Python script',
      });
    }
  });

  app.get('/api/export/python', (_req, res) => {
    try {
      const store = loadStore();
      res.setHeader('Content-Type', 'text/x-python; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="student_grade_analyzer.py"'
      );
      res.send(store.pythonCode);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to export Python script',
      });
    }
  });

  app.get('/api/export/ipynb', (_req, res) => {
    try {
      const store = loadStore();
      const notebookJson = buildColabNotebook(store.pythonCode, store);
      res.setHeader('Content-Type', 'application/x-ipynb+json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="Student_Grade_Analyzer.ipynb"'
      );
      res.send(notebookJson);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to export Colab notebook',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('/{*splat}', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PyGrace AI running at http://localhost:${PORT}`);
  });
}

startServer();
