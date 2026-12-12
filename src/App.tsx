import { useCallback, useEffect, useState } from 'react';
import { TopBar, type ActiveTab } from './components/TopBar.tsx';
import { GradeAnalyzerView } from './components/GradeAnalyzerView.tsx';
import { PythonLabView } from './components/PythonLabView.tsx';
import { RubricView } from './components/RubricView.tsx';
import type {
  GradingRubric,
  PythonExecutionResult,
  WorkspaceState,
} from './types/platform.ts';

async function apiJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('analyzer');
  const [workspace, setWorkspace] = useState<WorkspaceState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiJson<WorkspaceState>('/api/workspace');
      setWorkspace(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to PyGrace AI backend.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleAddStudent = async (payload: {
    rollNumber: string;
    name: string;
    section: string;
    marks: Record<string, number>;
  }) => {
    const updated = await apiJson<WorkspaceState>('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setWorkspace(updated);
  };

  const handleUpdateStudent = async (
    id: string,
    payload: {
      rollNumber: string;
      name: string;
      section: string;
      marks: Record<string, number>;
    }
  ) => {
    const updated = await apiJson<WorkspaceState>(
      `/api/students/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    );
    setWorkspace(updated);
  };

  const handleDeleteStudent = async (id: string) => {
    const updated = await apiJson<WorkspaceState>(
      `/api/students/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      }
    );
    setWorkspace(updated);
  };

  const handleResetCohort = async () => {
    const updated = await apiJson<WorkspaceState>('/api/cohort/reset', {
      method: 'POST',
    });
    setWorkspace(updated);
  };

  const handleSaveRubric = async (rubric: GradingRubric) => {
    const updated = await apiJson<WorkspaceState>('/api/rubric', {
      method: 'PUT',
      body: JSON.stringify(rubric),
    });
    setWorkspace(updated);
  };

  const handleSaveSubjects = async (subjects: string[]) => {
    const updated = await apiJson<WorkspaceState>('/api/subjects', {
      method: 'PUT',
      body: JSON.stringify({ subjects }),
    });
    setWorkspace(updated);
  };

  const handleExecuteCode = async (
    code: string,
    stdinLines: string[]
  ): Promise<PythonExecutionResult> => {
    const result = await apiJson<PythonExecutionResult>('/api/python/execute', {
      method: 'POST',
      body: JSON.stringify({ code, stdinLines, saveCode: true }),
    });
    setWorkspace((prev) => (prev ? { ...prev, pythonCode: code } : prev));
    return result;
  };

  const handleResetCode = async (): Promise<string> => {
    const res = await apiJson<{ pythonCode: string }>('/api/python/reset', {
      method: 'POST',
    });
    setWorkspace((prev) =>
      prev ? { ...prev, pythonCode: res.pythonCode } : prev
    );
    return res.pythonCode;
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      />

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-8">
        {loading ? (
          <div className="space-y-6">
            <div className="h-10 w-80 bg-slate-200 rounded-lg animate-pulse" />
            <div className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
          </div>
        ) : error || !workspace ? (
          <div className="bg-white border border-red-200 rounded-xl p-8 max-w-lg mx-auto text-center">
            <h1 className="font-display text-lg font-semibold text-slate-900">
              Backend Connection Error
            </h1>
            <p className="text-sm text-slate-600 mt-2">
              {error || 'Could not load student grade workspace.'}
            </p>
            <button
              type="button"
              onClick={loadWorkspace}
              className="mt-4 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              Retry Connection
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'analyzer' && (
              <GradeAnalyzerView
                workspace={workspace}
                onAddStudent={handleAddStudent}
                onUpdateStudent={handleUpdateStudent}
                onDeleteStudent={handleDeleteStudent}
                onResetCohort={handleResetCohort}
              />
            )}

            {activeTab === 'python' && (
              <PythonLabView
                initialCode={workspace.pythonCode}
                pythonVersion={workspace.analysis.pythonVersion}
                onExecuteCode={handleExecuteCode}
                onResetCode={handleResetCode}
              />
            )}

            {activeTab === 'rubric' && (
              <RubricView
                workspace={workspace}
                onSaveRubric={handleSaveRubric}
                onSaveSubjects={handleSaveSubjects}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>PyGrace AI · Student Grade Analyzer Platform</span>
          <span>Compatible with VS Code and Google Colab</span>
        </div>
      </footer>
    </div>
  );
}
