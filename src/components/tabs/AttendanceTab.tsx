import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, MessageSquare, Plus, Save, Trash2 } from 'lucide-react';
import {
  createHoliday,
  deleteHoliday,
  logSms,
  saveAttendance,
} from '../../services/madrasaService';
import type {
  AttendanceRecord,
  AttendanceStatus,
  Holiday,
  School,
  SchoolClass,
  Student,
} from '../../types/madrasa';
import { buildSmsUrl, formatDateBn, toBnNumber, todayIso } from '../../utils/resultCalc';

interface Props {
  school: School;
  classes: SchoolClass[];
  selectedClassId: string;
  students: Student[];
  attendance: AttendanceRecord[];
  holidays: Holiday[];
  userName: string;
  isAdmin: boolean;
  onFeedback: (msg: string, isError?: boolean) => void;
}

export function AttendanceTab({
  school,
  classes,
  selectedClassId,
  students,
  attendance,
  holidays,
  userName,
  isAdmin,
  onFeedback,
}: Props) {
  const effectiveClassId = selectedClassId === 'ALL' ? classes[0]?.id || '' : selectedClassId;
  const [date, setDate] = useState(todayIso());
  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>({});
  const [saving, setSaving] = useState(false);

  // Holiday form
  const [holidayTitle, setHolidayTitle] = useState('');
  const [holidayDate, setHolidayDate] = useState(todayIso());
  const [showHolidayForm, setShowHolidayForm] = useState(false);

  const classStudents = useMemo(
    () =>
      students
        .filter((s) => s.classId === effectiveClassId && s.status === 'ACTIVE')
        .sort((a, b) => String(a.roll).localeCompare(String(b.roll), undefined, { numeric: true })),
    [students, effectiveClassId]
  );

  useEffect(() => {
    const existing = attendance.find((a) => a.classId === effectiveClassId && a.date === date);
    if (existing) {
      setDraft({ ...existing.records });
    } else {
      const defaults: Record<string, AttendanceStatus> = {};
      for (const st of classStudents) {
        defaults[st.id] = 'PRESENT';
      }
      setDraft(defaults);
    }
  }, [effectiveClassId, date, attendance, classStudents]);

  const markAll = (status: AttendanceStatus) => {
    const next: Record<string, AttendanceStatus> = {};
    for (const st of classStudents) next[st.id] = status;
    setDraft(next);
  };

  const handleSave = async () => {
    if (!effectiveClassId) return;
    setSaving(true);
    try {
      await saveAttendance(school.id, effectiveClassId, date, draft, userName);
      onFeedback(`${formatDateBn(date)} তারিখের হাজিরা সংরক্ষিত হয়েছে!`);
    } catch {
      onFeedback('হাজিরা সংরক্ষণ করা যায়নি।', true);
    } finally {
      setSaving(false);
    }
  };

  const handleAbsentSms = async (st: Student) => {
    if (!st.guardianPhone) {
      onFeedback('এই শিক্ষার্থীর অভিভাবকের মোবাইল নম্বর নেই।', true);
      return;
    }
    const msg = `আসসালামু আলাইকুম। ${school.name}-এ আপনার সন্তান ${st.name} (রোল ${st.roll}) আজ (${date}) অনুপস্থিত ছিল।`;
    try {
      await logSms(school.id, {
        recipientName: st.name,
        phone: st.guardianPhone,
        message: msg,
        type: 'ABSENT',
        status: 'OPENED',
        sentBy: userName,
      });
    } catch {
      // Ignore logging error when opening native SMS app
    }
    window.location.href = buildSmsUrl(st.guardianPhone, msg);
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holidayTitle.trim()) return;
    try {
      await createHoliday(school.id, { title: holidayTitle.trim(), date: holidayDate });
      setHolidayTitle('');
      setShowHolidayForm(false);
      onFeedback('ছুটির দিন যুক্ত করা হয়েছে।');
    } catch {
      onFeedback('ছুটি যোগ করার অনুমতি নেই।', true);
    }
  };

  const isHolidayToday = holidays.find((h) => h.date === date);
  const presentCount = classStudents.filter((s) => (draft[s.id] || 'PRESENT') === 'PRESENT').length;
  const absentCount = classStudents.filter((s) => draft[s.id] === 'ABSENT').length;
  const leaveCount = classStudents.filter((s) => draft[s.id] === 'LEAVE').length;

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8E5] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-11 rounded-xl border border-[#D4DFDA] px-3 font-mono text-sm outline-none focus:border-[#0D6B4F]"
          />
          <div className="text-sm text-[#52665E]">
            উপস্থিত <strong className="font-mono text-emerald-700 tabular-nums">{toBnNumber(presentCount)}</strong>
            {' · '}অনুপস্থিত <strong className="font-mono text-red-600 tabular-nums">{toBnNumber(absentCount)}</strong>
            {' · '}ছুটি <strong className="font-mono text-amber-700 tabular-nums">{toBnNumber(leaveCount)}</strong>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => markAll('PRESENT')}
            className="min-h-[40px] rounded-lg border border-[#D4DFDA] px-3 text-xs font-medium text-[#0D6B4F] hover:bg-[#ECF5F1]"
          >
            সবাই উপস্থিত
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || classStudents.length === 0}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0D6B4F] px-4 text-sm font-medium text-white hover:bg-[#09523C] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'সেভ হচ্ছে...' : 'হাজিরা সেভ করুন'}</span>
          </button>
        </div>
      </div>

      {isHolidayToday && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
          আজকের দিনটি ছুটির তালিকাভুক্ত: {isHolidayToday.title}
        </div>
      )}

      {/* Attendance List */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white">
        {classStudents.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[#52665E]">
            হাজিরা নেওয়ার জন্য এই শ্রেণিতে শিক্ষার্থী যোগ করুন।
          </div>
        ) : (
          <div className="divide-y divide-[#EEF2F0]">
            {classStudents.map((st) => {
              const current = draft[st.id] || 'PRESENT';
              return (
                <div
                  key={st.id}
                  className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F2F6F4] font-mono text-sm font-bold text-[#13231D] tabular-nums">
                      {toBnNumber(st.roll)}
                    </span>
                    <div>
                      <div className="font-semibold text-[#13231D]">{st.name}</div>
                      {st.guardianPhone && (
                        <div className="font-mono text-xs text-[#52665E]">{st.guardianPhone}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {([
                      { val: 'PRESENT' as const, label: 'উপস্থিত', active: 'bg-emerald-700 text-white border-emerald-700' },
                      { val: 'ABSENT' as const, label: 'অনুপস্থিত', active: 'bg-red-600 text-white border-red-600' },
                      { val: 'LEAVE' as const, label: 'ছুটি', active: 'bg-amber-600 text-white border-amber-600' },
                    ]).map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, [st.id]: opt.val }))}
                        className={`min-h-[40px] rounded-lg border px-3 text-xs font-semibold transition ${
                          current === opt.val
                            ? opt.active
                            : 'border-[#D4DFDA] bg-white text-[#384D45] hover:bg-[#F6F8F7]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                    {current === 'ABSENT' && st.guardianPhone && (
                      <button
                        type="button"
                        onClick={() => handleAbsentSms(st)}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#0D6B4F]/40 bg-[#ECF5F1] px-2.5 text-xs font-medium text-[#0D6B4F]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>SMS</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Holiday Calendar */}
      <div className="rounded-2xl border border-[#E2E8E5] bg-white p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-[#0D6B4F]" />
            <h3 className="text-base font-semibold text-[#13231D]">ছুটির তালিকা</h3>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowHolidayForm((v) => !v)}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#D4DFDA] px-3 text-xs font-medium text-[#0D6B4F] hover:bg-[#ECF5F1]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>ছুটি যোগ</span>
            </button>
          )}
        </div>

        {showHolidayForm && (
          <form onSubmit={handleAddHoliday} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              required
              value={holidayTitle}
              onChange={(e) => setHolidayTitle(e.target.value)}
              placeholder="ছুটির কারণ (যেমন: ঈদ-উল-ফিতর)"
              className="h-11 flex-1 rounded-xl border border-[#D4DFDA] px-3 text-sm outline-none focus:border-[#0D6B4F]"
            />
            <input
              type="date"
              value={holidayDate}
              onChange={(e) => setHolidayDate(e.target.value)}
              className="h-11 rounded-xl border border-[#D4DFDA] px-3 font-mono text-sm outline-none focus:border-[#0D6B4F]"
            />
            <button
              type="submit"
              className="h-11 rounded-xl bg-[#0D6B4F] px-5 text-sm font-medium text-white hover:bg-[#09523C]"
            >
              যোগ করুন
            </button>
          </form>
        )}

        {holidays.length === 0 ? (
          <p className="mt-3 text-sm text-[#52665E]">কোনো ছুটির দিন যুক্ত করা হয়নি।</p>
        ) : (
          <div className="mt-3 divide-y divide-[#EEF2F0]">
            {holidays.map((h) => (
              <div key={h.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <span className="font-medium text-[#13231D]">{h.title}</span>
                  <span className="ml-2 text-xs text-[#52665E]">{formatDateBn(h.date)}</span>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => deleteHoliday(school.id, h.id).then(() => onFeedback('ছুটি মুছে ফেলা হয়েছে।'))}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
