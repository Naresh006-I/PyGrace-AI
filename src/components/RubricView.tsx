import React, { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import type {
  GradeBand,
  GradingRubric,
  WorkspaceState,
} from '../types/platform.ts';

interface RubricViewProps {
  workspace: WorkspaceState;
  onSaveRubric: (rubric: GradingRubric) => Promise<void>;
  onSaveSubjects: (subjects: string[]) => Promise<void>;
}

export const RubricView: React.FC<RubricViewProps> = ({
  workspace,
  onSaveRubric,
  onSaveSubjects,
}) => {
  const [passMark, setPassMark] = useState(workspace.rubric.passMark);
  const [subjectPassMark, setSubjectPassMark] = useState(
    workspace.rubric.subjectPassMark
  );
  const [requireAll, setRequireAll] = useState(
    workspace.rubric.requireAllSubjectsPass
  );
  const [bands, setBands] = useState<GradeBand[]>(workspace.rubric.bands);
  const [subjects, setSubjects] = useState<string[]>(workspace.subjects);
  const [newSubject, setNewSubject] = useState('');
  const [savingRubric, setSavingRubric] = useState(false);
  const [savingSubjects, setSavingSubjects] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPassMark(workspace.rubric.passMark);
    setSubjectPassMark(workspace.rubric.subjectPassMark);
    setRequireAll(workspace.rubric.requireAllSubjectsPass);
    setBands(workspace.rubric.bands);
    setSubjects(workspace.subjects);
  }, [workspace.rubric, workspace.subjects]);

  const handleBandChange = (
    index: number,
    field: keyof GradeBand,
    value: string
  ) => {
    setBands((prev) =>
      prev.map((b, i) => {
        if (i !== index) return b;
        if (field === 'minScore' || field === 'gradePoint') {
          const num = Number(value);
          return { ...b, [field]: Number.isFinite(num) ? num : 0 };
        }
        return { ...b, [field]: value };
      })
    );
  };

  const handleSubmitRubric = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRubric(true);
    setFeedback(null);
    setError(null);
    try {
      await onSaveRubric({
        passMark,
        subjectPassMark,
        requireAllSubjectsPass: requireAll,
        bands,
      });
      setFeedback('Rubric saved and cohort grades recalculated by Python.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update rubric');
    } finally {
      setSavingRubric(false);
    }
  };

  const handleAddSubject = () => {
    const trimmed = newSubject.trim();
    if (!trimmed) return;
    if (subjects.length >= 8) {
      setError('Maximum 8 subjects supported.');
      return;
    }
    if (subjects.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setError('Subject already exists.');
      return;
    }
    setError(null);
    setSubjects((prev) => [...prev, trimmed]);
    setNewSubject('');
  };

  const handleRemoveSubject = (sub: string) => {
    if (subjects.length <= 1) {
      setError('At least one subject is required.');
      return;
    }
    setError(null);
    setSubjects((prev) => prev.filter((s) => s !== sub));
  };

  const handlePersistSubjects = async () => {
    setSavingSubjects(true);
    setFeedback(null);
    setError(null);
    try {
      await onSaveSubjects(subjects);
      setFeedback('Subject list updated and cohort averages recalculated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update subjects');
    } finally {
      setSavingSubjects(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500">
          Academic Rules · Python Conditional Boundaries & Subject Schema
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
          Grading Rubric & Subjects
        </h1>
      </div>

      {feedback && (
        <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Pass Criteria & Grade Boundaries */}
        <form
          onSubmit={handleSubmitRubric}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Grade Boundaries & Pass Thresholds
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Changes re-evaluate every student through <code className="font-mono">grade_analyzer.py</code>.
              </p>
            </div>
            <button
              type="submit"
              disabled={savingRubric}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {savingRubric ? 'Recalculating...' : 'Apply Rubric'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="rubric-pass-mark"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Minimum Overall Average to Pass (%)
              </label>
              <input
                id="rubric-pass-mark"
                type="number"
                min={0}
                max={100}
                value={passMark}
                onChange={(e) => setPassMark(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label
                htmlFor="rubric-subj-mark"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Minimum Individual Subject Mark (0–100)
              </label>
              <input
                id="rubric-subj-mark"
                type="number"
                min={0}
                max={100}
                value={subjectPassMark}
                onChange={(e) => setSubjectPassMark(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={requireAll}
              onChange={(e) => setRequireAll(e.target.checked)}
              className="w-4 h-4 accent-blue-700 rounded cursor-pointer"
            />
            <span>
              Require student to clear the minimum mark in every individual subject to pass
            </span>
          </label>

          <div className="border-t border-slate-200 pt-4">
            <div className="text-xs font-semibold text-slate-700 mb-3">
              Letter Grade Tiers
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 pr-3">Grade</th>
                    <th className="py-2 px-3">Min Average %</th>
                    <th className="py-2 px-3">Grade Point</th>
                    <th className="py-2 pl-3">Performance Tier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bands.map((band, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 pr-3">
                        <input
                          type="text"
                          value={band.grade}
                          maxLength={4}
                          onChange={(e) =>
                            handleBandChange(idx, 'grade', e.target.value)
                          }
                          aria-label={`Grade code row ${idx + 1}`}
                          className="w-16 px-2.5 py-1.5 font-mono text-sm font-semibold border border-slate-300 rounded-md focus:outline-none focus:border-blue-700"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={band.minScore}
                          onChange={(e) =>
                            handleBandChange(idx, 'minScore', e.target.value)
                          }
                          aria-label={`Min score for ${band.grade}`}
                          className="w-24 px-2.5 py-1.5 font-mono text-sm tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-blue-700"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min={0}
                          max={10}
                          step={0.5}
                          value={band.gradePoint}
                          onChange={(e) =>
                            handleBandChange(idx, 'gradePoint', e.target.value)
                          }
                          aria-label={`Grade point for ${band.grade}`}
                          className="w-20 px-2.5 py-1.5 font-mono text-sm tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-blue-700"
                        />
                      </td>
                      <td className="py-2.5 pl-3">
                        <input
                          type="text"
                          value={band.label}
                          maxLength={24}
                          onChange={(e) =>
                            handleBandChange(idx, 'label', e.target.value)
                          }
                          aria-label={`Tier label for ${band.grade}`}
                          className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-700"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </form>

        {/* Right: Subject Curriculum Editor */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Cohort Subjects ({subjects.length}/8)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Customize the subjects tracked across all student mark dictionaries.
              </p>
            </div>
            <button
              type="button"
              onClick={handlePersistSubjects}
              disabled={savingSubjects}
              className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {savingSubjects ? 'Saving...' : 'Save Subjects'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSubject();
                }
              }}
              placeholder="Add subject (e.g. Algorithms)"
              maxLength={32}
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
            />
            <button
              type="button"
              onClick={handleAddSubject}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>

          <ul className="divide-y divide-slate-100 border-t border-slate-200">
            {subjects.map((sub, idx) => (
              <li
                key={sub}
                className="py-2.5 flex items-center justify-between text-sm"
              >
                <span className="text-slate-800 font-medium">
                  <span className="font-mono text-xs text-slate-400 mr-2 tabular-nums">
                    0{idx + 1}.
                  </span>
                  {sub}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveSubject(sub)}
                  aria-label={`Remove ${sub}`}
                  className="p-1.5 text-slate-400 hover:text-red-700 rounded hover:bg-slate-100 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
