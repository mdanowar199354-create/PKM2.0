import { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteStudent,
  promoteStudentsBatch,
  saveStudent,
} from '../../services/madrasaService';
import type { Gender, SchoolClass, Student, StudentStatus } from '../../types/madrasa';
import { toBnNumber } from '../../utils/resultCalc';

interface Props {
  schoolId: string;
  classes: SchoolClass[];
  selectedClassId: string;
  students: Student[];
  isAdmin: boolean;
  onFeedback: (msg: string, isError?: boolean) => void;
  showAddSignal?: number;
}

export function StudentsTab({
  schoolId,
  classes,
  selectedClassId,
  students,
  isAdmin,
  onFeedback,
}: Props) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Student | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showPromote, setShowPromote] = useState(false);
  const [busy, setBusy] = useState(false);

  // Student form fields
  const [name, setName] = useState('');
  const [roll, setRoll] = useState('');
  const [classId, setClassId] = useState(selectedClassId);
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [address, setAddress] = useState('');
  const [gender, setGender] = useState<Gender>('MALE');
  const [status, setStatus] = useState<StudentStatus>('ACTIVE');

  // Promote fields
  const [promoteTargetId, setPromoteTargetId] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const classStudents = useMemo(() => {
    return students
      .filter((s) => (selectedClassId === 'ALL' ? true : s.classId === selectedClassId))
      .filter((s) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.roll.toLowerCase().includes(q) ||
          (s.guardianPhone || '').includes(q)
        );
      })
      .sort((a, b) => String(a.roll).localeCompare(String(b.roll), undefined, { numeric: true }));
  }, [students, selectedClassId, search]);

  const openCreate = () => {
    setEditing(null);
    const nextClass = selectedClassId === 'ALL' ? classes[0]?.id || '' : selectedClassId;
    const sameClassCount = students.filter((s) => s.classId === nextClass).length;
    setName('');
    setRoll(String(sameClassCount + 1));
    setClassId(nextClass);
    setFatherName('');
    setMotherName('');
    setGuardianPhone('');
    setAddress('');
    setGender('MALE');
    setStatus('ACTIVE');
    setShowForm(true);
  };

  const openEdit = (st: Student) => {
    setEditing(st);
    setName(st.name);
    setRoll(st.roll);
    setClassId(st.classId);
    setFatherName(st.fatherName || '');
    setMotherName(st.motherName || '');
    setGuardianPhone(st.guardianPhone || '');
    setAddress(st.address || '');
    setGender(st.gender || 'MALE');
    setStatus(st.status);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classId) {
      onFeedback('আগে একটি শ্রেণি তৈরি করুন।', true);
      return;
    }
    setBusy(true);
    try {
      await saveStudent(schoolId, {
        id: editing?.id,
        classId,
        name: name.trim(),
        roll: roll.trim(),
        fatherName: fatherName.trim(),
        motherName: motherName.trim(),
        guardianPhone: guardianPhone.trim(),
        address: address.trim(),
        gender,
        status,
      });
      setShowForm(false);
      onFeedback(editing ? 'শিক্ষার্থীর তথ্য হালনাগাদ হয়েছে।' : 'নতুন শিক্ষার্থী যুক্ত হয়েছে।');
    } catch {
      onFeedback('শিক্ষার্থীর তথ্য সেভ করা যায়নি।', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (st: Student) => {
    setBusy(true);
    try {
      await deleteStudent(schoolId, st.id);
      setConfirmDeleteId(null);
      onFeedback(`${st.name} মুছে ফেলা হয়েছে।`);
    } catch {
      onFeedback('মুছে ফেলার অনুমতি নেই।', true);
    } finally {
      setBusy(false);
    }
  };

  const openPromoteModal = () => {
    setSelectedIds(classStudents.filter((s) => s.status === 'ACTIVE').map((s) => s.id));
    const other = classes.find((c) => c.id !== selectedClassId);
    setPromoteTargetId(other?.id || '');
    setShowPromote(true);
  };

  const handlePromote = async () => {
    if (!promoteTargetId || selectedIds.length === 0) {
      onFeedback('লক্ষ্য শ্রেণি ও শিক্ষার্থী নির্বাচন করুন।', true);
      return;
    }
    setBusy(true);
    try {
      await promoteStudentsBatch(schoolId, selectedIds, promoteTargetId);
      setShowPromote(false);
      onFeedback(`${toBnNumber(selectedIds.length)} জন শিক্ষার্থী নতুন শ্রেণিতে উত্তীর্ণ হয়েছে!`);
    } catch {
      onFeedback('শ্রেণি উত্তীর্ণ করতে সমস্যা হয়েছে।', true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7F77]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="নাম, রোল বা মোবাইল নম্বর খুঁজুন..."
            className="h-11 w-full rounded-xl border border-[#D4DFDA] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#0D6B4F] focus:ring-2 focus:ring-[#0D6B4F]/15"
          />
        </div>
        <div className="flex items-center gap-2">
          {classes.length > 1 && classStudents.length > 0 && (
            <button
              type="button"
              onClick={openPromoteModal}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D4DFDA] bg-white px-3.5 text-sm font-medium text-[#13231D] hover:bg-[#EFF4F1]"
            >
              <ArrowRightLeft className="h-4 w-4 text-[#0D6B4F]" />
              <span>প্রমোশন</span>
            </button>
          )}
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0D6B4F] px-4 text-sm font-medium text-white hover:bg-[#09523C]"
          >
            <Plus className="h-4 w-4" />
            <span>শিক্ষার্থী যোগ করুন</span>
          </button>
        </div>
      </div>

      {/* Student List / Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white">
        {classStudents.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-[#52665E]">এই শ্রেণিতে এখনো কোনো শিক্ষার্থী নেই।</p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0D6B4F] px-5 text-sm font-medium text-white hover:bg-[#09523C]"
            >
              <Plus className="h-4 w-4" />
              <span>প্রথম শিক্ষার্থী যোগ করুন</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#EEF2F0]">
            {classStudents.map((st) => {
              const clsName = classes.find((c) => c.id === st.classId)?.name || '';
              return (
                <div
                  key={st.id}
                  className="flex flex-col justify-between gap-3 px-4 py-3.5 transition hover:bg-[#F9FBFA] sm:flex-row sm:items-center sm:px-5"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ECF5F1] font-mono text-sm font-bold text-[#0D6B4F] tabular-nums">
                      {toBnNumber(st.roll)}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[#13231D]">{st.name}</div>
                      <div className="truncate text-xs text-[#52665E]">
                        {[
                          clsName,
                          st.fatherName ? `পিতা: ${st.fatherName}` : '',
                          st.status === 'ACTIVE' ? 'সক্রিয়' : st.status === 'GRADUATED' ? 'উত্তীর্ণ' : 'নিষ্ক্রিয়',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    {st.guardianPhone && (
                      <a
                        href={`tel:${st.guardianPhone}`}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4DFDA] px-3 font-mono text-xs text-[#13231D] hover:bg-[#EFF4F1]"
                      >
                        <Phone className="h-3.5 w-3.5 text-[#0D6B4F]" />
                        <span>{st.guardianPhone}</span>
                      </a>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => openEdit(st)}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#D4DFDA] text-[#384D45] hover:bg-[#EFF4F1]"
                        aria-label="সম্পাদনা"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                    {isAdmin &&
                      (confirmDeleteId === st.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDelete(st)}
                            disabled={busy}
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
                          onClick={() => setConfirmDeleteId(st.id)}
                          disabled={busy}
                          className="flex h-10 w-10 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                          aria-label="মুছে ফেলুন"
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

      {/* Add / Edit Student Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#13231D]">
                {editing ? 'শিক্ষার্থীর তথ্য সম্পাদনা' : 'নতুন শিক্ষার্থী যুক্ত করুন'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52665E] hover:bg-[#EFF4F1]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">শিক্ষার্থীর নাম *</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="পূর্ণ নাম"
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm outline-none focus:border-[#0D6B4F]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">রোল নম্বর *</label>
                  <input
                    required
                    value={roll}
                    onChange={(e) => setRoll(e.target.value)}
                    placeholder="1"
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 font-mono text-sm outline-none focus:border-[#0D6B4F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">শ্রেণি / বিভাগ *</label>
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

              <div>
                <label className="mb-1 block text-xs font-medium text-[#384D45]">ঠিকানা</label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm outline-none focus:border-[#0D6B4F]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3.5">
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
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">অবস্থা</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as StudentStatus)}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] bg-white px-3 text-sm outline-none focus:border-[#0D6B4F]"
                  >
                    <option value="ACTIVE">সক্রিয়</option>
                    <option value="GRADUATED">উত্তীর্ণ</option>
                    <option value="INACTIVE">নিষ্ক্রিয়</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="h-11 flex-1 rounded-xl border border-[#D4DFDA] text-sm font-medium text-[#384D45] hover:bg-[#EFF4F1]"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-11 flex-1 rounded-xl bg-[#0D6B4F] text-sm font-medium text-white hover:bg-[#09523C] disabled:opacity-60"
                >
                  {busy ? 'সেভ হচ্ছে...' : 'সেভ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Promotion Modal */}
      {showPromote && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#13231D]">শ্রেণি উত্তীর্ণ / প্রমোশন</h3>
              <button
                type="button"
                onClick={() => setShowPromote(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52665E] hover:bg-[#EFF4F1]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-sm text-[#52665E]">
              নির্বাচিত শিক্ষার্থীদের নতুন শ্রেণিতে স্থানান্তর করুন।
            </p>
            <div className="mt-4">
              <label className="mb-1 block text-xs font-medium text-[#384D45]">নতুন শ্রেণি নির্বাচন করুন</label>
              <select
                value={promoteTargetId}
                onChange={(e) => setPromoteTargetId(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#D4DFDA] bg-white px-3 text-sm outline-none focus:border-[#0D6B4F]"
              >
                <option value="">শ্রেণি বাছুন</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="mt-4 max-h-56 divide-y divide-[#EEF2F0] overflow-y-auto rounded-xl border border-[#E2E8E5]">
              {classStudents.map((st) => {
                const checked = selectedIds.includes(st.id);
                return (
                  <label key={st.id} className="flex min-h-[44px] cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-[#F6F8F7]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked ? [...prev, st.id] : prev.filter((id) => id !== st.id)
                        )
                      }
                      className="h-4 w-4 accent-[#0D6B4F]"
                    />
                    <span className="font-mono text-xs text-[#52665E]">{toBnNumber(st.roll)}</span>
                    <span className="font-medium text-[#13231D]">{st.name}</span>
                  </label>
                );
              })}
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setShowPromote(false)}
                className="h-11 flex-1 rounded-xl border border-[#D4DFDA] text-sm font-medium text-[#384D45]"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handlePromote}
                disabled={busy}
                className="h-11 flex-1 rounded-xl bg-[#0D6B4F] text-sm font-medium text-white hover:bg-[#09523C] disabled:opacity-60"
              >
                {busy ? 'স্থানান্তর হচ্ছে...' : `উত্তীর্ণ করুন (${toBnNumber(selectedIds.length)})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
