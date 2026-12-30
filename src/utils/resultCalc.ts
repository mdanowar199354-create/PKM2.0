import type {
  AttendanceRecord,
  CombinedMarksheetSheet,
  CombinedStudentRow,
  CombinedSubjectBreakdown,
  Exam,
  ExamSubject,
  FinalMarksheetSheet,
  FinalStudentRow,
  FinalSubjectRow,
  MeritEntry,
  SchoolClass,
  Student,
  StudentResult,
} from '../types/madrasa';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export const STANDARD_CLASSES: { name: string; section: string }[] = [
  { name: 'শিশু শ্রেণী', section: 'ক' },
  { name: '১ম শ্রেণী', section: 'ক' },
  { name: '২য় শ্রেণী', section: 'ক' },
  { name: '৩য় শ্রেণী', section: 'ক' },
  { name: '৪র্থ শ্রেণী', section: 'ক' },
  { name: '৫ম শ্রেণী', section: 'ক' },
  { name: '৬ষ্ঠ শ্রেণী', section: 'ক' },
  { name: '৭ম শ্রেণী', section: 'ক' },
  { name: '৮ম শ্রেণী', section: 'ক' },
  { name: '৯ম শ্রেণী (বিজ্ঞান)', section: 'বিজ্ঞান' },
  { name: '৯ম শ্রেণী (মানবিক)', section: 'মানবিক' },
  { name: '১০ম শ্রেণী (বিজ্ঞান)', section: 'বিজ্ঞান' },
  { name: '১০ম শ্রেণী (মানবিক)', section: 'মানবিক' },
  { name: 'আলিম ১ম বর্ষ (বিজ্ঞান)', section: 'বিজ্ঞান' },
  { name: 'আলিম ১ম বর্ষ (মানবিক)', section: 'মানবিক' },
  { name: 'আলিম ২য় বর্ষ (বিজ্ঞান)', section: 'বিজ্ঞান' },
  { name: 'আলিম ২য় বর্ষ (মানবিক)', section: 'মানবিক' },
];

export function isStandaloneClassName(className: string): boolean {
  const n = className.trim();
  return (
    n.includes('১০') ||
    n.includes('দশম') ||
    n.includes('আলিম ২') ||
    n.includes('২য় বর্ষ') ||
    n.includes('২বর্ষ')
  );
}

export function termSpecsForClassName(className: string): { term: string; full: number }[] {
  if (isStandaloneClassName(className)) {
    return [
      { term: 'টিউটোরিয়াল ১', full: 20 },
      { term: 'প্রাক নির্বাচনী', full: 100 },
      { term: 'টিউটোরিয়াল ২', full: 20 },
      { term: 'নির্বাচনী', full: 100 },
    ];
  }
  return [
    { term: 'টিউটোরিয়াল ১', full: 20 },
    { term: 'অর্ধ-বার্ষিক', full: 100 },
    { term: 'টিউটোরিয়াল ২', full: 20 },
    { term: 'বার্ষিক', full: 100 },
  ];
}

export function sortClassesStandard(classes: SchoolClass[]): SchoolClass[] {
  const order = new Map(STANDARD_CLASSES.map((c, idx) => [c.name, idx]));
  return [...classes].sort((a, b) => {
    const ia = order.get(a.name.trim()) ?? 999;
    const ib = order.get(b.name.trim()) ?? 999;
    if (ia !== ib) return ia - ib;
    return a.name.localeCompare(b.name, 'bn');
  });
}

const STANDARD_CLASS_NAMES = new Set(STANDARD_CLASSES.map((c) => c.name));

export function isLegacyUnwantedClassName(name: string): boolean {
  return !STANDARD_CLASS_NAMES.has(name.trim());
}

export function toBnNumber(value: number | string): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatCurrencyBn(amount: number): string {
  return `৳ ${toBnNumber(Math.round(amount).toLocaleString('en-IN'))}`;
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateBn(isoDate?: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const months = [
    'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
    'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
  ];
  const mIdx = Number(parts[1]) - 1;
  if (mIdx < 0 || mIdx > 11) return isoDate;
  return `${toBnNumber(Number(parts[2]))} ${months[mIdx]} ${toBnNumber(parts[0])}`;
}

export function timestampToDateStr(ts: unknown): string {
  if (!ts) return '';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    const d = (ts as { toDate: () => Date }).toDate();
    return `${toBnNumber(d.getDate())}/${toBnNumber(d.getMonth() + 1)}/${toBnNumber(d.getFullYear())}`;
  }
  if (ts instanceof Date) {
    return `${toBnNumber(ts.getDate())}/${toBnNumber(ts.getMonth() + 1)}/${toBnNumber(ts.getFullYear())}`;
  }
  return '';
}

