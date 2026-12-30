import { useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  approveAdmissionToStudent,
  createAdmission,
  deleteAdmission,
  updateAdmission,
  updateAdmissionStatus,
} from '../../services/madrasaService';
import type { Admission, AdmissionStatus, Gender, SchoolClass, Student } from '../../types/madrasa';
import { formatDateBn, toBnNumber, todayIso } from '../../utils/resultCalc';

interface Props {
  schoolId: string;
  classes: SchoolClass[];
  selectedClassId: string;
  admissions: Admission[];
  students: Student[];
  isAdmin: boolean;
  onFeedback: (msg: string, isError?: boolean) => void;
}

export function AdmissionsTab({
  schoolId,
  classes,
  selectedClassId,
  admissions,
  students,
  isAdmin,
  onFeedback,
}: Props) {
  const [filter, setFilter] = useState<'ALL' | AdmissionStatus>('PENDING');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Admission | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [studentName, setStudentName] = useState('');
  const [classId, setClassId] = useState(selectedClassId === 'ALL' ? classes[0]?.id || '' : selectedClassId);
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [address, setAddress] = useState('');
  const [previousSchool, setPreviousSchool] = useState('');
  const [gender, setGender] = useState<Gender>('MALE');
  const [appliedDate, setAppliedDate] = useState(todayIso());
  const [admStatus, setAdmStatus] = useState<AdmissionStatus>('PENDING');

  const visible = admissions.filter((a) => (filter === 'ALL' ? true : a.status === filter));

  const openCreateForm = () => {
    setEditing(null);
    setStudentName('');
    setClassId(selectedClassId === 'ALL' ? classes[0]?.id || '' : selectedClassId);
    setFatherName('');
    setMotherName('');
    setGuardianPhone('');
    setAddress('');
    setPreviousSchool('');
    setGender('MALE');
    setAppliedDate(todayIso());
    setAdmStatus('PENDING');
    setShowForm(true);
  };

  const openEditForm = (adm: Admission) => {
    setEditing(adm);
    setStudentName(adm.studentName);
    setClassId(adm.classId);
    setFatherName(adm.fatherName || '');
    setMotherName(adm.motherName || '');
    setGuardianPhone(adm.guardianPhone || '');
    setAddress(adm.address || '');
    setPreviousSchool(adm.previousSchool || '');
    setGender(adm.gender || 'MALE');
    setAppliedDate(adm.appliedDate || todayIso());
    setAdmStatus(adm.status);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetClass = classId || classes[0]?.id;
    if (!targetClass) {
      onFeedback('আগে একটি শ্রেণি তৈরি করুন।', true);
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await updateAdmission(schoolId, editing.id, {
          classId: targetClass,
          studentName: studentName.trim(),
          fatherName: fatherName.trim(),
          motherName: motherName.trim(),
          guardianPhone: guardianPhone.trim(),
          address: address.trim(),
          previousSchool: previousSchool.trim(),
          gender,
          appliedDate: appliedDate || todayIso(),
          status: admStatus,
        });
        onFeedback('ভর্তি আবেদনের তথ্য হালনাগাদ হয়েছে।');
      } else {
        await createAdmission(schoolId, {
          classId: targetClass,
          studentName: studentName.trim(),
          fatherName: fatherName.trim(),
          motherName: motherName.trim(),
          guardianPhone: guardianPhone.trim(),
          address: address.trim(),
          previousSchool: previousSchool.trim(),
          gender,
          appliedDate: appliedDate || todayIso(),
        });
        onFeedback('নতুন ভর্তি আবেদন সংরক্ষিত হয়েছে।');
      }
      setEditing(null);
      setStudentName('');
      setFatherName('');
      setMotherName('');
      setGuardianPhone('');
      setAddress('');
      setPreviousSchool('');
      setShowForm(false);
    } catch {
      onFeedback('আবেদন সংরক্ষণ করা যায়নি।', true);
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async (adm: Admission) => {
    setBusy(true);
    try {
      const nextRoll = String(students.filter((s) => s.classId === adm.classId).length + 1);
      await approveAdmissionToStudent(schoolId, adm, nextRoll);
      onFeedback(`${adm.studentName} ভর্তি অনুমোদিত ও রোল ${toBnNumber(nextRoll)} প্রদান করা হয়েছে।`);
    } catch {
      onFeedback('ভর্তি অনুমোদন করা যায়নি।', true);
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (adm: Admission) => {
    setBusy(true);
    try {
      await updateAdmissionStatus(schoolId, adm.id, 'REJECTED');
      onFeedback('আবেদনটি বাতিল করা হয়েছে।');
    } catch {
      onFeedback('আপডেট করা যায়নি।', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (adm: Admission) => {
    setBusy(true);
    try {
      await deleteAdmission(schoolId, adm.id);
      setConfirmDeleteId(null);
      onFeedback(`${adm.studentName}-এর আবেদন মুছে ফেলা হয়েছে।`);
    } catch {
      onFeedback('আবেদন মুছে ফেলার অনুমতি নেই।', true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-[#EFF4F1] p-1 no-scrollbar">
          {[
            { id: 'PENDING' as const, label: 'অপেক্ষমাণ' },
            { id: 'APPROVED' as const, label: 'অনুমোদিত' },
            { id: 'REJECTED' as const, label: 'বাতিল' },
            { id: 'ALL' as const, label: 'সব' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`min-h-[38px] rounded-lg px-3.5 text-sm font-medium transition whitespace-nowrap shrink-0 ${
                filter === item.id ? 'bg-white text-[#13231D] shadow-sm' : 'text-[#52665E]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0D6B4F] px-4 text-sm font-medium text-white hover:bg-[#09523C] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>নতুন ভর্তি আবেদন</span>
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white">
        {visible.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[#52665E]">
            এই তালিকায় কোনো ভর্তি আবেদন নেই।
          </div>
        ) : (
          <div className="divide-y divide-[#EEF2F0]">
            {visible.map((adm) => {
              const clsName = classes.find((c) => c.id === adm.classId)?.name || 'শ্রেণি';
              return (
                <div
                  key={adm.id}
                  className="flex flex-col justify-between gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5"
                >
                  <div>
                    <div className="font-semibold text-[#13231D]">{adm.studentName}</div>
                    <div className="mt-0.5 text-xs text-[#52665E]">
                      {[
                        clsName,
                        adm.fatherName ? `পিতা: ${adm.fatherName}` : '',
                        adm.guardianPhone || '',
                        formatDateBn(adm.appliedDate),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {adm.status === 'PENDING' && isAdmin ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleApprove(adm)}
                          disabled={busy}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0D6B4F] px-3.5 text-xs font-medium text-white hover:bg-[#09523C] whitespace-nowrap"
                        >
                          <Check className="h-4 w-4" />
                          <span>অনুমোদন</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReject(adm)}
                          disabled={busy}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-red-200 px-3 text-xs font-medium text-red-600 hover:bg-red-50 whitespace-nowrap"
                        >
                          <span>বাতিল</span>
                        </button>
                      </>
                    ) : (
                      <span
                        className={`text-xs font-semibold ${
                          adm.status === 'APPROVED'
                            ? 'text-emerald-700'
                            : adm.status === 'REJECTED'
                              ? 'text-red-600'
                              : 'text-amber-700'
                        }`}
                      >
                        {adm.status === 'APPROVED'
                          ? 'ভর্তি সম্পন্ন'
                          : adm.status === 'REJECTED'
                            ? 'বাতিলকৃত'
                            : 'অপেক্ষমাণ'}
                      </span>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => openEditForm(adm)}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#D4DFDA] text-[#384D45] hover:bg-[#EFF4F1]"
                        aria-label="আবেদন সম্পাদনা"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                    {isAdmin &&
                      (confirmDeleteId === adm.id ? (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDelete(adm)}
                            className="min-h-[40px] rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                          >
                            নিশ্চিত মুছুন
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[40px] rounded-lg border border-[#D4DFDA] px-2.5 text-xs font-medium text-[#384D45] whitespace-nowrap"
                          >
                            না
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(adm.id)}
                          disabled={busy}
                          className="flex h-10 w-10 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                          aria-label="আবেদন মুছুন"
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

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#13231D]">
                {editing ? 'ভর্তি আবেদন সম্পাদনা' : 'নতুন ভর্তি আবেদন'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setShowForm(false);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52665E] hover:bg-[#EFF4F1]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#384D45]">আবেদনকারীর নাম *</label>
                <input
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm outline-none focus:border-[#0D6B4F]"
                />
              </div>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">ভর্তিচ্ছু শ্রেণি</label>
                  <select
                    value={classId}
                    onChange={(e) => setClassId(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] bg-white px-3 text-sm outline-none focus:border-[#0D6B4F]"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">অভিভাবকের মোবাইল</label>
                  <input
                    value={guardianPhone}
                    onChange={(e) => setGuardianPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 font-mono text-sm outline-none focus:border-[#0D6B4F]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">পিতার নাম</label>
                  <input
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm outline-none focus:border-[#0D6B4F]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">মাতার নাম</label>
                  <input
                    value={motherName}
                    onChange={(e) => setMotherName(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm outline-none focus:border-[#0D6B4F]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">পূর্বের প্রতিষ্ঠান</label>
                  <input
                    value={previousSchool}
                    onChange={(e) => setPreviousSchool(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm outline-none focus:border-[#0D6B4F]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">লিঙ্গ</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as Gender)}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] bg-white px-3 text-sm outline-none focus:border-[#0D6B4F]"
                  >
                    <option value="MALE">ছাত্র</option>
                    <option value="FEMALE">ছাত্রী</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#384D45]">ঠিকানা</label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm outline-none focus:border-[#0D6B4F]"
                />
              </div>
              {editing && (
                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#384D45]">আবেদনের তারিখ</label>
                    <input
                      type="date"
                      value={appliedDate}
                      onChange={(e) => setAppliedDate(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 font-mono text-xs outline-none focus:border-[#0D6B4F]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#384D45]">অবস্থা</label>
                    <select
                      value={admStatus}
                      onChange={(e) => setAdmStatus(e.target.value as AdmissionStatus)}
                      className="h-11 w-full rounded-xl border border-[#D4DFDA] bg-white px-3 text-sm outline-none focus:border-[#0D6B4F]"
                    >
                      <option value="PENDING">অপেক্ষমাণ</option>
                      <option value="APPROVED">অনুমোদিত</option>
                      <option value="REJECTED">বাতিলকৃত</option>
                    </select>
                  </div>
                </div>
              )}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setShowForm(false);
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
                  {busy ? 'সেভ হচ্ছে...' : editing ? 'আপডেট সংরক্ষণ' : 'আবেদন সংরক্ষণ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
