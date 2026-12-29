import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  CalendarCheck,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Plus,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  EMBLEM_SRC,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './lib/firebase';
import {
  createClass,
  findOwnedSchools,
  getMemberDoc,
  getMyJoinRequest,
  getUserProfile,
  schoolQueries,
} from './services/madrasaService';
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
  PortalSettings,
  PortalTab,
  School,
  SchoolClass,
  SmsLog,
  Student,
  StudentResult,
} from './types/madrasa';
import { GoogleSignInScreen, MadrasaOnboarding } from './components/AuthOnboarding';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PrintPreviewModal, type PrintModalState } from './components/PrintDocuments';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { AdmissionsTab } from './components/tabs/AdmissionsTab';
import { AttendanceTab } from './components/tabs/AttendanceTab';
import { DashboardTab } from './components/tabs/DashboardTab';
import { ExamsResultsTab } from './components/tabs/ExamsResultsTab';
import { FeesTab } from './components/tabs/FeesTab';
import { NoticesSmsTab } from './components/tabs/NoticesSmsTab';
import { StudentsTab } from './components/tabs/StudentsTab';
import { TeachersSettingsTab } from './components/tabs/TeachersSettingsTab';

const NAV_ITEMS: { id: PortalTab; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'ড্যাশবোর্ড', shortLabel: 'হোম', icon: LayoutDashboard },
  { id: 'students', label: 'শিক্ষার্থী', shortLabel: 'শিক্ষার্থী', icon: Users },
  { id: 'admissions', label: 'ভর্তি', shortLabel: 'ভর্তি', icon: UserPlus },
  { id: 'attendance', label: 'হাজিরা', shortLabel: 'হাজিরা', icon: CalendarCheck },
  { id: 'exams', label: 'পরীক্ষা ও ফলাফল', shortLabel: 'পরীক্ষা', icon: Trophy },
  { id: 'fees', label: 'ফি ও হিসাব', shortLabel: 'ফি', icon: Wallet },
  { id: 'notices', label: 'নোটিশ ও SMS', shortLabel: 'নোটিশ', icon: Megaphone },
  { id: 'teachers', label: 'শিক্ষক ও সেটিংস', shortLabel: 'শিক্ষক', icon: UserCheck },
];

const MOBILE_PRIMARY_TABS: PortalTab[] = ['dashboard', 'students', 'attendance', 'exams'];

function PortalShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [resolvingSchool, setResolvingSchool] = useState(false);
  const [activeSchoolId, setActiveSchoolId] = useState<string | null>(null);
  const [isMemberActive, setIsMemberActive] = useState(false);
  const [memberDoc, setMemberDoc] = useState<Member | null>(null);
  const [pendingRequest, setPendingRequest] = useState<JoinRequest | null>(null);
  const [pendingSchoolName, setPendingSchoolName] = useState('');

  // Live synced Firestore data
  const [school, setSchool] = useState<School | null>(null);
  const [settings, setSettings] = useState<PortalSettings | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [results, setResults] = useState<StudentResult[]>([]);
  const [feeConfigs, setFeeConfigs] = useState<ClassFeeConfig[]>([]);
  const [payments, setPayments] = useState<FeePayment[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [smsLogs, setSmsLogs] = useState<SmsLog[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [joinRequests, setJoinRequests] = useState<JoinRequest[]>([]);

  // UI state
  const [activeTab, setActiveTab] = useState<PortalTab>('dashboard');
  const [selectedClassId, setSelectedClassId] = useState<string>('ALL');
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const [showCreateClass, setShowCreateClass] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newClassSection, setNewClassSection] = useState('ক');
  const [printModal, setPrintModal] = useState<PrintModalState>(null);
  const [feedback, setFeedback] = useState<{ msg: string; isError: boolean } | null>(null);

  const showFeedback = (msg: string, isError = false) => {
    setFeedback({ msg, isError });
  };

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 3500);
    return () => window.clearTimeout(t);
  }, [feedback]);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Resolve user's school membership or pending request
  useEffect(() => {
    if (!authReady || !user) {
      setActiveSchoolId(null);
      setIsMemberActive(false);
      setMemberDoc(null);
      setPendingRequest(null);
      setSchool(null);
      return;
    }

    let cancelled = false;
    setResolvingSchool(true);

    (async () => {
      try {
        const profile = await getUserProfile(user.uid);
        let candidateId = profile?.activeSchoolId || '';

        if (!candidateId) {
          const owned = await findOwnedSchools(user.uid);
          if (owned.length > 0) candidateId = owned[0].id;
        }

        if (cancelled) return;

        if (!candidateId) {
          setActiveSchoolId(null);
          setIsMemberActive(false);
          setPendingRequest(null);
          setResolvingSchool(false);
          return;
        }

        const mem = await getMemberDoc(candidateId, user.uid);
        if (cancelled) return;

        if (mem && mem.active) {
          setActiveSchoolId(candidateId);
          setMemberDoc(mem);
          setIsMemberActive(true);
          setPendingRequest(null);
        } else {
          const req = await getMyJoinRequest(candidateId, user.uid);
          if (cancelled) return;
          setActiveSchoolId(candidateId);
          setMemberDoc(null);
          setIsMemberActive(false);
          setPendingRequest(req);
        }
      } catch (err) {
        console.error('Error resolving school:', err);
      } finally {
        if (!cancelled) setResolvingSchool(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Listen to member doc when waiting for approval so portal unlocks live!
  useEffect(() => {
    if (!authReady || !user || !activeSchoolId || isMemberActive) return;
    const unsub = onSnapshot(
      doc(db, 'schools', activeSchoolId, 'members', user.uid),
      (snap) => {
        if (snap.exists()) {
          const data = { id: snap.id, ...(snap.data() as Omit<Member, 'id'>) };
          if (data.active) {
            setMemberDoc(data);
            setIsMemberActive(true);
            setPendingRequest(null);
          }
        }
      },
      () => {
        // Ignore read denial while pending approval
      }
    );
    return unsub;
  }, [authReady, user, activeSchoolId, isMemberActive]);

  const isAdmin = useMemo(() => {
    if (!user) return false;
    if (school?.ownerId === user.uid) return true;
    if (memberDoc?.role === 'ADMIN') return true;
    if (user.email === 'mdanowar199354@gmail.com') return true;
    return false;
  }, [user, school, memberDoc]);

  // Attach live listeners once user is an active member of the school
  useEffect(() => {
    if (!authReady || !user || !activeSchoolId || !isMemberActive) return;
    const sid = activeSchoolId;

    const unsubs = [
      onSnapshot(
        doc(db, 'schools', sid),
        (snap) => {
          if (snap.exists()) setSchool({ id: snap.id, ...(snap.data() as Omit<School, 'id'>) });
        },
        (e) => handleFirestoreError(e, OperationType.GET, `schools/${sid}`)
      ),
      onSnapshot(
        doc(db, 'schools', sid, 'settings', 'portal'),
        (snap) => {
          if (snap.exists()) setSettings(snap.data() as PortalSettings);
        },
        () => {}
      ),
      onSnapshot(
        schoolQueries.classes(sid),
        (snap) => setClasses(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SchoolClass, 'id'>) }))),
        (e) => handleFirestoreError(e, OperationType.LIST, `schools/${sid}/classes`)
      ),
      onSnapshot(
        schoolQueries.students(sid),
        (snap) => setStudents(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Student, 'id'>) }))),
        (e) => handleFirestoreError(e, OperationType.LIST, `schools/${sid}/students`)
      ),
      onSnapshot(
        schoolQueries.admissions(sid),
        (snap) => setAdmissions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Admission, 'id'>) }))),
        (e) => handleFirestoreError(e, OperationType.LIST, `schools/${sid}/admissions`)
      ),
      onSnapshot(
        schoolQueries.attendance(sid),
        (snap) => setAttendance(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }))),
        (e) => handleFirestoreError(e, OperationType.LIST, `schools/${sid}/attendance`)
      ),
      onSnapshot(
        schoolQueries.holidays(sid),
        (snap) => setHolidays(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Holiday, 'id'>) }))),
        (e) => handleFirestoreError(e, OperationType.LIST, `schools/${sid}/holidays`)
      ),
      onSnapshot(
        schoolQueries.exams(sid),
        (snap) => setExams(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Exam, 'id'>) }))),
        (e) => handleFirestoreError(e, OperationType.LIST, `schools/${sid}/exams`)
      ),
      onSnapshot(
        schoolQueries.results(sid),
        (snap) => setResults(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentResult, 'id'>) }))),
        (e) => handleFirestoreError(e, OperationType.LIST, `schools/${sid}/results`)
      ),
      onSnapshot(
        schoolQueries.feeConfigs(sid),
        (snap) => setFeeConfigs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ClassFeeConfig, 'id'>) }))),
        (e) => handleFirestoreError(e, OperationType.LIST, `schools/${sid}/feeConfigs`)
      ),
      onSnapshot(
        schoolQueries.payments(sid),
        (snap) => setPayments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FeePayment, 'id'>) }))),
        (e) => handleFirestoreError(e, OperationType.LIST, `schools/${sid}/payments`)
      ),
      onSnapshot(
        schoolQueries.notices(sid),
        (snap) => setNotices(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Notice, 'id'>) }))),
        (e) => handleFirestoreError(e, OperationType.LIST, `schools/${sid}/notices`)
      ),
      onSnapshot(
        schoolQueries.smsLogs(sid),
        (snap) => setSmsLogs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SmsLog, 'id'>) }))),
        (e) => handleFirestoreError(e, OperationType.LIST, `schools/${sid}/smsLogs`)
      ),
      onSnapshot(
        schoolQueries.members(sid),
        (snap) => setMembers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Member, 'id'>) }))),
        (e) => handleFirestoreError(e, OperationType.LIST, `schools/${sid}/members`)
      ),
    ];

    return () => unsubs.forEach((u) => u());
  }, [authReady, user, activeSchoolId, isMemberActive]);

  // Listen to pending teacher join requests only if admin
  useEffect(() => {
    if (!authReady || !user || !activeSchoolId || !isMemberActive || !isAdmin) {
      setJoinRequests([]);
      return;
    }
    const unsub = onSnapshot(
      schoolQueries.joinRequests(activeSchoolId),
      (snap) => setJoinRequests(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<JoinRequest, 'id'>) }))),
      () => {}
    );
    return unsub;
  }, [authReady, user, activeSchoolId, isMemberActive, isAdmin]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setAuthError('সাইন-ইন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!school || !newClassName.trim()) return;
    try {
      const id = await createClass(school.id, {
        name: newClassName.trim(),
        section: newClassSection.trim(),
        academicYear: String(new Date().getFullYear()),
        teacherName: memberDoc?.name || user?.displayName || '',
      });
      setSelectedClassId(id);
      setNewClassName('');
      setShowCreateClass(false);
      showFeedback('নতুন শ্রেণি তৈরি হয়েছে!');
    } catch {
      showFeedback('শ্রেণি তৈরি করার অনুমতি নেই।', true);
    }
  };

  const liveBannerNotice = useMemo(
    () => notices.find((n) => n.isLiveBanner) || null,
    [notices]
  );

  const activeNavMeta = NAV_ITEMS.find((i) => i.id === activeTab) || NAV_ITEMS[0];
  const pendingTeacherCount = joinRequests.filter((r) => r.status === 'PENDING').length;

  // Loading state
  if (!authReady || resolvingSchool) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F8F7] p-6">
        <img src={EMBLEM_SRC} alt="লোগো" referrerPolicy="no-referrer" className="h-14 w-14 rounded-2xl bg-white p-1.5 shadow-sm" />
        <p className="mt-4 text-sm font-medium text-[#52665E]">মাদ্রাসা পোর্টাল লোড হচ্ছে...</p>
      </div>
    );
  }

  // Unauthenticated
  if (!user) {
    return (
      <>
        <GoogleSignInScreen onSignIn={handleSignIn} loading={authLoading} error={authError} />
        <OfflineIndicator />
      </>
    );
  }

  // Signed in, but not yet in a school (create or join)
  if (!activeSchoolId || !isMemberActive) {
    return (
      <>
        <MadrasaOnboarding
          user={user}
          pendingRequest={pendingRequest}
          pendingSchoolName={pendingSchoolName}
          onSchoolCreated={(schoolId) => {
            setActiveSchoolId(schoolId);
            setIsMemberActive(true);
            setPendingRequest(null);
          }}
          onJoinRequested={(schoolId, schoolName) => {
            setActiveSchoolId(schoolId);
            setPendingSchoolName(schoolName);
            setPendingRequest({
              id: user.uid,
              uid: user.uid,
              name: user.displayName || 'শিক্ষক',
              email: user.email || '',
              status: 'PENDING',
            });
          }}
          onSignOut={handleSignOut}
        />
        <OfflineIndicator />
      </>
    );
  }

  if (!school) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F8F7] p-6 text-sm text-[#52665E]">
        মাদ্রাসার তথ্য লোড হচ্ছে...
      </div>
    );
  }

  const showClassStrip = ['students', 'attendance', 'exams', 'fees'].includes(activeTab);

  return (
    <div className="min-h-screen bg-[#F6F8F7] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#E2E8E5] lg:bg-white">
        <div className="flex items-center gap-3 border-b border-[#EEF2F0] px-5 py-4">
          <img
            src={EMBLEM_SRC}
            alt="লোগো"
            referrerPolicy="no-referrer"
            className="h-9 w-9 shrink-0 rounded-lg border border-[#E2E8E5] object-contain p-0.5"
          />
          <span className="truncate text-base font-bold text-[#13231D]">মাদ্রাসা পোর্টাল</span>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3.5 text-sm font-medium transition ${
                  active
                    ? 'bg-[#ECF5F1] text-[#0D6B4F]'
                    : 'text-[#384D45] hover:bg-[#F6F8F7] hover:text-[#13231D]'
                }`}
              >
                <span className="flex items-center gap-3 truncate">
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="truncate">{label}</span>
                </span>
                {id === 'teachers' && pendingTeacherCount > 0 && (
                  <span className="font-mono text-xs font-bold text-amber-700">{pendingTeacherCount}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-[#EEF2F0] p-4">
          <div className="truncate px-1 text-xs font-medium text-[#13231D]">{memberDoc?.name || user.displayName}</div>
          <div className="px-1 text-[11px] text-[#52665E]">
            {isAdmin ? 'প্রধান শিক্ষক / অ্যাডমিন' : 'সহকারী শিক্ষক'}
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-2 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-[#D4DFDA] text-sm font-medium text-[#384D45] hover:bg-[#F6F8F7]"
          >
            <LogOut className="h-4 w-4" />
            <span>লগআউট</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-6">
        {/* Compact Top Header */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#E2E8E5] bg-white/95 px-4 backdrop-blur-md lg:h-16 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={EMBLEM_SRC}
              alt="লোগো"
              referrerPolicy="no-referrer"
              className="h-8 w-8 shrink-0 rounded-lg border border-[#E2E8E5] object-contain p-0.5 lg:hidden"
            />
            <span className="truncate text-base font-bold text-[#13231D] lg:text-lg">
              {activeNavMeta.label}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
          </div>
        </header>

        {/* Live Notice Banner */}
        {liveBannerNotice && (
          <div className="no-print border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900 lg:px-8">
            <div className="mx-auto flex max-w-6xl items-center gap-2">
              <Megaphone className="h-4 w-4 shrink-0 text-amber-700" />
              <span className="truncate">{liveBannerNotice.title}{liveBannerNotice.body ? ` — ${liveBannerNotice.body}` : ''}</span>
            </div>
          </div>
        )}

        {/* Class Switcher Strip */}
        {showClassStrip && (
          <div className="no-print border-b border-[#E2E8E5] bg-white px-4 py-2.5 lg:px-8">
            <div className="mx-auto flex max-w-6xl items-center gap-2 overflow-x-auto no-scrollbar">
              {activeTab !== 'attendance' && (
                <button
                  type="button"
                  onClick={() => setSelectedClassId('ALL')}
                  className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    selectedClassId === 'ALL'
                      ? 'bg-[#0D6B4F] text-white'
                      : 'bg-[#EFF4F1] text-[#384D45] hover:bg-[#E1ECE6]'
                  }`}
                >
                  সব শ্রেণি
                </button>
              )}
              {classes.map((cls) => (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => setSelectedClassId(cls.id)}
                  className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    selectedClassId === cls.id || (activeTab === 'attendance' && selectedClassId === 'ALL' && cls.id === classes[0]?.id)
                      ? 'bg-[#0D6B4F] text-white'
                      : 'bg-[#EFF4F1] text-[#384D45] hover:bg-[#E1ECE6]'
                  }`}
                >
                  {cls.name}
                </button>
              ))}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowCreateClass(true)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-dashed border-[#0D6B4F]/50 px-3 text-xs font-semibold text-[#0D6B4F] hover:bg-[#ECF5F1] whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>নতুন শ্রেণি</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Active Page Body */}
        <main className="no-print mx-auto w-full max-w-6xl flex-1 px-4 py-5 lg:px-8 lg:py-7">
          {activeTab === 'dashboard' && (
            <DashboardTab
              school={school}
              classes={classes}
              students={students}
              admissions={admissions}
              attendance={attendance}
              exams={exams}
              payments={payments}
              notices={notices}
              members={members}
              onNavigate={setActiveTab}
              onQuickAddStudent={() => setActiveTab('students')}
            />
          )}
          {activeTab === 'students' && (
            <StudentsTab
              schoolId={school.id}
              classes={classes}
              selectedClassId={selectedClassId}
              students={students}
              isAdmin={isAdmin}
              onFeedback={showFeedback}
            />
          )}
          {activeTab === 'admissions' && (
            <AdmissionsTab
              schoolId={school.id}
              classes={classes}
              selectedClassId={selectedClassId}
              admissions={admissions}
              students={students}
              onFeedback={showFeedback}
            />
          )}
          {activeTab === 'attendance' && (
            <AttendanceTab
              school={school}
              classes={classes}
              selectedClassId={selectedClassId}
              students={students}
              attendance={attendance}
              holidays={holidays}
              userName={memberDoc?.name || user.displayName || 'শিক্ষক'}
              isAdmin={isAdmin}
              onFeedback={showFeedback}
            />
          )}
          {activeTab === 'exams' && (
            <ExamsResultsTab
              schoolId={school.id}
              classes={classes}
              selectedClassId={selectedClassId}
              students={students}
              exams={exams}
              results={results}
              isAdmin={isAdmin}
              onPrint={setPrintModal}
              onFeedback={showFeedback}
            />
          )}
          {activeTab === 'fees' && (
            <FeesTab
              schoolId={school.id}
              classes={classes}
              selectedClassId={selectedClassId}
              students={students}
              feeConfigs={feeConfigs}
              payments={payments}
              settings={settings}
              isAdmin={isAdmin}
              onPrint={setPrintModal}
              onFeedback={showFeedback}
            />
          )}
          {activeTab === 'notices' && (
            <NoticesSmsTab
              schoolId={school.id}
              notices={notices}
              smsLogs={smsLogs}
              userName={memberDoc?.name || user.displayName || 'শিক্ষক'}
              isAdmin={isAdmin}
              onFeedback={showFeedback}
            />
          )}
          {activeTab === 'teachers' && (
            <TeachersSettingsTab
              school={school}
              members={members}
              joinRequests={joinRequests}
              currentUserId={user.uid}
              isAdmin={isAdmin}
              backupData={{
                classes,
                students,
                admissions,
                attendance,
                holidays,
                exams,
                results,
                feeConfigs,
                payments,
                notices,
                smsLogs,
              }}
              onFeedback={showFeedback}
            />
          )}
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation Bar */}
      <nav className="no-print pb-safe fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[#E2E8E5] bg-white/95 backdrop-blur-md lg:hidden">
        {MOBILE_PRIMARY_TABS.map((tabId) => {
          const item = NAV_ITEMS.find((n) => n.id === tabId)!;
          const Icon = item.icon;
          const active = activeTab === tabId;
          return (
            <button
              key={tabId}
              type="button"
              onClick={() => setActiveTab(tabId)}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${
                active ? 'text-[#0D6B4F]' : 'text-[#52665E]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setShowMoreSheet(true)}
          className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${
            !MOBILE_PRIMARY_TABS.includes(activeTab) ? 'text-[#0D6B4F]' : 'text-[#52665E]'
          }`}
        >
          <Menu className="h-5 w-5" />
          <span>আরও</span>
        </button>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      {showMoreSheet && (
        <div className="no-print fixed inset-0 z-50 flex items-end bg-black/45 lg:hidden" onClick={() => setShowMoreSheet(false)}>
          <div className="w-full rounded-t-3xl bg-white p-5 pb-8 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-[#D4DFDA]" />
            <div className="grid grid-cols-2 gap-2.5">
              {NAV_ITEMS.filter((n) => !MOBILE_PRIMARY_TABS.includes(n.id)).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    setShowMoreSheet(false);
                  }}
                  className={`flex min-h-[52px] items-center gap-3 rounded-xl border px-3.5 text-sm font-medium ${
                    activeTab === id
                      ? 'border-[#0D6B4F] bg-[#ECF5F1] text-[#0D6B4F]'
                      : 'border-[#E2E8E5] text-[#13231D]'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-200 text-sm font-medium text-red-600"
            >
              <LogOut className="h-4 w-4" />
              <span>লগআউট ({user.email})</span>
            </button>
          </div>
        </div>
      )}

      {/* Create Class Modal */}
      {showCreateClass && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#13231D]">নতুন শ্রেণি / বিভাগ</h3>
              <button type="button" onClick={() => setShowCreateClass(false)} className="flex h-9 w-9 items-center justify-center rounded-lg text-[#52665E]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateClass} className="mt-4 space-y-3.5">
              <input
                required
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder="যেমন: কিতাব বিভাগ / ৪র্থ শ্রেণি"
                className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm"
              />
              <input
                value={newClassSection}
                onChange={(e) => setNewClassSection(e.target.value)}
                placeholder="শাখা (যেমন: ক)"
                className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3 text-sm"
              />
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowCreateClass(false)} className="h-11 flex-1 rounded-xl border border-[#D4DFDA] text-sm">বাতিল</button>
                <button type="submit" className="h-11 flex-1 rounded-xl bg-[#0D6B4F] text-sm font-medium text-white">তৈরি করুন</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`no-print fixed bottom-20 left-4 right-4 z-50 mx-auto max-w-md rounded-xl px-4 py-3 text-center text-sm font-medium text-white shadow-lg lg:bottom-6 lg:left-auto lg:right-6 lg:text-left ${
            feedback.isError ? 'bg-red-600' : 'bg-[#0D6B4F]'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {/* A4 Print / PDF Modal */}
      <PrintPreviewModal modal={printModal} school={school} onClose={() => setPrintModal(null)} />
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortalShell />
    </ErrorBoundary>
  );
}
