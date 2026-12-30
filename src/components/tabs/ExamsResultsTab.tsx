import { useEffect, useMemo, useState } from 'react';
import {
  Edit3,
  FileSpreadsheet,
  FileText,
  Grid3X3,
  IdCard,
  Layers,
  Pencil,
  Plus,
  Printer,
  Save,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  deleteExam,
  deleteStudentResult,
  ensureAllClassesTermExams,
  saveExam,
  saveStudentResult,
  saveStudentResultsBatch,
  syncPrimaryClassSubjects,
  toggleExamPublish,
} from '../../services/madrasaService';
import type {
  AttendanceRecord,
  Exam,
  ExamSubject,
  ExamTermPreset,
  SchoolClass,
  SeatPlanLayoutMode,
  Student,
  StudentResult,
} from '../../types/madrasa';
import {
  buildCombinedSheet,
  buildFinalMarksheetSheet,
  buildMeritList,
  calculateResult,
  defaultSubjectsForClassName,
  formatDateBn,
  isFourthSubject,
  isPrimaryPresetClassName,
  isStandaloneClassName,
  termSpecsForClassName,
  toBnNumber,
} from '../../utils/resultCalc';
import type { PrintModalState } from '../PrintDocuments';

interface Props {
  schoolId: string;
  classes: SchoolClass[];
  selectedClassId: string;
  students: Student[];
  exams: Exam[];
  results: StudentResult[];
  attendance: AttendanceRecord[];
  isAdmin: boolean;
  onPrint: (modal: PrintModalState) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}

const TERM_PRESETS: ExamTermPreset[] = [
  'টিউটোরিয়াল ১',
  'অর্ধ-বার্ষিক',
  'টিউটোরিয়াল ২',
  'বার্ষিক',
  'প্রাক নির্বাচনী',
  'নির্বাচনী',
  'অন্যান্য',
];

const TERM_SORT_ORDER: Record<string, number> = {
  'টিউটোরিয়াল ১': 1,
  'অর্ধ-বার্ষিক': 2,
  'প্রাক নির্বাচনী': 2,
  'টিউটোরিয়াল ২': 3,
  'বার্ষিক': 4,
  'নির্বাচনী': 4,
};

function sortExamsByTerm(list: Exam[]): Exam[] {
  return [...list].sort((a, b) => {
    const ka = TERM_SORT_ORDER[(a.term || a.name).trim()] ?? 99;
    const kb = TERM_SORT_ORDER[(b.term || b.name).trim()] ?? 99;
    if (ka !== kb) return ka - kb;
    return a.name.localeCompare(b.name, 'bn');
  });
}

function isTutorialTerm(term?: string): boolean {
  return term === 'টিউটোরিয়াল ১' || term === 'টিউটোরিয়াল ২';
}

