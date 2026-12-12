"""
PyGrace AI — Student Grade Analyzer Engine
Demonstrates variables, data types, conditionals, loops, functions, lists, and dictionaries.
"""

import json
import sys
from typing import Any, Dict, List, Tuple


def determine_grade(average: float, bands: List[Dict[str, Any]]) -> Tuple[str, float, str]:
    """Determine letter grade, grade point, and tier using conditional rubric matching."""
    sorted_bands = sorted(bands, key=lambda b: float(b["minScore"]), reverse=True)
    for band in sorted_bands:
        if average >= float(band["minScore"]):
            return str(band["grade"]), float(band["gradePoint"]), str(band["label"])
    return "F", 0.0, "Needs Support"


def calculate_student_metrics(
    student: Dict[str, Any],
    subjects: List[str],
    rubric: Dict[str, Any],
) -> Dict[str, Any]:
    """Analyze a single student's marks dictionary using loops and conditionals."""
    marks_dict: Dict[str, float] = student.get("marks", {})
    marks_list: List[float] = []
    subject_details: List[Dict[str, Any]] = []

    pass_mark = float(rubric.get("passMark", 40))
    subject_pass_mark = float(rubric.get("subjectPassMark", 35))
    require_all_subjects = bool(rubric.get("requireAllSubjectsPass", True))

    all_subjects_passed = True
    highest_subject = ""
    highest_mark = -1.0
    lowest_subject = ""
    lowest_mark = 101.0

    for subject in subjects:
        score = float(marks_dict.get(subject, 0.0))
        score = max(0.0, min(100.0, score))
        marks_list.append(score)

        subj_passed = score >= subject_pass_mark
        if not subj_passed:
            all_subjects_passed = False

        if score > highest_mark:
            highest_mark = score
            highest_subject = subject
        if score < lowest_mark:
            lowest_mark = score
            lowest_subject = subject

        subject_details.append({
            "subject": subject,
            "score": round(score, 2),
            "passed": subj_passed,
        })

    total_marks = round(sum(marks_list), 2)
    max_total = len(subjects) * 100
    average_marks = round(total_marks / len(subjects), 2) if subjects else 0.0

    grade, grade_point, performance_tier = determine_grade(
        average_marks, rubric.get("bands", [])
    )

    if require_all_subjects:
        passed = average_marks >= pass_mark and all_subjects_passed and grade != "F"
    else:
        passed = average_marks >= pass_mark and grade != "F"

    status = "Pass" if passed else "Fail"

    return {
        "id": student.get("id", ""),
        "rollNumber": student.get("rollNumber", ""),
        "name": student.get("name", ""),
        "section": student.get("section", "A"),
        "marks": {s: round(float(marks_dict.get(s, 0.0)), 2) for s in subjects},
        "total": total_marks,
        "maxTotal": max_total,
        "average": average_marks,
        "grade": grade,
        "gradePoint": grade_point,
        "performanceTier": performance_tier,
        "passed": passed,
        "status": status,
        "strongestSubject": highest_subject,
        "weakestSubject": lowest_subject,
        "subjectDetails": subject_details,
    }