export function gradeForPercentage(pct: number): { gpa: number; grade: string } {
  if (pct >= 80) return { gpa: 5.0, grade: 'A+' };
  if (pct >= 70) return { gpa: 4.0, grade: 'A' };
  if (pct >= 60) return { gpa: 3.5, grade: 'A-' };
  if (pct >= 50) return { gpa: 3.0, grade: 'B' };
  if (pct >= 40) return { gpa: 2.0, grade: 'C' };
  if (pct >= 33) return { gpa: 1.0, grade: 'D' };
  return { gpa: 0.0, grade: 'F' };
}

export function letterGradeFromGpa(gpa: number, passed: boolean): string {
  if (!passed || gpa <= 0) return 'F';
  if (gpa >= 5.0) return 'A+';
  if (gpa >= 4.0) return 'A';
  if (gpa >= 3.5) return 'A-';
  if (gpa >= 3.0) return 'B';
  if (gpa >= 2.0) return 'C';
  return 'D';
}

export function attendanceBonusMarks(pct: number): number {
  const rounded = Math.round(pct);
  if (rounded >= 70) return 10;
  if (rounded >= 60) return 9;
  if (rounded >= 50) return 8;
  if (rounded >= 40) return 7;
  if (rounded >= 30) return 6;
  if (rounded >= 20) return 5;
  if (rounded >= 1) return 4;
  return 0;
}

export function computeStudentAttendanceStats(
  studentId: string,
  classId: string,
  attendance: AttendanceRecord[]
): { totalDays: number; presentDays: number; percentage: number; bonusMarks: number } {
  const classRecords = attendance.filter((a) => a.classId === classId);
  let totalDays = 0;
  let presentDays = 0;
  for (const rec of classRecords) {
    const st = rec.records?.[studentId];
    if (st) {
      totalDays += 1;
      if (st === 'PRESENT' || st === 'LEAVE') {
        presentDays += 1;
      }
    }
  }
  const percentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;
  return {
    totalDays,
    presentDays,
    percentage,
    bonusMarks: totalDays > 0 ? attendanceBonusMarks(percentage) : 0,
  };
}

export function isNineTenClassName(className: string): boolean {
  const n = className.trim();
  if (n.includes('আলিম')) return false;
  return n.includes('৯ম') || n.includes('নবম') || n.includes('১০') || n.includes('দশম');
}

export function isFourthSubject(
  className: string,
  subject: Pick<ExamSubject, 'name' | 'isOptional'>
): boolean {
  if (subject.isOptional) return true;
  const n = className.trim();
  const sub = subject.name.trim();
  if (n.includes('আলিম')) {
    if (n.includes('বিজ্ঞান')) return sub.includes('উচ্চতর গণিত');
    if (n.includes('মানবিক')) return sub.includes('ইসলামের ইতিহাস');
    return false;
  }
  if (!isNineTenClassName(n)) return false;
  if (n.includes('বিজ্ঞান')) {
    return sub.includes('উচ্চতর গণিত');
  }
  if (n.includes('মানবিক')) {
    return sub === 'কৃষি' || sub.startsWith('কৃষি ');
  }
  return false;
}

export function calculateResult(
  subjects: ExamSubject[],
  marks: Record<string, number>,
  className = ''
): { totalMarks: number; fullMarks: number; gpa: number; grade: string; passed: boolean } {
  if (subjects.length === 0) {
    return { totalMarks: 0, fullMarks: 100, gpa: 0, grade: 'F', passed: false };
  }
  let totalMarks = 0;
  let fullMarks = 0;
  let compulsoryGpaSum = 0;
  let compulsoryCount = 0;
  let optionalBonusGpa = 0;
  let allPassed = true;

  for (const subj of subjects) {
    const score = Math.max(0, Math.min(subj.fullMarks, Number(marks[subj.name] ?? 0)));
    totalMarks += score;
    fullMarks += subj.fullMarks;
    const pct = subj.fullMarks > 0 ? (score / subj.fullMarks) * 100 : 0;
    const passedSubj = score >= subj.passMarks;
    const subjGpa = passedSubj ? gradeForPercentage(pct).gpa : 0;

    if (isFourthSubject(className, subj)) {
      optionalBonusGpa += Math.max(0, subjGpa - 2);
    } else {
      compulsoryCount += 1;
      if (!passedSubj) {
        allPassed = false;
      } else {
        compulsoryGpaSum += subjGpa;
      }
    }
  }

  const avgGpa =
    allPassed && compulsoryCount > 0
      ? Math.min(5.0, Number(((compulsoryGpaSum + optionalBonusGpa) / compulsoryCount).toFixed(2)))
      : 0;
  const grade = letterGradeFromGpa(avgGpa, allPassed);
  return {
    totalMarks: Math.round(totalMarks * 10) / 10,
    fullMarks: Math.max(1, fullMarks),
    gpa: avgGpa,
    grade,
    passed: allPassed,
  };
}

