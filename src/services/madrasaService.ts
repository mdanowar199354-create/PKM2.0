import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  FIELD_LIMITS,
  type Admission,
  type AdmissionStatus,
  type AttendanceStatus,
  type ClassFeeConfig,
  type Exam,
  type FeePayment,
  type Gender,
  type Holiday,
  type JoinRequest,
  type Member,
  type Notice,
  type PaymentMethod,
  type PaymentStatus,
  type PortalSettings,
  type School,
  type SchoolClass,
  type SmsLog,
  type SmsStatus,
  type SmsType,
  type Student,
  type StudentResult,
  type StudentStatus,
  type UserProfile,
  type UserRole,
} from '../types/madrasa';
import { generateJoinCode, sanitizeId } from '../utils/resultCalc';

const clip = (val: string | undefined, max: number): string => (val ?? '').trim().slice(0, max);

function newId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(uid: string, data: { email: string; displayName: string; activeSchoolId?: string }): Promise<void> {
  const path = `users/${uid}`;
  try {
    const existing = await getDoc(doc(db, 'users', uid));
    const payload: Record<string, unknown> = {
      uid,
      email: clip(data.email, FIELD_LIMITS.email) || 'user@example.com',
      displayName: clip(data.displayName, FIELD_LIMITS.personName) || 'শিক্ষক',
      updatedAt: serverTimestamp(),
    };
    if (data.activeSchoolId) {
      payload.activeSchoolId = sanitizeId(data.activeSchoolId);
    }
    if (existing.exists()) {
      await updateDoc(doc(db, 'users', uid), {
        email: payload.email,
        displayName: payload.displayName,
        ...(data.activeSchoolId ? { activeSchoolId: payload.activeSchoolId } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', uid), payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function findOwnedSchools(uid: string): Promise<School[]> {
  const path = 'schools';
  try {
    const q = query(collection(db, 'schools'), where('ownerId', '==', uid), limit(10));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<School, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSchoolWithAdmin(input: {
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  code?: string;
  establishedYear?: string;
  ownerName: string;
  ownerEmail: string;
}): Promise<School> {
  const user = auth.currentUser;
  if (!user) throw new Error('লগইন করা নেই।');
  const schoolId = newId('sch');
  const joinCode = generateJoinCode(input.name);
  const path = `schools/${schoolId}`;

  try {
    const schoolPayload = {
      name: clip(input.name, FIELD_LIMITS.schoolName),
      address: clip(input.address, FIELD_LIMITS.address),
      phone: clip(input.phone, FIELD_LIMITS.phone),
      email: clip(input.email || input.ownerEmail, FIELD_LIMITS.email),
      code: clip(input.code, FIELD_LIMITS.code),
      joinCode,
      establishedYear: clip(input.establishedYear, 10),
      ownerId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'schools', schoolId), schoolPayload);

    await setDoc(doc(db, 'schools', schoolId, 'members', user.uid), {
      uid: user.uid,
      name: clip(input.ownerName, FIELD_LIMITS.personName) || 'প্রধান শিক্ষক',
      designation: 'প্রধান শিক্ষক / মুহতামিম',
      phone: clip(input.phone, FIELD_LIMITS.phone),
      email: clip(input.ownerEmail, FIELD_LIMITS.email),
      role: 'ADMIN' as UserRole,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'schoolCodes', joinCode), {
      schoolId,
      schoolName: schoolPayload.name,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'schools', schoolId, 'settings', 'portal'), {
      bkashNumber: '',
      nagadNumber: '',
      rocketNumber: '',
      paymentInstruction: 'পেমেন্ট করার পর ট্রানজেকশন আইডি অফিসে জমা দিন।',
      autoSmsEnabled: true,
      smsSenderName: schoolPayload.name.slice(0, 60),
      smsSenderPhone: schoolPayload.phone,
      updatedAt: serverTimestamp(),
    });

    // Starter classes for immediate productivity (3 docs)
    const starterClasses = [
      { id: newId('cls'), name: 'নূরানী বিভাগ', section: 'ক' },
      { id: newId('cls'), name: 'নাজেরা বিভাগ', section: 'ক' },
      { id: newId('cls'), name: 'হিফয বিভাগ', section: 'ক' },
    ];
    const year = String(new Date().getFullYear());
    const batch = writeBatch(db);
    for (const c of starterClasses) {
      batch.set(doc(db, 'schools', schoolId, 'classes', c.id), {
        name: c.name,
        section: c.section,
        academicYear: year,
        teacherName: schoolPayload.name ? clip(input.ownerName, 100) : '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    await saveUserProfile(user.uid, {
      email: input.ownerEmail,
      displayName: input.ownerName,
      activeSchoolId: schoolId,
    });

    return {
      id: schoolId,
      ...schoolPayload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function lookupSchoolCode(rawCode: string): Promise<{ schoolId: string; schoolName: string } | null> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!code || code.length < 4) return null;
  const path = `schoolCodes/${code}`;
  try {
    const snap = await getDoc(doc(db, 'schoolCodes', code));
    if (!snap.exists()) return null;
    const d = snap.data();
    return { schoolId: String(d.schoolId), schoolName: String(d.schoolName) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitJoinRequest(schoolId: string, input: {
  name: string;
  email: string;
  phone?: string;
  designation?: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('লগইন করা নেই।');
  const path = `schools/${schoolId}/joinRequests/${user.uid}`;
  try {
    await setDoc(doc(db, 'schools', schoolId, 'joinRequests', user.uid), {
      uid: user.uid,
      name: clip(input.name, FIELD_LIMITS.personName),
      email: clip(input.email, FIELD_LIMITS.email),
      phone: clip(input.phone, FIELD_LIMITS.phone),
      designation: clip(input.designation || 'সহকারী শিক্ষক', FIELD_LIMITS.designation),
      status: 'PENDING',
      createdAt: serverTimestamp(),
    });
    await saveUserProfile(user.uid, {
      email: input.email,
      displayName: input.name,
      activeSchoolId: schoolId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function getMemberDoc(schoolId: string, uid: string): Promise<Member | null> {
  const path = `schools/${schoolId}/members/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'schools', schoolId, 'members', uid));
    return snap.exists() ? ({ id: snap.id, ...(snap.data() as Omit<Member, 'id'>) }) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getMyJoinRequest(schoolId: string, uid: string): Promise<JoinRequest | null> {
  const path = `schools/${schoolId}/joinRequests/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'schools', schoolId, 'joinRequests', uid));
    return snap.exists() ? ({ id: snap.id, ...(snap.data() as Omit<JoinRequest, 'id'>) }) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateSchoolInfo(schoolId: string, input: {
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  code?: string;
  establishedYear?: string;
}, joinCode?: string): Promise<void> {
  const path = `schools/${schoolId}`;
  try {
    const cleanName = clip(input.name, FIELD_LIMITS.schoolName);
    await updateDoc(doc(db, 'schools', schoolId), {
      name: cleanName,
      address: clip(input.address, FIELD_LIMITS.address),
      phone: clip(input.phone, FIELD_LIMITS.phone),
      email: clip(input.email, FIELD_LIMITS.email),
      code: clip(input.code, FIELD_LIMITS.code),
      establishedYear: clip(input.establishedYear, 10),
      updatedAt: serverTimestamp(),
    });
    if (joinCode) {
      await updateDoc(doc(db, 'schoolCodes', joinCode), { schoolName: cleanName }).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function savePortalSettings(schoolId: string, settings: Omit<PortalSettings, 'updatedAt'>): Promise<void> {
  const path = `schools/${schoolId}/settings/portal`;
  try {
    const payload = {
      bkashNumber: clip(settings.bkashNumber, FIELD_LIMITS.phone),
      nagadNumber: clip(settings.nagadNumber, FIELD_LIMITS.phone),
      rocketNumber: clip(settings.rocketNumber, FIELD_LIMITS.phone),
      paymentInstruction: clip(settings.paymentInstruction, 300),
      autoSmsEnabled: Boolean(settings.autoSmsEnabled),
      smsSenderName: clip(settings.smsSenderName, 60),
      smsSenderPhone: clip(settings.smsSenderPhone, FIELD_LIMITS.phone),
      updatedAt: serverTimestamp(),
    };
    const existing = await getDoc(doc(db, 'schools', schoolId, 'settings', 'portal'));
    if (existing.exists()) {
      await updateDoc(doc(db, 'schools', schoolId, 'settings', 'portal'), payload);
    } else {
      await setDoc(doc(db, 'schools', schoolId, 'settings', 'portal'), payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function approveJoinRequest(schoolId: string, req: JoinRequest, role: UserRole): Promise<void> {
  const path = `schools/${schoolId}/members/${req.uid}`;
  try {
    await setDoc(doc(db, 'schools', schoolId, 'members', req.uid), {
      uid: req.uid,
      name: clip(req.name, FIELD_LIMITS.personName),
      designation: clip(req.designation || 'সহকারী শিক্ষক', FIELD_LIMITS.designation),
      phone: clip(req.phone, FIELD_LIMITS.phone),
      email: clip(req.email, FIELD_LIMITS.email),
      role,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'schools', schoolId, 'joinRequests', req.uid), {
      status: 'APPROVED',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function rejectJoinRequest(schoolId: string, uid: string): Promise<void> {
  const path = `schools/${schoolId}/joinRequests/${uid}`;
  try {
    await updateDoc(doc(db, 'schools', schoolId, 'joinRequests', uid), { status: 'REJECTED' });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMemberRole(schoolId: string, uid: string, updates: {
  role?: UserRole;
  active?: boolean;
  designation?: string;
  phone?: string;
  assignedClassId?: string;
}): Promise<void> {
  const path = `schools/${schoolId}/members/${uid}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.role) clean.role = updates.role;
    if (typeof updates.active === 'boolean') clean.active = updates.active;
    if (updates.designation !== undefined) clean.designation = clip(updates.designation, FIELD_LIMITS.designation);
    if (updates.phone !== undefined) clean.phone = clip(updates.phone, FIELD_LIMITS.phone);
    if (updates.assignedClassId !== undefined) clean.assignedClassId = clip(updates.assignedClassId, 128);
    await updateDoc(doc(db, 'schools', schoolId, 'members', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeMember(schoolId: string, uid: string): Promise<void> {
  const path = `schools/${schoolId}/members/${uid}`;
  try {
    await deleteDoc(doc(db, 'schools', schoolId, 'members', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Classes ----------
export async function createClass(schoolId: string, input: {
  name: string;
  section?: string;
  academicYear: string;
  teacherName?: string;
}): Promise<string> {
  const id = newId('cls');
  const path = `schools/${schoolId}/classes/${id}`;
  try {
    await setDoc(doc(db, 'schools', schoolId, 'classes', id), {
      name: clip(input.name, FIELD_LIMITS.className),
      section: clip(input.section, 40),
      academicYear: clip(input.academicYear || String(new Date().getFullYear()), 20),
      teacherName: clip(input.teacherName, 100),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteClass(schoolId: string, classId: string): Promise<void> {
  const path = `schools/${schoolId}/classes/${classId}`;
  try {
    await deleteDoc(doc(db, 'schools', schoolId, 'classes', classId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Students ----------
export async function saveStudent(schoolId: string, input: {
  id?: string;
  classId: string;
  name: string;
  roll: string;
  fatherName?: string;
  motherName?: string;
  guardianPhone?: string;
  address?: string;
  gender?: Gender;
  status?: StudentStatus;
}): Promise<string> {
  const id = input.id || newId('std');
  const path = `schools/${schoolId}/students/${id}`;
  try {
    const common = {
      classId: sanitizeId(input.classId),
      name: clip(input.name, FIELD_LIMITS.personName),
      roll: clip(input.roll, FIELD_LIMITS.roll),
      fatherName: clip(input.fatherName, FIELD_LIMITS.personName),
      motherName: clip(input.motherName, FIELD_LIMITS.personName),
      guardianPhone: clip(input.guardianPhone, FIELD_LIMITS.phone),
      address: clip(input.address, FIELD_LIMITS.address),
      gender: input.gender || 'MALE',
      status: input.status || 'ACTIVE',
      updatedAt: serverTimestamp(),
    };
    if (input.id) {
      await updateDoc(doc(db, 'schools', schoolId, 'students', id), common);
    } else {
      await setDoc(doc(db, 'schools', schoolId, 'students', id), {
        ...common,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStudent(schoolId: string, studentId: string): Promise<void> {
  const path = `schools/${schoolId}/students/${studentId}`;
  try {
    await deleteDoc(doc(db, 'schools', schoolId, 'students', studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function promoteStudentsBatch(schoolId: string, studentIds: string[], targetClassId: string): Promise<void> {
  const path = `schools/${schoolId}/students`;
  try {
    const batch = writeBatch(db);
    for (const sid of studentIds.slice(0, 200)) {
      batch.update(doc(db, 'schools', schoolId, 'students', sid), {
        classId: sanitizeId(targetClassId),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- Admissions ----------
export async function createAdmission(schoolId: string, input: {
  classId: string;
  studentName: string;
  fatherName?: string;
  motherName?: string;
  guardianPhone?: string;
  address?: string;
  previousSchool?: string;
  gender?: Gender;
  appliedDate: string;
}): Promise<void> {
  const id = newId('adm');
  const path = `schools/${schoolId}/admissions/${id}`;
  try {
    await setDoc(doc(db, 'schools', schoolId, 'admissions', id), {
      classId: sanitizeId(input.classId),
      studentName: clip(input.studentName, FIELD_LIMITS.personName),
      fatherName: clip(input.fatherName, FIELD_LIMITS.personName),
      motherName: clip(input.motherName, FIELD_LIMITS.personName),
      guardianPhone: clip(input.guardianPhone, FIELD_LIMITS.phone),
      address: clip(input.address, FIELD_LIMITS.address),
      previousSchool: clip(input.previousSchool, 160),
      gender: input.gender || 'MALE',
      appliedDate: clip(input.appliedDate, 20),
      status: 'PENDING' as AdmissionStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function approveAdmissionToStudent(schoolId: string, adm: Admission, roll: string): Promise<void> {
  const path = `schools/${schoolId}/admissions/${adm.id}`;
  try {
    await saveStudent(schoolId, {
      classId: adm.classId,
      name: adm.studentName,
      roll,
      fatherName: adm.fatherName,
      motherName: adm.motherName,
      guardianPhone: adm.guardianPhone,
      address: adm.address,
      gender: adm.gender,
      status: 'ACTIVE',
    });
    await updateDoc(doc(db, 'schools', schoolId, 'admissions', adm.id), {
      status: 'APPROVED',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAdmissionStatus(schoolId: string, id: string, status: AdmissionStatus): Promise<void> {
  const path = `schools/${schoolId}/admissions/${id}`;
  try {
    await updateDoc(doc(db, 'schools', schoolId, 'admissions', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- Attendance & Holidays ----------
export async function saveAttendance(schoolId: string, classId: string, date: string, records: Record<string, AttendanceStatus>, updatedBy: string): Promise<void> {
  const docId = sanitizeId(`${classId}_${date}`);
  const path = `schools/${schoolId}/attendance/${docId}`;
  try {
    const ref = doc(db, 'schools', schoolId, 'attendance', docId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        records,
        updatedBy: clip(updatedBy, FIELD_LIMITS.personName),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        classId: sanitizeId(classId),
        date,
        records,
        updatedBy: clip(updatedBy, FIELD_LIMITS.personName),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createHoliday(schoolId: string, input: { title: string; date: string; note?: string }): Promise<void> {
  const id = newId('hol');
  const path = `schools/${schoolId}/holidays/${id}`;
  try {
    await setDoc(doc(db, 'schools', schoolId, 'holidays', id), {
      title: clip(input.title, 120),
      date: input.date,
      note: clip(input.note, FIELD_LIMITS.note),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteHoliday(schoolId: string, holidayId: string): Promise<void> {
  const path = `schools/${schoolId}/holidays/${holidayId}`;
  try {
    await deleteDoc(doc(db, 'schools', schoolId, 'holidays', holidayId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Exams & Results ----------
export async function saveExam(schoolId: string, input: {
  id?: string;
  classId: string;
  name: string;
  term?: string;
  academicYear: string;
  examDate?: string;
  subjects: { name: string; fullMarks: number; passMarks: number }[];
  published?: boolean;
}): Promise<string> {
  const id = input.id || newId('exm');
  const path = `schools/${schoolId}/exams/${id}`;
  try {
    const cleanSubjects = input.subjects
      .filter((s) => s.name.trim().length > 0)
      .slice(0, FIELD_LIMITS.subjectsMax)
      .map((s) => ({
        name: clip(s.name, 60),
        fullMarks: Math.max(1, Math.min(500, Number(s.fullMarks) || 100)),
        passMarks: Math.max(0, Math.min(500, Number(s.passMarks) || 33)),
      }));
    const payload = {
      classId: sanitizeId(input.classId),
      name: clip(input.name, FIELD_LIMITS.examName),
      term: clip(input.term, 60),
      academicYear: clip(input.academicYear || String(new Date().getFullYear()), 20),
      examDate: clip(input.examDate, 30),
      subjects: cleanSubjects,
      published: Boolean(input.published),
      updatedAt: serverTimestamp(),
    };
    if (input.id) {
      await updateDoc(doc(db, 'schools', schoolId, 'exams', id), payload);
    } else {
      await setDoc(doc(db, 'schools', schoolId, 'exams', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleExamPublish(schoolId: string, examId: string, published: boolean): Promise<void> {
  const path = `schools/${schoolId}/exams/${examId}`;
  try {
    await updateDoc(doc(db, 'schools', schoolId, 'exams', examId), {
      published,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteExam(schoolId: string, examId: string): Promise<void> {
  const path = `schools/${schoolId}/exams/${examId}`;
  try {
    await deleteDoc(doc(db, 'schools', schoolId, 'exams', examId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveStudentResult(schoolId: string, input: {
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
}): Promise<void> {
  const resId = sanitizeId(`${input.examId}_${input.studentId}`);
  const path = `schools/${schoolId}/results/${resId}`;
  try {
    const ref = doc(db, 'schools', schoolId, 'results', resId);
    const snap = await getDoc(ref);
    const payload = {
      classId: sanitizeId(input.classId),
      studentName: clip(input.studentName, FIELD_LIMITS.personName),
      studentRoll: clip(input.studentRoll, FIELD_LIMITS.roll),
      marks: input.marks,
      totalMarks: Math.max(0, Math.min(5000, input.totalMarks)),
      fullMarks: Math.max(1, Math.min(5000, input.fullMarks)),
      gpa: Math.max(0, Math.min(5, input.gpa)),
      grade: clip(input.grade, 10),
      passed: Boolean(input.passed),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        examId: sanitizeId(input.examId),
        studentId: sanitizeId(input.studentId),
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------- Fees ----------
export async function saveClassFeeConfig(schoolId: string, input: Omit<ClassFeeConfig, 'id' | 'updatedAt'>): Promise<void> {
  const classId = sanitizeId(input.classId);
  const path = `schools/${schoolId}/feeConfigs/${classId}`;
  try {
    const admissionFee = Math.max(0, Number(input.admissionFee) || 0);
    const monthlyFee = Math.max(0, Number(input.monthlyFee) || 0);
    const examFee = Math.max(0, Number(input.examFee) || 0);
    const otherFee = Math.max(0, Number(input.otherFee) || 0);
    const totalAnnualFee = Math.max(0, Number(input.totalAnnualFee) || admissionFee + monthlyFee * 12 + examFee * 2 + otherFee);
    const ref = doc(db, 'schools', schoolId, 'feeConfigs', classId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, { admissionFee, monthlyFee, examFee, otherFee, totalAnnualFee, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, { classId, admissionFee, monthlyFee, examFee, otherFee, totalAnnualFee, updatedAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createFeePayment(schoolId: string, input: {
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
}): Promise<string> {
  const id = newId('pay');
  const path = `schools/${schoolId}/payments/${id}`;
  try {
    await setDoc(doc(db, 'schools', schoolId, 'payments', id), {
      classId: sanitizeId(input.classId),
      studentId: sanitizeId(input.studentId),
      studentName: clip(input.studentName, FIELD_LIMITS.personName),
      studentRoll: clip(input.studentRoll, FIELD_LIMITS.roll),
      receiptNo: clip(input.receiptNo, 40),
      amount: Math.max(0, Math.min(10000000, Number(input.amount) || 0)),
      category: clip(input.category, 60),
      method: input.method,
      monthLabel: clip(input.monthLabel, 60),
      status: input.status,
      note: clip(input.note, FIELD_LIMITS.note),
      paidDate: clip(input.paidDate, 20),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePayment(schoolId: string, paymentId: string): Promise<void> {
  const path = `schools/${schoolId}/payments/${paymentId}`;
  try {
    await deleteDoc(doc(db, 'schools', schoolId, 'payments', paymentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Notices & SMS Logs ----------
export async function saveNotice(schoolId: string, input: {
  id?: string;
  title: string;
  body: string;
  category: Notice['category'];
  isLiveBanner: boolean;
  authorName?: string;
}): Promise<void> {
  const id = input.id || newId('ntc');
  const path = `schools/${schoolId}/notices/${id}`;
  try {
    const payload = {
      title: clip(input.title, FIELD_LIMITS.noticeTitle),
      body: clip(input.body, FIELD_LIMITS.noticeBody),
      category: input.category,
      isLiveBanner: Boolean(input.isLiveBanner),
      authorName: clip(input.authorName, 100),
      updatedAt: serverTimestamp(),
    };
    if (input.id) {
      await updateDoc(doc(db, 'schools', schoolId, 'notices', id), payload);
    } else {
      await setDoc(doc(db, 'schools', schoolId, 'notices', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteNotice(schoolId: string, noticeId: string): Promise<void> {
  const path = `schools/${schoolId}/notices/${noticeId}`;
  try {
    await deleteDoc(doc(db, 'schools', schoolId, 'notices', noticeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function logSms(schoolId: string, input: {
  recipientName: string;
  phone: string;
  message: string;
  type: SmsType;
  status: SmsStatus;
  sentBy?: string;
}): Promise<void> {
  const id = newId('sms');
  const path = `schools/${schoolId}/smsLogs/${id}`;
  try {
    await setDoc(doc(db, 'schools', schoolId, 'smsLogs', id), {
      recipientName: clip(input.recipientName, FIELD_LIMITS.personName) || 'অভিভাবক',
      phone: clip(input.phone, FIELD_LIMITS.phone) || '-',
      message: clip(input.message, FIELD_LIMITS.smsMessage),
      type: input.type,
      status: input.status,
      sentBy: clip(input.sentBy, 100),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cleanupCollectionRecords(
  schoolId: string,
  target: 'smsLogs' | 'rejectedAdmissions' | 'holidays'
): Promise<number> {
  const path = `schools/${schoolId}/${target}`;
  try {
    let q;
    if (target === 'smsLogs') {
      q = query(collection(db, 'schools', schoolId, 'smsLogs'), limit(150));
    } else if (target === 'holidays') {
      q = query(collection(db, 'schools', schoolId, 'holidays'), limit(150));
    } else {
      q = query(
        collection(db, 'schools', schoolId, 'admissions'),
        where('status', '==', 'REJECTED'),
        limit(150)
      );
    }
    const snap = await getDocs(q);
    if (snap.empty) return 0;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    return snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Ordered Snapshot Query Builders ----------
export const schoolQueries = {
  classes: (schoolId: string) =>
    query(collection(db, 'schools', schoolId, 'classes'), orderBy('createdAt', 'asc'), limit(40)),
  students: (schoolId: string) =>
    query(collection(db, 'schools', schoolId, 'students'), limit(400)),
  admissions: (schoolId: string) =>
    query(collection(db, 'schools', schoolId, 'admissions'), orderBy('createdAt', 'desc'), limit(200)),
  attendance: (schoolId: string) =>
    query(collection(db, 'schools', schoolId, 'attendance'), orderBy('date', 'desc'), limit(120)),
  holidays: (schoolId: string) =>
    query(collection(db, 'schools', schoolId, 'holidays'), orderBy('date', 'asc'), limit(60)),
  exams: (schoolId: string) =>
    query(collection(db, 'schools', schoolId, 'exams'), orderBy('createdAt', 'desc'), limit(80)),
  results: (schoolId: string) =>
    query(collection(db, 'schools', schoolId, 'results'), limit(500)),
  feeConfigs: (schoolId: string) =>
    query(collection(db, 'schools', schoolId, 'feeConfigs'), limit(40)),
  payments: (schoolId: string) =>
    query(collection(db, 'schools', schoolId, 'payments'), orderBy('createdAt', 'desc'), limit(300)),
  notices: (schoolId: string) =>
    query(collection(db, 'schools', schoolId, 'notices'), orderBy('createdAt', 'desc'), limit(80)),
  smsLogs: (schoolId: string) =>
    query(collection(db, 'schools', schoolId, 'smsLogs'), orderBy('createdAt', 'desc'), limit(120)),
  members: (schoolId: string) =>
    query(collection(db, 'schools', schoolId, 'members'), limit(60)),
  joinRequests: (schoolId: string) =>
    query(collection(db, 'schools', schoolId, 'joinRequests'), limit(40)),
};

// Re-export type helpers for convenience
export type { SchoolClass, Student, Admission, Holiday, Exam, StudentResult, ClassFeeConfig, FeePayment, Notice, SmsLog };
