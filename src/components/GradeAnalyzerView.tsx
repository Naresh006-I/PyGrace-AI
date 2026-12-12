import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  AnalyzedStudent,
  GradingRubric,
  StudentInput,
  WorkspaceState,
} from '../types/platform.ts';
import { StudentFormModal } from './StudentFormModal.tsx';

interface GradeAnalyzerViewProps {
  workspace: WorkspaceState;
  onAddStudent: (payload: {
    rollNumber: string;
    name: string;
    section: string;
    marks: Record<string, number>;
  }) => Promise<void>;
  onUpdateStudent: (
    id: string,
    payload: {
      rollNumber: string;
      name: string;
      section: string;
      marks: Record<string, number>;
    }
  ) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void>;
  onResetCohort: () => Promise<void>;
}

type ReportSubView = 'table' | 'charts' | 'console';
type StatusFilter = 'all' | 'pass' | 'fail';

export const GradeAnalyzerView: React.FC<GradeAnalyzerViewProps> = ({
  workspace,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onResetCohort,
}) => {
  const { analysis, subjects, rubric, rawStudents } = workspace;
  const { students, summary, formattedReport, pythonVersion } = analysis;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [subView, setSubView] = useState<ReportSubView>('table');
  const [selectedId, setSelectedId] = useState<string | null>(
    students[0]?.id ?? null
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentInput | null>(null);
  const [resetting, setResetting] = useState(false);

  const sections = useMemo(() => {
    const set = new Set(students.map((s) => s.section));
    return Array.from(set).sort();
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (statusFilter === 'pass' && !s.passed) return false;
      if (statusFilter === 'fail' && s.passed) return false;
      if (sectionFilter !== 'all' && s.section !== sectionFilter) return false;
      if (q) {
        return (
          s.name.toLowerCase().includes(q) ||
          s.rollNumber.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [students, search, statusFilter, sectionFilter]);

  const selectedStudent: AnalyzedStudent | null = useMemo(() => {
    return (
      students.find((s) => s.id === selectedId) ?? filteredStudents[0] ?? null
    );
  }, [students, filteredStudents, selectedId]);

  const handleOpenAdd = () => {
    setEditingStudent(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (student: AnalyzedStudent) => {
    const raw = rawStudents.find((r) => r.id === student.id) ?? {
      id: student.id,
      rollNumber: student.rollNumber,
      name: student.name,
      section: student.section,
      marks: student.marks,
    };
    setEditingStudent(raw);
    setModalOpen(true);
  };

  const handleSaveModal = async (payload: {
    id?: string;
    rollNumber: string;
    name: string;
    section: string;
    marks: Record<string, number>;
  }) => {
    if (payload.id) {
      await onUpdateStudent(payload.id, payload);
    } else {
      await onAddStudent(payload);
    }
  };

  const handleDownloadCsv = () => {
    const headers = [
      'Roll Number',
      'Student Name',
      'Section',
      ...subjects,
      'Total',
      'Max Total',
      'Average %',
      'Grade',
      'Grade Point',
      'Status',
    ];
    const escapeCell = (val: string | number) => {
      const str = String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };
    const rows = students.map((s) => [
      s.rollNumber,
      s.name,
      s.section,
      ...subjects.map((sub) => s.marks[sub] ?? 0),
      s.total,
      s.maxTotal,
      s.average.toFixed(2),
      s.grade,
      s.gradePoint.toFixed(1),
      s.status,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCell).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'student_grade_report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      await onResetCohort();
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Action Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {summary.totalStudents} Students · {subjects.length} Subjects
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            Student Grade Analyzer & Performance Report
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={students.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4 text-slate-500" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={resetting}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-slate-500" />
            {resetting ? 'Resetting...' : 'Reset Sample'}
          </button>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Student
          </button>
        </div>
      </div>

      {/* Single-elevation 4-column Cohort Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Class Average</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {summary.classAverage.toFixed(2)}%
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Range {summary.lowestAverage.toFixed(1)}% – {summary.highestAverage.toFixed(1)}%
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Cohort Pass Rate</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {summary.passRate.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.passedCount} Passed · {summary.failedCount} Failed
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Top Performer</div>
          <div className="mt-1.5 font-display text-lg font-semibold text-slate-900 truncate">
            {summary.topPerformer ? summary.topPerformer.name : 'No students'}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {summary.topPerformer
              ? `${summary.topPerformer.average.toFixed(2)}% · Grade ${summary.topPerformer.grade}`
              : 'Add marks to analyze'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Passing Criterion</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {rubric.passMark}% Avg
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {rubric.requireAllSubjectsPass
              ? `Min ${rubric.subjectPassMark} per subject`
              : 'Aggregate average only'}
          </div>
        </div>
      </div>

      {/* Filter & View Switcher Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or roll no..."
              aria-label="Search students"
              className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg w-60 focus:outline-none focus:border-blue-700"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by pass status"
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
          >
            {(['all', 'pass', 'fail'] as StatusFilter[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'all'
                  ? `All (${summary.totalStudents})`
                  : st === 'pass'
                  ? `Passed (${summary.passedCount})`
                  : `Failed (${summary.failedCount})`}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by section"
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-700"
          >
            <option value="all">All Sections</option>
            {sections.map((sec) => (
              <option key={sec} value={sec}>
                Section {sec}
              </option>
            ))}
          </select>
        </div>

        <div
          role="group"
          aria-label="Report display mode"
          className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start md:self-auto"
        >
          {(
            [
              { id: 'table', label: 'Marks Table' },
              { id: 'charts', label: 'Analytics' },
              { id: 'console', label: 'Python Report' },
            ] as { id: ReportSubView; label: string }[]
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setSubView(mode.id)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                subView === mode.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Viewport */}
      {subView === 'table' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Student Cohort Table */}
          <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
            {filteredStudents.length === 0 ? (
              <div className="p-12 text-center">
                <p className="font-display text-base font-semibold text-slate-900">
                  No matching student records
                </p>
                <p className="text-sm text-slate-500 mt-1">
                  Adjust your search filters or add a new student record to compute grades.
                </p>
                <button
                  type="button"
                  onClick={handleOpenAdd}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add First Student
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4 whitespace-nowrap">Roll No</th>
                      <th className="py-3 px-4 whitespace-nowrap">Student</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Total</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Average</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Grade</th>
                      <th className="py-3 px-4 whitespace-nowrap">Status</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredStudents.map((stu) => {
                      const isSelected = selectedStudent?.id === stu.id;
                      return (
                        <tr
                          key={stu.id}
                          onClick={() => setSelectedId(stu.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {stu.rollNumber}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900 whitespace-nowrap">
                              {stu.name}
                            </div>
                            <div className="text-xs text-slate-500">
                              Section {stu.section} · Best: {stu.strongestSubject}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {stu.total}/{stu.maxTotal}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-medium tabular-nums text-slate-900 whitespace-nowrap">
                            {stu.average.toFixed(2)}%
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                            {stu.grade}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {stu.passed ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Pass
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                                <XCircle className="w-3.5 h-3.5" />
                                Fail
                              </span>
                            )}
                          </td>
                          <td
                            className="py-3 px-4 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(stu)}
                                aria-label={`Edit ${stu.name}`}
                                className="p-1.5 text-slate-500 hover:text-blue-700 rounded hover:bg-slate-100 cursor-pointer"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteStudent(stu.id)}
                                aria-label={`Delete ${stu.name}`}
                                className="p-1.5 text-slate-500 hover:text-red-700 rounded hover:bg-slate-100 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Individual Student Report Inspector */}
          <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
            {selectedStudent ? (
              <div>
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
                  <div>
                    <div className="text-xs font-mono text-slate-500">
                      {selectedStudent.rollNumber} · Section {selectedStudent.section}
                    </div>
                    <h2 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
                      {selectedStudent.name}
                    </h2>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-2xl font-bold text-slate-900">
                      {selectedStudent.grade}
                    </div>
                    <div
                      className={`text-xs font-semibold ${
                        selectedStudent.passed ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {selectedStudent.status} · {selectedStudent.performanceTier}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4 py-4 border-b border-slate-200 text-center">
                  <div>
                    <div className="text-xs text-slate-500">Total Marks</div>
                    <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 mt-0.5">
                      {selectedStudent.total}/{selectedStudent.maxTotal}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Average</div>
                    <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 mt-0.5">
                      {selectedStudent.average.toFixed(2)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Grade Point</div>
                    <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 mt-0.5">
                      {selectedStudent.gradePoint.toFixed(1)} / 10
                    </div>
                  </div>
                </div>

                <div className="pt-4 space-y-3">
                  <div className="text-xs font-semibold text-slate-700">
                    Subject Marks Breakdown
                  </div>
                  {selectedStudent.subjectDetails.map((detail) => (
                    <div key={detail.subject} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-700 truncate pr-2">
                          {detail.subject}
                        </span>
                        <span
                          className={`font-mono font-medium tabular-nums shrink-0 ${
                            detail.passed ? 'text-slate-900' : 'text-red-700'
                          }`}
                        >
                          {detail.score}/100 {!detail.passed ? '(Below min)' : ''}
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            detail.passed ? 'bg-blue-700' : 'bg-red-600'
                          }`}
                          style={{ width: `${Math.min(100, detail.score)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                  <span>Strongest: {selectedStudent.strongestSubject}</span>
                  <span>Focus: {selectedStudent.weakestSubject}</span>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenEdit(selectedStudent)}
                  className="mt-4 w-full py-2 px-4 text-sm font-medium text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                >
                  Edit {selectedStudent.name.split(' ')[0]}&apos;s Marks
                </button>
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                Select a student row to inspect subject-level academic performance.
              </p>
            )}
          </aside>
        </div>
      )}

      {subView === 'charts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Subject Averages Chart */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Subject Performance Analytics
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mean score, range, and pass counts calculated across {summary.totalStudents} students.
            </p>

            <div className="mt-6 space-y-5">
              {summary.subjectAnalytics.map((sub) => (
                <div key={sub.subject} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-800">{sub.subject}</span>
                    <span className="font-mono text-xs tabular-nums text-slate-600">
                      Avg {sub.average.toFixed(1)}% · High {sub.highest} · Low {sub.lowest} · {sub.passCount}/{sub.totalCount} Passed
                    </span>
                  </div>
                  <div className="h-3 bg-slate-100 rounded-md overflow-hidden relative">
                    <div
                      className="h-full bg-blue-700 rounded-md"
                      style={{ width: `${Math.min(100, sub.average)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Grade Distribution Chart */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Grade Distribution
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Frequency dictionary output from Python cohort analyzer.
            </p>

            <div className="mt-6 space-y-4">
              {Object.entries(summary.gradeDistribution).map(([grade, count]) => {
                const pct =
                  summary.totalStudents > 0
                    ? Math.round((count / summary.totalStudents) * 100)
                    : 0;
                const isFail = grade === 'F';
                return (
                  <div key={grade} className="grid grid-cols-12 items-center gap-3">
                    <div className="col-span-2 font-mono text-sm font-semibold text-slate-900">
                      {grade}
                    </div>
                    <div className="col-span-7 h-3 bg-slate-100 rounded-md overflow-hidden">
                      <div
                        className={`h-full rounded-md ${
                          isFail ? 'bg-red-600' : 'bg-emerald-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="col-span-3 text-right font-mono text-xs tabular-nums text-slate-600">
                      {count} ({pct}%)
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {subView === 'console' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
            <span className="text-xs font-mono text-slate-300">
              python3 python/grade_analyzer.py · stdout
            </span>
            <span className="text-xs font-mono text-slate-400">
              Cohort Report
            </span>
          </div>
          <pre className="p-5 font-mono text-xs sm:text-sm leading-relaxed text-slate-100 overflow-x-auto whitespace-pre">
            {formattedReport}
          </pre>
        </div>
      )}

      <StudentFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveModal}
        subjects={subjects}
        rubric={rubric}
        editingStudent={editingStudent}
      />
    </div>
  );
};
