import fs from 'fs';
import path from 'path';
import type {
  GradingRubric,
  StudentInput,
} from '../src/types/platform.ts';

export interface PersistedStore {
  subjects: string[];
  rubric: GradingRubric;
  students: StudentInput[];
  pythonCode: string;
}

export const DEFAULT_SUBJECTS: string[] = [
  'Mathematics',
  'Python Programming',
  'Data Structures',
  'Applied Physics',
  'Technical Communication',
];

export const DEFAULT_RUBRIC: GradingRubric = {
  passMark: 40,
  subjectPassMark: 35,
  requireAllSubjectsPass: true,
  bands: [
    { grade: 'A+', minScore: 90, gradePoint: 10.0, label: 'Distinction' },
    { grade: 'A', minScore: 80, gradePoint: 9.0, label: 'First Class' },
    { grade: 'B', minScore: 70, gradePoint: 8.0, label: 'Merit' },
    { grade: 'C', minScore: 60, gradePoint: 7.0, label: 'Second Class' },
    { grade: 'D', minScore: 40, gradePoint: 5.5, label: 'Pass' },
    { grade: 'F', minScore: 0, gradePoint: 0.0, label: 'Needs Support' },
  ],
};

export const DEFAULT_STUDENTS: StudentInput[] = [
  {
    id: 'stu-101',
    rollNumber: 'CS2401',
    name: 'Aarav Subramanian',
    section: 'A',
    marks: {
      Mathematics: 94,
      'Python Programming': 97,
      'Data Structures': 91,
      'Applied Physics': 88,
      'Technical Communication': 86,
    },
  },
  {
    id: 'stu-102',
    rollNumber: 'CS2402',
    name: 'Diya Narayanan',
    section: 'A',
    marks: {
      Mathematics: 85,
      'Python Programming': 92,
      'Data Structures': 84,
      'Applied Physics': 79,
      'Technical Communication': 88,
    },
  },
  {
    id: 'stu-103',
    rollNumber: 'CS2403',
    name: 'Rohan Deshmukh',
    section: 'A',
    marks: {
      Mathematics: 72,
      'Python Programming': 78,
      'Data Structures': 69,
      'Applied Physics': 74,
      'Technical Communication': 76,
    },
  },
  {
    id: 'stu-104',
    rollNumber: 'CS2404',
    name: 'Meera Krishnan',
    section: 'B',
    marks: {
      Mathematics: 64,
      'Python Programming': 71,
      'Data Structures': 62,
      'Applied Physics': 58,
      'Technical Communication': 67,
    },
  },
  {
    id: 'stu-105',
    rollNumber: 'CS2405',
    name: 'Vikramaditya Rao',
    section: 'B',
    marks: {
      Mathematics: 48,
      'Python Programming': 56,
      'Data Structures': 32,
      'Applied Physics': 51,
      'Technical Communication': 60,
    },
  },
  {
    id: 'stu-106',
    rollNumber: 'CS2406',
    name: 'Ananya Chatterjee',
    section: 'A',
    marks: {
      Mathematics: 91,
      'Python Programming': 89,
      'Data Structures': 93,
      'Applied Physics': 84,
      'Technical Communication': 90,
    },
  },
  {
    id: 'stu-107',
    rollNumber: 'CS2407',
    name: 'Kabir Malhotra',
    section: 'B',
    marks: {
      Mathematics: 34,
      'Python Programming': 38,
      'Data Structures': 29,
      'Applied Physics': 41,
      'Technical Communication': 44,
    },
  },
  {
    id: 'stu-108',
    rollNumber: 'CS2408',
    name: 'Niharika Joshi',
    section: 'A',
    marks: {
      Mathematics: 79,
      'Python Programming': 84,
      'Data Structures': 81,
      'Applied Physics': 75,
      'Technical Communication': 82,
    },
  },
];

