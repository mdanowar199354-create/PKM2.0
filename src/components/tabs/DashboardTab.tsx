import {
  ArrowRight,
  CalendarCheck,
  Megaphone,
  Plus,
  Receipt,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  Admission,
  AttendanceRecord,
  Exam,
  FeePayment,
  Member,
  Notice,
  PortalTab,
  School,
  SchoolClass,
  Student,
} from '../../types/madrasa';
import { formatCurrencyBn, formatDateBn, toBnNumber, todayIso } from '../../utils/resultCalc';

interface Props {
  school: School;
  classes: SchoolClass[];
  students: Student[];
  admissions: Admission[];
  attendance: AttendanceRecord[];
  exams: Exam[];
  payments: FeePayment[];
  notices: Notice[];
  members: Member[];
  onNavigate: (tab: PortalTab) => void;
  onQuickAddStudent: () => void;
}

export function DashboardTab({
  school,
  classes,
  students,
  admissions,
  attendance,
  exams,
  payments,
  notices,
  members,
  onNavigate,
  onQuickAddStudent,
}: Props) {
  const today = todayIso();
  const activeStudents = students.filter((s) => s.status === 'ACTIVE');
  const pendingAdmissions = admissions.filter((a) => a.status === 'PENDING');
  const totalFeeCollected = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  const todayRecords = attendance.filter((a) => a.date === today);
  let presentToday = 0;
  let absentToday = 0;
  let markedToday = 0;
  for (const rec of todayRecords) {
    const vals = Object.values(rec.records || {});
    for (const st of vals) {
      markedToday += 1;
      if (st === 'PRESENT') presentToday += 1;
      if (st === 'ABSENT') absentToday += 1;
    }
  }
  const attendancePct = markedToday > 0 ? Math.round((presentToday / markedToday) * 100) : null;

  return (
    <div className="space-y-6">
      {/* Welcome / School Summary Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#13231D] sm:text-[28px]">
            {school.name}
          </h1>
          <p className="mt-1 text-sm text-[#52665E]">
            {[
              formatDateBn(today),
              `${toBnNumber(classes.length)}টি শ্রেণি`,
              `${toBnNumber(members.length)} জন শিক্ষক`,
              school.joinCode ? `কোড: ${school.joinCode}` : '',
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <button
          type="button"
          onClick={onQuickAddStudent}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0D6B4F] px-4 text-sm font-medium text-white transition hover:bg-[#09523C] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>নতুন শিক্ষার্থী</span>
        </button>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('students')}
          className="rounded-2xl border border-[#E2E8E5] bg-white p-4 text-left transition hover:border-[#0D6B4F]/40 sm:p-5"
        >
          <div className="text-xs font-medium text-[#52665E]">মোট সক্রিয় শিক্ষার্থী</div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#13231D] tabular-nums sm:text-3xl">
            {toBnNumber(activeStudents.length)}
          </div>
          <div className="mt-1 text-xs text-[#52665E]">{toBnNumber(classes.length)}টি বিভাগে</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('attendance')}
          className="rounded-2xl border border-[#E2E8E5] bg-white p-4 text-left transition hover:border-[#0D6B4F]/40 sm:p-5"
        >
          <div className="text-xs font-medium text-[#52665E]">আজকের উপস্থিতি</div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#0D6B4F] tabular-nums sm:text-3xl">
            {attendancePct !== null ? `${toBnNumber(attendancePct)}%` : '—'}
          </div>
          <div className="mt-1 text-xs text-[#52665E]">
            {markedToday > 0
              ? `উপস্থিত ${toBnNumber(presentToday)} · অনুপস্থিত ${toBnNumber(absentToday)}`
              : 'আজ এখনো নেওয়া হয়নি'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('fees')}
          className="rounded-2xl border border-[#E2E8E5] bg-white p-4 text-left transition hover:border-[#0D6B4F]/40 sm:p-5"
        >
          <div className="text-xs font-medium text-[#52665E]">মোট ফি আদায়</div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#13231D] tabular-nums sm:text-3xl">
            {formatCurrencyBn(totalFeeCollected)}
          </div>
          <div className="mt-1 text-xs text-[#52665E]">{toBnNumber(payments.length)}টি রসিদ</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('admissions')}
          className="rounded-2xl border border-[#E2E8E5] bg-white p-4 text-left transition hover:border-[#0D6B4F]/40 sm:p-5"
        >
          <div className="text-xs font-medium text-[#52665E]">অপেক্ষমাণ ভর্তি</div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#B47B1B] tabular-nums sm:text-3xl">
            {toBnNumber(pendingAdmissions.length)}
          </div>
          <div className="mt-1 text-xs text-[#52665E]">মোট আবেদন {toBnNumber(admissions.length)}টি</div>
        </button>
      </div>

      {/* Quick Shortcuts */}
      <div>
        <h2 className="mb-3 text-base font-semibold text-[#13231D]">দ্রুত কাজ</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { tab: 'attendance' as PortalTab, label: 'হাজিরা নিন', icon: CalendarCheck },
            { tab: 'exams' as PortalTab, label: 'নম্বর ও ফলাফল', icon: Trophy },
            { tab: 'fees' as PortalTab, label: 'ফি আদায়', icon: Receipt },
            { tab: 'admissions' as PortalTab, label: 'নতুন ভর্তি', icon: UserPlus },
            { tab: 'notices' as PortalTab, label: 'নোটিশ ও SMS', icon: Megaphone },
          ].map(({ tab, label, icon: Icon }) => (
            <button
              key={tab}
              type="button"
              onClick={() => onNavigate(tab)}
              className="flex min-h-[52px] items-center gap-3 rounded-xl border border-[#E2E8E5] bg-white px-4 py-3 text-left text-sm font-medium text-[#13231D] transition hover:border-[#0D6B4F] hover:bg-[#ECF5F1]/60"
            >
              <Icon className="h-5 w-5 shrink-0 text-[#0D6B4F]" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Two-column activity feed */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E8E5] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#13231D]">সাম্প্রতিক নোটিশ</h2>
            <button
              type="button"
              onClick={() => onNavigate('notices')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0D6B4F] hover:underline"
            >
              <span>সব দেখুন</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {notices.length === 0 ? (
            <p className="mt-4 py-6 text-center text-sm text-[#52665E]">
              এখনো কোনো নোটিশ প্রকাশ করা হয়নি।
            </p>
          ) : (
            <div className="mt-3 divide-y divide-[#EEF2F0]">
              {notices.slice(0, 4).map((n) => (
                <div key={n.id} className="py-3">
                  <div className="font-medium text-[#13231D]">{n.title}</div>
                  {n.body && <p className="mt-0.5 line-clamp-2 text-xs text-[#52665E]">{n.body}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#E2E8E5] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#13231D]">সাম্প্রতিক পরীক্ষা</h2>
            <button
              type="button"
              onClick={() => onNavigate('exams')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0D6B4F] hover:underline"
            >
              <span>সব দেখুন</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {exams.length === 0 ? (
            <div className="mt-4 py-6 text-center">
              <Users className="mx-auto h-6 w-6 text-[#9DB5AB]" />
              <p className="mt-2 text-sm text-[#52665E]">
                প্রথম পরীক্ষা তৈরি করে প্রবেশ পত্র ও ফলাফল তৈরি করুন।
              </p>
            </div>
          ) : (
            <div className="mt-3 divide-y divide-[#EEF2F0]">
              {exams.slice(0, 4).map((ex) => {
                const clsName = classes.find((c) => c.id === ex.classId)?.name || 'শ্রেণি';
                return (
                  <div key={ex.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[#13231D]">{ex.name}</div>
                      <div className="text-xs text-[#52665E]">
                        {clsName} · {toBnNumber(ex.subjects.length)}টি বিষয় · {ex.published ? 'প্রকাশিত' : 'খসড়া'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('exams')}
                      className="min-h-[36px] shrink-0 rounded-lg border border-[#D4DFDA] px-3 text-xs font-medium text-[#0D6B4F] hover:bg-[#ECF5F1]"
                    >
                      খুলুন
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
