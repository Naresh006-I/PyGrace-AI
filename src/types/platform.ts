export interface GradeBand {
  grade: string;
  minScore: number;
  gradePoint: number;
  label: string;
}

export interface GradingRubric {
  passMark: number;
  subjectPassMark: number;
  requireAllSubjectsPass: boolean;
  bands: GradeBand[];
}

export interface StudentInput {
  id: string;
  rollNumber: string;
  name: string;
  section: string;
  marks: Record<string, number>;
}

export interface SubjectDetail {
  subject: string;
  score: number;
  passed: boolean;
}

export interface AnalyzedStudent extends StudentInput {
  total: number;
  maxTotal: number;
  average: number;
  grade: string;
  gradePoint: number;
  performanceTier: string;
  passed: boolean;
  status: 'Pass' | 'Fail';
  strongestSubject: string;
  weakestSubject: string;
  subjectDetails: SubjectDetail[];
}

export interface SubjectAnalytic {
  subject: string;
  average: number;
  highest: number;
  lowest: number;
  passCount: number;
  totalCount: number;
}

export interface CohortSummary {
  totalStudents: number;
  passedCount: number;
  failedCount: number;
  passRate: number;
  classAverage: number;
  highestAverage: number;
  lowestAverage: number;
  topPerformer: {
    name: string;
    rollNumber: string;
    average: number;
    grade: string;
  } | null;
  gradeDistribution: Record<string, number>;
  subjectAnalytics: SubjectAnalytic[];
}

export interface AnalysisResult {
  students: AnalyzedStudent[];
  summary: CohortSummary;
  formattedReport: string;
  pythonVersion: string;
}

export interface WorkspaceState {
  subjects: string[];
  rubric: GradingRubric;
  rawStudents: StudentInput[];
  analysis: AnalysisResult;
  pythonCode: string;
}

export interface SandboxConceptFlags {
  variables: boolean;
  dataTypes: boolean;
  conditionals: boolean;
  loops: boolean;
  functions: boolean;
  lists: boolean;
  dictionaries: boolean;
}

export interface SandboxCheckResult {
  label: string;
  passed: boolean;
}

export interface PythonExecutionResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  durationMs: number;
  concepts: SandboxConceptFlags;
  checks: SandboxCheckResult[];
  pythonVersion?: string;
}