export function isHalfMarksClassName(className: string): boolean {
  const n = className.trim();
  if (n.includes('আলিম') || n.includes('১০') || n.includes('দশম') || n.includes('৯ম') || n.includes('নবম')) {
    return false;
  }
  return (
    n.includes('৪র্থ') ||
    n.includes('চতুর্থ') ||
    n.includes('৫ম') ||
    n.includes('পঞ্চম') ||
    n.includes('৬ষ্ঠ') ||
    n.includes('ষষ্ঠ') ||
    n.includes('৭ম') ||
    n.includes('সপ্তম') ||
    n.includes('৮ম') ||
    n.includes('অষ্টম') ||
    /^[৪৫৬৭৮](\s|$)/.test(n)
  );
}

export function isFiftyMarksSubjectName(className: string, subjectName: string): boolean {
  const sub = subjectName.trim();
  if (isHalfMarksClassName(className)) {
    return sub.includes('২য়') || sub.includes('তথ্য ও যোগাযোগ প্রযুক্তি');
  }
  if (isNineTenClassName(className) && className.includes('মানবিক')) {
    return sub.toUpperCase() === 'ICT' || sub.includes('তথ্য ও যোগাযোগ প্রযুক্তি');
  }
  return false;
}

export function buildCombinedSheet(params: {
  cycleLabel: string;
  className: string;
  classId: string;
  students: Student[];
  tutorialExam: Exam | null;
  mainExam: Exam | null;
  results: StudentResult[];
  attendance: AttendanceRecord[];
  manualAttendanceOverrides?: Record<string, number>;
}): CombinedMarksheetSheet {
  const {
    cycleLabel,
    className,
    classId,
    students,
    tutorialExam,
    mainExam,
    results,
    attendance,
    manualAttendanceOverrides = {},
  } = params;

  const subjectSource = mainExam?.subjects?.length
    ? mainExam.subjects
    : tutorialExam?.subjects?.length
    ? tutorialExam.subjects
    : defaultSubjectsForClassName(className, 100);

  const subjectNames = subjectSource.map((s) => s.name);

  const rawRows: Omit<CombinedStudentRow, 'rank'>[] = students
    .filter((s) => s.classId === classId && s.status === 'ACTIVE')
    .map((st) => {
      const tutRes = tutorialExam
        ? results.find((r) => r.examId === tutorialExam.id && r.studentId === st.id)
        : undefined;
      const mainRes = mainExam
        ? results.find((r) => r.examId === mainExam.id && r.studentId === st.id)
        : undefined;

      const attStats = computeStudentAttendanceStats(st.id, classId, attendance);
      const overridePct = manualAttendanceOverrides[st.id];
      const effectivePct = overridePct !== undefined ? Math.max(0, Math.min(100, overridePct)) : attStats.percentage;
      const attMarks = overridePct !== undefined
        ? attendanceBonusMarks(effectivePct)
        : attStats.bonusMarks;

      let totalMarks = 0;
      let compulsoryGpaSum = 0;
      let compulsoryCount = 0;
      let optionalBonusGpa = 0;
      let allPassed = true;
      let subjectFullSum = 0;
      let mainFullWeightSum = 0;

      const subjects: CombinedSubjectBreakdown[] = subjectNames.map((subName) => {
        const tutSub = tutorialExam?.subjects.find((s) => s.name === subName);
        const mainSub = mainExam?.subjects.find((s) => s.name === subName);
        const tutFull = tutSub?.fullMarks || 20;
        const defaultSubFull = isFiftyMarksSubjectName(className, subName) ? 50 : 100;
        const mainFull = mainSub?.fullMarks || defaultSubFull;
        const subjectFull = mainFull === 50 || isFiftyMarksSubjectName(className, subName) ? 50 : 100;
        const isFifty = subjectFull === 50;
        const mainPercentWeight = isFifty ? 40 : 70;
        const mainScaledMax = isFifty ? 20 : 70;
        const isOptional = isFourthSubject(className, {
          name: subName,
          isOptional: mainSub?.isOptional || tutSub?.isOptional,
        });

        const tutRaw = Number(tutRes?.marks?.[subName] ?? 0);
        const mainRaw = Number(mainRes?.marks?.[subName] ?? 0);

        const tutScaled20 = tutFull > 0 ? Number(((tutRaw / tutFull) * 20).toFixed(1)) : 0;
        const mainScaled70 = mainFull > 0 ? Number(((mainRaw / mainFull) * mainScaledMax).toFixed(1)) : 0;
        const combinedTotal = Math.min(
          subjectFull,
          Number((tutScaled20 + mainScaled70 + attMarks).toFixed(1))
        );
        const passThreshold = Math.round(subjectFull * 0.33);
        const passed = combinedTotal >= passThreshold;
        const pct = subjectFull > 0 ? (combinedTotal / subjectFull) * 100 : 0;
        const subjGpa = passed ? gradeForPercentage(pct).gpa : 0;

        if (isOptional) {
          optionalBonusGpa += Math.max(0, subjGpa - 2);
        } else {
          compulsoryCount += 1;
          if (!passed) {
            allPassed = false;
          } else {
            compulsoryGpaSum += subjGpa;
          }
        }
        totalMarks += combinedTotal;
        subjectFullSum += subjectFull;
        mainFullWeightSum += mainScaledMax;

        return {
          subjectName: subName,
          subjectFull,
          mainPercentWeight,
          isOptional,
          tutorialRaw: tutRaw,
          tutorialFull: tutFull,
          tutorialScaled20: tutScaled20,
          mainRaw,
          mainFull,
          mainScaled70,
          attendanceMarks10: attMarks,
          combinedTotal,
          passed,
        };
      });

      const tutorialTotal20 = Number(
        subjects.reduce((sum, s) => sum + s.tutorialScaled20, 0).toFixed(1)
      );
      const mainTotal70 = Number(
        subjects.reduce((sum, s) => sum + s.mainScaled70, 0).toFixed(1)
      );
      const fullMarks = Math.max(1, subjectFullSum);
      const gpa =
        allPassed && compulsoryCount > 0
          ? Math.min(5.0, Number(((compulsoryGpaSum + optionalBonusGpa) / compulsoryCount).toFixed(2)))
          : 0;
      const grade = letterGradeFromGpa(gpa, allPassed);

      return {
        studentId: st.id,
        studentName: st.name,
        studentRoll: st.roll,
        fatherName: st.fatherName,
        motherName: st.motherName,
        attendanceDays: attStats.totalDays,
        presentDays: attStats.presentDays,
        attendancePct: effectivePct,
        attendanceMarks: attMarks,
        subjects,
        tutorialTotal20,
        tutorialFull20: Math.max(20, subjectNames.length * 20),
        mainTotal70,
        mainFull70: Math.max(20, mainFullWeightSum),
        totalMarks: Number(totalMarks.toFixed(1)),
        fullMarks,
        gpa,
        grade,
        passed: allPassed,
      };
    });

  const sortedForRank = [...rawRows].sort((a, b) => {
    if (a.passed !== b.passed) return a.passed ? -1 : 1;
    if (b.gpa !== a.gpa) return b.gpa - a.gpa;
    if (b.totalMarks !== a.totalMarks) return b.totalMarks - a.totalMarks;
    return String(a.studentRoll).localeCompare(String(b.studentRoll), undefined, { numeric: true });
  });

  const rankByStudent = new Map<string, number>();
  sortedForRank.forEach((r, idx) => rankByStudent.set(r.studentId, idx + 1));

  const rows: CombinedStudentRow[] = rawRows
    .map((r) => ({ ...r, rank: rankByStudent.get(r.studentId) ?? 1 }))
    .sort((a, b) => String(a.studentRoll).localeCompare(String(b.studentRoll), undefined, { numeric: true }));

  return {
    cycleLabel,
    className,
    academicYear: mainExam?.academicYear || tutorialExam?.academicYear || String(new Date().getFullYear()),
    tutorialExamName: tutorialExam?.name || 'টিউটোরিয়াল',
    mainExamName: mainExam?.name || 'মূল পরীক্ষা',
    subjectNames,
    rows,
  };
}

