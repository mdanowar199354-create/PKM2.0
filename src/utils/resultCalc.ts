import type { Exam, ExamSubject, MeritEntry, Student, StudentResult } from '../types/madrasa';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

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

export function calculateResult(
  subjects: ExamSubject[],
  marks: Record<string, number>
): { totalMarks: number; fullMarks: number; gpa: number; grade: string; passed: boolean } {
  if (subjects.length === 0) {
    return { totalMarks: 0, fullMarks: 100, gpa: 0, grade: 'F', passed: false };
  }
  let totalMarks = 0;
  let fullMarks = 0;
  let gpaSum = 0;
  let allPassed = true;

  for (const subj of subjects) {
    const score = Math.max(0, Math.min(subj.fullMarks, Number(marks[subj.name] ?? 0)));
    totalMarks += score;
    fullMarks += subj.fullMarks;
    const pct = subj.fullMarks > 0 ? (score / subj.fullMarks) * 100 : 0;
    const passedSubj = score >= subj.passMarks;
    if (!passedSubj) {
      allPassed = false;
      gpaSum += 0;
    } else {
      gpaSum += gradeForPercentage(pct).gpa;
    }
  }

  const avgGpa = allPassed ? Number((gpaSum / subjects.length).toFixed(2)) : 0;
  const grade = letterGradeFromGpa(avgGpa, allPassed);
  return {
    totalMarks: Math.round(totalMarks * 10) / 10,
    fullMarks: Math.max(1, fullMarks),
    gpa: avgGpa,
    grade,
    passed: allPassed,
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

export function buildSmsUrl(phone: string, message: string): string {
  const cleanPhone = phone.replace(/[^\d+]/g, '');
  const encoded = encodeURIComponent(message);
  return `sms:${cleanPhone}?body=${encoded}`;
}

export function defaultSubjectsForClass(): ExamSubject[] {
  return [
    { name: 'কুরআন মাজীদ', fullMarks: 100, passMarks: 33 },
    { name: 'আরবি', fullMarks: 100, passMarks: 33 },
    { name: 'বাংলা', fullMarks: 100, passMarks: 33 },
    { name: 'গণিত', fullMarks: 100, passMarks: 33 },
    { name: 'ইংরেজি', fullMarks: 100, passMarks: 33 },
  ];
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
