export type UserRole = 'ADMIN' | 'TEACHER';
export type Gender = 'MALE' | 'FEMALE';
export type StudentStatus = 'ACTIVE' | 'INACTIVE' | 'GRADUATED';
export type AdmissionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LEAVE';
export type PaymentMethod = 'CASH' | 'BKASH' | 'NAGAD' | 'ROCKET' | 'BANK';
export type PaymentStatus = 'PAID' | 'PARTIAL' | 'DUE';
export type NoticeCategory = 'GENERAL' | 'EXAM' | 'HOLIDAY' | 'FEE' | 'URGENT';
export type SmsType = 'ABSENT' | 'RESULT' | 'FEE' | 'NOTICE' | 'GENERAL';
export type SmsStatus = 'OPENED' | 'SENT' | 'DRAFT';
export type SeatPlanLayoutMode = 'ROOM_WISE' | 'CARDS_9_PER_PAGE';

export type PortalTab =
  | 'dashboard'
  | 'students'
  | 'admissions'
  | 'attendance'
  | 'exams'
  | 'fees'
  | 'notices'
  | 'teachers';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  activeSchoolId?: string;
  updatedAt?: unknown;
}

export interface School {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  code?: string;
  joinCode: string;
  establishedYear?: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PortalSettings {
  bkashNumber?: string;
  nagadNumber?: string;
  rocketNumber?: string;
  paymentInstruction?: string;
  autoSmsEnabled: boolean;
  smsSenderName?: string;
  smsSenderPhone?: string;
  updatedAt?: unknown;
}

export interface Member {
  id: string;
  uid: string;
  name: string;
  designation?: string;
  phone?: string;
  email?: string;
  role: UserRole;
  assignedClassId?: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JoinRequest {
  id: string;
  uid: string;
  name: string;
  email: string;
  phone?: string;
  designation?: string;
  status: AdmissionStatus;
  createdAt?: unknown;
}

export interface SchoolClass {
  id: string;
  name: string;
  section?: string;
  academicYear: string;
  teacherName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Student {
  id: string;
  classId: string;
  name: string;
  roll: string;
  fatherName?: string;
  motherName?: string;
  guardianPhone?: string;
  address?: string;
  gender?: Gender;
  status: StudentStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Admission {
  id: string;
  classId: string;
  studentName: string;
  fatherName?: string;
  motherName?: string;
  guardianPhone?: string;
  address?: string;
  previousSchool?: string;
  gender?: Gender;
  appliedDate: string;
  status: AdmissionStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  classId: string;
  date: string;
  records: Record<string, AttendanceStatus>;
  updatedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Holiday {
  id: string;
  title: string;
  date: string;
  note?: string;
  createdAt?: unknown;
}

export interface ExamSubject {
  name: string;
  fullMarks: number;
  passMarks: number;
  isOptional?: boolean;
}

export interface Exam {
  id: string;
  classId: string;
  name: string;
  term?: string;
  academicYear: string;
  examDate?: string;
  subjects: ExamSubject[];
  published: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentResult {
  id: string;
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
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClassFeeConfig {
  id: string;
  classId: string;
  admissionFee: number;
  monthlyFee: number;
  examFee: number;
  otherFee: number;
  totalAnnualFee: number;
  updatedAt?: unknown;
}

export interface FeePayment {
  id: string;
  classId: string;
  studentId: string;
  studentName: string;
  studentRoll: string;
  receiptNo: string;
  amount: number;
  category: string;
  method: PaymentMethod;
  monthLabel?: string;
  status: PaymentStatus;
  note?: string;
  paidDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  category: NoticeCategory;
  isLiveBanner: boolean;
  authorName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SmsLog {
  id: string;
  recipientName: string;
  phone: string;
  message: string;
  type: SmsType;
  status: SmsStatus;
  sentBy?: string;
  createdAt?: unknown;
}

export interface MeritEntry {
  rank: number;
  studentId: string;
  studentName: string;
  studentRoll: string;
  totalMarks: number;
  fullMarks: number;
  percentage: number;
  gpa: number;
  grade: string;
  passed: boolean;
}

export type ExamTermPreset =
  | 'টিউটোরিয়াল ১'
  | 'অর্ধ-বার্ষিক'
  | 'টিউটোরিয়াল ২'
  | 'বার্ষিক'
  | 'প্রাক নির্বাচনী'
  | 'নির্বাচনী'
  | 'অন্যান্য';

export interface CombinedSubjectBreakdown {
  subjectName: string;
  subjectFull: number;
  mainPercentWeight: number;
  isOptional?: boolean;
  tutorialRaw: number;
  tutorialFull: number;
  tutorialScaled20: number;
  mainRaw: number;
  mainFull: number;
  mainScaled70: number;
  attendanceMarks10: number;
  combinedTotal: number;
  passed: boolean;
}

export interface CombinedStudentRow {
  studentId: string;
  studentName: string;
  studentRoll: string;
  fatherName?: string;
  motherName?: string;
  attendanceDays: number;
  presentDays: number;
  attendancePct: number;
  attendanceMarks: number;
  subjects: CombinedSubjectBreakdown[];
  tutorialTotal20: number;
  tutorialFull20: number;
  mainTotal70: number;
  mainFull70: number;
  totalMarks: number;
  fullMarks: number;
  gpa: number;
  grade: string;
  passed: boolean;
  rank: number;
}

export interface CombinedMarksheetSheet {
  cycleLabel: string;
  className: string;
  academicYear: string;
  tutorialExamName: string;
  mainExamName: string;
  subjectNames: string[];
  rows: CombinedStudentRow[];
}

export interface FinalSubjectRow {
  subjectName: string;
  subjectFull: number;
  mainPercentWeight: number;
  isOptional?: boolean;
  halfTutorial20: number;
  halfMainRaw: number;
  halfMainScaled70: number;
  halfAttendance10: number;
  halfTotal100: number;
  annualTutorial20: number;
  annualMainRaw: number;
  annualMainScaled70: number;
  annualAttendance10: number;
  annualTotal100: number;
  averageTotal100: number;
  passed: boolean;
}

export interface FinalStudentRow {
  studentId: string;
  studentName: string;
  studentRoll: string;
  fatherName?: string;
  motherName?: string;
  attendancePct: number;
  attendanceMarks: number;
  subjects: FinalSubjectRow[];
  halfGrandTotal: number;
  annualGrandTotal: number;
  finalAverageTotal: number;
  fullMarks: number;
  gpa: number;
  grade: string;
  passed: boolean;
  rank: number;
}

export interface FinalMarksheetSheet {
  className: string;
  academicYear: string;
  hasHalfYearly: boolean;
  hasAnnual: boolean;
  subjectNames: string[];
  rows: FinalStudentRow[];
}

export const FIELD_LIMITS = {
  schoolName: 160,
  address: 240,
  phone: 32,
  email: 160,
  code: 40,
  joinCode: 16,
  personName: 120,
  designation: 80,
  className: 80,
  roll: 24,
  examName: 120,
  noticeTitle: 140,
  noticeBody: 1500,
  smsMessage: 500,
  note: 200,
  subjectsMax: 20,
} as const;