export function buildFinalMarksheetSheet(params: {
  className: string;
  classId: string;
  students: Student[];
  tut1Exam: Exam | null;
  halfExam: Exam | null;
  tut2Exam: Exam | null;
  annualExam: Exam | null;
  results: StudentResult[];
  attendance: AttendanceRecord[];
  manualAttendanceOverrides?: Record<string, number>;
}): FinalMarksheetSheet {
  const {
    className,
    classId,
    students,
    tut1Exam,
    halfExam,
    tut2Exam,
    annualExam,
    results,
    attendance,
    manualAttendanceOverrides = {},
  } = params;

  const subjectSource =
    annualExam?.subjects?.length
      ? annualExam.subjects
      : halfExam?.subjects?.length
      ? halfExam.subjects
      : tut2Exam?.subjects?.length
      ? tut2Exam.subjects
      : tut1Exam?.subjects?.length
      ? tut1Exam.subjects
      : defaultSubjectsForClassName(className, 100);

  const subjectNames = subjectSource.map((s) => s.name);

  const hasHalfYearly = Boolean(
    (halfExam && results.some((r) => r.examId === halfExam.id)) ||
      (tut1Exam && results.some((r) => r.examId === tut1Exam.id))
  );
  const hasAnnual = Boolean(
    (annualExam && results.some((r) => r.examId === annualExam.id)) ||
      (tut2Exam && results.some((r) => r.examId === tut2Exam.id))
  );

  const rawRows: Omit<FinalStudentRow, 'rank'>[] = students
    .filter((s) => s.classId === classId && s.status === 'ACTIVE')
    .map((st) => {
      const tut1Res = tut1Exam ? results.find((r) => r.examId === tut1Exam.id && r.studentId === st.id) : undefined;
      const halfRes = halfExam ? results.find((r) => r.examId === halfExam.id && r.studentId === st.id) : undefined;
      const tut2Res = tut2Exam ? results.find((r) => r.examId === tut2Exam.id && r.studentId === st.id) : undefined;
      const annRes = annualExam ? results.find((r) => r.examId === annualExam.id && r.studentId === st.id) : undefined;

      const attStats = computeStudentAttendanceStats(st.id, classId, attendance);
      const overridePct = manualAttendanceOverrides[st.id];
      const effectivePct =
        overridePct !== undefined ? Math.max(0, Math.min(100, overridePct)) : attStats.percentage;
      const attMarks =
        overridePct !== undefined ? attendanceBonusMarks(effectivePct) : attStats.bonusMarks;

      let halfGrandTotal = 0;
      let annualGrandTotal = 0;
      let finalAverageTotal = 0;
      let subjectFullSum = 0;
      let compulsoryGpaSum = 0;
      let compulsoryCount = 0;
      let optionalBonusGpa = 0;
      let allPassed = true;

      const subjects: FinalSubjectRow[] = subjectNames.map((subName) => {
        const defaultSubFull = isFiftyMarksSubjectName(className, subName) ? 50 : 100;
        const tut1Sub = tut1Exam?.subjects.find((s) => s.name === subName);
        const halfSub = halfExam?.subjects.find((s) => s.name === subName);
        const tut2Sub = tut2Exam?.subjects.find((s) => s.name === subName);
        const annSub = annualExam?.subjects.find((s) => s.name === subName);
        const tut1Full = tut1Sub?.fullMarks || 20;
        const halfFull = halfSub?.fullMarks || defaultSubFull;
        const tut2Full = tut2Sub?.fullMarks || 20;
        const annFull = annSub?.fullMarks || defaultSubFull;

        const subjectFull =
          halfFull === 50 || annFull === 50 || isFiftyMarksSubjectName(className, subName) ? 50 : 100;
        const isFifty = subjectFull === 50;
        const mainPercentWeight = isFifty ? 40 : 70;
        const mainScaledMax = isFifty ? 20 : 70;
        const isOptional = isFourthSubject(className, {
          name: subName,
          isOptional: annSub?.isOptional || halfSub?.isOptional || tut2Sub?.isOptional || tut1Sub?.isOptional,
        });

        const tut1Raw = Number(tut1Res?.marks?.[subName] ?? 0);
        const halfMainRaw = Number(halfRes?.marks?.[subName] ?? 0);
        const tut2Raw = Number(tut2Res?.marks?.[subName] ?? 0);
        const annualMainRaw = Number(annRes?.marks?.[subName] ?? 0);

        const halfTutorial20 = tut1Full > 0 ? Math.round((tut1Raw / tut1Full) * 20) : 0;
        const halfMainScaled70 = halfFull > 0 ? Math.round((halfMainRaw / halfFull) * mainScaledMax) : 0;
        const halfAttendance10 = tut1Res || halfRes ? attMarks : 0;
        const halfTotal100 = Math.min(subjectFull, halfTutorial20 + halfMainScaled70 + halfAttendance10);

        const annualTutorial20 = tut2Full > 0 ? Math.round((tut2Raw / tut2Full) * 20) : 0;
        const annualMainScaled70 = annFull > 0 ? Math.round((annualMainRaw / annFull) * mainScaledMax) : 0;
        const annualAttendance10 = tut2Res || annRes ? attMarks : 0;
        const annualTotal100 = Math.min(subjectFull, annualTutorial20 + annualMainScaled70 + annualAttendance10);

        const averageTotal100 =
          hasHalfYearly && hasAnnual
            ? Math.round((halfTotal100 + annualTotal100) / 2)
            : hasAnnual
            ? annualTotal100
            : halfTotal100;

        const passThreshold = Math.round(subjectFull * 0.33);
        const passed = averageTotal100 >= passThreshold;
        const pct = subjectFull > 0 ? (averageTotal100 / subjectFull) * 100 : 0;
        const subjGpa = passed ? gradeForPercentage(pct).gpa : 0;

        if (isOptional) {
          optionalBonusGpa += Math.max(0, subjGpa - 2);
        } else {
          compulsoryCount += 1;
          if (!passed) {
            allPassed = false;
          } else {
            compulsoryGpaSum += subjGpa;
          }
        }

        halfGrandTotal += halfTotal100;
        annualGrandTotal += annualTotal100;
        finalAverageTotal += averageTotal100;
        subjectFullSum += subjectFull;

        return {
          subjectName: subName,
          subjectFull,
          mainPercentWeight,
          isOptional,
          halfTutorial20,
          halfMainRaw,
          halfMainScaled70,
          halfAttendance10,
          halfTotal100,
          annualTutorial20,
          annualMainRaw,
          annualMainScaled70,
          annualAttendance10,
          annualTotal100,
          averageTotal100,
          passed,
        };
      });

      const fullMarks = Math.max(50, subjectFullSum);
      const gpa =
        allPassed && compulsoryCount > 0
          ? Math.min(5.0, Number(((compulsoryGpaSum + optionalBonusGpa) / compulsoryCount).toFixed(2)))
          : 0;
      const grade = letterGradeFromGpa(gpa, allPassed);

      return {
        studentId: st.id,
        studentName: st.name,
        studentRoll: st.roll,
        fatherName: st.fatherName,
        motherName: st.motherName,
        attendancePct: effectivePct,
        attendanceMarks: attMarks,
        subjects,
        halfGrandTotal,
        annualGrandTotal,
        finalAverageTotal,
        fullMarks,
        gpa,
        grade,
        passed: allPassed,
      };
    });

  const sortedForRank = [...rawRows].sort((a, b) => {
    if (a.passed !== b.passed) return a.passed ? -1 : 1;
    if (b.finalAverageTotal !== a.finalAverageTotal) return b.finalAverageTotal - a.finalAverageTotal;
    if (b.gpa !== a.gpa) return b.gpa - a.gpa;
    return String(a.studentRoll).localeCompare(String(b.studentRoll), undefined, { numeric: true });
  });

  const rankByStudent = new Map<string, number>();
  sortedForRank.forEach((r, idx) => rankByStudent.set(r.studentId, idx + 1));

  const rows: FinalStudentRow[] = rawRows
    .map((r) => ({ ...r, rank: rankByStudent.get(r.studentId) ?? 1 }))
    .sort((a, b) => String(a.studentRoll).localeCompare(String(b.studentRoll), undefined, { numeric: true }));

  return {
    className,
    academicYear:
      annualExam?.academicYear ||
      halfExam?.academicYear ||
      tut1Exam?.academicYear ||
      String(new Date().getFullYear()),
    hasHalfYearly,
    hasAnnual,
    subjectNames,
    rows,
  };
}

