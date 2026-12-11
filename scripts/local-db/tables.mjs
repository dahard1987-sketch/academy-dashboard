// 스냅샷 대상 표 (FK 순서). elt_*·bookr_books 등 대시보드가 쓰지 않는 외부 동기화 표는 제외.
export const TABLES = [
  "rooms", "teachers", "classes", "students", "courses", "profiles", "parent_links", "enrollments",
  "timetable_slots", "class_exam_periods", "calendar_events", "lesson_items", "homework_records",
  "onehour_checks", "attendance", "reading_logs", "word_tests", "word_test_results", "assessments",
  "assessment_results", "credit_reasons", "credit_events", "counseling_notes", "class_homework_rules",
  "class_homework_checks", "student_homework", "bookr_students", "bookr_reads", "bookr_sync_runs",
];
