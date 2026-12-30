import { useState } from 'react';
import { Check, Copy, Download, Pencil, Share2, Trash2, UserCheck, X } from 'lucide-react';
import {
  approveJoinRequest,
  cleanupCollectionRecords,
  deleteClass,
  deleteClassesBatch,
  rejectJoinRequest,
  removeMember,
  updateClass,
  updateMemberRole,
  updateSchoolInfo,
} from '../../services/madrasaService';
import type {
  Admission,
  AttendanceRecord,
  ClassFeeConfig,
  Exam,
  FeePayment,
  Holiday,
  JoinRequest,
  Member,
  Notice,
  School,
  SchoolClass,
  SmsLog,
  Student,
  StudentResult,
  UserRole,
} from '../../types/madrasa';
import { isLegacyUnwantedClassName, toBnNumber, todayIso } from '../../utils/resultCalc';
import { PWAInstallModal, useShareAppLink } from '../PWAControls';

interface Props {
  school: School;
  members: Member[];
  joinRequests: JoinRequest[];
  currentUserId: string;
  isAdmin: boolean;
  backupData: {
    classes: SchoolClass[];
    students: Student[];
    admissions: Admission[];
    attendance: AttendanceRecord[];
    holidays: Holiday[];
    exams: Exam[];
    results: StudentResult[];
    feeConfigs: ClassFeeConfig[];
    payments: FeePayment[];
    notices: Notice[];
    smsLogs: SmsLog[];
  };
  onFeedback: (msg: string, isError?: boolean) => void;
}