export function buildMeritList(results: StudentResult[]): MeritEntry[] {
  const sorted = [...results].sort((a, b) => {
    if (a.passed !== b.passed) return a.passed ? -1 : 1;
    if (b.gpa !== a.gpa) return b.gpa - a.gpa;
    if (b.totalMarks !== a.totalMarks) return b.totalMarks - a.totalMarks;
    return String(a.studentRoll).localeCompare(String(b.studentRoll), undefined, { numeric: true });
  });

  return sorted.map((r, i) => ({
    rank: i + 1,
    studentId: r.studentId,
    studentName: r.studentName,
    studentRoll: r.studentRoll,
    totalMarks: r.totalMarks,
    fullMarks: r.fullMarks,
    percentage: r.fullMarks > 0 ? Number(((r.totalMarks / r.fullMarks) * 100).toFixed(1)) : 0,
    gpa: r.gpa,
    grade: r.grade,
    passed: r.passed,
  }));
}

export function generateSeatRooms(
  students: Student[],
  roomPrefix: string,
  perRoom: number
): { roomName: string; seats: Student[] }[] {
  const sorted = [...students].sort((a, b) =>
    String(a.roll).localeCompare(String(b.roll), undefined, { numeric: true })
  );
  const safePerRoom = Math.max(1, Math.min(200, perRoom));
  const rooms: { roomName: string; seats: Student[] }[] = [];
  for (let i = 0; i < sorted.length; i += safePerRoom) {
    rooms.push({
      roomName: `${roomPrefix || 'কক্ষ'} ${toBnNumber(rooms.length + 1)}`,
      seats: sorted.slice(i, i + safePerRoom),
    });
  }
  return rooms;
}

