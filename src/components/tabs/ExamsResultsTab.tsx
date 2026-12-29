import { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Grid3X3,
  IdCard,
  Plus,
  Printer,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  deleteExam,
  saveExam,
  saveStudentResult,
  toggleExamPublish,
} from '../../services/madrasaService';
import type {
  Exam,
  ExamSubject,
  SchoolClass,
  SeatPlanLayoutMode,
  Student,
  StudentResult,
} from '../../types/madrasa';
import {
  buildMeritList,
  calculateResult,
  defaultSubjectsForClass,
  formatDateBn,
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
  isAdmin: boolean;
  onPrint: (modal: PrintModalState) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}

export function ExamsResultsTab({
  schoolId,
  classes,
  selectedClassId,
  students,
  exams,
  results,
  isAdmin,
  onPrint,
  onFeedback,
}: Props) {
  const [showCreateExam, setShowCreateExam] = useState(false);
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [marksStudent, setMarksStudent] = useState<Student | null>(null);
  const [marksDraft, setMarksDraft] = useState<Record<string, string>>({});
  const [showSeatPlanDialog, setShowSeatPlanDialog] = useState(false);
  const [seatMode, setSeatMode] = useState<SeatPlanLayoutMode>('CARDS_9_PER_PAGE');
  const [roomPrefix, setRoomPrefix] = useState('কক্ষ');
  const [perRoom, setPerRoom] = useState('20');
  const [busy, setBusy] = useState(false);

  // Create exam state
  const [examName, setExamName] = useState('');
  const [examClassId, setExamClassId] = useState(selectedClassId === 'ALL' ? classes[0]?.id || '' : selectedClassId);
  const [examDate, setExamDate] = useState('');
  const [academicYear, setAcademicYear] = useState(String(new Date().getFullYear()));
  const [subjects, setSubjects] = useState<ExamSubject[]>(defaultSubjectsForClass());

  const visibleExams = useMemo(
    () => exams.filter((e) => (selectedClassId === 'ALL' ? true : e.classId === selectedClassId)),
    [exams, selectedClassId]
  );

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
        classId: targetCls,
        name: examName.trim(),
        academicYear: academicYear.trim(),
        examDate: examDate.trim(),
        subjects: validSubjs,
        published: false,
      });
      setSelectedExamId(id);
      setExamName('');
      setShowCreateExam(false);
      onFeedback('নতুন পরীক্ষা তৈরি হয়েছে!');
    } catch {
      onFeedback('পরীক্ষা তৈরি করা যায়নি।', true);
    } finally {
      setBusy(false);
    }
  };

  const openMarksEntry = (st: Student) => {
    if (!activeExam) return;
    const prev = examResults.find((r) => r.studentId === st.id);
    const nextDraft: Record<string, string> = {};
    for (const s of activeExam.subjects) {
      nextDraft[s.name] = prev?.marks?.[s.name] !== undefined ? String(prev.marks[s.name]) : '';
    }
    setMarksDraft(nextDraft);
    setMarksStudent(st);
  };

  const handleSaveMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeExam || !marksStudent) return;
    const numericMarks: Record<string, number> = {};
    for (const s of activeExam.subjects) {
      const val = Number(marksDraft[s.name] || 0);
      numericMarks[s.name] = Number.isFinite(val) ? Math.max(0, Math.min(s.fullMarks, val)) : 0;
    }
    const calc = calculateResult(activeExam.subjects, numericMarks);
    setBusy(true);
    try {
      await saveStudentResult(schoolId, {
        examId: activeExam.id,
        classId: activeExam.classId,
        studentId: marksStudent.id,
        studentName: marksStudent.name,
        studentRoll: marksStudent.roll,
        marks: numericMarks,
        ...calc,
      });
      setMarksStudent(null);
      onFeedback(`${marksStudent.name}-এর নম্বর সেভ হয়েছে (GPA ${calc.gpa.toFixed(2)}, গ্রেড ${calc.grade})।`);
    } catch {
      onFeedback('নম্বর সেভ করা যায়নি।', true);
    } finally {
      setBusy(false);
    }
  };

  const activeClassName = activeExam
    ? classes.find((c) => c.id === activeExam.classId)?.name || 'শ্রেণি'
    : 'শ্রেণি';

  return (
    <div className="space-y-5">
      {/* Top Action Strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {visibleExams.length > 0 && (
            <select
              value={activeExam?.id || ''}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="h-11 min-w-[200px] rounded-xl border border-[#D4DFDA] bg-white px-3 text-sm font-medium outline-none focus:border-[#0D6B4F]"
            >
              {visibleExams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name} ({classes.find((c) => c.id === ex.classId)?.name || 'শ্রেণি'})
                </option>
              ))}
            </select>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            setExamClassId(selectedClassId === 'ALL' ? classes[0]?.id || '' : selectedClassId);
            setSubjects(defaultSubjectsForClass());
            setShowCreateExam(true);
          }}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0D6B4F] px-4 text-sm font-medium text-white hover:bg-[#09523C]"
        >
          <Plus className="h-4 w-4" />
          <span>নতুন পরীক্ষা তৈরি</span>
        </button>
      </div>

      {!activeExam ? (
        <div className="rounded-2xl border border-[#E2E8E5] bg-white px-6 py-14 text-center">
          <Trophy className="mx-auto h-9 w-9 text-[#9DB5AB]" />
          <h3 className="mt-3 text-base font-semibold text-[#13231D]">কোনো পরীক্ষা নেই</h3>
          <p className="mt-1 text-sm text-[#52665E]">
            পরীক্ষা তৈরি করে নম্বর এন্ট্রি, প্রবেশ পত্র, আসন বিন্যাস, মেধাক্রম ও ট্যাবুলেশন শিট তৈরি করুন।
          </p>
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
                <button
                  type="button"
                  onClick={() =>
                    toggleExamPublish(schoolId, activeExam.id, !activeExam.published).then(() =>
                      onFeedback(activeExam.published ? 'ফলাফল খসড়ায় নেওয়া হয়েছে।' : 'ফলাফল প্রকাশ করা হয়েছে!')
                    )
                  }
                  className="min-h-[38px] rounded-lg border border-[#D4DFDA] px-3 text-xs font-medium text-[#13231D] hover:bg-[#EFF4F1]"
                >
                  {activeExam.published ? 'অপ্রকাশিত করুন' : 'ফলাফল প্রকাশ করুন'}
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() =>
                      deleteExam(schoolId, activeExam.id).then(() => {
                        setSelectedExamId('');
                        onFeedback('পরীক্ষাটি মুছে ফেলা হয়েছে।');
                      })
                    }
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                    aria-label="পরীক্ষা মুছুন"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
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
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4DFDA] bg-[#F9FBFA] px-3 text-xs font-semibold text-[#13231D] hover:border-[#0D6B4F] hover:bg-[#ECF5F1]"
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
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4DFDA] bg-[#F9FBFA] px-3 text-xs font-semibold text-[#13231D] hover:border-[#0D6B4F] hover:bg-[#ECF5F1]"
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
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4DFDA] bg-[#F9FBFA] px-3 text-xs font-semibold text-[#13231D] hover:border-[#0D6B4F] hover:bg-[#ECF5F1]"
              >
                <Trophy className="h-4 w-4 text-[#B47B1B]" />
                <span>মেধাক্রম তালিকা</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  examResults.length === 0
                    ? onFeedback('আগে শিক্ষার্থীদের নম্বর এন্ট্রি করুন।', true)
                    : onPrint({
                        type: 'tabulation',
                        exam: activeExam,
                        results: examResults,
                        className: activeClassName,
                      })
                }
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4DFDA] bg-[#F9FBFA] px-3 text-xs font-semibold text-[#13231D] hover:border-[#0D6B4F] hover:bg-[#ECF5F1]"
              >
                <FileSpreadsheet className="h-4 w-4 text-[#0D6B4F]" />
                <span>ট্যাবুলেশন শিট</span>
              </button>
            </div>
          </div>

          {/* Student Marks List */}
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
                              মোট <span className="font-mono font-semibold tabular-nums">{toBnNumber(res.totalMarks)}/{toBnNumber(res.fullMarks)}</span>
                              {' · '}GPA <span className="font-mono font-semibold text-[#0D6B4F] tabular-nums">{res.gpa.toFixed(2)}</span>
                              {' · '}<span className={res.passed ? 'font-semibold text-emerald-700' : 'font-semibold text-red-600'}>{res.grade}</span>
                              {merit ? ` · মেধা ${toBnNumber(merit.rank)}` : ''}
                            </div>
                          ) : (
                            <div className="text-xs text-[#81958D]">নম্বর এখনো এন্ট্রি করা হয়নি</div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openMarksEntry(st)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4DFDA] px-3.5 text-xs font-medium text-[#13231D] hover:bg-[#EFF4F1]"
                        >
                          <FileText className="h-3.5 w-3.5 text-[#0D6B4F]" />
                          <span>{res ? 'নম্বর সম্পাদনা' : 'নম্বর দিন'}</span>
                        </button>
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
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0D6B4F] px-3 text-xs font-medium text-white hover:bg-[#09523C]"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>মার্কশিট</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* Create Exam Modal */}
      {showCreateExam && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#13231D]">নতুন পরীক্ষা তৈরি</h3>
              <button
                type="button"
                onClick={() => setShowCreateExam(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52665E] hover:bg-[#EFF4F1]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateExam} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#384D45]">পরীক্ষার নাম *</label>
                <input
                  required
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                  placeholder="যেমন: বার্ষিক পরীক্ষা ২০২৬"
                  className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm outline-none focus:border-[#0D6B4F]"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#384D45]">শ্রেণি</label>
                  <select
                    value={examClassId}
                    onChange={(e) => setExamClassId(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] bg-white px-2.5 text-sm outline-none focus:border-[#0D6B4F]"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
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
                    onClick={() => setSubjects((prev) => [...prev, { name: '', fullMarks: 100, passMarks: 33 }])}
                    className="text-xs font-medium text-[#0D6B4F] hover:underline"
                  >
                    + বিষয় যোগ
                  </button>
                </div>
                <div className="space-y-2">
                  {subjects.map((s, idx) => (
                    <div key={idx} className="grid grid-cols-12 items-center gap-2">
                      <input
                        value={s.name}
                        onChange={(e) => {
                          const next = [...subjects];
                          next[idx] = { ...s, name: e.target.value };
                          setSubjects(next);
                        }}
                        placeholder="বিষয়ের নাম"
                        className="col-span-6 h-10 rounded-lg border border-[#D4DFDA] px-2.5 text-sm"
                      />
                      <input
                        type="number"
                        value={s.fullMarks}
                        onChange={(e) => {
                          const next = [...subjects];
                          next[idx] = { ...s, fullMarks: Number(e.target.value) || 100 };
                          setSubjects(next);
                        }}
                        className="col-span-2 h-10 rounded-lg border border-[#D4DFDA] px-1.5 text-center font-mono text-xs"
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
                        className="col-span-2 h-10 rounded-lg border border-[#D4DFDA] px-1.5 text-center font-mono text-xs"
                        title="পাস"
                      />
                      <button
                        type="button"
                        onClick={() => setSubjects((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-2 flex h-10 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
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
                  onClick={() => setShowCreateExam(false)}
                  className="h-11 flex-1 rounded-xl border border-[#D4DFDA] text-sm font-medium text-[#384D45]"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-11 flex-1 rounded-xl bg-[#0D6B4F] text-sm font-medium text-white hover:bg-[#09523C]"
                >
                  {busy ? 'তৈরি হচ্ছে...' : 'পরীক্ষা সংরক্ষণ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Marks Entry Modal */}
      {marksStudent && activeExam && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#13231D]">{marksStudent.name}</h3>
                <p className="text-xs text-[#52665E]">রোল {toBnNumber(marksStudent.roll)} · {activeExam.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setMarksStudent(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52665E] hover:bg-[#EFF4F1]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveMarks} className="mt-4 space-y-3">
              {activeExam.subjects.map((s) => (
                <div key={s.name} className="flex items-center justify-between gap-3">
                  <label className="text-sm font-medium text-[#13231D]">
                    {s.name}{' '}
                    <span className="text-xs font-normal text-[#52665E]">({toBnNumber(s.fullMarks)})</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={s.fullMarks}
                    step="any"
                    value={marksDraft[s.name] ?? ''}
                    onChange={(e) => setMarksDraft((prev) => ({ ...prev, [s.name]: e.target.value }))}
                    className="h-11 w-24 rounded-xl border border-[#D4DFDA] px-3 text-right font-mono text-sm tabular-nums outline-none focus:border-[#0D6B4F]"
                  />
                </div>
              ))}
              <div className="flex gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setMarksStudent(null)}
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
                <span>প্রতি পাতায় ৯টি সিট কার্ড (A4)</span>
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