export function TeachersSettingsTab({
  school,
  members,
  joinRequests,
  currentUserId,
  isAdmin,
  backupData,
  onFeedback,
}: Props) {
  const [name, setName] = useState(school.name);
  const [address, setAddress] = useState(school.address || '');
  const [phone, setPhone] = useState(school.phone || '');
  const [code, setCode] = useState(school.code || '');
  const [saving, setSaving] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [confirmDeleteClassId, setConfirmDeleteClassId] = useState<string | null>(null);
  const [confirmRemoveMemberId, setConfirmRemoveMemberId] = useState<string | null>(null);
  const [editingClass, setEditingClass] = useState<SchoolClass | null>(null);
  const [clsName, setClsName] = useState('');
  const [clsSection, setClsSection] = useState('');
  const [clsYear, setClsYear] = useState('');
  const [clsTeacher, setClsTeacher] = useState('');
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [mbrName, setMbrName] = useState('');
  const [mbrDesignation, setMbrDesignation] = useState('');
  const [mbrPhone, setMbrPhone] = useState('');
  const [mbrRole, setMbrRole] = useState<UserRole>('TEACHER');
  const { shareOrCopy } = useShareAppLink();

  const pendingRequests = joinRequests.filter((r) => r.status === 'PENDING');
  const legacyClasses = backupData.classes.filter((c) => isLegacyUnwantedClassName(c.name));

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(school.joinCode);
      onFeedback(`জয়েন কোড (${school.joinCode}) কপি হয়েছে!`);
    } catch {
      onFeedback(`জয়েন কোড: ${school.joinCode}`);
    }
  };

  const handleDownloadBackup = () => {
    try {
      const payload = {
        exportedAt: new Date().toISOString(),
        school: {
          name: school.name,
          address: school.address || '',
          phone: school.phone || '',
          code: school.code || '',
          joinCode: school.joinCode,
        },
        ...backupData,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `madrasa-backup-${todayIso()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onFeedback('সম্পূর্ণ ডেটা ব্যাকআপ ফাইল ডাউনলোড হয়েছে!');
    } catch {
      onFeedback('ব্যাকআপ ডাউনলোড করা যায়নি।', true);
    }
  };

  const handleSaveSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSchoolInfo(
        school.id,
        {
          name: name.trim(),
          address: address.trim(),
          phone: phone.trim(),
          code: code.trim(),
          email: school.email,
          establishedYear: school.establishedYear,
        },
        school.joinCode
      );
      onFeedback('প্রতিষ্ঠানের তথ্য হালনাগাদ হয়েছে।');
    } catch {
      onFeedback('তথ্য আপডেট করার অনুমতি নেই।', true);
    } finally {
      setSaving(false);
    }
  };

  const handleCleanup = async (target: 'smsLogs' | 'rejectedAdmissions' | 'holidays', label: string) => {
    try {
      const count = await cleanupCollectionRecords(school.id, target);
      onFeedback(`${label} থেকে ${count}টি রেকর্ড পরিষ্কার করা হয়েছে।`);
    } catch {
      onFeedback('পরিষ্কার করার অনুমতি নেই।', true);
    }
  };

  const openEditClassModal = (cls: SchoolClass) => {
    setEditingClass(cls);
    setClsName(cls.name);
    setClsSection(cls.section || '');
    setClsYear(cls.academicYear || String(new Date().getFullYear()));
    setClsTeacher(cls.teacherName || '');
  };

  const handleSaveClassEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClass || !clsName.trim()) return;
    setSaving(true);
    try {
      await updateClass(school.id, editingClass.id, {
        name: clsName.trim(),
        section: clsSection.trim(),
        academicYear: clsYear.trim() || String(new Date().getFullYear()),
        teacherName: clsTeacher.trim(),
      });
      setEditingClass(null);
      onFeedback('শ্রেণির তথ্য হালনাগাদ হয়েছে।');
    } catch {
      onFeedback('শ্রেণির তথ্য আপডেট করা যায়নি।', true);
    } finally {
      setSaving(false);
    }
  };

  const openEditMemberModal = (m: Member) => {
    setEditingMember(m);
    setMbrName(m.name);
    setMbrDesignation(m.designation || 'সহকারী শিক্ষক');
    setMbrPhone(m.phone || '');
    setMbrRole(m.role);
  };

  const handleSaveMemberEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember || mbrName.trim().length < 2) {
      onFeedback('শিক্ষকের নাম কমপক্ষে ২ অক্ষরের হতে হবে।', true);
      return;
    }
    setSaving(true);
    try {
      await updateMemberRole(school.id, editingMember.uid, {
        name: mbrName.trim(),
        designation: mbrDesignation.trim(),
        phone: mbrPhone.trim(),
        role: editingMember.uid === school.ownerId ? 'ADMIN' : mbrRole,
      });
      setEditingMember(null);
      onFeedback('শিক্ষকের তথ্য হালনাগাদ হয়েছে।');
    } catch {
      onFeedback('শিক্ষকের তথ্য আপডেট করা যায়নি।', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Share Join Code Card */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#0D6B4F]/25 bg-[#ECF5F1] p-5 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-base font-bold text-[#0D6B4F]">অন্যান্য শিক্ষকদের যুক্ত করুন</h3>
          <p className="mt-1 text-sm text-[#2A493E]">
            অন্য শিক্ষকরা তাদের মোবাইলে এই অ্যাপ খুলে Google দিয়ে লগইন করে নিচের কোডটি দিয়ে অনুরোধ পাঠাবেন।
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopyCode}
          className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-3 rounded-xl border border-[#0D6B4F]/30 bg-white px-5 font-mono text-lg font-bold tracking-wider text-[#0D6B4F] shadow-sm hover:bg-[#F6F8F7]"
        >
          <span>{school.joinCode}</span>
          <Copy className="h-4 w-4" />
        </button>
      </div>

      {/* App Download & Data Backup Card */}
      <div className="rounded-2xl border border-[#E2E8E5] bg-white p-5">
        <h3 className="text-base font-semibold text-[#13231D]">ডাউনলোড ও ব্যাকআপ</h3>
        <p className="mt-1 text-xs text-[#52665E]">
          যেকোনো মোবাইলে অ্যাপটি ইনস্টল করুন, অন্য শিক্ষকদের লিংক পাঠান অথবা সব তথ্যের ব্যাকআপ ফাইল নামিয়ে রাখুন।
        </p>
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setShowInstallModal(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0D6B4F] px-4 text-sm font-medium text-white hover:bg-[#09523C]"
          >
            <Download className="h-4 w-4" />
            <span>মোবাইলে অ্যাপ ইনস্টল</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              const res = await shareOrCopy();
              if (res === 'copied') onFeedback('অ্যাপের লিংক কপি হয়েছে!');
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4DFDA] bg-white px-4 text-sm font-medium text-[#13231D] hover:bg-[#ECF5F1]"
          >
            <Share2 className="h-4 w-4 text-[#0D6B4F]" />
            <span>অ্যাপ লিংক শেয়ার</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4DFDA] bg-white px-4 text-sm font-medium text-[#13231D] hover:bg-[#ECF5F1]"
          >
            <Download className="h-4 w-4 text-[#0D6B4F]" />
            <span>ডেটা ব্যাকআপ (JSON)</span>
          </button>
        </div>
      </div>

      {showInstallModal && <PWAInstallModal onClose={() => setShowInstallModal(false)} />}

      {/* Pending Join Requests (Admin Only) */}
      {isAdmin && pendingRequests.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-amber-200 bg-white">
          <div className="border-b border-amber-100 bg-amber-50 px-5 py-3 text-sm font-semibold text-amber-900">
            নতুন শিক্ষকের অনুমোদনের অনুরোধ ({pendingRequests.length})
          </div>
          <div className="divide-y divide-[#EEF2F0]">
            {pendingRequests.map((req) => (
              <div key={req.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
                <div>
                  <div className="font-semibold text-[#13231D]">{req.name}</div>
                  <div className="text-xs text-[#52665E]">
                    {[req.designation, req.email, req.phone].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      approveJoinRequest(school.id, req, 'TEACHER').then(() =>
                        onFeedback(`${req.name} শিক্ষক হিসেবে যুক্ত হয়েছেন!`)
                      )
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0D6B4F] px-3.5 text-xs font-medium text-white hover:bg-[#09523C]"
                  >
                    <Check className="h-4 w-4" />
                    <span>শিক্ষক অনুমোদন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      rejectJoinRequest(school.id, req.uid).then(() => onFeedback('অনুরোধ বাতিল হয়েছে।'))
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Teacher Directory */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white">
        <div className="flex items-center gap-2 border-b border-[#EEF2F0] px-5 py-3.5">
          <UserCheck className="h-5 w-5 text-[#0D6B4F]" />
          <h3 className="text-base font-semibold text-[#13231D]">শিক্ষকবৃন্দ</h3>
        </div>
        <div className="divide-y divide-[#EEF2F0]">
          {members.map((m) => (
            <div key={m.id} className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center">
              <div>
                <div className="font-semibold text-[#13231D]">
                  {m.name} {m.uid === currentUserId ? '(আপনি)' : ''}
                </div>
                <div className="text-xs text-[#52665E]">
                  {[
                    m.designation || 'শিক্ষক',
                    m.role === 'ADMIN' ? 'অ্যাডমিন' : 'শিক্ষক',
                    m.phone || m.email,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </div>
              {isAdmin && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditMemberModal(m)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4DFDA] text-[#384D45] hover:bg-[#EFF4F1]"
                    aria-label={`${m.name} সম্পাদনা`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  {m.uid !== school.ownerId && (
                    <>
                      <select
                        value={m.role}
                        onChange={(e) =>
                          updateMemberRole(school.id, m.uid, { role: e.target.value as UserRole }).then(() =>
                            onFeedback('ভূমিকা হালনাগাদ হয়েছে।')
                          )
                        }
                        className="h-9 rounded-lg border border-[#D4DFDA] bg-white px-2.5 text-xs font-medium"
                      >
                        <option value="TEACHER">শিক্ষক</option>
                        <option value="ADMIN">অ্যাডমিন</option>
                      </select>
                      {confirmRemoveMemberId === m.uid ? (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              removeMember(school.id, m.uid)
                                .then(() => {
                                  setConfirmRemoveMemberId(null);
                                  onFeedback('শিক্ষক তালিকা থেকে সরানো হয়েছে।');
                                })
                                .catch(() => onFeedback('সরানো যায়নি।', true))
                            }
                            className="min-h-[36px] rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white whitespace-nowrap"
                          >
                            নিশ্চিত
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveMemberId(null)}
                            className="min-h-[36px] rounded-lg border border-[#D4DFDA] px-2 text-xs text-[#384D45] whitespace-nowrap"
                          >
                            না
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveMemberId(m.uid)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                          aria-label={`${m.name} সরান`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Class Management (Admin Only) */}
      {isAdmin && (
        <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white">
          <div className="flex flex-col justify-between gap-3 border-b border-[#EEF2F0] px-5 py-3.5 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-base font-semibold text-[#13231D]">
                শ্রেণি পরিচালনা ({toBnNumber(backupData.classes.length)}টি)
              </h3>
              <p className="text-xs text-[#52665E]">
                অপ্রয়োজনীয় বা পুরোনো শ্রেণি এখান থেকে বাদ দিতে পারবেন।
              </p>
            </div>
            {legacyClasses.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  deleteClassesBatch(
                    school.id,
                    legacyClasses.map((c) => c.id)
                  )
                    .then((n) => onFeedback(`${toBnNumber(n)}টি পুরোনো শ্রেণি বাদ দেওয়া হয়েছে।`))
                    .catch(() => onFeedback('শ্রেণি বাদ দেওয়া যায়নি।', true))
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>পুরোনো শ্রেণি ({toBnNumber(legacyClasses.length)}) বাদ দিন</span>
              </button>
            )}
          </div>
          <div className="divide-y divide-[#EEF2F0]">
            {backupData.classes.map((cls) => {
              const studentCount = backupData.students.filter((s) => s.classId === cls.id).length;
              const isConfirming = confirmDeleteClassId === cls.id;
              return (
                <div
                  key={cls.id}
                  className="flex items-center justify-between gap-3 px-5 py-3"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#13231D]">{cls.name}</div>
                    <div className="text-xs text-[#52665E]">
                      {[
                        cls.section ? `শাখা ${cls.section}` : '',
                        cls.teacherName ? `শ্রেণি শিক্ষক: ${cls.teacherName}` : '',
                        `শিক্ষার্থী ${toBnNumber(studentCount)} জন`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditClassModal(cls)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4DFDA] text-[#384D45] hover:bg-[#EFF4F1]"
                      aria-label={`${cls.name} সম্পাদনা`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteClassId(null);
                            deleteClass(school.id, cls.id)
                              .then(() => onFeedback(`"${cls.name}" বাদ দেওয়া হয়েছে।`))
                              .catch(() => onFeedback('শ্রেণি বাদ দেওয়া যায়নি।', true));
                          }}
                          className="min-h-[36px] rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                        >
                          নিশ্চিত মুছুন
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteClassId(null)}
                          className="min-h-[36px] rounded-lg border border-[#D4DFDA] px-2.5 text-xs font-medium text-[#384D45] whitespace-nowrap"
                        >
                          না
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (studentCount > 0) {
                            setConfirmDeleteClassId(cls.id);
                          } else {
                            deleteClass(school.id, cls.id)
                              .then(() => onFeedback(`"${cls.name}" বাদ দেওয়া হয়েছে।`))
                              .catch(() => onFeedback('শ্রেণি বাদ দেওয়া যায়নি।', true));
                          }
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                        aria-label={`${cls.name} বাদ দিন`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Institution Settings */}
      {isAdmin && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form onSubmit={handleSaveSchool} className="rounded-2xl border border-[#E2E8E5] bg-white p-5 space-y-3.5 lg:col-span-7">
            <h3 className="text-base font-semibold text-[#13231D]">প্রতিষ্ঠানের তথ্য</h3>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="মাদ্রাসার নাম"
              className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm"
            />
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="ঠিকানা"
              className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="ফোন নম্বর"
                className="h-11 rounded-xl border border-[#D4DFDA] px-3 font-mono text-sm"
              />
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="কোড / EIIN"
                className="h-11 rounded-xl border border-[#D4DFDA] px-3 font-mono text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="h-11 rounded-xl bg-[#0D6B4F] px-6 text-sm font-medium text-white hover:bg-[#09523C]"
            >
              {saving ? 'সেভ হচ্ছে...' : 'তথ্য সংরক্ষণ করুন'}
            </button>
          </form>

          <div className="rounded-2xl border border-[#E2E8E5] bg-white p-5 space-y-3 lg:col-span-5">
            <h3 className="text-base font-semibold text-[#13231D]">ডেটা পরিষ্কার</h3>
            <p className="text-xs text-[#52665E]">
              পুরোনো বা অপ্রয়োজনীয় রেকর্ড নিরাপদে মুছে ফেলুন। শিক্ষার্থী বা ফলাফল মুছবে না।
            </p>
            <button
              type="button"
              onClick={() => handleCleanup('smsLogs', 'SMS লগ')}
              className="flex h-11 w-full items-center justify-between rounded-xl border border-[#D4DFDA] px-4 text-sm font-medium text-[#13231D] hover:bg-red-50 hover:text-red-700"
            >
              <span>সব SMS লগ মুছুন</span>
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleCleanup('rejectedAdmissions', 'বাতিল ভর্তি আবেদন')}
              className="flex h-11 w-full items-center justify-between rounded-xl border border-[#D4DFDA] px-4 text-sm font-medium text-[#13231D] hover:bg-red-50 hover:text-red-700"
            >
              <span>বাতিল ভর্তি আবেদন মুছুন</span>
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleCleanup('holidays', 'ছুটির তালিকা')}
              className="flex h-11 w-full items-center justify-between rounded-xl border border-[#D4DFDA] px-4 text-sm font-medium text-[#13231D] hover:bg-red-50 hover:text-red-700"
            >
              <span>ছুটির তালিকা পরিষ্কার করুন</span>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Edit Class Modal */}
      {editingClass && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#13231D]">শ্রেণির তথ্য সম্পাদনা</h3>
              <button
                type="button"
                onClick={() => setEditingClass(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52665E]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveClassEdit} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#384D45]">শ্রেণির নাম *</label>
                <input
                  required
                  value={clsName}
                  onChange={(e) => setClsName(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm outline-none focus:border-[#0D6B4F]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">শাখা / বিভাগ</label>
                  <input
                    value={clsSection}
                    onChange={(e) => setClsSection(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm outline-none focus:border-[#0D6B4F]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">শিক্ষাবর্ষ</label>
                  <input
                    value={clsYear}
                    onChange={(e) => setClsYear(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 font-mono text-sm outline-none focus:border-[#0D6B4F]"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#384D45]">শ্রেণি শিক্ষক</label>
                <input
                  value={clsTeacher}
                  onChange={(e) => setClsTeacher(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm outline-none focus:border-[#0D6B4F]"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingClass(null)}
                  className="h-11 flex-1 rounded-xl border border-[#D4DFDA] text-sm font-medium text-[#384D45]"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-11 flex-1 rounded-xl bg-[#0D6B4F] text-sm font-medium text-white hover:bg-[#09523C]"
                >
                  {saving ? 'সেভ হচ্ছে...' : 'আপডেট করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Member Modal */}
      {editingMember && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#13231D]">শিক্ষকের তথ্য সম্পাদনা</h3>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52665E]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveMemberEdit} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#384D45]">নাম *</label>
                <input
                  required
                  value={mbrName}
                  onChange={(e) => setMbrName(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm outline-none focus:border-[#0D6B4F]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">পদবি</label>
                  <input
                    value={mbrDesignation}
                    onChange={(e) => setMbrDesignation(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm outline-none focus:border-[#0D6B4F]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">মোবাইল</label>
                  <input
                    value={mbrPhone}
                    onChange={(e) => setMbrPhone(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 font-mono text-sm outline-none focus:border-[#0D6B4F]"
                  />
                </div>
              </div>
              {editingMember.uid !== school.ownerId && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">ভূমিকা</label>
                  <select
                    value={mbrRole}
                    onChange={(e) => setMbrRole(e.target.value as UserRole)}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] bg-white px-3 text-sm outline-none focus:border-[#0D6B4F]"
                  >
                    <option value="TEACHER">শিক্ষক</option>
                    <option value="ADMIN">অ্যাডমিন</option>
                  </select>
                </div>
              )}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="h-11 flex-1 rounded-xl border border-[#D4DFDA] text-sm font-medium text-[#384D45]"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-11 flex-1 rounded-xl bg-[#0D6B4F] text-sm font-medium text-white hover:bg-[#09523C]"
                >
                  {saving ? 'সেভ হচ্ছে...' : 'আপডেট করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