export function chunkArray<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out;
}

export function generateJoinCode(schoolName: string): string {
  const letters = schoolName.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3);
  const prefix = letters.length === 3 ? letters : 'MAD';
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${rand}`;
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

export const OFFICIAL_SMS_SENDER_PHONE = '01309116057';

export function isPrimaryPresetClassName(className: string): boolean {
  const n = className.trim();
  if (n.includes('আলিম')) {
    return n.includes('বিজ্ঞান') || n.includes('মানবিক');
  }
  return (
    n.includes('শিশু') ||
    n.includes('১ম') ||
    n.includes('প্রথম') ||
    n.includes('২য়') ||
    n.includes('দ্বিতীয়') ||
    n.includes('৩য়') ||
    n.includes('তৃতীয়') ||
    n.includes('৪র্থ') ||
    n.includes('চতুর্থ') ||
    n.includes('৫ম') ||
    n.includes('পঞ্চম') ||
    n.includes('৬ষ্ঠ') ||
    n.includes('ষষ্ঠ') ||
    n.includes('৭ম') ||
    n.includes('সপ্তম') ||
    n.includes('৮ম') ||
    n.includes('অষ্টম') ||
    isNineTenClassName(n) ||
    /^[১২৩৪৫৬৭৮৯](\s|$)/.test(n)
  );
}

export function defaultSubjectsForClassName(className: string, fullMarks = 100): ExamSubject[] {
  const n = className.trim();
  const isTutorialFull = fullMarks === 20;
  const makeList = (names: string[], optionalNames: string[] = []): ExamSubject[] =>
    names.map((name) => {
      const subFull = isTutorialFull
        ? 20
        : isFiftyMarksSubjectName(n, name)
          ? Math.max(1, Math.round(fullMarks / 2))
          : fullMarks;
      const subPass = isTutorialFull ? 7 : Math.round(subFull * 0.33);
      return optionalNames.includes(name)
        ? { name, fullMarks: subFull, passMarks: subPass, isOptional: true }
        : { name, fullMarks: subFull, passMarks: subPass };
    });

  if (n.includes('আলিম')) {
    if (n.includes('বিজ্ঞান')) {
      return makeList(
        [
          'আরবি',
          'কুরআন',
          'হাদীস',
          'ফিকাহ',
          'বাংলা ১ম',
          'বাংলা ২য়',
          'ইংরেজি ১ম',
          'ইংরেজি ২য়',
          'ICT',
          'পদার্থ ১ম',
          'পদার্থ ২য়',
          'রসায়ন ১ম',
          'রসায়ন ২য়',
          'জীব ১ম',
          'জীব ২য়',
          'উচ্চতর গণিত ১ম',
          'উচ্চতর গণিত ২য়',
        ],
        ['উচ্চতর গণিত ১ম', 'উচ্চতর গণিত ২য়']
      );
    }
    return makeList(
      [
        'আরবি ১ম',
        'আরবি ২য়',
        'কুরআন',
        'হাদীস',
        'ফিকাহ ১ম',
        'ফিকাহ ২য়',
        'বাংলা ১ম',
        'বাংলা ২য়',
        'ইংরেজি ১ম',
        'ইংরেজি ২য়',
        'ICT',
        'পৌরনীতি ১ম',
        'পৌরনীতি ২য়',
        'ইসলামের ইতিহাস',
      ],
      ['ইসলামের ইতিহাস']
    );
  }
  if (isNineTenClassName(n)) {
    if (n.includes('বিজ্ঞান')) {
      return makeList(
        [
          'আরবি ১ম',
          'আরবি ২য়',
          'কুরআন',
          'আকাইদ',
          'হাদীস',
          'বাংলা ১ম',
          'বাংলা ২য়',
          'ইংরেজি ১ম',
          'ইংরেজি ২য়',
          'সাধারণ গণিত',
          'পদার্থ',
          'রসায়ন',
          'জীব',
          'উচ্চতর গণিত',
        ],
        ['উচ্চতর গণিত']
      );
    }
    return makeList(
      [
        'আরবি ১ম',
        'আরবি ২য়',
        'কুরআন',
        'আকাইদ',
        'হাদীস',
        'বাংলা ১ম',
        'বাংলা ২য়',
        'ইংরেজি ১ম',
        'ইংরেজি ২য়',
        'সাধারণ গণিত',
        'ইসলামের ইতিহাস',
        'ICT',
        'কৃষি',
      ],
      ['কৃষি']
    );
  }
  if (n.includes('বিজ্ঞান')) {
    return makeList(
      [
        'আরবি ১ম',
        'আরবি ২য়',
        'কুরআন',
        'আকাইদ',
        'হাদীস',
        'বাংলা ১ম',
        'বাংলা ২য়',
        'ইংরেজি ১ম',
        'ইংরেজি ২য়',
        'সাধারণ গণিত',
        'পদার্থ',
        'রসায়ন',
        'জীব',
        'উচ্চতর গণিত',
      ],
      ['উচ্চতর গণিত']
    );
  }
  if (n.includes('মানবিক')) {
    return makeList(
      [
        'আরবি ১ম',
        'আরবি ২য়',
        'কুরআন',
        'আকাইদ',
        'হাদীস',
        'বাংলা ১ম',
        'বাংলা ২য়',
        'ইংরেজি ১ম',
        'ইংরেজি ২য়',
        'সাধারণ গণিত',
        'ইসলামের ইতিহাস',
        'ICT',
        'কৃষি',
      ],
      ['কৃষি']
    );
  }
  if (n.includes('শিশু')) {
    return makeList(['আরবি', 'বাংলা', 'ইংরেজি', 'গণিত']);
  }
  if (
    n.includes('১ম') ||
    n.includes('প্রথম') ||
    /^১(\s|$)/.test(n) ||
    n.includes('২য়') ||
    n.includes('দ্বিতীয়') ||
    /^২(\s|$)/.test(n)
  ) {
    return makeList(['আরবি', 'কুরআন', 'আকাইদ', 'বাংলা', 'ইংরেজি', 'গণিত']);
  }
  if (n.includes('৩য়') || n.includes('তৃতীয়') || /^৩(\s|$)/.test(n)) {
    return makeList([
      'আরবি',
      'কুরআন',
      'আকাইদ',
      'বাংলা',
      'ইংরেজি',
      'গণিত',
      'সাধারণ বিজ্ঞান',
      'বাংলাদেশ ও বিশ্বপরিচয়',
    ]);
  }
  if (
    n.includes('৪র্থ') ||
    n.includes('চতুর্থ') ||
    /^৪(\s|$)/.test(n) ||
    n.includes('৫ম') ||
    n.includes('পঞ্চম') ||
    /^৫(\s|$)/.test(n)
  ) {
    return makeList([
      'আরবি ১ম',
      'আরবি ২য়',
      'কুরআন',
      'আকাইদ',
      'বাংলা',
      'ইংরেজি',
      'গণিত',
      'সাধারণ বিজ্ঞান',
      'বাংলাদেশ ও বিশ্বপরিচয়',
    ]);
  }
  if (
    n.includes('৬ষ্ঠ') ||
    n.includes('ষষ্ঠ') ||
    /^৬(\s|$)/.test(n) ||
    n.includes('৭ম') ||
    n.includes('সপ্তম') ||
    /^৭(\s|$)/.test(n) ||
    n.includes('৮ম') ||
    n.includes('অষ্টম') ||
    /^৮(\s|$)/.test(n)
  ) {
    return makeList([
      'আরবি ১ম',
      'আরবি ২য়',
      'কুরআন',
      'আকাইদ',
      'বাংলা ১ম',
      'বাংলা ২য়',
      'ইংরেজি ১ম',
      'ইংরেজি ২য়',
      'গণিত',
      'সাধারণ বিজ্ঞান',
      'বাংলাদেশ ও বিশ্বপরিচয়',
      'কৃষি',
      'তথ্য ও যোগাযোগ প্রযুক্তি',
    ]);
  }
  return makeList(['আরবি', 'কুরআন', 'আকাইদ', 'বাংলা', 'ইংরেজি', 'গণিত']);
}

export function defaultSubjectsForClass(): ExamSubject[] {
  return defaultSubjectsForClassName('১ম শ্রেণী', 100);
}

export function examSubjectNames(exam: Exam): string[] {
  return exam.subjects.map((s) => s.name);
}

export function generateReceiptNo(): string {
  const now = new Date();
  const yr = String(now.getFullYear()).slice(-2);
  const mo = String(now.getMonth() + 1).padStart(2, '0');
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `RCP-${yr}${mo}-${rand}`;
}