export const DEFAULT_PYTHON_CODE = `"""
Student Grade Analyzer Using Python
Covers: Variables, Data Types, Conditionals, Loops, Functions, Lists & Dictionaries
"""

# 1. Variables & Data Types (float, int, str, bool)
PASS_THRESHOLD = 40.0
SUBJECT_PASS_MINIMUM = 35.0
COURSE_TITLE = "PyGrace AI Academic Cohort"
REQUIRE_ALL_SUBJECTS = True

# Fallback sample dataset when running standalone in VS Code or Google Colab
SAMPLE_STUDENTS = [
    {
        "rollNumber": "CS2401",
        "name": "Aarav Subramanian",
        "marks": {
            "Mathematics": 94,
            "Python Programming": 97,
            "Data Structures": 91,
            "Applied Physics": 88,
            "Technical Communication": 86,
        },
    },
    {
        "rollNumber": "CS2402",
        "name": "Diya Narayanan",
        "marks": {
            "Mathematics": 85,
            "Python Programming": 92,
            "Data Structures": 84,
            "Applied Physics": 79,
            "Technical Communication": 88,
        },
    },
    {
        "rollNumber": "CS2405",
        "name": "Vikramaditya Rao",
        "marks": {
            "Mathematics": 48,
            "Python Programming": 56,
            "Data Structures": 32,
            "Applied Physics": 51,
            "Technical Communication": 60,
        },
    },
]

# Use live cohort records injected by PyGrace AI when available
cohort = globals().get("student_records", SAMPLE_STUDENTS)


# 2. Functions & Conditionals
def calculate_grade(average_score):
    if average_score >= 90:
        return "A+"
    elif average_score >= 80:
        return "A"
    elif average_score >= 70:
        return "B"
    elif average_score >= 60:
        return "C"
    elif average_score >= 40:
        return "D"
    else:
        return "F"


def analyze_student(record):
    # Extract marks dictionary and accumulate into a list via loop
    marks_dict = record["marks"]
    scores_list = []
    all_subjects_cleared = True

    for subject, score in marks_dict.items():
        numeric_score = float(score)
        scores_list.append(numeric_score)
        if numeric_score < SUBJECT_PASS_MINIMUM:
            all_subjects_cleared = False

    total_marks = sum(scores_list)
    subject_count = len(scores_list)
    average_marks = round(total_marks / subject_count, 2) if subject_count > 0 else 0.0
    grade = calculate_grade(average_marks)

    if REQUIRE_ALL_SUBJECTS:
        passed = average_marks >= PASS_THRESHOLD and all_subjects_cleared and grade != "F"
    else:
        passed = average_marks >= PASS_THRESHOLD and grade != "F"

    return {
        "rollNumber": record["rollNumber"],
        "name": record["name"],
        "total": round(total_marks, 1),
        "maxTotal": subject_count * 100,
        "average": average_marks,
        "grade": grade,
        "status": "Pass" if passed else "Fail",
    }


def generate_report(records):
    analyzed_list = []
    grade_distribution = {}

    for student in records:
        summary = analyze_student(student)
        analyzed_list.append(summary)
        g = summary["grade"]
        grade_distribution[g] = grade_distribution.get(g, 0) + 1

    print(f"=== {COURSE_TITLE} ===")
    print(f"{'Roll No':<10} {'Student Name':<22} {'Total':>9} {'Average':>9} {'Grade':>7} {'Status':>7}")
    print("-" * 68)

    passed_students = 0
    for item in analyzed_list:
        if item["status"] == "Pass":
            passed_students += 1
        total_display = f"{item['total']:.0f}/{item['maxTotal']}"
        print(
            f"{item['rollNumber']:<10} {item['name'][:21]:<22} {total_display:>9} "
            f"{item['average']:>8.2f}% {item['grade']:>7} {item['status']:>7}"
        )

    total_count = len(analyzed_list)
    pass_rate = round((passed_students / total_count) * 100, 1) if total_count > 0 else 0.0
    print("-" * 68)
    print(f"Cohort Summary: {passed_students}/{total_count} Passed ({pass_rate}% Pass Rate)")
    print(f"Grade Distribution: {grade_distribution}")


if __name__ == "__main__":
    generate_report(cohort)
`;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'workspace.json');

export function createDefaultStore(): PersistedStore {
  return {
    subjects: [...DEFAULT_SUBJECTS],
    rubric: structuredClone(DEFAULT_RUBRIC),
    students: structuredClone(DEFAULT_STUDENTS),
    pythonCode: DEFAULT_PYTHON_CODE,
  };
}

export function loadStore(): PersistedStore {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const initial = createDefaultStore();
      saveStore(initial);
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedStore>;
    return {
      subjects:
        Array.isArray(parsed.subjects) && parsed.subjects.length > 0
          ? parsed.subjects
          : [...DEFAULT_SUBJECTS],
      rubric: parsed.rubric ?? structuredClone(DEFAULT_RUBRIC),
      students: Array.isArray(parsed.students)
        ? parsed.students
        : structuredClone(DEFAULT_STUDENTS),
      pythonCode:
        typeof parsed.pythonCode === 'string' && parsed.pythonCode.trim().length > 0
          ? parsed.pythonCode
          : DEFAULT_PYTHON_CODE,
    };
  } catch {
    const fallback = createDefaultStore();
    saveStore(fallback);
    return fallback;
  }
}

export function saveStore(store: PersistedStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}