def analyze_cohort(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Analyze the entire student cohort and build summary statistics and text report."""
    students: List[Dict[str, Any]] = payload.get("students", [])
    subjects: List[str] = payload.get("subjects", [])
    rubric: Dict[str, Any] = payload.get("rubric", {})

    analyzed_students: List[Dict[str, Any]] = []
    for student in students:
        analyzed_students.append(calculate_student_metrics(student, subjects, rubric))

    total_students = len(analyzed_students)
    passed_count = sum(1 for s in analyzed_students if s["passed"])
    failed_count = total_students - passed_count
    pass_rate = round((passed_count / total_students) * 100, 1) if total_students > 0 else 0.0

    averages = [s["average"] for s in analyzed_students]
    class_average = round(sum(averages) / total_students, 2) if total_students > 0 else 0.0
    highest_average = max(averages) if averages else 0.0
    lowest_average = min(averages) if averages else 0.0

    top_performer = None
    if analyzed_students:
        top = max(analyzed_students, key=lambda s: (s["average"], s["total"]))
        top_performer = {
            "name": top["name"],
            "rollNumber": top["rollNumber"],
            "average": top["average"],
            "grade": top["grade"],
        }

    # Grade distribution dictionary
    grade_distribution: Dict[str, int] = {}
    for band in rubric.get("bands", []):
        grade_distribution[str(band["grade"])] = 0
    if "F" not in grade_distribution:
        grade_distribution["F"] = 0

    for s in analyzed_students:
        g = s["grade"]
        grade_distribution[g] = grade_distribution.get(g, 0) + 1

    # Subject-wise analytics list of dictionaries
    subject_pass_mark = float(rubric.get("subjectPassMark", 35))
    subject_analytics: List[Dict[str, Any]] = []
    for subject in subjects:
        scores = [float(s["marks"].get(subject, 0.0)) for s in analyzed_students]
        if scores:
            subj_avg = round(sum(scores) / len(scores), 2)
            subj_high = round(max(scores), 2)
            subj_low = round(min(scores), 2)
            subj_pass = sum(1 for sc in scores if sc >= subject_pass_mark)
        else:
            subj_avg = 0.0
            subj_high = 0.0
            subj_low = 0.0
            subj_pass = 0
        subject_analytics.append({
            "subject": subject,
            "average": subj_avg,
            "highest": subj_high,
            "lowest": subj_low,
            "passCount": subj_pass,
            "totalCount": total_students,
        })

    # Generate plain-text Python academic performance report
    report_lines: List[str] = [
        "====================================================================",
        "           ACADEMIC PERFORMANCE REPORT (PYTHON ANALYZER)            ",
        "====================================================================",
        f"Total Students : {total_students}",
        f"Class Average  : {class_average:.2f}%",
        f"Pass / Fail    : {passed_count} Passed / {failed_count} Failed ({pass_rate:.1f}% Pass Rate)",
        f"Top Performer  : {top_performer['name']} ({top_performer['average']:.2f}%, Grade {top_performer['grade']})" if top_performer else "Top Performer  : N/A",
        "--------------------------------------------------------------------",
        f"{'Roll No':<10} {'Student Name':<22} {'Total':>8} {'Avg %':>7} {'Grade':>6} {'Status':>7}",
        "--------------------------------------------------------------------",
    ]

    for s in sorted(analyzed_students, key=lambda x: x["average"], reverse=True):
        total_str = f"{s['total']:.0f}/{s['maxTotal']}"
        report_lines.append(
            f"{s['rollNumber']:<10} {s['name'][:21]:<22} {total_str:>8} {s['average']:>6.2f}% {s['grade']:>6} {s['status']:>7}"
        )

    report_lines.extend([
        "--------------------------------------------------------------------",
        "Subject Averages:",
    ])
    for sub in subject_analytics:
        report_lines.append(
            f"  - {sub['subject']:<20}: Avg {sub['average']:>6.2f} | High {sub['highest']:>5.1f} | Low {sub['lowest']:>5.1f}"
        )
    report_lines.append("====================================================================")

    return {
        "students": analyzed_students,
        "summary": {
            "totalStudents": total_students,
            "passedCount": passed_count,
            "failedCount": failed_count,
            "passRate": pass_rate,
            "classAverage": class_average,
            "highestAverage": highest_average,
            "lowestAverage": lowest_average,
            "topPerformer": top_performer,
            "gradeDistribution": grade_distribution,
            "subjectAnalytics": subject_analytics,
        },
        "formattedReport": "\n".join(report_lines),
        "pythonVersion": f"{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}",
    }


def main() -> None:
    raw = sys.stdin.read()
    if not raw.strip():
        print(json.dumps({"error": "Empty input payload"}))
        sys.exit(1)
    payload = json.loads(raw)
    result = analyze_cohort(payload)
    print(json.dumps(result))


if __name__ == "__main__":
    main()