export function ExamsResultsTab({
  schoolId,
  classes,
  selectedClassId,
  students,
  exams,
  results,
  attendance,
  isAdmin,
  onPrint,
  onFeedback,
}: Props) {
  const [viewMode, setViewMode] = useState<'combined' | 'single'>('combined');
  const [singleLayout, setSingleLayout] = useState<'sheet' | 'bulk' | 'list'>('sheet');
  const [bulkDraft, setBulkDraft] = useState<Record<string, Record<string, string>>>({});
  const [bulkSubjectFilter, setBulkSubjectFilter] = useState<string>('ALL');
  const [showCreateExam, setShowCreateExam] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [confirmDeleteExamId, setConfirmDeleteExamId] = useState<string | null>(null);
  const [confirmDeleteResultId, setConfirmDeleteResultId] = useState<string | null>(null);
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [marksStudent, setMarksStudent] = useState<Student | null>(null);
  const [marksTargetExam, setMarksTargetExam] = useState<Exam | null>(null);
  const [marksDraft, setMarksDraft] = useState<Record<string, string>>({});
  const [showSeatPlanDialog, setShowSeatPlanDialog] = useState(false);
  const [seatMode, setSeatMode] = useState<SeatPlanLayoutMode>('CARDS_9_PER_PAGE');
  const [roomPrefix, setRoomPrefix] = useState('কক্ষ');
  const [perRoom, setPerRoom] = useState('20');
  const [busy, setBusy] = useState(false);

  // Create exam state
  const [examTerm, setExamTerm] = useState<ExamTermPreset>('টিউটোরিয়াল ১');
  const [examName, setExamName] = useState('টিউটোরিয়াল ১');
  const [examClassId, setExamClassId] = useState(
    selectedClassId === 'ALL' ? classes[0]?.id || '' : selectedClassId
  );
  const [examDate, setExamDate] = useState('');
  const [academicYear, setAcademicYear] = useState(String(new Date().getFullYear()));
  const [subjects, setSubjects] = useState<ExamSubject[]>(
    defaultSubjectsForClassName(classes[0]?.name || '', 20)
  );

  // Combined / Final view state (also shared class selector when global filter is ALL)
  const [combinedClassId, setCombinedClassId] = useState(
    selectedClassId === 'ALL' ? classes[0]?.id || '' : selectedClassId
  );
  const [combinedCycle, setCombinedCycle] = useState<'final' | 'half_yearly' | 'annual'>('final');
  const [selectedTutorialId, setSelectedTutorialId] = useState<string>('');
  const [selectedMainId, setSelectedMainId] = useState<string>('');
  const [attendanceOverrides, setAttendanceOverrides] = useState<Record<string, number>>({});

  useEffect(() => {
    if (selectedClassId !== 'ALL') {
      setCombinedClassId(selectedClassId);
    } else if (!combinedClassId && classes[0]?.id) {
      setCombinedClassId(classes[0].id);
    }
  }, [selectedClassId, classes, combinedClassId]);

  const effectiveCombinedClassId =
    selectedClassId !== 'ALL' ? selectedClassId : combinedClassId || classes[0]?.id || '';

  const visibleExams = useMemo(() => {
    const filtered = exams.filter((e) =>
      effectiveCombinedClassId ? e.classId === effectiveCombinedClassId : true
    );
    return sortExamsByTerm(filtered);
  }, [exams, effectiveCombinedClassId]);

  const activeExam = useMemo(() => {
    const found = visibleExams.find((e) => e.id === selectedExamId);
    return found || visibleExams[0] || null;
  }, [visibleExams, selectedExamId]);

  const activeStudents = useMemo(() => {
    if (!activeExam) return [];
    return students
      .filter((s) => s.classId === activeExam.classId && s.status === 'ACTIVE')
      .sort((a, b) => String(a.roll).localeCompare(String(b.roll), undefined, { numeric: true }));
  }, [students, activeExam]);

  const examResults = useMemo(
    () => (activeExam ? results.filter((r) => r.examId === activeExam.id) : []),
    [results, activeExam]
  );

  const meritList = useMemo(() => buildMeritList(examResults), [examResults]);

  const initBulkDraftForExam = (exam: Exam | null, stList: Student[], resList: StudentResult[]) => {
    if (!exam) {
      setBulkDraft({});
      return;
    }
    const next: Record<string, Record<string, string>> = {};
    for (const st of stList) {
      const prev = resList.find((r) => r.examId === exam.id && r.studentId === st.id);
      const row: Record<string, string> = {};
      for (const s of exam.subjects) {
        row[s.name] = prev?.marks?.[s.name] !== undefined ? String(prev.marks[s.name]) : '';
      }
      next[st.id] = row;
    }
    setBulkDraft(next);
    setBulkSubjectFilter('ALL');
  };

  useEffect(() => {
    initBulkDraftForExam(activeExam, activeStudents, results);
    // Reset draft when active exam or student list changes; avoid clobbering mid-edit on unrelated snapshots
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeExam?.id, activeStudents.length]);

  // Class exams for Combined / Final Results
  const combinedClassExams = useMemo(
    () => sortExamsByTerm(exams.filter((e) => e.classId === effectiveCombinedClassId)),
    [exams, effectiveCombinedClassId]
  );

  const tut1Exam = useMemo(
    () =>
      combinedClassExams.find((e) => e.term === 'টিউটোরিয়াল ১') ||
      combinedClassExams.find((e) => e.name.includes('টিউটোরিয়াল ১')) ||
      null,
    [combinedClassExams]
  );
  const halfExam = useMemo(
    () =>
      combinedClassExams.find((e) => e.term === 'অর্ধ-বার্ষিক') ||
      combinedClassExams.find((e) => e.name.includes('অর্ধ')) ||
      null,
    [combinedClassExams]
  );
  const tut2Exam = useMemo(
    () =>
      combinedClassExams.find((e) => e.term === 'টিউটোরিয়াল ২') ||
      combinedClassExams.find((e) => e.name.includes('টিউটোরিয়াল ২')) ||
      null,
    [combinedClassExams]
  );
  const annualExam = useMemo(
    () =>
      combinedClassExams.find((e) => e.term === 'বার্ষিক' && !e.name.includes('অর্ধ')) ||
      combinedClassExams.find((e) => e.name.includes('বার্ষিক') && !e.name.includes('অর্ধ')) ||
      null,
    [combinedClassExams]
  );

  const missingAnyTermCount = useMemo(() => {
    const year = String(new Date().getFullYear());
    const existingKeys = new Set(
      exams.filter((e) => e.academicYear === year).map((e) => `${e.classId}::${(e.term || e.name).trim()}`)
    );
    let missing = 0;
    for (const c of classes) {
      for (const spec of termSpecsForClassName(c.name)) {
        if (!existingKeys.has(`${c.id}::${spec.term}`)) missing += 1;
      }
    }
    return missing;
  }, [classes, exams]);

  const outdatedPresetExamsCount = useMemo(() => {
    const classMap = new Map(classes.map((c) => [c.id, c]));
    let count = 0;
    for (const exam of exams) {
      const cls = classMap.get(exam.classId);
      if (!cls || !isPrimaryPresetClassName(cls.name) || exam.term === 'অন্যান্য') continue;
      const isTut =
        exam.term === 'টিউটোরিয়াল ১' ||
        exam.term === 'টিউটোরিয়াল ২' ||
        (exam.subjects.length > 0 && exam.subjects.every((s) => s.fullMarks === 20));
      const expected = defaultSubjectsForClassName(cls.name, isTut ? 20 : 100);
      const curSig = exam.subjects
        .map((s) => `${s.name.trim()}:${s.fullMarks}:${s.isOptional ? 1 : 0}`)
        .join('|');
      const expSig = expected
        .map((s) => `${s.name}:${s.fullMarks}:${s.isOptional ? 1 : 0}`)
        .join('|');
      if (curSig !== expSig) count += 1;
    }
    return count;
  }, [classes, exams]);

  const resolvedTutorialExam = useMemo(() => {
    const manual = combinedClassExams.find((e) => e.id === selectedTutorialId);
    if (manual) return manual;
    return combinedCycle === 'annual' ? tut2Exam : tut1Exam;
  }, [combinedClassExams, selectedTutorialId, combinedCycle, tut1Exam, tut2Exam]);

  const resolvedMainExam = useMemo(() => {
    const manual = combinedClassExams.find((e) => e.id === selectedMainId);
    if (manual) return manual;
    return combinedCycle === 'annual' ? annualExam : halfExam;
  }, [combinedClassExams, selectedMainId, combinedCycle, halfExam, annualExam]);

  const combinedClassName =
    classes.find((c) => c.id === effectiveCombinedClassId)?.name || 'শ্রেণি';
  const isStandaloneClass = isStandaloneClassName(combinedClassName);
  const effectiveViewMode = isStandaloneClass ? 'single' : viewMode;
  const missingCurrentClassTermsCount = useMemo(() => {
    const year = String(new Date().getFullYear());
    const existing = new Set(
      combinedClassExams
        .filter((e) => e.academicYear === year)
        .map((e) => (e.term || e.name).trim())
    );
    return termSpecsForClassName(combinedClassName).filter((s) => !existing.has(s.term)).length;
  }, [combinedClassExams, combinedClassName]);

  const combinedSheet = useMemo(() => {
    if (!effectiveCombinedClassId || combinedCycle === 'final') return null;
    return buildCombinedSheet({
      cycleLabel:
        combinedCycle === 'half_yearly'
          ? 'অর্ধ-বার্ষিক সমন্বিত মূল্যায়ন'
          : 'বার্ষিক সমন্বিত মূল্যায়ন',
      className: combinedClassName,
      classId: effectiveCombinedClassId,
      students,
      tutorialExam: resolvedTutorialExam,
      mainExam: resolvedMainExam,
      results,
      attendance,
      manualAttendanceOverrides: attendanceOverrides,
    });
  }, [
    effectiveCombinedClassId,
    combinedCycle,
    combinedClassName,
    students,
    resolvedTutorialExam,
    resolvedMainExam,
    results,
    attendance,
    attendanceOverrides,
  ]);

  const finalSheet = useMemo(() => {
    if (!effectiveCombinedClassId || combinedCycle !== 'final') return null;
    return buildFinalMarksheetSheet({
      className: combinedClassName,
      classId: effectiveCombinedClassId,
      students,
      tut1Exam,
      halfExam,
      tut2Exam,
      annualExam,
      results,
      attendance,
      manualAttendanceOverrides: attendanceOverrides,
    });
  }, [
    effectiveCombinedClassId,
    combinedCycle,
    combinedClassName,
    students,
    tut1Exam,
    halfExam,
    tut2Exam,
    annualExam,
    results,
    attendance,
    attendanceOverrides,
  ]);

  const classActiveStudents = useMemo(
    () =>
      students
        .filter((s) => s.classId === effectiveCombinedClassId && s.status === 'ACTIVE')
        .sort((a, b) => String(a.roll).localeCompare(String(b.roll), undefined, { numeric: true })),
    [students, effectiveCombinedClassId]
  );

  const openCreateModal = () => {
    setEditingExam(null);
    const targetClsId = effectiveCombinedClassId || classes[0]?.id || '';
    const targetClsName = classes.find((c) => c.id === targetClsId)?.name || '';
    setExamClassId(targetClsId);
    setExamTerm('টিউটোরিয়াল ১');
    setExamName('টিউটোরিয়াল ১');
    setExamDate('');
    setAcademicYear(String(new Date().getFullYear()));
    setSubjects(defaultSubjectsForClassName(targetClsName, 20));
    setShowCreateExam(true);
  };

  const openEditExamModal = (exam: Exam) => {
    setEditingExam(exam);
    setExamClassId(exam.classId);
    const matchedTerm = TERM_PRESETS.includes((exam.term || '') as ExamTermPreset)
      ? (exam.term as ExamTermPreset)
      : 'অন্যান্য';
    setExamTerm(matchedTerm);
    setExamName(exam.name);
    setExamDate(exam.examDate || '');
    setAcademicYear(exam.academicYear || String(new Date().getFullYear()));
    setSubjects(exam.subjects.map((s) => ({ ...s })));
    setShowCreateExam(true);
  };

  const applyTermPreset = (term: ExamTermPreset, targetClsId = examClassId) => {
    const clsName = classes.find((c) => c.id === targetClsId)?.name || '';
    setExamTerm(term);
    if (term !== 'অন্যান্য') {
      setExamName(term);
    } else if (TERM_PRESETS.includes(examName as ExamTermPreset)) {
      setExamName('');
    }
    if (!editingExam) {
      const full = isTutorialTerm(term) ? 20 : 100;
      setSubjects(defaultSubjectsForClassName(clsName, full));
    }
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetCls = examClassId || classes[0]?.id;
    if (!targetCls || !examName.trim()) {
      onFeedback('পরীক্ষার নাম ও শ্রেণি দিন।', true);
      return;
    }
    const validSubjs = subjects.filter((s) => s.name.trim().length > 0);
    if (validSubjs.length === 0) {
      onFeedback('কমপক্ষে ১টি বিষয় যোগ করুন।', true);
      return;
    }
    setBusy(true);
    try {
      const id = await saveExam(schoolId, {
        id: editingExam?.id,
        classId: targetCls,
        name: examName.trim(),
        term: examTerm,
        academicYear: academicYear.trim(),
        examDate: examDate.trim(),
        subjects: validSubjs,
        published: editingExam?.published ?? false,
      });
      setSelectedExamId(id);
      setEditingExam(null);
      setShowCreateExam(false);
      onFeedback(editingExam ? 'পরীক্ষার তথ্য হালনাগাদ হয়েছে!' : 'নতুন পরীক্ষা তৈরি হয়েছে!');
    } catch {
      onFeedback(editingExam ? 'পরীক্ষা আপডেট করা যায়নি।' : 'পরীক্ষা তৈরি করা যায়নি।', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteResult = async (resultId: string, studentName: string) => {
    setBusy(true);
    try {
      await deleteStudentResult(schoolId, resultId);
      setConfirmDeleteResultId(null);
      if (marksStudent) {
        setMarksStudent(null);
        setMarksTargetExam(null);
      }
      onFeedback(`${studentName}-এর সংরক্ষিত নম্বর মুছে ফেলা হয়েছে।`);
    } catch {
      onFeedback('নম্বর মুছে ফেলার অনুমতি নেই।', true);
    } finally {
      setBusy(false);
    }
  };

  const handleSetupAllClassesExams = async () => {
    if (classes.length === 0) {
      onFeedback('প্রথমে শ্রেণি যুক্ত করুন।', true);
      return;
    }
    setBusy(true);
    try {
      const count = await ensureAllClassesTermExams(
        schoolId,
        classes,
        exams,
        String(new Date().getFullYear())
      );
      if (count > 0) {
        onFeedback(`সব শ্রেণির ${toBnNumber(count)}টি পরীক্ষা তৈরি হয়েছে!`);
      } else {
        onFeedback('সব শ্রেণির পরীক্ষা ইতোমধ্যে তৈরি আছে।');
      }
    } catch {
      onFeedback('পরীক্ষা তৈরি করা যায়নি।', true);
    } finally {
      setBusy(false);
    }
  };

  const handleQuickCreateClassFourExams = async (targetClsId: string) => {
    const cls = classes.find((c) => c.id === targetClsId);
    if (!cls) return;
    setBusy(true);
    try {
      const count = await ensureAllClassesTermExams(
        schoolId,
        [cls],
        exams,
        academicYear.trim() || String(new Date().getFullYear())
      );
      setShowCreateExam(false);
      if (count > 0) {
        onFeedback(`${cls.name}-এর ${toBnNumber(count)}টি পরীক্ষা তৈরি হয়েছে!`);
      } else {
        onFeedback('এই শ্রেণির ৪টি পরীক্ষাই ইতোমধ্যে তৈরি আছে।');
      }
    } catch {
      onFeedback('পরীক্ষা তৈরি করা যায়নি।', true);
    } finally {
      setBusy(false);
    }
  };

  const handleSyncPrimarySubjects = async () => {
    setBusy(true);
    try {
      const { updatedCount } = await syncPrimaryClassSubjects(
        schoolId,
        classes,
        exams,
        results,
        true
      );
      if (updatedCount > 0) {
        onFeedback(`শিশু–আলিম শ্রেণীর ${toBnNumber(updatedCount)}টি পরীক্ষার বিষয় আপডেট হয়েছে!`);
      } else {
        onFeedback('নির্ধারিত শ্রেণীর সব পরীক্ষার বিষয় ইতোমধ্যে আপডেট আছে।');
      }
    } catch {
      onFeedback('বিষয় আপডেট করা যায়নি।', true);
    } finally {
      setBusy(false);
    }
  };

  const openMarksEntryForExam = (st: Student, targetExam: Exam | null) => {
    if (!targetExam) {
      onFeedback('আগে এই পরীক্ষাটি তৈরি করুন (উপরের "সব শ্রেণির ৪টি পরীক্ষা তৈরি" বোতাম ব্যবহার করুন)।', true);
      return;
    }
    const prev = results.find((r) => r.examId === targetExam.id && r.studentId === st.id);
    if (prev && !isAdmin) {
      onFeedback('সংরক্ষিত নম্বর শুধুমাত্র Admin সম্পাদনা করতে পারবেন।', true);
      return;
    }
    const nextDraft: Record<string, string> = {};
    for (const s of targetExam.subjects) {
      nextDraft[s.name] = prev?.marks?.[s.name] !== undefined ? String(prev.marks[s.name]) : '';
    }
    setMarksDraft(nextDraft);
    setMarksTargetExam(targetExam);
    setMarksStudent(st);
  };

  const handleSaveMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!marksTargetExam || !marksStudent) return;
    const numericMarks: Record<string, number> = {};
    for (const s of marksTargetExam.subjects) {
      const val = Number(marksDraft[s.name] || 0);
      numericMarks[s.name] = Number.isFinite(val) ? Math.max(0, Math.min(s.fullMarks, val)) : 0;
    }
    const targetClsName = classes.find((c) => c.id === marksTargetExam.classId)?.name || '';
    const calc = calculateResult(marksTargetExam.subjects, numericMarks, targetClsName);
    setBusy(true);
    try {
      await saveStudentResult(schoolId, {
        examId: marksTargetExam.id,
        classId: marksTargetExam.classId,
        studentId: marksStudent.id,
        studentName: marksStudent.name,
        studentRoll: marksStudent.roll,
        marks: numericMarks,
        ...calc,
      });
      setMarksStudent(null);
      setMarksTargetExam(null);
      onFeedback(
        `${marksStudent.name} (${marksTargetExam.name})-এর নম্বর সেভ হয়েছে (মোট ${toBnNumber(calc.totalMarks)}, GPA ${calc.gpa.toFixed(2)})।`
      );
    } catch {
      onFeedback('নম্বর সেভ করা যায়নি।', true);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBulkMarks = async () => {
    if (!activeExam || activeStudents.length === 0) return;
    const entries: Array<{
      examId: string;
      classId: string;
      studentId: string;
      studentName: string;
      studentRoll: string;
      marks: Record<string, number>;
      totalMarks: number;
      fullMarks: number;
      gpa: number;
      grade: string;
      passed: boolean;
      exists: boolean;
    }> = [];

    for (const st of activeStudents) {
      const rowDraft = bulkDraft[st.id] || {};
      const prev = examResults.find((r) => r.studentId === st.id);
      if (prev && !isAdmin) continue;
      const hasAnyValue = activeExam.subjects.some((s) => (rowDraft[s.name] ?? '').trim() !== '');
      if (!hasAnyValue && !prev) continue;

      const numericMarks: Record<string, number> = {};
      for (const s of activeExam.subjects) {
        const raw = (rowDraft[s.name] ?? '').trim();
        const val = raw === '' ? 0 : Number(raw);
        numericMarks[s.name] = Number.isFinite(val) ? Math.max(0, Math.min(s.fullMarks, val)) : 0;
      }
      const activeClsName = classes.find((c) => c.id === activeExam.classId)?.name || '';
      const calc = calculateResult(activeExam.subjects, numericMarks, activeClsName);
      entries.push({
        examId: activeExam.id,
        classId: activeExam.classId,
        studentId: st.id,
        studentName: st.name,
        studentRoll: st.roll,
        marks: numericMarks,
        ...calc,
        exists: Boolean(prev),
      });
    }

    if (entries.length === 0) {
      onFeedback(
        isAdmin
          ? 'কমপক্ষে একজন শিক্ষার্থীর নম্বর ইনপুট করুন।'
          : 'নতুন নম্বর ইনপুট করুন (সংরক্ষিত নম্বর শুধু Admin সম্পাদনা করতে পারবেন)।',
        true
      );
      return;
    }

    setBusy(true);
    try {
      await saveStudentResultsBatch(schoolId, entries);
      setSingleLayout('sheet');
      onFeedback(
        `${toBnNumber(entries.length)} জন শিক্ষার্থীর (${activeExam.name}) নম্বর সেভ হয়েছে!`
      );
    } catch {
      onFeedback('নম্বর সেভ করা যায়নি।', true);
    } finally {
      setBusy(false);
    }
  };

  const openBulkForExam = (exam: Exam) => {
    const clsStudents = students
      .filter((s) => s.classId === exam.classId && s.status === 'ACTIVE')
      .sort((a, b) => String(a.roll).localeCompare(String(b.roll), undefined, { numeric: true }));
    setSelectedExamId(exam.id);
    initBulkDraftForExam(exam, clsStudents, results);
    setSingleLayout('bulk');
    setViewMode('single');
  };

  const activeClassName = activeExam
    ? classes.find((c) => c.id === activeExam.classId)?.name || 'শ্রেণি'
    : 'শ্রেণি';

  return (
    <div className="space-y-5">
      {/* Top Mode & Action Strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {isStandaloneClass ? (
          <div className="rounded-xl border border-[#B7CCC3] bg-[#ECF5F1] px-3.5 py-2.5 text-xs font-medium text-[#0D6B4F]">
            <strong>{combinedClassName}:</strong> টিউটোরিয়াল ১, প্রাক নির্বাচনী, টিউটোরিয়াল ২ ও নির্বাচনী — সব পরীক্ষার ফলাফল আলাদা (কোনো হাজিরা বা টিউটোরিয়াল নম্বর যোগ নেই)
          </div>
        ) : (
          <div className="inline-flex w-full rounded-xl border border-[#D4DFDA] bg-white p-1 sm:w-auto">
            <button
              type="button"
              onClick={() => setViewMode('combined')}
              className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition whitespace-nowrap sm:flex-initial ${
                effectiveViewMode === 'combined'
                  ? 'bg-[#0D6B4F] text-white'
                  : 'text-[#384D45] hover:bg-[#EFF4F1]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>চূড়ান্ত ও সমন্বিত ফলাফল</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('single')}
              className={`min-h-[38px] flex-1 rounded-lg px-3.5 text-xs font-semibold transition whitespace-nowrap sm:flex-initial ${
                effectiveViewMode === 'single'
                  ? 'bg-[#0D6B4F] text-white'
                  : 'text-[#384D45] hover:bg-[#EFF4F1]'
              }`}
            >
              পরীক্ষাভিত্তিক এক নজরে ফলাফল শিট
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {missingCurrentClassTermsCount > 0 && effectiveCombinedClassId && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleQuickCreateClassFourExams(effectiveCombinedClassId)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#0D6B4F] bg-[#ECF5F1] px-3.5 text-xs font-semibold text-[#0D6B4F] hover:bg-[#DCEEE6] whitespace-nowrap shrink-0"
            >
              <Layers className="h-4 w-4" />
              <span>{combinedClassName}-এর ৪টি পরীক্ষা সেট করুন</span>
            </button>
          )}
          {missingAnyTermCount > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={handleSetupAllClassesExams}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#D4DFDA] bg-white px-3.5 text-xs font-semibold text-[#13231D] hover:border-[#0D6B4F] hover:bg-[#ECF5F1] whitespace-nowrap shrink-0"
            >
              <Layers className="h-4 w-4 text-[#0D6B4F]" />
              <span>সব শ্রেণির ৪টি পরীক্ষা সেট করুন</span>
            </button>
          )}
          {isAdmin && outdatedPresetExamsCount > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={handleSyncPrimarySubjects}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#D99B26] bg-[#FFF8EB] px-3.5 text-xs font-semibold text-[#8A5A00] hover:bg-[#FEF0D4] whitespace-nowrap shrink-0"
            >
              <Layers className="h-4 w-4" />
              <span>বিষয় তালিকা আপডেট ({toBnNumber(outdatedPresetExamsCount)})</span>
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0D6B4F] px-4 text-sm font-medium text-white hover:bg-[#09523C] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>নতুন পরীক্ষা</span>
          </button>
        </div>
      </div>

      {effectiveViewMode === 'combined' ? (
        /* Combined & Final Results View (Tutorial 20 + Main 70% + Attendance 10) */
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E2E8E5] bg-white p-5 space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-base font-bold text-[#13231D]">
                  শিশু–আলিম ১ম বর্ষ ফলাফল — {combinedClassName}
                </h2>
                <p className="mt-1 text-xs text-[#52665E]">
                  টিউটোরিয়াল (২০) + মূল পরীক্ষার ৭০% (৫০ নম্বরের বিষয়ে ৪০%) + হাজিরা (১০) · ৯ম–১০ম ও আলিম ৪র্থ বিষয়ে (GPA − ২)
                </p>
              </div>
              <div className="inline-flex flex-wrap rounded-xl border border-[#D4DFDA] bg-[#F6F8F7] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setCombinedCycle('final');
                    setSelectedTutorialId('');
                    setSelectedMainId('');
                  }}
                  className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition whitespace-nowrap ${
                    combinedCycle === 'final'
                      ? 'bg-[#0D6B4F] text-white'
                      : 'text-[#384D45] hover:bg-white'
                  }`}
                >
                  চূড়ান্ত নম্বর পত্র (অর্ধ+বার্ষিক)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCombinedCycle('half_yearly');
                    setSelectedTutorialId('');
                    setSelectedMainId('');
                  }}
                  className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition whitespace-nowrap ${
                    combinedCycle === 'half_yearly'
                      ? 'bg-[#0D6B4F] text-white'
                      : 'text-[#384D45] hover:bg-white'
                  }`}
                >
                  অর্ধ-বার্ষিক (টিউ-১ + মূল + হাজিরা)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCombinedCycle('annual');
                    setSelectedTutorialId('');
                    setSelectedMainId('');
                  }}
                  className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition whitespace-nowrap ${
                    combinedCycle === 'annual'
                      ? 'bg-[#0D6B4F] text-white'
                      : 'text-[#384D45] hover:bg-white'
                  }`}
                >
                  বার্ষিক (টিউ-২ + মূল + হাজিরা)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-[#EEF2F0] pt-4 sm:grid-cols-3">
              {selectedClassId === 'ALL' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">শ্রেণি নির্বাচন</label>
                  <select
                    value={effectiveCombinedClassId}
                    onChange={(e) => {
                      setCombinedClassId(e.target.value);
                      setSelectedTutorialId('');
                      setSelectedMainId('');
                    }}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] bg-white px-3 text-sm outline-none focus:border-[#0D6B4F]"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {combinedCycle !== 'final' && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#384D45]">
                      টিউটোরিয়াল পরীক্ষা (২০ নম্বর)
                    </label>
                    <select
                      value={resolvedTutorialExam?.id || ''}
                      onChange={(e) => setSelectedTutorialId(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[#D4DFDA] bg-white px-3 text-sm outline-none focus:border-[#0D6B4F]"
                    >
                      <option value="">-- নির্বাচন করুন --</option>
                      {combinedClassExams.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.name} ({toBnNumber(ex.subjects[0]?.fullMarks || 20)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#384D45]">
                      মূল পরীক্ষা (৭০% / ৪০% হিসাব)
                    </label>
                    <select
                      value={resolvedMainExam?.id || ''}
                      onChange={(e) => setSelectedMainId(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[#D4DFDA] bg-white px-3 text-sm outline-none focus:border-[#0D6B4F]"
                    >
                      <option value="">-- নির্বাচন করুন --</option>
                      {combinedClassExams.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.name} ({toBnNumber(ex.subjects[0]?.fullMarks || 100)})
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {combinedCycle === 'final' && (
                <div className="sm:col-span-2 flex flex-wrap items-end gap-2 text-xs text-[#52665E]">
                  <span className="py-2">
                    সক্রিয় পরীক্ষা:{' '}
                    <strong className="text-[#13231D]">
                      {[
                        tut1Exam ? 'টিউটোরিয়াল ১' : '',
                        halfExam ? 'অর্ধ-বার্ষিক' : '',
                        tut2Exam ? 'টিউটোরিয়াল ২' : '',
                        annualExam ? 'বার্ষিক' : '',
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'এখনো তৈরি হয়নি'}
                    </strong>
                  </span>
                  {(!tut1Exam || !halfExam || !tut2Exam || !annualExam) && effectiveCombinedClassId && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleQuickCreateClassFourExams(effectiveCombinedClassId)}
                      className="min-h-[38px] rounded-lg border border-[#0D6B4F] bg-[#ECF5F1] px-3 text-xs font-semibold text-[#0D6B4F] hover:bg-[#DCEEE6] whitespace-nowrap"
                    >
                      + {combinedClassName}-এর ৪টি পরীক্ষা তৈরি করুন
                    </button>
                  )}
                </div>
              )}
            </div>

            {combinedCycle !== 'final' && combinedSheet && combinedSheet.rows.length > 0 && (
              <div className="flex flex-wrap gap-2 border-t border-[#EEF2F0] pt-4">
                <button
                  type="button"
                  onClick={() => onPrint({ type: 'combined_merit', sheet: combinedSheet })}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D4DFDA] bg-[#F9FBFA] px-4 text-xs font-semibold text-[#13231D] hover:border-[#0D6B4F] hover:bg-[#ECF5F1] whitespace-nowrap"
                >
                  <Trophy className="h-4 w-4 text-[#B47B1B]" />
                  <span>সমন্বিত মেধাক্রম প্রিন্ট</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPrint({ type: 'combined_tabulation', sheet: combinedSheet })}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D4DFDA] bg-[#F9FBFA] px-4 text-xs font-semibold text-[#13231D] hover:border-[#0D6B4F] hover:bg-[#ECF5F1] whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[#0D6B4F]" />
                  <span>সমন্বিত এক নজরে ফলাফল শিট</span>
                </button>
              </div>
            )}

            {/* Quick-access per-exam Bulk Marks Input & At-a-Glance Sheets for this class */}
            {combinedClassExams.length > 0 && (
              <div className="space-y-2.5 border-t border-[#EEF2F0] pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#384D45]">
                    {combinedClassName} — সরাসরি নম্বর ইনপুট:
                  </span>
                  {combinedClassExams.map((ex) => (
                    <button
                      key={`bulk-${ex.id}`}
                      type="button"
                      onClick={() => openBulkForExam(ex)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#0D6B4F] bg-[#ECF5F1] px-3 text-xs font-semibold text-[#0D6B4F] hover:bg-[#DCEEE6] whitespace-nowrap"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{ex.name} নম্বর ইনপুট</span>
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#384D45]">
                    {combinedClassName}-এর আলাদা এক নজরে ফলাফল শিট:
                  </span>
                  {combinedClassExams.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => {
                        setSelectedExamId(ex.id);
                        setSingleLayout('sheet');
                        setViewMode('single');
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4DFDA] bg-[#F9FBFA] px-3 text-xs font-semibold text-[#13231D] hover:border-[#0D6B4F] hover:bg-[#ECF5F1] whitespace-nowrap"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 text-[#0D6B4F]" />
                      <span>{ex.name} শিট</span>
                    </button>
                  ))}
                  {combinedCycle === 'final' && finalSheet && finalSheet.rows.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onPrint({ type: 'final_tabulation', sheet: finalSheet })}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0D6B4F] px-3 text-xs font-semibold text-white hover:bg-[#09523C] whitespace-nowrap"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>চূড়ান্ত এক নজরে শিট (প্রিন্ট)</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {classActiveStudents.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8E5] bg-white px-6 py-12 text-center">
              <p className="text-sm font-medium text-[#13231D]">
                {combinedClassName}-তে কোনো সক্রিয় শিক্ষার্থী নেই।
              </p>
              <p className="mt-1 text-xs text-[#52665E]">
                শিক্ষার্থী ও পরীক্ষার নম্বর যোগ করলে এখানে স্বয়ংক্রিয়ভাবে সমন্বিত ও চূড়ান্ত ফলাফল দেখাবে।
              </p>
            </div>
          ) : combinedCycle === 'final' && finalSheet ? (
            <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white">
              <div className="border-b border-[#EEF2F0] px-5 py-3 text-xs font-semibold text-[#52665E]">
                সরাসরি টিউ-১, অর্ধ-বার্ষিক, টিউ-২, বার্ষিক নম্বর ও হাজিরা % এখান থেকেই সম্পাদনা করে লোগো জলছাপসহ চূড়ান্ত নম্বর পত্র প্রিন্ট করুন।
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-[#EEF2F0] bg-[#F6F8F7] text-[#384D45]">
                    <tr>
                      <th className="px-3 py-3 font-semibold">রোল</th>
                      <th className="px-3 py-3 font-semibold">শিক্ষার্থী</th>
                      <th className="px-3 py-3 text-center font-semibold">অর্ধ-বার্ষিক</th>
                      <th className="px-3 py-3 text-center font-semibold">বার্ষিক</th>
                      <th className="px-3 py-3 text-center font-semibold">হাজিরা % (১০)</th>
                      <th className="px-3 py-3 text-right font-semibold">গড় মোট</th>
                      <th className="px-3 py-3 text-center font-semibold">অবস্থান</th>
                      <th className="px-3 py-3 text-center font-semibold">নম্বর এন্ট্রি</th>
                      <th className="px-3 py-3 text-right font-semibold">নম্বর পত্র</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2F0]">
                    {finalSheet.rows.map((row) => {
                      const st = classActiveStudents.find((s) => s.id === row.studentId)!;
                      return (
                        <tr key={row.studentId} className="hover:bg-[#F9FBFA]">
                          <td className="px-3 py-3 font-mono font-bold text-[#0D6B4F] tabular-nums">
                            {toBnNumber(row.studentRoll)}
                          </td>
                          <td className="px-3 py-3 font-medium text-[#13231D]">
                            {row.studentName}
                          </td>
                          <td className="px-3 py-3 text-center font-mono tabular-nums">
                            {toBnNumber(row.halfGrandTotal)}
                          </td>
                          <td className="px-3 py-3 text-center font-mono tabular-nums">
                            {toBnNumber(row.annualGrandTotal)}
                          </td>
                          <td className="px-3 py-3 text-center">
                            <div className="inline-flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={
                                  attendanceOverrides[row.studentId] !== undefined
                                    ? attendanceOverrides[row.studentId]
                                    : row.attendancePct
                                }
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (raw === '') {
                                    setAttendanceOverrides((prev) => {
                                      const next = { ...prev };
                                      delete next[row.studentId];
                                      return next;
                                    });
                                  } else {
                                    const num = Math.max(0, Math.min(100, Number(raw) || 0));
                                    setAttendanceOverrides((prev) => ({
                                      ...prev,
                                      [row.studentId]: num,
                                    }));
                                  }
                                }}
                                aria-label={`${row.studentName} হাজিরা শতকরা`}
                                className="h-8 w-14 rounded-lg border border-[#D4DFDA] px-1.5 text-center font-mono text-xs tabular-nums outline-none focus:border-[#0D6B4F]"
                              />
                              <span className="font-mono text-xs font-semibold text-[#0D6B4F] tabular-nums">
                                ({toBnNumber(row.attendanceMarks)})
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right font-mono font-bold tabular-nums">
                            {toBnNumber(row.finalAverageTotal)}/{toBnNumber(row.fullMarks)}
                          </td>
                          <td className="px-3 py-3 text-center font-mono font-semibold tabular-nums">
                            {toBnNumber(row.rank)}
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex flex-wrap justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => openMarksEntryForExam(st, tut1Exam)}
                                className="min-h-[32px] rounded-md border border-[#D4DFDA] bg-white px-2 text-[11px] font-medium text-[#13231D] hover:bg-[#ECF5F1] whitespace-nowrap"
                              >
                                টিউ-১
                              </button>
                              <button
                                type="button"
                                onClick={() => openMarksEntryForExam(st, halfExam)}
                                className="min-h-[32px] rounded-md border border-[#D4DFDA] bg-white px-2 text-[11px] font-medium text-[#13231D] hover:bg-[#ECF5F1] whitespace-nowrap"
                              >
                                অর্ধ
                              </button>
                              <button
                                type="button"
                                onClick={() => openMarksEntryForExam(st, tut2Exam)}
                                className="min-h-[32px] rounded-md border border-[#D4DFDA] bg-white px-2 text-[11px] font-medium text-[#13231D] hover:bg-[#ECF5F1] whitespace-nowrap"
                              >
                                টিউ-২
                              </button>
                              <button
                                type="button"
                                onClick={() => openMarksEntryForExam(st, annualExam)}
                                className="min-h-[32px] rounded-md border border-[#D4DFDA] bg-white px-2 text-[11px] font-medium text-[#13231D] hover:bg-[#ECF5F1] whitespace-nowrap"
                              >
                                বার্ষিক
                              </button>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                onPrint({
                                  type: 'final_marksheet',
                                  sheet: finalSheet,
                                  row,
                                })
                              }
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0D6B4F] px-3 text-xs font-medium text-white hover:bg-[#09523C] whitespace-nowrap"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              <span>চূড়ান্ত নম্বর পত্র</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : combinedSheet ? (
            <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white">
              <div className="border-b border-[#EEF2F0] px-5 py-3 text-xs font-semibold text-[#52665E]">
                হাজিরা % স্বয়ংক্রিয়ভাবে দৈনিক হাজিরা থেকে আসে; প্রয়োজনে নিচের ঘরে সরাসরি % লিখে সংশোধন ও নম্বর এন্ট্রি করতে পারবেন।
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-[#EEF2F0] bg-[#F6F8F7] text-[#384D45]">
                    <tr>
                      <th className="px-3 py-3 font-semibold">রোল</th>
                      <th className="px-3 py-3 font-semibold">শিক্ষার্থী</th>
                      <th className="px-3 py-3 text-right font-semibold">টিউটোরিয়াল (২০)</th>
                      <th className="px-3 py-3 text-right font-semibold">
                        {combinedSheet?.rows[0]?.subjects.some((s) => s.subjectFull === 50)
                          ? 'মূল (৭০%/৪০%)'
                          : 'মূল ৭০% (৭০)'}
                      </th>
                      <th className="px-3 py-3 text-center font-semibold">হাজিরা % (১০)</th>
                      <th className="px-3 py-3 text-right font-semibold">সর্বমোট</th>
                      <th className="px-3 py-3 text-center font-semibold">GPA / গ্রেড</th>
                      <th className="px-3 py-3 text-center font-semibold">মেধা</th>
                      <th className="px-3 py-3 text-right font-semibold">নম্বর ও মার্কশিট</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2F0]">
                    {combinedSheet.rows.map((row) => {
                      const st = classActiveStudents.find((s) => s.id === row.studentId)!;
                      return (
                        <tr key={row.studentId} className="hover:bg-[#F9FBFA]">
                          <td className="px-3 py-3 font-mono font-bold text-[#0D6B4F] tabular-nums">
                            {toBnNumber(row.studentRoll)}
                          </td>
                          <td className="px-3 py-3 font-medium text-[#13231D]">
                            {row.studentName}
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums">
                            {toBnNumber(row.tutorialTotal20)}/{toBnNumber(row.tutorialFull20)}
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums">
                            {toBnNumber(row.mainTotal70)}/{toBnNumber(row.mainFull70)}
                          </td>
                          <td className="px-3 py-3 text-center">
                            <div className="inline-flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={
                                  attendanceOverrides[row.studentId] !== undefined
                                    ? attendanceOverrides[row.studentId]
                                    : row.attendancePct
                                }
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (raw === '') {
                                    setAttendanceOverrides((prev) => {
                                      const next = { ...prev };
                                      delete next[row.studentId];
                                      return next;
                                    });
                                  } else {
                                    const num = Math.max(0, Math.min(100, Number(raw) || 0));
                                    setAttendanceOverrides((prev) => ({
                                      ...prev,
                                      [row.studentId]: num,
                                    }));
                                  }
                                }}
                                aria-label={`${row.studentName} হাজিরা শতকরা`}
                                className="h-8 w-14 rounded-lg border border-[#D4DFDA] px-1.5 text-center font-mono text-xs tabular-nums outline-none focus:border-[#0D6B4F]"
                              />
                              <span className="font-mono text-xs font-semibold text-[#0D6B4F] tabular-nums">
                                ({toBnNumber(row.attendanceMarks)})
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums">
                            {toBnNumber(row.totalMarks)}/{toBnNumber(row.fullMarks)}
                          </td>
                          <td className="px-3 py-3 text-center font-mono tabular-nums">
                            <span className="font-semibold text-[#0D6B4F]">{row.gpa.toFixed(2)}</span>{' '}
                            <span className={row.passed ? 'font-bold text-emerald-700' : 'font-bold text-red-600'}>
                              ({row.grade})
                            </span>
                          </td>
                          <td className="px-3 py-3 text-center font-mono tabular-nums">
                            {toBnNumber(row.rank)}
                          </td>
                          <td className="px-3 py-3 text-right">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              {(!resolvedTutorialExam ||
                                isAdmin ||
                                !results.some(
                                  (r) =>
                                    r.examId === resolvedTutorialExam.id &&
                                    r.studentId === st.id
                                )) && (
                                <button
                                  type="button"
                                  onClick={() => openMarksEntryForExam(st, resolvedTutorialExam)}
                                  className="min-h-[34px] rounded-lg border border-[#D4DFDA] bg-white px-2 text-[11px] font-medium text-[#13231D] hover:bg-[#ECF5F1] whitespace-nowrap"
                                >
                                  টিউটোরিয়াল
                                </button>
                              )}
                              {(!resolvedMainExam ||
                                isAdmin ||
                                !results.some(
                                  (r) =>
                                    r.examId === resolvedMainExam.id &&
                                    r.studentId === st.id
                                )) && (
                                <button
                                  type="button"
                                  onClick={() => openMarksEntryForExam(st, resolvedMainExam)}
                                  className="min-h-[34px] rounded-lg border border-[#D4DFDA] bg-white px-2 text-[11px] font-medium text-[#13231D] hover:bg-[#ECF5F1] whitespace-nowrap"
                                >
                                  মূল নম্বর
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onPrint({
                                    type: 'combined_marksheet',
                                    sheet: combinedSheet,
                                    row,
                                  })
                                }
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#0D6B4F] px-2.5 text-xs font-medium text-white hover:bg-[#09523C] whitespace-nowrap"
                              >
                                <Printer className="h-3.5 w-3.5" />
                                <span>নম্বর পত্র</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        /* Single Exam Management (At-a-Glance Result Sheet, Marks Entry, Admit Cards, Seat Plans) */
        <>
          <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8E5] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {selectedClassId === 'ALL' && classes.length > 0 && (
                <select
                  value={effectiveCombinedClassId}
                  onChange={(e) => {
                    setCombinedClassId(e.target.value);
                    setSelectedExamId('');
                  }}
                  aria-label="শ্রেণি নির্বাচন"
                  className="h-10 rounded-xl border border-[#D4DFDA] bg-white px-3 text-sm font-medium outline-none focus:border-[#0D6B4F]"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}

              {visibleExams.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {visibleExams.map((ex) => {
                    const isActive = ex.id === activeExam?.id;
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => setSelectedExamId(ex.id)}
                        className={`min-h-[38px] rounded-xl border px-3 text-xs font-semibold transition whitespace-nowrap ${
                          isActive
                            ? 'border-[#0D6B4F] bg-[#0D6B4F] text-white'
                            : 'border-[#D4DFDA] bg-[#F9FBFA] text-[#13231D] hover:border-[#0D6B4F] hover:bg-[#ECF5F1]'
                        }`}
                      >
                        {ex.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {activeExam && (
              <div className="inline-flex flex-wrap rounded-xl border border-[#D4DFDA] bg-[#F6F8F7] p-1">
                <button
                  type="button"
                  onClick={() => {
                    initBulkDraftForExam(activeExam, activeStudents, results);
                    setSingleLayout('bulk');
                  }}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition whitespace-nowrap ${
                    singleLayout === 'bulk'
                      ? 'bg-[#0D6B4F] text-white'
                      : 'text-[#0D6B4F] hover:bg-white'
                  }`}
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>নম্বর ইনপুট</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSingleLayout('sheet')}
                  className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition whitespace-nowrap ${
                    singleLayout === 'sheet'
                      ? 'bg-[#0D6B4F] text-white'
                      : 'text-[#384D45] hover:bg-white'
                  }`}
                >
                  এক নজরে ফলাফল শিট
                </button>
                <button
                  type="button"
                  onClick={() => setSingleLayout('list')}
                  className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition whitespace-nowrap ${
                    singleLayout === 'list'
                      ? 'bg-[#0D6B4F] text-white'
                      : 'text-[#384D45] hover:bg-white'
                  }`}
                >
                  শিক্ষার্থী তালিকা
                </button>
              </div>
            )}
          </div>

          {!activeExam ? (
            <div className="rounded-2xl border border-[#E2E8E5] bg-white px-6 py-14 text-center">
              <Trophy className="mx-auto h-9 w-9 text-[#9DB5AB]" />
              <h3 className="mt-3 text-base font-semibold text-[#13231D]">কোনো পরীক্ষা নেই</h3>
              <p className="mt-1 text-sm text-[#52665E]">
                টিউটোরিয়াল ১, অর্ধ-বার্ষিক, টিউটোরিয়াল ২ ও বার্ষিক পরীক্ষা তৈরি করে নম্বর এন্ট্রি করুন।
              </p>
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0D6B4F] px-4 text-sm font-medium text-white hover:bg-[#09523C]"
              >
                <Plus className="h-4 w-4" />
                <span>পরীক্ষা তৈরি করুন</span>
              </button>
            </div>
          ) : (
            <>
              {/* Active Exam Control Card */}
              <div className="rounded-2xl border border-[#E2E8E5] bg-white p-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <h2 className="text-lg font-bold text-[#13231D]">{activeExam.name}</h2>
                    <p className="mt-0.5 text-xs text-[#52665E]">
                      {[
                        activeClassName,
                        activeExam.term && activeExam.term !== activeExam.name ? activeExam.term : '',
                        `শিক্ষাবর্ষ ${toBnNumber(activeExam.academicYear)}`,
                        activeExam.examDate ? formatDateBn(activeExam.examDate) : '',
                        `${toBnNumber(activeExam.subjects.length)}টি বিষয়`,
                        activeExam.published ? 'ফলাফল প্রকাশিত' : 'খসড়া অবস্থায়',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditExamModal(activeExam)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D4DFDA] px-3 text-xs font-medium text-[#13231D] hover:bg-[#EFF4F1] whitespace-nowrap"
                        >
                          <Pencil className="h-3.5 w-3.5 text-[#0D6B4F]" />
                          <span>পরীক্ষা সম্পাদনা</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            toggleExamPublish(schoolId, activeExam.id, !activeExam.published).then(() =>
                              onFeedback(
                                activeExam.published
                                  ? 'ফলাফল খসড়ায় নেওয়া হয়েছে।'
                                  : 'ফলাফল প্রকাশ করা হয়েছে!'
                              )
                            )
                          }
                          className="min-h-[38px] rounded-lg border border-[#D4DFDA] px-3 text-xs font-medium text-[#13231D] hover:bg-[#EFF4F1] whitespace-nowrap"
                        >
                          {activeExam.published ? 'অপ্রকাশিত করুন' : 'ফলাফল প্রকাশ করুন'}
                        </button>
                      </>
                    )}
                    {isAdmin &&
                      (confirmDeleteExamId === activeExam.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              deleteExam(schoolId, activeExam.id)
                                .then(() => {
                                  setConfirmDeleteExamId(null);
                                  setSelectedExamId('');
                                  onFeedback('পরীক্ষাটি মুছে ফেলা হয়েছে।');
                                })
                                .catch(() => onFeedback('পরীক্ষা মুছে ফেলা যায়নি।', true))
                            }
                            className="min-h-[38px] rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                          >
                            নিশ্চিত মুছুন
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteExamId(null)}
                            className="min-h-[38px] rounded-lg border border-[#D4DFDA] px-2.5 text-xs font-medium text-[#384D45] whitespace-nowrap"
                          >
                            না
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteExamId(activeExam.id)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                          aria-label="পরীক্ষা মুছুন"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ))}
                  </div>
                </div>

                {/* PDF / Print Tools Bar */}
                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#EEF2F0] pt-4 sm:grid-cols-4">
                  <button
                    type="button"
                    onClick={() =>
                      activeStudents.length === 0
                        ? onFeedback('এই শ্রেণিতে কোনো শিক্ষার্থী নেই।', true)
                        : onPrint({
                            type: 'admit',
                            exam: activeExam,
                            students: activeStudents,
                            className: activeClassName,
                          })
                    }
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4DFDA] bg-[#F9FBFA] px-3 text-xs font-semibold text-[#13231D] hover:border-[#0D6B4F] hover:bg-[#ECF5F1] whitespace-nowrap"
                  >
                    <IdCard className="h-4 w-4 text-[#0D6B4F]" />
                    <span>প্রবেশ পত্র (২টি/পাতা)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      activeStudents.length === 0
                        ? onFeedback('এই শ্রেণিতে কোনো শিক্ষার্থী নেই।', true)
                        : setShowSeatPlanDialog(true)
                    }
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4DFDA] bg-[#F9FBFA] px-3 text-xs font-semibold text-[#13231D] hover:border-[#0D6B4F] hover:bg-[#ECF5F1] whitespace-nowrap"
                  >
                    <Grid3X3 className="h-4 w-4 text-[#0D6B4F]" />
                    <span>আসন বিন্যাস</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      examResults.length === 0
                        ? onFeedback('আগে শিক্ষার্থীদের নম্বর এন্ট্রি করুন।', true)
                        : onPrint({
                            type: 'merit',
                            exam: activeExam,
                            entries: meritList,
                            className: activeClassName,
                          })
                    }
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4DFDA] bg-[#F9FBFA] px-3 text-xs font-semibold text-[#13231D] hover:border-[#0D6B4F] hover:bg-[#ECF5F1] whitespace-nowrap"
                  >
                    <Trophy className="h-4 w-4 text-[#B47B1B]" />
                    <span>মেধাক্রম তালিকা</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      activeStudents.length === 0 && examResults.length === 0
                        ? onFeedback('এই শ্রেণিতে কোনো শিক্ষার্থী নেই।', true)
                        : onPrint({
                            type: 'tabulation',
                            exam: activeExam,
                            students: activeStudents,
                            results: examResults,
                            className: activeClassName,
                          })
                    }
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#0D6B4F] bg-[#ECF5F1] px-3 text-xs font-semibold text-[#0D6B4F] hover:bg-[#DCEEE6] whitespace-nowrap"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    <span>এক নজরে ফলাফল শিট</span>
                  </button>
                </div>
              </div>

              {singleLayout === 'bulk' ? (
                /* Bulk Inline Marks Input Sheet (All Students, Optional Subject Filter) */
                <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white">
                  <div className="flex flex-col gap-3 border-b border-[#EEF2F0] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-[#13231D]">
                        নম্বর ইনপুট — {activeClassName} · {activeExam.name}
                      </h3>
                      <p className="text-xs text-[#52665E]">
                        নিচের ঘরে সরাসরি নম্বর লিখে “সব নম্বর সেভ করুন” চাপুন। মোবাইলে একটি নির্দিষ্ট বিষয় বেছে নিয়ে দ্রুত নম্বর তুলতে পারবেন।
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy || activeStudents.length === 0}
                      onClick={handleSaveBulkMarks}
                      className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#0D6B4F] px-4 text-xs font-semibold text-white hover:bg-[#09523C] disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      <Save className="h-4 w-4" />
                      <span>{busy ? 'সেভ হচ্ছে...' : 'সব নম্বর সেভ করুন'}</span>
                    </button>
                  </div>

                  {/* Subject Filter Strip */}
                  <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#EEF2F0] bg-[#F9FBFA] px-5 py-2.5">
                    <button
                      type="button"
                      onClick={() => setBulkSubjectFilter('ALL')}
                      className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                        bulkSubjectFilter === 'ALL'
                          ? 'bg-[#0D6B4F] text-white'
                          : 'border border-[#D4DFDA] bg-white text-[#384D45] hover:bg-[#ECF5F1]'
                      }`}
                    >
                      সকল বিষয় ({toBnNumber(activeExam.subjects.length)})
                    </button>
                    {activeExam.subjects.map((s) => (
                      <button
                        key={s.name}
                        type="button"
                        onClick={() => setBulkSubjectFilter(s.name)}
                        className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                          bulkSubjectFilter === s.name
                            ? 'bg-[#0D6B4F] text-white'
                            : 'border border-[#D4DFDA] bg-white text-[#384D45] hover:bg-[#ECF5F1]'
                        }`}
                      >
                        {s.name} ({toBnNumber(s.fullMarks)})
                      </button>
                    ))}
                  </div>

                  {activeStudents.length === 0 ? (
                    <div className="px-6 py-10 text-center text-sm text-[#52665E]">
                      এই শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী নেই। আগে “শিক্ষার্থী” ট্যাব থেকে শিক্ষার্থী যোগ করুন।
                    </div>
                  ) : (
                    <>
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-[#D4DFDA] bg-[#ECF5F1] text-[#0D6B4F]">
                              <th className="px-3 py-2.5 text-center font-semibold">রোল</th>
                              <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">শিক্ষার্থীর নাম</th>
                              {(bulkSubjectFilter === 'ALL'
                                ? activeExam.subjects
                                : activeExam.subjects.filter((s) => s.name === bulkSubjectFilter)
                              ).map((s) => (
                                <th key={s.name} className="px-2 py-2.5 text-center font-semibold whitespace-nowrap">
                                  {s.name}
                                  {isFourthSubject(activeClassName, s) ? ' (৪র্থ)' : ''} ({toBnNumber(s.fullMarks)})
                                </th>
                              ))}
                              <th className="px-2.5 py-2.5 text-center font-semibold whitespace-nowrap">মোট</th>
                              <th className="px-2.5 py-2.5 text-center font-semibold">GPA / গ্রেড</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EEF2F0]">
                            {activeStudents.map((st) => {
                              const rowDraft = bulkDraft[st.id] || {};
                              const prevResult = examResults.find((r) => r.studentId === st.id);
                              const rowLocked = Boolean(prevResult) && !isAdmin;
                              const visibleSubjects =
                                bulkSubjectFilter === 'ALL'
                                  ? activeExam.subjects
                                  : activeExam.subjects.filter((s) => s.name === bulkSubjectFilter);
                              const hasAnyInput = activeExam.subjects.some(
                                (s) => (rowDraft[s.name] ?? '').trim() !== ''
                              );
                              const numericMarks: Record<string, number> = {};
                              for (const s of activeExam.subjects) {
                                const raw = (rowDraft[s.name] ?? '').trim();
                                const v = raw === '' ? 0 : Number(raw);
                                numericMarks[s.name] = Number.isFinite(v)
                                  ? Math.max(0, Math.min(s.fullMarks, v))
                                  : 0;
                              }
                              const liveCalc = hasAnyInput
                                ? calculateResult(activeExam.subjects, numericMarks, activeClassName)
                                : null;

                              return (
                                <tr key={st.id} className="hover:bg-[#F9FBFA]">
                                  <td className="px-3 py-2 text-center font-mono font-bold text-[#0D6B4F] tabular-nums">
                                    {toBnNumber(st.roll)}
                                  </td>
                                  <td className="px-3 py-2 font-medium text-[#13231D] whitespace-nowrap">
                                    {st.name}
                                    {rowLocked && (
                                      <span className="ml-1.5 text-[10px] font-normal text-[#52665E]">
                                        (সংরক্ষিত)
                                      </span>
                                    )}
                                  </td>
                                  {visibleSubjects.map((s) => (
                                    <td key={s.name} className="px-2 py-2 text-center">
                                      <input
                                        type="number"
                                        inputMode="decimal"
                                        min={0}
                                        max={s.fullMarks}
                                        step="any"
                                        placeholder="০"
                                        disabled={rowLocked}
                                        title={
                                          rowLocked
                                            ? 'সংরক্ষিত নম্বর শুধু Admin সম্পাদনা করতে পারবেন'
                                            : undefined
                                        }
                                        value={rowDraft[s.name] ?? ''}
                                        onChange={(e) => {
                                          if (rowLocked) return;
                                          const val = e.target.value;
                                          setBulkDraft((prev) => ({
                                            ...prev,
                                            [st.id]: {
                                              ...(prev[st.id] || {}),
                                              [s.name]: val,
                                            },
                                          }));
                                        }}
                                        aria-label={`${st.name} - ${s.name}`}
                                        className="h-10 w-20 rounded-lg border border-[#D4DFDA] bg-white px-2 text-center font-mono text-sm tabular-nums outline-none focus:border-[#0D6B4F] focus:ring-2 focus:ring-[#0D6B4F]/15 disabled:bg-[#F2F6F4] disabled:text-[#52665E]"
                                      />
                                    </td>
                                  ))}
                                  <td className="px-2.5 py-2 text-center font-mono font-bold text-[#13231D] tabular-nums">
                                    {liveCalc ? toBnNumber(liveCalc.totalMarks) : '—'}
                                  </td>
                                  <td className="px-2.5 py-2 text-center font-mono tabular-nums whitespace-nowrap">
                                    {liveCalc ? (
                                      <>
                                        <span className="font-semibold text-[#0D6B4F]">
                                          {liveCalc.gpa.toFixed(2)}
                                        </span>{' '}
                                        <span
                                          className={
                                            liveCalc.passed
                                              ? 'font-bold text-emerald-700'
                                              : 'font-bold text-red-600'
                                          }
                                        >
                                          ({liveCalc.grade})
                                        </span>
                                      </>
                                    ) : (
                                      <span className="text-[#9DB5AB]">—</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                      <div className="flex justify-end border-t border-[#EEF2F0] bg-[#F9FBFA] px-5 py-3">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleSaveBulkMarks}
                          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#0D6B4F] px-5 text-xs font-semibold text-white hover:bg-[#09523C] disabled:opacity-60"
                        >
                          <Save className="h-4 w-4" />
                          <span>{busy ? 'সেভ হচ্ছে...' : 'সব নম্বর সেভ করুন'}</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : singleLayout === 'sheet' ? (
                /* On-Screen Full-Class At-a-Glance Result Sheet */
                <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white">
                  <div className="flex flex-col gap-2 border-b border-[#EEF2F0] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-[#13231D]">
                        এক নজরে ফলাফল শিট — {activeClassName} · {activeExam.name}
                      </h3>
                      <p className="text-xs text-[#52665E]">
                        মোট শিক্ষার্থী {toBnNumber(activeStudents.length)} জন · নম্বর এন্ট্রি {toBnNumber(examResults.length)} জন · প্রতিটি বিষয়ের নম্বর একসাথে
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          initBulkDraftForExam(activeExam, activeStudents, results);
                          setSingleLayout('bulk');
                        }}
                        className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#0D6B4F] bg-[#ECF5F1] px-3.5 text-xs font-semibold text-[#0D6B4F] hover:bg-[#DCEEE6] whitespace-nowrap"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>নম্বর ইনপুট করুন</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          activeStudents.length === 0 && examResults.length === 0
                            ? onFeedback('এই শ্রেণিতে কোনো শিক্ষার্থী নেই।', true)
                            : onPrint({
                                type: 'tabulation',
                                exam: activeExam,
                                students: activeStudents,
                                results: examResults,
                                className: activeClassName,
                              })
                        }
                        className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#0D6B4F] px-3.5 text-xs font-semibold text-white hover:bg-[#09523C] whitespace-nowrap"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>প্রিন্ট / A4 PDF শিট</span>
                      </button>
                    </div>
                  </div>

                  {activeStudents.length === 0 ? (
                    <div className="px-6 py-10 text-center text-sm text-[#52665E]">
                      এই শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী নেই।
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-[#D4DFDA] bg-[#ECF5F1] text-[#0D6B4F]">
                            <th className="px-3 py-2.5 text-center font-semibold">রোল</th>
                            <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">শিক্ষার্থীর নাম</th>
                            {activeExam.subjects.map((s) => (
                              <th key={s.name} className="px-2.5 py-2.5 text-center font-semibold whitespace-nowrap">
                                {s.name}
                                {isFourthSubject(activeClassName, s) ? ' (৪র্থ)' : ''} ({toBnNumber(s.fullMarks)})
                              </th>
                            ))}
                            <th className="px-2.5 py-2.5 text-center font-semibold whitespace-nowrap">
                              মোট ({toBnNumber(activeExam.subjects.reduce((sum, s) => sum + s.fullMarks, 0))})
                            </th>
                            <th className="px-2.5 py-2.5 text-center font-semibold">GPA</th>
                            <th className="px-2.5 py-2.5 text-center font-semibold">গ্রেড</th>
                            <th className="px-2.5 py-2.5 text-center font-semibold">মেধা</th>
                            <th className="px-3 py-2.5 text-right font-semibold">কার্যক্রম</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF2F0]">
                          {activeStudents.map((st) => {
                            const res = examResults.find((r) => r.studentId === st.id);
                            const merit = meritList.find((m) => m.studentId === st.id);
                            return (
                              <tr key={st.id} className="hover:bg-[#F9FBFA]">
                                <td className="px-3 py-2.5 text-center font-mono font-bold text-[#0D6B4F] tabular-nums">
                                  {toBnNumber(st.roll)}
                                </td>
                                <td className="px-3 py-2.5 font-medium text-[#13231D] whitespace-nowrap">
                                  {st.name}
                                </td>
                                {activeExam.subjects.map((s) => {
                                  const got = res ? Number(res.marks[s.name] ?? 0) : null;
                                  const failed = got !== null && got < s.passMarks;
                                  return (
                                    <td
                                      key={s.name}
                                      className={`px-2.5 py-2.5 text-center font-mono tabular-nums ${
                                        got === null
                                          ? 'text-[#9DB5AB]'
                                          : failed
                                            ? 'font-semibold text-red-600'
                                            : 'text-[#13231D]'
                                      }`}
                                    >
                                      {got !== null ? toBnNumber(got) : '—'}
                                    </td>
                                  );
                                })}
                                <td className="px-2.5 py-2.5 text-center font-mono font-bold text-[#13231D] tabular-nums">
                                  {res ? toBnNumber(res.totalMarks) : '—'}
                                </td>
                                <td className="px-2.5 py-2.5 text-center font-mono tabular-nums">
                                  {res ? res.gpa.toFixed(2) : '—'}
                                </td>
                                <td
                                  className={`px-2.5 py-2.5 text-center font-bold ${
                                    !res ? 'text-[#9DB5AB]' : res.passed ? 'text-emerald-700' : 'text-red-600'
                                  }`}
                                >
                                  {res ? res.grade : '—'}
                                </td>
                                <td className="px-2.5 py-2.5 text-center font-mono font-semibold tabular-nums">
                                  {merit ? toBnNumber(merit.rank) : '—'}
                                </td>
                                <td className="px-3 py-2 text-right">
                                  <div className="flex justify-end gap-1.5">
                                    {(!res || isAdmin) && (
                                      <button
                                        type="button"
                                        onClick={() => openMarksEntryForExam(st, activeExam)}
                                        className="min-h-[32px] rounded-lg border border-[#D4DFDA] bg-white px-2.5 text-[11px] font-medium text-[#13231D] hover:border-[#0D6B4F] hover:bg-[#ECF5F1] whitespace-nowrap"
                                      >
                                        {res ? 'সম্পাদনা' : 'নম্বর দিন'}
                                      </button>
                                    )}
                                    {res && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onPrint({
                                            type: 'marksheet',
                                            exam: activeExam,
                                            result: res,
                                            student: st,
                                            meritRank: merit?.rank,
                                          })
                                        }
                                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#0D6B4F] px-2 text-[11px] font-medium text-white hover:bg-[#09523C] whitespace-nowrap"
                                      >
                                        <Printer className="h-3 w-3" />
                                        <span>মার্কশিট</span>
                                      </button>
                                    )}
                                    {isAdmin &&
                                      res &&
                                      (confirmDeleteResultId === res.id ? (
                                        <>
                                          <button
                                            type="button"
                                            disabled={busy}
                                            onClick={() => handleDeleteResult(res.id, st.name)}
                                            className="min-h-[32px] rounded-lg bg-red-600 px-2 text-[11px] font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                                          >
                                            নিশ্চিত
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteResultId(null)}
                                            className="min-h-[32px] rounded-lg border border-[#D4DFDA] px-2 text-[11px] font-medium text-[#384D45] whitespace-nowrap"
                                          >
                                            না
                                          </button>
                                        </>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteResultId(res.id)}
                                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                                          aria-label="নম্বর মুছুন"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      ))}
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
              ) : (
                /* Student Marks List */
                <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white">
                  <div className="border-b border-[#EEF2F0] px-5 py-3 text-sm font-semibold text-[#13231D]">
                    শিক্ষার্থীভিত্তিক নম্বর ও মার্কশিট ({toBnNumber(activeStudents.length)} জন)
                  </div>
                  {activeStudents.length === 0 ? (
                    <div className="px-6 py-10 text-center text-sm text-[#52665E]">
                      এই শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী নেই।
                    </div>
                  ) : (
                    <div className="divide-y divide-[#EEF2F0]">
                      {activeStudents.map((st) => {
                        const res = examResults.find((r) => r.studentId === st.id);
                        const merit = meritList.find((m) => m.studentId === st.id);
                        return (
                          <div
                            key={st.id}
                            className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
                          >
                            <div className="flex items-center gap-3">
                              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECF5F1] font-mono text-sm font-bold text-[#0D6B4F] tabular-nums">
                                {toBnNumber(st.roll)}
                              </span>
                              <div>
                                <div className="font-semibold text-[#13231D]">{st.name}</div>
                                {res ? (
                                  <div className="text-xs text-[#52665E]">
                                    মোট{' '}
                                    <span className="font-mono font-semibold tabular-nums">
                                      {toBnNumber(res.totalMarks)}/{toBnNumber(res.fullMarks)}
                                    </span>
                                    {' · '}GPA{' '}
                                    <span className="font-mono font-semibold text-[#0D6B4F] tabular-nums">
                                      {res.gpa.toFixed(2)}
                                    </span>
                                    {' · '}
                                    <span
                                      className={
                                        res.passed
                                          ? 'font-semibold text-emerald-700'
                                          : 'font-semibold text-red-600'
                                      }
                                    >
                                      {res.grade}
                                    </span>
                                    {merit ? ` · মেধা ${toBnNumber(merit.rank)}` : ''}
                                  </div>
                                ) : (
                                  <div className="text-xs text-[#81958D]">
                                    নম্বর এখনো এন্ট্রি করা হয়নি
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {(!res || isAdmin) && (
                                <button
                                  type="button"
                                  onClick={() => openMarksEntryForExam(st, activeExam)}
                                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4DFDA] px-3.5 text-xs font-medium text-[#13231D] hover:bg-[#EFF4F1] whitespace-nowrap"
                                >
                                  <FileText className="h-3.5 w-3.5 text-[#0D6B4F]" />
                                  <span>{res ? 'নম্বর সম্পাদনা' : 'নম্বর দিন'}</span>
                                </button>
                              )}
                              {res && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onPrint({
                                      type: 'marksheet',
                                      exam: activeExam,
                                      result: res,
                                      student: st,
                                      meritRank: merit?.rank,
                                    })
                                  }
                                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0D6B4F] px-3 text-xs font-medium text-white hover:bg-[#09523C] whitespace-nowrap"
                                >
                                  <Printer className="h-3.5 w-3.5" />
                                  <span>মার্কশিট</span>
                                </button>
                              )}
                              {isAdmin &&
                                res &&
                                (confirmDeleteResultId === res.id ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleDeleteResult(res.id, st.name)}
                                      className="min-h-[40px] rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                                    >
                                      নিশ্চিত
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteResultId(null)}
                                      className="min-h-[40px] rounded-lg border border-[#D4DFDA] px-2.5 text-xs font-medium text-[#384D45] whitespace-nowrap"
                                    >
                                      না
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteResultId(res.id)}
                                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                                    aria-label="নম্বর মুছুন"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Create / Edit Exam Modal */}
      {showCreateExam && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#13231D]">
                {editingExam ? 'পরীক্ষা সম্পাদনা' : 'নতুন পরীক্ষা তৈরি'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingExam(null);
                  setShowCreateExam(false);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52665E] hover:bg-[#EFF4F1]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!editingExam && (
              <div className="mt-3 rounded-xl border border-[#D4DFDA] bg-[#F6F8F7] p-3">
                <p className="text-xs text-[#384D45]">
                  {isStandaloneClassName(classes.find((c) => c.id === examClassId)?.name || '')
                    ? 'এক ক্লিকে নির্বাচিত শ্রেণির ৪টি আলাদা পরীক্ষা (টিউটোরিয়াল ১, প্রাক নির্বাচনী, টিউটোরিয়াল ২, নির্বাচনী) তৈরি করুন:'
                    : 'এক ক্লিকে নির্বাচিত শ্রেণির ৪টি পরীক্ষা (টিউটোরিয়াল ১, অর্ধ-বার্ষিক, টিউটোরিয়াল ২, বার্ষিক) তৈরি করুন:'}
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleQuickCreateClassFourExams(examClassId || classes[0]?.id || '')}
                  className="mt-2 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#0D6B4F] bg-white px-3 text-xs font-semibold text-[#0D6B4F] hover:bg-[#ECF5F1]"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>এই শ্রেণির ৪টি পরীক্ষা একসাথে তৈরি</span>
                </button>
              </div>
            )}

            <form onSubmit={handleCreateExam} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#384D45]">
                  পরীক্ষার ধরন (টার্ম)
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {TERM_PRESETS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => applyTermPreset(t)}
                      className={`min-h-[38px] rounded-lg border px-2.5 text-xs font-semibold transition whitespace-nowrap ${
                        examTerm === t
                          ? 'border-[#0D6B4F] bg-[#ECF5F1] text-[#0D6B4F]'
                          : 'border-[#D4DFDA] bg-white text-[#384D45] hover:bg-[#F6F8F7]'
                      }`}
                    >
                      {t} {isTutorialTerm(t) ? '(২০)' : t !== 'অন্যান্য' ? '(১০০)' : ''}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#384D45]">পরীক্ষার নাম *</label>
                <input
                  required
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                  placeholder="যেমন: প্রাক নির্বাচনী / নির্বাচনী / টিউটোরিয়াল ১"
                  className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm outline-none focus:border-[#0D6B4F]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">শ্রেণি</label>
                  <select
                    value={examClassId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setExamClassId(nextId);
                      const clsName = classes.find((c) => c.id === nextId)?.name || '';
                      setSubjects(
                        defaultSubjectsForClassName(clsName, isTutorialTerm(examTerm) ? 20 : 100)
                      );
                    }}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] bg-white px-2.5 text-sm outline-none focus:border-[#0D6B4F]"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">শিক্ষাবর্ষ</label>
                  <input
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 font-mono text-sm outline-none focus:border-[#0D6B4F]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">তারিখ</label>
                  <input
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-2 font-mono text-xs outline-none focus:border-[#0D6B4F]"
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#13231D]">বিষয় ও পূর্ণমান</label>
                  <button
                    type="button"
                    onClick={() =>
                      setSubjects((prev) => [
                        ...prev,
                        {
                          name: '',
                          fullMarks: isTutorialTerm(examTerm) ? 20 : 100,
                          passMarks: isTutorialTerm(examTerm) ? 7 : 33,
                        },
                      ])
                    }
                    className="text-xs font-medium text-[#0D6B4F] hover:underline"
                  >
                    + বিষয় যোগ
                  </button>
                </div>
                <div className="space-y-2">
                  {subjects.map((s, idx) => (
                    <div key={idx} className="grid grid-cols-12 items-center gap-1.5">
                      <input
                        value={s.name}
                        onChange={(e) => {
                          const next = [...subjects];
                          next[idx] = { ...s, name: e.target.value };
                          setSubjects(next);
                        }}
                        placeholder="বিষয়ের নাম"
                        className="col-span-5 h-10 rounded-lg border border-[#D4DFDA] px-2.5 text-sm"
                      />
                      <input
                        type="number"
                        value={s.fullMarks}
                        onChange={(e) => {
                          const next = [...subjects];
                          next[idx] = { ...s, fullMarks: Number(e.target.value) || 100 };
                          setSubjects(next);
                        }}
                        className="col-span-2 h-10 rounded-lg border border-[#D4DFDA] px-1 text-center font-mono text-xs"
                        title="পূর্ণমান"
                      />
                      <input
                        type="number"
                        value={s.passMarks}
                        onChange={(e) => {
                          const next = [...subjects];
                          next[idx] = { ...s, passMarks: Number(e.target.value) || 33 };
                          setSubjects(next);
                        }}
                        className="col-span-2 h-10 rounded-lg border border-[#D4DFDA] px-1 text-center font-mono text-xs"
                        title="পাস"
                      />
                      <label
                        className="col-span-2 flex h-10 cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#D4DFDA] px-1 text-[11px] font-medium text-[#384D45]"
                        title="৪র্থ বিষয় (গ্রেড পয়েন্ট - ২)"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(s.isOptional)}
                          onChange={(e) => {
                            const next = [...subjects];
                            next[idx] = { ...s, isOptional: e.target.checked };
                            setSubjects(next);
                          }}
                          className="accent-[#0D6B4F]"
                        />
                        <span>৪র্থ</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setSubjects((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 flex h-10 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingExam(null);
                    setShowCreateExam(false);
                  }}
                  className="h-11 flex-1 rounded-xl border border-[#D4DFDA] text-sm font-medium text-[#384D45]"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-11 flex-1 rounded-xl bg-[#0D6B4F] text-sm font-medium text-white hover:bg-[#09523C]"
                >
                  {busy
                    ? 'সেভ হচ্ছে...'
                    : editingExam
                      ? 'আপডেট সেভ করুন'
                      : 'পরীক্ষা সংরক্ষণ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Marks Entry Modal (Works in both Single and Combined/Final Views) */}
      {marksStudent && marksTargetExam && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#13231D]">{marksStudent.name}</h3>
                <p className="text-xs text-[#52665E]">
                  রোল {toBnNumber(marksStudent.roll)} · {marksTargetExam.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMarksStudent(null);
                  setMarksTargetExam(null);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52665E] hover:bg-[#EFF4F1]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveMarks} className="mt-4 space-y-3">
              {marksTargetExam.subjects.map((s) => {
                const targetClsName = classes.find((c) => c.id === marksTargetExam.classId)?.name || '';
                const opt = isFourthSubject(targetClsName, s);
                return (
                  <div key={s.name} className="flex items-center justify-between gap-3">
                    <label className="text-sm font-medium text-[#13231D]">
                      {s.name}
                      {opt ? ' (৪র্থ)' : ''}{' '}
                      <span className="text-xs font-normal text-[#52665E]">
                        ({toBnNumber(s.fullMarks)})
                      </span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={s.fullMarks}
                      step="any"
                      value={marksDraft[s.name] ?? ''}
                      onChange={(e) =>
                        setMarksDraft((prev) => ({ ...prev, [s.name]: e.target.value }))
                      }
                      className="h-11 w-24 rounded-xl border border-[#D4DFDA] px-3 text-right font-mono text-sm tabular-nums outline-none focus:border-[#0D6B4F]"
                    />
                  </div>
                );
              })}
              <div className="flex gap-2 pt-3">
                {isAdmin &&
                  (() => {
                    const existingRes = results.find(
                      (r) => r.examId === marksTargetExam.id && r.studentId === marksStudent.id
                    );
                    if (!existingRes) return null;
                    return (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeleteResult(existingRes.id, marksStudent.name)}
                        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-red-200 px-3.5 text-sm font-medium text-red-600 hover:bg-red-50 whitespace-nowrap"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>মুছুন</span>
                      </button>
                    );
                  })()}
                <button
                  type="button"
                  onClick={() => {
                    setMarksStudent(null);
                    setMarksTargetExam(null);
                  }}
                  className="h-11 flex-1 rounded-xl border border-[#D4DFDA] text-sm font-medium text-[#384D45]"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-11 flex-1 rounded-xl bg-[#0D6B4F] text-sm font-medium text-white hover:bg-[#09523C]"
                >
                  {busy ? 'সেভ হচ্ছে...' : 'নম্বর সেভ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Seat Plan Options Modal */}
      {showSeatPlanDialog && activeExam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-[#13231D]">আসন বিন্যাস তৈরি</h3>
            <div className="mt-4 space-y-2.5">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#D4DFDA] px-3 py-2 text-sm">
                <input
                  type="radio"
                  checked={seatMode === 'CARDS_9_PER_PAGE'}
                  onChange={() => setSeatMode('CARDS_9_PER_PAGE')}
                  className="accent-[#0D6B4F]"
                />
                <span>প্রতি পাতায় ৯টি সিট কার্ড (A4 ল্যান্ডস্কেপ)</span>
              </label>
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#D4DFDA] px-3 py-2 text-sm">
                <input
                  type="radio"
                  checked={seatMode === 'ROOM_WISE'}
                  onChange={() => setSeatMode('ROOM_WISE')}
                  className="accent-[#0D6B4F]"
                />
                <span>কক্ষভিত্তিক আসন তালিকা</span>
              </label>
            </div>
            {seatMode === 'ROOM_WISE' && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-[#52665E]">কক্ষের নাম</label>
                  <input
                    value={roomPrefix}
                    onChange={(e) => setRoomPrefix(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#D4DFDA] px-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#52665E]">প্রতি কক্ষে আসন</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={perRoom}
                    onChange={(e) => setPerRoom(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#D4DFDA] px-2.5 font-mono text-sm"
                  />
                </div>
              </div>
            )}
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setShowSeatPlanDialog(false)}
                className="h-11 flex-1 rounded-xl border border-[#D4DFDA] text-sm font-medium text-[#384D45]"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSeatPlanDialog(false);
                  onPrint({
                    type: 'seatplan',
                    exam: activeExam,
                    students: activeStudents,
                    className: activeClassName,
                    mode: seatMode,
                    roomPrefix: roomPrefix.trim() || 'কক্ষ',
                    perRoom: Number(perRoom) || 20,
                  });
                }}
                className="h-11 flex-1 rounded-xl bg-[#0D6B4F] text-sm font-medium text-white hover:bg-[#09523C]"
              >
                প্রিভিউ দেখুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
