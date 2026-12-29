import { useState } from 'react';
import { ArrowRight, Building2, Clock, LogOut, ShieldCheck, Smartphone, Users } from 'lucide-react';
import type { User } from 'firebase/auth';
import { EMBLEM_SRC, HERO_CAMPUS_SRC } from '../lib/firebase';
import {
  createSchoolWithAdmin,
  lookupSchoolCode,
  submitJoinRequest,
} from '../services/madrasaService';
import type { JoinRequest } from '../types/madrasa';
import { PWAInstallButton } from './PWAControls';

interface SignInProps {
  onSignIn: () => Promise<void>;
  loading: boolean;
  error: string;
}

export function GoogleSignInScreen({ onSignIn, loading, error }: SignInProps) {
  return (
    <div className="min-h-screen bg-[#F6F8F7] lg:grid lg:grid-cols-12">
      {/* Editorial Hero Column */}
      <div className="relative flex flex-col justify-between overflow-hidden bg-[#0D6B4F] lg:col-span-7">
        <img
          src={HERO_CAMPUS_SRC}
          alt="মাদ্রাসা প্রাঙ্গণ"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#083E2E]/95 via-[#0B513C]/65 to-[#0B513C]/45" />

        <div className="relative z-10 flex items-center justify-between px-6 py-5 lg:px-10 lg:py-8">
          <div className="flex items-center gap-3">
            <img
              src={EMBLEM_SRC}
              alt="মাদ্রাসা পোর্টাল লোগো"
              referrerPolicy="no-referrer"
              className="h-10 w-10 rounded-xl bg-white object-contain p-1 shadow-sm"
            />
            <span className="text-xl font-bold tracking-tight text-white">মাদ্রাসা পোর্টাল</span>
          </div>
          <div className="hidden sm:block">
            <PWAInstallButton compact />
          </div>
        </div>

        <div className="relative z-10 px-6 pb-10 pt-14 lg:px-12 lg:pb-16 lg:pt-28">
          <h1 className="max-w-xl font-serif text-3xl font-bold leading-snug text-white sm:text-4xl lg:text-[42px]" style={{ textWrap: 'balance' }}>
            আপনার মাদ্রাসা এখন অনলাইনে ও যেকোনো মোবাইলে
          </h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-emerald-50/90">
            শিক্ষার্থী, ভর্তি, দৈনিক হাজিরা, পরীক্ষা ও ফলাফল, প্রবেশ পত্র, আসন বিন্যাস, ফি ও পে-স্লিপ এবং অভিভাবক SMS—সবকিছু ক্লাউডে নিরাপদে সংরক্ষিত।
          </p>
          <div className="mt-8 grid max-w-lg grid-cols-3 gap-4 border-t border-white/20 pt-6 text-sm text-emerald-50">
            <div>
              <Smartphone className="h-5 w-5 text-[#E6B95C]" />
              <div className="mt-2 font-medium">সব মোবাইলে</div>
              <div className="text-xs text-emerald-100/80">ইনস্টলযোগ্য অ্যাপ</div>
            </div>
            <div>
              <ShieldCheck className="h-5 w-5 text-[#E6B95C]" />
              <div className="mt-2 font-medium">নিরাপদ ক্লাউড</div>
              <div className="text-xs text-emerald-100/80">রিয়েল-টাইম সিংক</div>
            </div>
            <div>
              <Users className="h-5 w-5 text-[#E6B95C]" />
              <div className="mt-2 font-medium">সব শিক্ষক</div>
              <div className="text-xs text-emerald-100/80">রোল-ভিত্তিক প্রবেশ</div>
            </div>
          </div>
        </div>
      </div>

      {/* Sign-In Card Column */}
      <div className="flex items-center justify-center px-6 py-12 lg:col-span-5 lg:px-12">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-bold text-[#13231D]">স্বাগতম</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#52665E]">
            মাদ্রাসা পোর্টাল চালু করতে অথবা আপনার প্রতিষ্ঠানে যুক্ত হতে Google অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={onSignIn}
            disabled={loading}
            className="mt-6 flex h-12 w-full items-center justify-center gap-3 rounded-xl bg-[#0D6B4F] px-5 text-base font-medium text-white shadow-sm transition hover:bg-[#09523C] disabled:opacity-60"
          >
            <svg className="h-5 w-5 shrink-0 rounded-full bg-white p-0.5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            <span>{loading ? 'সাইন-ইন হচ্ছে...' : 'Google দিয়ে প্রবেশ করুন'}</span>
          </button>

          <div className="mt-6 sm:hidden">
            <PWAInstallButton />
          </div>

          <p className="mt-6 border-t border-[#E2E8E5] pt-5 text-xs leading-relaxed text-[#52665E]">
            কম্পিউটার বা যেকোনো অ্যান্ড্রয়েড/আইফোন ব্রাউজার থেকে একই অ্যাকাউন্ট দিয়ে লগইন করলে আপনার সব তথ্য সাথে সাথেই সিংক হবে।
          </p>
        </div>
      </div>
    </div>
  );
}

interface OnboardingProps {
  user: User;
  pendingRequest: JoinRequest | null;
  pendingSchoolName: string;
  onSchoolCreated: (schoolId: string) => void;
  onJoinRequested: (schoolId: string, schoolName: string) => void;
  onSignOut: () => void;
}

export function MadrasaOnboarding({
  user,
  pendingRequest,
  pendingSchoolName,
  onSchoolCreated,
  onJoinRequested,
  onSignOut,
}: OnboardingProps) {
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Create form
  const [schoolName, setSchoolName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [establishedYear, setEstablishedYear] = useState(String(new Date().getFullYear()));
  const [ownerName, setOwnerName] = useState(user.displayName || '');

  // Join form
  const [joinCode, setJoinCode] = useState('');
  const [teacherName, setTeacherName] = useState(user.displayName || '');
  const [teacherPhone, setTeacherPhone] = useState('');
  const [designation, setDesignation] = useState('সহকারী শিক্ষক');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (schoolName.trim().length < 2) {
      setError('মাদ্রাসার নাম কমপক্ষে ২ অক্ষরের হতে হবে।');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const created = await createSchoolWithAdmin({
        name: schoolName.trim(),
        address: address.trim(),
        phone: phone.trim(),
        code: code.trim(),
        establishedYear: establishedYear.trim(),
        ownerName: ownerName.trim() || user.displayName || 'প্রধান শিক্ষক',
        ownerEmail: user.email || '',
      });
      onSchoolCreated(created.id);
    } catch {
      setError('মাদ্রাসা তৈরি করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) {
      setError('মাদ্রাসার কোড লিখুন।');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const target = await lookupSchoolCode(joinCode);
      if (!target) {
        setError('এই কোডে কোনো মাদ্রাসা পাওয়া যায়নি। সঠিক কোড যাচাই করুন।');
        setBusy(false);
        return;
      }
      await submitJoinRequest(target.schoolId, {
        name: teacherName.trim() || user.displayName || 'শিক্ষক',
        email: user.email || '',
        phone: teacherPhone.trim(),
        designation: designation.trim(),
      });
      onJoinRequested(target.schoolId, target.schoolName);
    } catch {
      setError('অনুরোধ পাঠাতে সমস্যা হয়েছে।');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8F7] px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto max-w-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src={EMBLEM_SRC}
              alt="লোগো"
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-lg border border-[#E2E8E5] bg-white object-contain p-0.5"
            />
            <span className="text-lg font-bold text-[#13231D]">মাদ্রাসা পোর্টাল</span>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4DFDA] bg-white px-3 text-sm text-[#384D45] hover:bg-[#EFF4F1]"
          >
            <LogOut className="h-4 w-4" />
            <span>বের হন</span>
          </button>
        </div>

        {pendingRequest && pendingRequest.status === 'PENDING' ? (
          <div className="mt-8 rounded-2xl border border-[#E2E8E5] bg-white p-6 text-center shadow-sm sm:p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Clock className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-xl font-bold text-[#13231D]">অনুমোদনের অপেক্ষায়</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#52665E]">
              আপনি <strong>{pendingSchoolName || 'মাদ্রাসায়'}</strong> শিক্ষক হিসেবে যুক্ত হওয়ার অনুরোধ পাঠিয়েছেন। প্রধান শিক্ষক অনুমোদন করলেই এই স্ক্রিনটি স্বয়ংক্রিয়ভাবে খুলে যাবে।
            </p>
            <div className="mt-4 text-xs text-[#52665E]">
              <span>{user.email}</span>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 h-11 rounded-xl bg-[#0D6B4F] px-6 text-sm font-medium text-white hover:bg-[#09523C]"
            >
              স্ট্যাটাস চেক করুন
            </button>
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-[#E2E8E5] bg-white p-5 shadow-sm sm:p-8">
            <h2 className="text-xl font-bold text-[#13231D]">আপনার মাদ্রাসা সেটআপ করুন</h2>
            <p className="mt-1 text-sm text-[#52665E]">
              নতুন প্রতিষ্ঠান চালু করুন অথবা প্রধান শিক্ষকের দেওয়া কোড দিয়ে যুক্ত হন।
            </p>

            {/* Segmented Mode Control */}
            <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-[#EFF4F1] p-1">
              <button
                type="button"
                onClick={() => { setMode('create'); setError(''); }}
                className={`min-h-[42px] rounded-lg text-sm font-medium transition ${
                  mode === 'create'
                    ? 'bg-white text-[#13231D] shadow-sm'
                    : 'text-[#52665E] hover:text-[#13231D]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-4 w-4" />
                  <span>নতুন মাদ্রাসা</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => { setMode('join'); setError(''); }}
                className={`min-h-[42px] rounded-lg text-sm font-medium transition ${
                  mode === 'join'
                    ? 'bg-white text-[#13231D] shadow-sm'
                    : 'text-[#52665E] hover:text-[#13231D]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-4 w-4" />
                  <span>কোড দিয়ে যোগ</span>
                </span>
              </button>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {mode === 'create' ? (
              <form onSubmit={handleCreate} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#13231D]">মাদ্রাসার নাম *</label>
                  <input
                    required
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="যেমন: দারুল উলুম ইসলামিয়া মাদ্রাসা"
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm outline-none focus:border-[#0D6B4F] focus:ring-2 focus:ring-[#0D6B4F]/15"
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-[#13231D]">প্রধান শিক্ষক / মুহতামিম</label>
                    <input
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="আপনার নাম"
                      className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm outline-none focus:border-[#0D6B4F] focus:ring-2 focus:ring-[#0D6B4F]/15"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-[#13231D]">মোবাইল নম্বর</label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm outline-none focus:border-[#0D6B4F] focus:ring-2 focus:ring-[#0D6B4F]/15"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#13231D]">ঠিকানা</label>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="গ্রাম/মহল্লা, উপজেলা, জেলা"
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm outline-none focus:border-[#0D6B4F] focus:ring-2 focus:ring-[#0D6B4F]/15"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-[#13231D]">প্রতিষ্ঠান কোড / EIIN</label>
                    <input
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="ঐচ্ছিক"
                      className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm outline-none focus:border-[#0D6B4F] focus:ring-2 focus:ring-[#0D6B4F]/15"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-[#13231D]">স্থাপিত সাল</label>
                    <input
                      value={establishedYear}
                      onChange={(e) => setEstablishedYear(e.target.value)}
                      placeholder="2020"
                      className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm outline-none focus:border-[#0D6B4F] focus:ring-2 focus:ring-[#0D6B4F]/15"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0D6B4F] text-base font-medium text-white transition hover:bg-[#09523C] disabled:opacity-60"
                >
                  <span>{busy ? 'তৈরি হচ্ছে...' : 'মাদ্রাসা পোর্টাল চালু করুন'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleJoin} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#13231D]">মাদ্রাসা জয়েন কোড *</label>
                  <input
                    required
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="যেমন: MAD-4821"
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-base uppercase tracking-wider outline-none focus:border-[#0D6B4F] focus:ring-2 focus:ring-[#0D6B4F]/15"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#13231D]">আপনার নাম *</label>
                  <input
                    required
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    placeholder="শিক্ষকের পূর্ণ নাম"
                    className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm outline-none focus:border-[#0D6B4F] focus:ring-2 focus:ring-[#0D6B4F]/15"
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-[#13231D]">পদবি</label>
                    <input
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      placeholder="সহকারী শিক্ষক"
                      className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3.5 text-sm outline-none focus:border-[#0D6B4F] focus:ring-2 focus:ring-[#0D6B4F]/15"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-[#13231D]">মোবাইল নম্বর</label>
                    <input
                      value={teacherPhone}
                      onChange={(e) => setTeacherPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="h-11 w-full rounded-xl border border-[#D4DFDA] px-3.5 font-mono text-sm outline-none focus:border-[#0D6B4F] focus:ring-2 focus:ring-[#0D6B4F]/15"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0D6B4F] text-base font-medium text-white transition hover:bg-[#09523C] disabled:opacity-60"
                >
                  <span>{busy ? 'পাঠানো হচ্ছে...' : 'যুক্ত হওয়ার অনুরোধ পাঠান'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
