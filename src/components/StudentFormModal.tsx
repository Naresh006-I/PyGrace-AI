import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { GradingRubric, StudentInput } from '../types/platform.ts';

interface StudentFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    rollNumber: string;
    name: string;
    section: string;
    marks: Record<string, number>;
  }) => Promise<void>;
  subjects: string[];
  rubric: GradingRubric;
  editingStudent: StudentInput | null;
}

export const StudentFormModal: React.FC<StudentFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  subjects,
  rubric,
  editingStudent,
}) => {
  const [rollNumber, setRollNumber] = useState('');
  const [name, setName] = useState('');
  const [section, setSection] = useState('A');
  const [marks, setMarks] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingStudent) {
      setRollNumber(editingStudent.rollNumber);
      setName(editingStudent.name);
      setSection(editingStudent.section);
      const initial: Record<string, number> = {};
      for (const s of subjects) {
        initial[s] = editingStudent.marks[s] ?? 0;
      }
      setMarks(initial);
    } else {
      setRollNumber('');
      setName('');
      setSection('A');
      const initial: Record<string, number> = {};
      for (const s of subjects) {
        initial[s] = 75;
      }
      setMarks(initial);
    }
    setError(null);
  }, [isOpen, editingStudent, subjects]);

  if (!isOpen) return null;

  const scoreValues = subjects.map((s) => Number(marks[s] ?? 0));
  const total = scoreValues.reduce((acc, v) => acc + v, 0);
  const maxTotal = subjects.length * 100;
  const average = subjects.length > 0 ? total / subjects.length : 0;

  const sortedBands = [...rubric.bands].sort((a, b) => b.minScore - a.minScore);
  const predictedBand =
    sortedBands.find((b) => average >= b.minScore) ?? {
      grade: 'F',
      label: 'Needs Support',
    };
  const allSubjectsPassed = scoreValues.every((v) => v >= rubric.subjectPassMark);
  const predictedPass =
    average >= rubric.passMark &&
    predictedBand.grade !== 'F' &&
    (!rubric.requireAllSubjectsPass || allSubjectsPassed);

  const handleMarkChange = (subject: string, raw: string) => {
    const parsed = raw === '' ? 0 : Number(raw);
    const clamped = Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : 0;
    setMarks((prev) => ({ ...prev, [subject]: clamped }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!rollNumber.trim() || !name.trim()) {
      setError('Both roll number and student name are required.');
      return;
    }
    setSubmitting(true);
    try {
      await onSave({
        id: editingStudent?.id,
        rollNumber: rollNumber.trim(),
        name: name.trim(),
        section: section.trim() || 'A',
        marks,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save student record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl overflow-hidden shadow-lg">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2
              id="student-modal-title"
              className="font-display text-lg font-semibold text-slate-900"
            >
              {editingStudent ? 'Edit Student Marks' : 'Add Student Record'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Values are analyzed and persisted by the Python backend engine.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="stu-roll"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Roll Number
              </label>
              <input
                id="stu-roll"
                type="text"
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="CS2409"
                maxLength={24}
                required
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="stu-name"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Student Full Name
              </label>
              <input
                id="stu-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Priya Venkataraman"
                maxLength={80}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <label
              htmlFor="stu-section"
              className="text-xs font-medium text-slate-700"
            >
              Section / Batch
            </label>
            <select
              id="stu-section"
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-700"
            >
              <option value="A">Section A</option>
              <option value="B">Section B</option>
              <option value="C">Section C</option>
            </select>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-700">
                Subject Marks (0–100)
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                Subject pass mark: {rubric.subjectPassMark}
              </span>
            </div>

            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {subjects.map((subject) => {
                const val = marks[subject] ?? 0;
                return (
                  <div
                    key={subject}
                    className="grid grid-cols-12 items-center gap-3"
                  >
                    <label
                      htmlFor={`mark-${subject}`}
                      className="col-span-5 text-sm text-slate-700 truncate"
                      title={subject}
                    >
                      {subject}
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={val}
                      onChange={(e) => handleMarkChange(subject, e.target.value)}
                      aria-label={`${subject} slider`}
                      className="col-span-5 accent-blue-700 cursor-pointer"
                    />
                    <input
                      id={`mark-${subject}`}
                      type="number"
                      min={0}
                      max={100}
                      value={val}
                      onChange={(e) => handleMarkChange(subject, e.target.value)}
                      className="col-span-2 px-2 py-1 text-sm font-mono tabular-nums text-right border border-slate-300 rounded-md focus:outline-none focus:border-blue-700"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-slate-600 flex items-center gap-3">
              <span>
                Total:{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {total.toFixed(0)}/{maxTotal}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Average:{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {average.toFixed(2)}%
                </strong>
              </span>
            </div>
            <div className="text-xs flex items-center gap-3">
              <span>
                Grade:{' '}
                <strong className="font-mono text-slate-900">
                  {predictedBand.grade}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-semibold ${
                  predictedPass ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {predictedPass ? 'Pass' : 'Fail'}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {submitting ? 'Analyzing...' : editingStudent ? 'Update Record' : 'Save & Analyze'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
