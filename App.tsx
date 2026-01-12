
import React, { useState, useEffect, useMemo } from 'react';
import { Subject, FineConfig, AIAdvice, AttendanceLogs, AttendanceStatus, TimetableEntry, TimetablePhase } from './types';
import { SubjectCard } from './components/SubjectCard';
import { AttendanceStats } from './components/AttendanceStats';
import { getBunkAdvice } from './services/geminiService';
import { supabase, isConfigured } from './lib/supabase';
import { PrivacyPolicy, TermsOfService, SupportCenter, PocketGuardGuide } from './components/StaticPages';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const formatDate = (date: Date) => date.toISOString().split('T')[0];
const getDefaultStartDate = () => formatDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1));

type View = 'dashboard' | 'privacy' | 'terms' | 'support' | 'guide';

const App: React.FC = () => {
  const [user, setUser] = useState<any>(null);
  const [currentView, setCurrentView] = useState<View>('dashboard');
  const [isInitializing, setIsInitializing] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  
  // App State
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [userEmail, setUserEmail] = useState('');
  const [userPin, setUserPin] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [phases, setPhases] = useState<TimetablePhase[]>([]);
  const [activePhaseId, setActivePhaseId] = useState<string | null>(null);
  const [allTimetableEntries, setAllTimetableEntries] = useState<TimetableEntry[]>([]);
  
  const [fineConfig, setFineConfig] = useState<FineConfig>({ 
    threshold: 75, 
    finePerPercentBelow: 100, 
    currency: '₹',
    startDate: getDefaultStartDate()
  });
  const [logs, setLogs] = useState<AttendanceLogs>({});
  const [holidays, setHolidays] = useState<Record<string, boolean>>({});

  // UI State
  const [aiAdvice, setAiAdvice] = useState<AIAdvice | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState<'history' | 'subjects' | 'timetable' | 'config'>('history');
  const [showPhaseCreator, setShowPhaseCreator] = useState(false);
  const [newPhaseName, setNewPhaseName] = useState('Initial Schedule');
  const [newPhaseDate, setNewPhaseDate] = useState(formatDate(new Date()));
  const [isEditingStartDate, setIsEditingStartDate] = useState(false);
  const [tempStartDate, setTempStartDate] = useState('');

  const todayStr = formatDate(new Date());
  const todayWeekday = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date());

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [currentView]);

  useEffect(() => {
    if (!isConfigured) {
      setIsInitializing(false);
      return;
    }

    const initSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setUser(session.user);
        await fetchRelationalData(session.user.id);
      }
      setIsInitializing(false);
    };
    initSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) fetchRelationalData(session.user.id);
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchRelationalData = async (userId: string) => {
    if (!isConfigured || !supabase) return;

    try {
      const [subjRes, phaseRes, schedRes, logRes, setRes] = await Promise.all([
        supabase.from('subjects').select('*').eq('user_id', userId),
        supabase.from('timetable_phases').select('*').eq('user_id', userId).order('effective_from', { ascending: false }),
        supabase.from('timetable').select('*').eq('user_id', userId),
        supabase.from('attendance_logs').select('*').eq('user_id', userId),
        supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle()
      ]);

      if (subjRes.data) setSubjects(subjRes.data);
      
      if (phaseRes.data) {
        const formattedPhases = phaseRes.data.map(p => ({
          id: p.id,
          name: p.name,
          effectiveFrom: p.effective_from
        }));
        setPhases(formattedPhases);
        if (formattedPhases.length > 0) {
          setActivePhaseId(prev => prev || formattedPhases[0].id);
        }
      }

      if (schedRes.data) {
        setAllTimetableEntries(schedRes.data.map(row => ({
          id: row.id,
          subjectId: row.subject_id,
          dayOfWeek: row.day_of_week,
          startTime: (row.start_time || "00:00:00").slice(0, 5),
          endTime: (row.end_time || "00:00:00").slice(0, 5),
          phaseId: row.phase_id
        })));
      }

      if (logRes.data) {
        const logObj: AttendanceLogs = {};
        logRes.data.forEach(row => {
          if (!logObj[row.date]) logObj[row.date] = {};
          logObj[row.date][row.subject_id] = row.status as AttendanceStatus;
        });
        setLogs(logObj);
      }

      if (setRes.data) {
        setFineConfig({
          threshold: setRes.data.threshold || 75,
          finePerPercentBelow: setRes.data.fine_per_percent || 100,
          currency: setRes.data.currency || '₹',
          startDate: setRes.data.semester_start || fineConfig.startDate
        });
        const h: Record<string, boolean> = {};
        (setRes.data.holidays || []).forEach((d: string) => h[d] = true);
        setHolidays(h);
      } else {
        await supabase.from('user_settings').upsert({
          user_id: userId,
          threshold: 75,
          fine_per_percent: 100,
          currency: '₹',
          semester_start: fineConfig.startDate
        });
      }
    } catch (e) {
      console.error("Data Fetch Error:", e);
    }
  };

  const getActivePhaseForDate = (dateStr: string): TimetablePhase | null => {
    if (phases.length === 0) return null;
    const sorted = [...phases].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
    
    if (dateStr < sorted[0].effectiveFrom) return sorted[0];

    let active = sorted[0];
    for (const phase of sorted) {
      if (dateStr >= phase.effectiveFrom) {
        active = phase;
      } else {
        break;
      }
    }
    return active;
  };

  const subjectsWithStats = useMemo(() => {
    const start = new Date(fineConfig.startDate);
    const today = new Date();
    const possibleSoFar: Record<string, number> = {};
    subjects.forEach(s => possibleSoFar[s.id] = 0);

    const cursor = new Date(start);
    while (cursor <= today) {
      const dStr = formatDate(cursor);
      if (!holidays[dStr]) {
        const activePhase = getActivePhaseForDate(dStr);
        if (activePhase) {
          const dayName = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(cursor);
          const activeEntries = allTimetableEntries.filter(e => e.phaseId === activePhase.id && e.dayOfWeek === dayName);
          activeEntries.forEach(entry => {
            if (possibleSoFar[entry.subjectId] !== undefined) possibleSoFar[entry.subjectId]++;
          });
        }
      }
      cursor.setDate(cursor.getDate() + 1);
    }

    return subjects.map(s => {
      let attended = 0;
      let bunked = 0;
      let cancelled = 0;
      Object.entries(logs).forEach(([date, dayLog]) => {
        const logDate = new Date(date);
        if (logDate >= start && logDate <= today && !holidays[date]) {
          const status = dayLog[s.id];
          if (status === 'present') attended++;
          if (status === 'absent') bunked++;
          if (status === 'cancelled') cancelled++;
        }
      });
      const currentActivePhaseId = getActivePhaseForDate(todayStr)?.id;
      const editorPhaseEntries = allTimetableEntries.filter(e => e.phaseId === currentActivePhaseId && e.subjectId === s.id);
      
      const effectivePossible = Math.max(0, (possibleSoFar[s.id] || 0) - cancelled);

      return { 
        ...s, 
        id: s.id,
        name: s.name,
        targetPercentage: s.targetPercentage,
        attended, 
        bunked, 
        currentPossible: effectivePossible, 
        weeklyFrequency: editorPhaseEntries.length,
        total: effectivePossible || 1
      };
    });
  }, [subjects, logs, holidays, fineConfig.startDate, allTimetableEntries, phases, todayStr]);

  const totalPossibleSinceStart = useMemo(() => subjectsWithStats.reduce((acc, s) => acc + (s.currentPossible || 0), 0), [subjectsWithStats]);

  const timelineDates = useMemo(() => {
    const dates: string[] = [];
    const start = new Date(fineConfig.startDate);
    const today = new Date();
    if (start > today) return [todayStr];
    const cursor = new Date(today);
    let count = 0;
    while (formatDate(cursor) >= fineConfig.startDate && count < 90) { 
      dates.push(formatDate(cursor));
      cursor.setDate(cursor.getDate() - 1);
      count++;
    }
    return dates;
  }, [fineConfig.startDate, todayStr]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConfigured || !supabase) return;
    setAuthError(null);
    setIsLoggingIn(true);
    const { data, error } = authMode === 'signin' 
      ? await supabase.auth.signInWithPassword({ email: userEmail, password: userPin })
      : await supabase.auth.signUp({ email: userEmail, password: userPin });
    if (error) setAuthError(error.message);
    else if (!data.session && authMode === 'signup') setAuthError("Check your email for confirmation!");
    setIsLoggingIn(false);
  };

  const handleSaveStartDate = async () => {
    if (!user || !supabase) return;
    setIsSyncing(true);
    try {
      const { error } = await supabase.from('user_settings').update({ semester_start: tempStartDate }).eq('user_id', user.id);
      if (error) throw error;
      setFineConfig(prev => ({ ...prev, startDate: tempStartDate }));
      setIsEditingStartDate(false);
    } catch (err: any) {
      alert("Error saving: " + err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleResetStartDate = async () => {
    if (!user || !supabase) return;
    if (!confirm("Are you sure? This will reset your stats baseline to the first day of the current month.")) return;
    
    const defaultDate = getDefaultStartDate();
    setIsSyncing(true);
    try {
      const { error } = await supabase.from('user_settings').update({ semester_start: defaultDate }).eq('user_id', user.id);
      if (error) throw error;
      setFineConfig(prev => ({ ...prev, startDate: defaultDate }));
      setIsEditingStartDate(false);
    } catch (err: any) {
      alert("Error resetting: " + err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleCreatePhase = async () => {
    if (!isConfigured || !supabase || !user) return;
    if (!newPhaseName.trim()) { alert("Please provide a name for this routine."); return; }

    setIsSyncing(true);
    try {
      const { data: newPhase, error } = await supabase.from('timetable_phases').insert({
        user_id: user.id,
        name: newPhaseName,
        effective_from: newPhaseDate
      }).select().single();

      if (error) { alert("Error: " + error.message); return; }

      const formattedPhase: TimetablePhase = { 
        id: newPhase.id, 
        name: newPhase.name, 
        effectiveFrom: newPhase.effective_from 
      };
      
      const updatedPhases = [formattedPhase, ...phases].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
      setPhases(updatedPhases);
      setActivePhaseId(newPhase.id);
      setShowPhaseCreator(false);

      if (phases.length > 0 && confirm("Would you like to copy your previous routine into this new version?")) {
        const lastPhase = phases.sort((a,b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
        const entriesToClone = allTimetableEntries.filter(e => e.phaseId === lastPhase.id);
        
        if (entriesToClone.length > 0) {
          const clones = entriesToClone.map(e => ({
            user_id: user.id,
            subject_id: e.subjectId,
            day_of_week: e.dayOfWeek,
            start_time: e.startTime + ":00",
            end_time: e.endTime + ":00",
            phase_id: newPhase.id
          }));

          const { data: newEntries, error: cloneErr } = await supabase.from('timetable').insert(clones).select();
          if (newEntries) {
            const mapped = newEntries.map(row => ({
              id: row.id,
              subjectId: row.subject_id,
              dayOfWeek: row.day_of_week,
              startTime: row.start_time.slice(0, 5),
              endTime: row.end_time.slice(0, 5),
              phaseId: row.phase_id
            }));
            setAllTimetableEntries(prev => [...prev, ...mapped]);
          }
        }
      }
    } catch (e: any) {
      console.error(e);
      alert("Something went wrong. Please check your connection.");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    if (!supabase) return;
    setIsSyncing(true);
    try {
      const { error } = await supabase.from('timetable').delete().eq('id', entryId);
      if (error) throw error;
      setAllTimetableEntries(prev => prev.filter(e => e.id !== entryId));
    } catch (err: any) {
      alert("Error deleting lecture: " + err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeletePhase = async (phaseId: string) => {
    if (!supabase || !confirm("Delete this entire schedule version? This cannot be undone.")) return;
    setIsSyncing(true);
    try {
      await supabase.from('timetable').delete().eq('phase_id', phaseId);
      const { error } = await supabase.from('timetable_phases').delete().eq('id', phaseId);
      if (error) throw error;
      
      setPhases(prev => prev.filter(p => p.id !== phaseId));
      setAllTimetableEntries(prev => prev.filter(e => e.phaseId !== phaseId));
      if (activePhaseId === phaseId) {
        const remaining = phases.filter(p => p.id !== phaseId);
        setActivePhaseId(remaining.length > 0 ? remaining[0].id : null);
      }
    } catch (err: any) {
      alert("Error deleting version: " + err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteSubject = async (subjectId: string) => {
    if (!supabase || !confirm("Delete this subject? This will remove all its entries from your timetable and attendance logs.")) return;
    setIsSyncing(true);
    try {
      await supabase.from('timetable').delete().eq('subject_id', subjectId);
      await supabase.from('attendance_logs').delete().eq('subject_id', subjectId);
      const { error } = await supabase.from('subjects').delete().eq('id', subjectId);
      if (error) throw error;
      
      setSubjects(prev => prev.filter(s => s.id !== subjectId));
      setAllTimetableEntries(prev => prev.filter(e => e.subjectId !== subjectId));
    } catch (err: any) {
      alert("Error deleting subject: " + err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const activePhaseForToday = getActivePhaseForDate(todayStr);

  if (!user) {
    return (
      <div className="min-h-screen bg-[#020617] flex items-center justify-center p-6 relative overflow-hidden">
        {/* Animated Mesh Gradients */}
        <div className="absolute top-[-20%] left-[-10%] w-[70%] h-[70%] bg-indigo-600/30 blur-[140px] rounded-full animate-pulse"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-blue-600/20 blur-[120px] rounded-full delay-700 animate-pulse"></div>
        <div className="absolute top-[30%] right-[10%] w-[30%] h-[30%] bg-violet-600/20 blur-[100px] rounded-full delay-1000 animate-pulse"></div>

        <div className="w-full max-w-md relative z-10 animate-in fade-in slide-in-from-bottom-8 duration-1000">
          <div className="text-center mb-10">
            <div className="w-24 h-24 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-[2.5rem] flex items-center justify-center text-white shadow-[0_20px_50px_rgba(79,70,229,0.3)] mx-auto mb-6 transform hover:scale-110 hover:rotate-3 transition-all duration-500 cursor-default group">
              <i className="fas fa-university text-5xl group-hover:scale-110 transition-transform"></i>
            </div>
            <h1 className="text-5xl font-black text-white tracking-tighter mb-2 drop-shadow-2xl">BunkWise</h1>
            <p className="text-slate-400 font-black uppercase tracking-[0.3em] text-[10px] opacity-80">Master Your Attendance Strategy</p>
          </div>

          <div className="bg-white/5 backdrop-blur-3xl border border-white/10 rounded-[3rem] p-10 shadow-[0_35px_100px_rgba(0,0,0,0.5)]">
            <div className="mb-8">
              <h2 className="text-2xl font-black text-white tracking-tight">
                {authMode === 'signin' ? 'Welcome Back' : 'Create Legacy'}
              </h2>
              <p className="text-slate-400 text-xs font-bold mt-1">
                {authMode === 'signin' ? 'Sign in to optimize your pocket money' : 'Join the elite bunk strategists'}
              </p>
            </div>

            <form onSubmit={handleAuth} className="space-y-5">
              {authError && (
                <div className="bg-red-500/10 border border-red-500/30 p-4 rounded-2xl text-red-300 text-[11px] font-black uppercase tracking-wider animate-in shake">
                  <i className="fas fa-exclamation-circle mr-2"></i> {authError}
                </div>
              )}
              
              <div className="relative group">
                <i className="fas fa-envelope absolute left-6 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-indigo-400 transition-colors"></i>
                <input 
                  required 
                  type="email" 
                  value={userEmail} 
                  onChange={(e) => setUserEmail(e.target.value)} 
                  placeholder="Student Email" 
                  className="w-full bg-slate-900/40 border border-white/10 rounded-2xl py-4 pl-14 pr-6 text-white outline-none focus:ring-2 ring-indigo-500/40 focus:bg-slate-900/60 font-bold placeholder:text-slate-600 transition-all" 
                />
              </div>

              <div className="relative group">
                <i className="fas fa-lock absolute left-6 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-indigo-400 transition-colors"></i>
                <input 
                  required 
                  type="password" 
                  value={userPin} 
                  onChange={(e) => setUserPin(e.target.value)} 
                  placeholder="Security Pin" 
                  className="w-full bg-slate-900/40 border border-white/10 rounded-2xl py-4 pl-14 pr-6 text-white outline-none focus:ring-2 ring-indigo-500/40 focus:bg-slate-900/60 font-bold placeholder:text-slate-600 transition-all" 
                />
              </div>

              <button 
                type="submit" 
                disabled={isLoggingIn} 
                className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-black py-4 rounded-2xl shadow-2xl shadow-indigo-500/20 transition-all active:scale-95 uppercase tracking-[0.2em] text-xs disabled:opacity-50 flex items-center justify-center gap-3 mt-4"
              >
                {isLoggingIn ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    <span>Synchronizing...</span>
                  </>
                ) : (
                  <>
                    <span>{authMode === 'signin' ? 'Launch Dashboard' : 'Initiate Profile'}</span>
                    <i className="fas fa-chevron-right text-[10px]"></i>
                  </>
                )}
              </button>

              <div className="pt-6 flex flex-col gap-4 items-center">
                <button 
                  type="button" 
                  onClick={() => setAuthMode(authMode === 'signin' ? 'signup' : 'signin')} 
                  className="text-[10px] text-slate-500 font-black uppercase tracking-widest hover:text-indigo-400 transition-colors"
                >
                  {authMode === 'signin' ? "First time? Join the Cloud" : "Already registered? Login"}
                </button>
                <div className="w-12 h-1 bg-white/5 rounded-full"></div>
                <p className="text-[9px] text-slate-600 font-black uppercase tracking-widest text-center">
                  Encrypted & Optimized for Productivity
                </p>
              </div>
            </form>
          </div>
          
          <div className="mt-12 text-center">
            <p className="text-slate-600 text-[9px] font-black uppercase tracking-[0.4em]">Powered by Gemini Reasoning Engine</p>
          </div>
        </div>
      </div>
    );
  }

  if (currentView === 'privacy') return <PrivacyPolicy onBack={() => setCurrentView('dashboard')} />;
  if (currentView === 'terms') return <TermsOfService onBack={() => setCurrentView('dashboard')} />;
  if (currentView === 'support') return <SupportCenter onBack={() => setCurrentView('dashboard')} />;
  if (currentView === 'guide') return <PocketGuardGuide onBack={() => setCurrentView('dashboard')} />;

  return (
    <div className="min-h-screen pb-0 bg-slate-50 flex flex-col">
      {isSyncing && (
        <div className="fixed inset-0 z-[100] bg-indigo-950/20 backdrop-blur-[2px] flex items-center justify-center">
          <div className="bg-white p-8 rounded-[2.5rem] shadow-2xl flex flex-col items-center gap-4 animate-in zoom-in-95">
            <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-[10px] font-black text-indigo-900 uppercase tracking-widest">Processing...</p>
          </div>
        </div>
      )}

      <header className="bg-white border-b border-slate-200 sticky top-0 z-20 px-4 py-4">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg cursor-pointer" onClick={() => { setShowSettings(false); setCurrentView('dashboard'); }}>
              <i className="fas fa-university text-xl"></i>
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight">BunkWise</h1>
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>
                <p className="text-[9px] text-slate-500 font-bold tracking-widest uppercase">Live Tracking</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => { setShowSettings(!showSettings); setCurrentView('dashboard'); }} className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${showSettings ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 text-slate-600'}`}>
              <i className={`fas ${showSettings ? 'fa-times' : 'fa-cog'}`}></i>
            </button>
            <button onClick={() => supabase.auth.signOut().then(() => setUser(null))} className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-red-50 text-red-400">
              <i className="fas fa-sign-out-alt"></i>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6 flex-grow w-full">
        {showSettings && (
          <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden mb-8 animate-in slide-in-from-top-4">
            <div className="flex border-b border-slate-100 bg-slate-50/50 overflow-x-auto">
              {(['history', 'subjects', 'timetable', 'config'] as const).map(tab => (
                <button key={tab} onClick={() => setActiveTab(tab)} className={`min-w-[100px] flex-1 py-4 text-[9px] font-black uppercase tracking-widest transition-all ${activeTab === tab ? 'text-indigo-600 bg-white border-b-2 border-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}>
                  {tab}
                </button>
              ))}
            </div>
            <div className="p-6">
              {activeTab === 'timetable' && (
                <div className="space-y-8">
                  {subjects.length === 0 ? (
                    <div className="py-16 text-center bg-indigo-50/50 border-2 border-dashed border-indigo-100 rounded-[2.5rem]">
                      <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center text-indigo-500 mx-auto mb-4 shadow-sm">
                        <i className="fas fa-book-open text-2xl"></i>
                      </div>
                      <h3 className="text-lg font-black text-indigo-900 uppercase tracking-tighter mb-2">Setup Your Subjects First</h3>
                      <button onClick={() => setActiveTab('subjects')} className="bg-indigo-600 text-white px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-indigo-200 hover:scale-105 active:scale-95 transition-all">Go to Subjects Tab</button>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div>
                          <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">Timetable Versions</h3>
                        </div>
                        {!showPhaseCreator && (
                          <button onClick={() => setShowPhaseCreator(true)} className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg">+ New version</button>
                        )}
                      </div>

                      {showPhaseCreator && (
                        <div className="bg-slate-50 border border-slate-200 p-6 rounded-[2rem] animate-in zoom-in-95 duration-200">
                          <h4 className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.2em] mb-4">Create New Routine Version</h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                            <div>
                              <label className="text-[9px] font-black text-slate-400 uppercase mb-1 block">Version Name</label>
                              <input value={newPhaseName} onChange={(e) => setNewPhaseName(e.target.value)} placeholder="e.g. Mid-Sem Schedule" className="w-full bg-white border border-slate-200 p-3 rounded-xl text-xs font-bold" />
                            </div>
                            <div>
                              <label className="text-[9px] font-black text-slate-400 uppercase mb-1 block">Effective From</label>
                              <input type="date" value={newPhaseDate} onChange={(e) => setNewPhaseDate(e.target.value)} className="w-full bg-white border border-slate-200 p-3 rounded-xl text-xs font-bold" />
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button onClick={handleCreatePhase} disabled={isSyncing} className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-indigo-500">Create Version</button>
                            <button onClick={() => setShowPhaseCreator(false)} className="px-6 border border-slate-200 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest">Cancel</button>
                          </div>
                        </div>
                      )}
                      
                      {phases.length === 0 && !showPhaseCreator ? (
                        <div className="py-12 text-center bg-slate-50 border border-dashed border-slate-200 rounded-[2rem]">
                          <p className="text-xs font-bold text-slate-400 uppercase mb-4">No schedule versions found.</p>
                          <button onClick={() => { setShowPhaseCreator(true); setNewPhaseName('Initial Schedule'); }} className="bg-white text-indigo-600 border border-indigo-200 px-6 py-3 rounded-2xl text-[10px] font-black uppercase hover:bg-indigo-50 transition-all">Create Initial Schedule</button>
                        </div>
                      ) : (
                        <div className="flex gap-2 overflow-x-auto pb-4 scroll-smooth custom-scrollbar">
                          {phases.map(p => (
                            <div key={p.id} className="shrink-0 flex items-center bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm transition-all hover:border-indigo-300">
                              <button onClick={() => setActivePhaseId(p.id)} className={`px-4 py-3 flex flex-col items-start text-left transition-all ${activePhaseId === p.id ? 'bg-indigo-50 ring-2 ring-indigo-500/10' : 'bg-white'}`}>
                                <span className={`text-[10px] font-black uppercase ${activePhaseId === p.id ? 'text-indigo-600' : 'text-slate-700'}`}>{p.name}</span>
                                <span className="text-[8px] font-bold text-slate-400 uppercase">From: {p.effectiveFrom}</span>
                              </button>
                              <button onClick={() => handleDeletePhase(p.id)} className="px-3 py-6 text-slate-300 hover:text-red-500 border-l border-slate-100 transition-colors">
                                <i className="fas fa-trash-alt text-[10px]"></i>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {activePhaseId && (
                        <div className="space-y-6 pt-6 border-t border-slate-100 animate-in fade-in duration-500">
                          <div className="flex justify-between items-center">
                            <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.2em]">Editing: {phases.find(p => p.id === activePhaseId)?.name || 'Loading...'}</h4>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {DAYS.map(day => (
                              <div key={day} className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <h5 className="font-black text-slate-800 text-[10px] uppercase mb-3 tracking-widest">{day}</h5>
                                <div className="space-y-2">
                                  {allTimetableEntries
                                    .filter(e => e.phaseId === activePhaseId && e.dayOfWeek === day)
                                    .map(entry => {
                                      const subj = subjects.find(s => s.id === entry.subjectId);
                                      return (
                                        <div key={entry.id} className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-2 relative group/item">
                                          <div className="flex justify-between items-center">
                                            <span className="text-[10px] font-black text-slate-700 uppercase truncate pr-6">{subj?.name || 'Deleted Subject'}</span>
                                            <button onClick={() => handleDeleteEntry(entry.id)} className="absolute top-2 right-2 text-slate-300 hover:text-red-500 transition-colors opacity-0 group-hover/item:opacity-100 p-1">
                                              <i className="fas fa-times"></i>
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  <div className="pt-2 border-t border-slate-200/50 mt-2">
                                    <p className="text-[8px] font-black text-slate-400 uppercase mb-2">Add Lecture</p>
                                    <div className="flex flex-wrap gap-1">
                                      {subjects.map(s => (
                                        <button key={s.id} onClick={async () => {
                                          if (!activePhaseId) return;
                                          const { data } = await supabase.from('timetable').insert({
                                            user_id: user.id, day_of_week: day, subject_id: s.id, phase_id: activePhaseId,
                                            start_time: '09:00:00',
                                            end_time: '10:00:00'
                                          }).select().single();
                                          if (data) setAllTimetableEntries(prev => [...prev, {
                                            id: data.id, subjectId: data.subject_id, dayOfWeek: data.day_of_week, 
                                            startTime: data.start_time.slice(0, 5), endTime: data.end_time.slice(0, 5), phaseId: data.phase_id
                                          }]);
                                        }} className="px-2 py-1 rounded-lg text-[8px] font-black border bg-white text-slate-500 hover:border-indigo-400 hover:text-indigo-600 uppercase transition-all shadow-sm">+ {s.name}</button>
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
              {activeTab === 'config' && (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="flex flex-col gap-3">
                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase mb-2 block tracking-widest">Semester Start</label>
                        <div className="flex gap-2">
                          <input 
                            type="date" 
                            value={isEditingStartDate ? tempStartDate : fineConfig.startDate} 
                            onChange={(e) => setTempStartDate(e.target.value)}
                            readOnly={!isEditingStartDate} 
                            className={`flex-1 p-4 rounded-2xl outline-none font-bold transition-all border ${isEditingStartDate ? 'bg-white border-indigo-400 text-slate-900 focus:ring-2 ring-indigo-500/20' : 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed opacity-75'}`} 
                          />
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {!isEditingStartDate ? (
                          <>
                            <button 
                              onClick={() => { setTempStartDate(fineConfig.startDate); setIsEditingStartDate(true); }}
                              className="bg-indigo-50 text-indigo-600 px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border border-indigo-100 hover:bg-indigo-100 flex-1"
                            >
                              <i className="fas fa-edit mr-2"></i> Modify Date
                            </button>
                            <button 
                              onClick={handleResetStartDate}
                              className="bg-red-50 text-red-600 px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border border-red-100 hover:bg-red-100 flex-1"
                            >
                              <i className="fas fa-undo mr-2"></i> Reset Default
                            </button>
                          </>
                        ) : (
                          <>
                            <button 
                              onClick={handleSaveStartDate}
                              className="bg-emerald-600 text-white px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg hover:bg-emerald-500 flex-1"
                            >
                              <i className="fas fa-save mr-2"></i> Save & Confirm
                            </button>
                            <button 
                              onClick={() => setIsEditingStartDate(false)}
                              className="bg-white text-slate-600 border border-slate-200 px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 flex-1"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
                      <p className="text-[8px] font-bold text-slate-400 uppercase leading-relaxed">
                        Note: Changing the start date shifts the entire tracking timeline and resets your bunk calculations.
                      </p>
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase mb-2 block tracking-widest">Target Threshold (%)</label>
                      <input type="number" value={fineConfig.threshold} onChange={(e) => setFineConfig({ ...fineConfig, threshold: Number(e.target.value) })} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none font-bold text-slate-700 focus:ring-2 ring-indigo-500/20" />
                    </div>
                  </div>
                </div>
              )}
              {activeTab === 'subjects' && (
                <div className="space-y-4">
                  <button onClick={async () => {
                    const { data } = await supabase.from('subjects').insert({ user_id: user.id, name: 'New Module', target_percentage: fineConfig.threshold }).select().single();
                    if (data) setSubjects(prev => [...prev, data]);
                  }} className="w-full bg-indigo-50 text-indigo-600 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest border border-indigo-100 hover:bg-indigo-100 transition-all">+ Add Subject</button>
                  <div className="grid grid-cols-1 gap-3">
                    {subjects.map(s => (
                      <div key={s.id} className="flex gap-2 items-center bg-white p-3 rounded-2xl border border-slate-200 shadow-sm transition-all hover:border-indigo-200">
                        <input value={s.name} onChange={(e) => {
                          const newName = e.target.value;
                          setSubjects(prev => prev.map(item => item.id === s.id ? { ...item, name: newName } : item));
                          supabase.from('subjects').update({ name: newName }).eq('id', s.id).then();
                        }} className="flex-1 bg-slate-50 p-3 rounded-xl border border-transparent text-xs font-bold text-slate-700 outline-none focus:bg-white focus:border-indigo-400" />
                        <button onClick={() => handleDeleteSubject(s.id)} className="w-12 h-12 flex items-center justify-center rounded-xl bg-red-50 text-red-400 hover:bg-red-100 transition-colors">
                          <i className="fas fa-trash-alt"></i>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {activeTab === 'history' && (
                <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                   {timelineDates.map(date => {
                     const activePhase = getActivePhaseForDate(date);
                     const d = new Date(date);
                     const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(d);
                     const entries = activePhase ? allTimetableEntries.filter(e => e.phaseId === activePhase.id && e.dayOfWeek === weekday) : [];
                     const isHoliday = holidays[date];

                     return (
                       <div key={date} className={`p-4 rounded-2xl border transition-all ${isHoliday ? 'bg-amber-50 border-amber-100 opacity-80' : 'bg-slate-50 border-slate-100'}`}>
                         <div className="flex justify-between items-center mb-3">
                           <div className="flex flex-col">
                             <span className="text-[10px] font-black text-slate-800 uppercase tracking-widest">{date}</span>
                             <span className="text-[9px] font-bold text-slate-400 uppercase">{weekday} {activePhase ? `(${activePhase.name})` : ''}</span>
                           </div>
                           <button onClick={() => setHolidays(prev => ({ ...prev, [date]: !isHoliday }))} className={`px-3 py-1.5 rounded-lg text-[8px] font-black uppercase tracking-widest border transition-all ${isHoliday ? 'bg-amber-500 text-white border-amber-500 shadow-sm' : 'bg-white text-slate-400 border-slate-200 hover:bg-slate-50'}`}>{isHoliday ? 'HOLIDAY' : 'SET HOLIDAY'}</button>
                         </div>
                         {!isHoliday && entries.map(entry => {
                           const subject = subjects.find(s => s.id === entry.subjectId);
                           if (!subject) return null;
                           const status = logs[date]?.[entry.subjectId] || 'none';
                           return (
                             <div key={entry.id} className="bg-white rounded-xl border border-slate-200 mb-2 p-3 flex items-center justify-between shadow-sm">
                               <div className="flex flex-col">
                                 <p className="text-[10px] font-black text-slate-600 uppercase">{subject.name}</p>
                               </div>
                               <div className="flex gap-1">
                                 <button onClick={() => {
                                   const ns = status === 'present' ? 'none' : 'present';
                                   supabase.from('attendance_logs').upsert({ user_id: user.id, date, subject_id: entry.subjectId, status: ns }).then();
                                   setLogs(prev => ({ ...prev, [date]: { ...(prev[date] || {}), [entry.subjectId]: ns } }));
                                 }} className={`px-2 py-1 rounded-lg text-[9px] font-black border transition-all ${status === 'present' ? 'bg-emerald-500 text-white border-emerald-500' : 'text-emerald-500 border-emerald-100'}`}>P</button>
                                 <button onClick={() => {
                                   const ns = status === 'absent' ? 'none' : 'absent';
                                   supabase.from('attendance_logs').upsert({ user_id: user.id, date, subject_id: entry.subjectId, status: ns }).then();
                                   setLogs(prev => ({ ...prev, [date]: { ...(prev[date] || {}), [entry.subjectId]: ns } }));
                                 }} className={`px-2 py-1 rounded-lg text-[9px] font-black border transition-all ${status === 'absent' ? 'bg-red-500 text-white border-red-500' : 'text-red-500 border-red-100'}`}>B</button>
                                 <button onClick={() => {
                                   const ns = status === 'cancelled' ? 'none' : 'cancelled';
                                   supabase.from('attendance_logs').upsert({ user_id: user.id, date, subject_id: entry.subjectId, status: ns }).then();
                                   setLogs(prev => ({ ...prev, [date]: { ...(prev[date] || {}), [entry.subjectId]: ns } }));
                                 }} className={`px-2 py-1 rounded-lg text-[9px] font-black border transition-all ${status === 'cancelled' ? 'bg-amber-500 text-white border-amber-500' : 'text-amber-500 border-amber-100'}`}>C</button>
                               </div>
                             </div>
                           );
                         })}
                       </div>
                     );
                   })}
                </div>
              )}
            </div>
          </div>
        )}

        <section className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-100">
          <h2 className="text-xl font-black text-slate-800 tracking-tight mb-8">Today's Lectures</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {activePhaseForToday && allTimetableEntries
              .filter(e => e.phaseId === activePhaseForToday.id && e.dayOfWeek === todayWeekday)
              .map((entry, idx) => {
                const subject = subjects.find(s => s.id === entry.subjectId);
                if (!subject) return null;
                const status = logs[todayStr]?.[entry.subjectId] || 'none';
                return (
                  <div key={idx} className={`p-5 rounded-2xl border transition-all relative ${status === 'none' ? 'bg-slate-50' : status === 'present' ? 'bg-emerald-50 border-emerald-100' : status === 'absent' ? 'bg-red-50 border-red-100' : 'bg-amber-50 border-amber-100'}`}>
                    <div className="mb-4">
                      <p className="font-black text-slate-700 uppercase text-[11px] mb-1">{subject.name}</p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => {
                        const ns = status === 'present' ? 'none' : 'present';
                        supabase.from('attendance_logs').upsert({ user_id: user.id, date: todayStr, subject_id: entry.subjectId, status: ns }).then();
                        setLogs(prev => ({ ...prev, [todayStr]: { ...(prev[todayStr] || {}), [entry.subjectId]: ns } }));
                      }} className={`flex-1 py-2 rounded-xl text-[10px] font-black ${status === 'present' ? 'bg-emerald-500 text-white shadow-md' : 'bg-white text-emerald-600 border border-emerald-100 hover:bg-emerald-50'}`}>Present</button>
                      <button onClick={() => {
                        const ns = status === 'absent' ? 'none' : 'absent';
                        supabase.from('attendance_logs').upsert({ user_id: user.id, date: todayStr, subject_id: entry.subjectId, status: ns }).then();
                        setLogs(prev => ({ ...prev, [todayStr]: { ...(prev[todayStr] || {}), [entry.subjectId]: ns } }));
                      }} className={`flex-1 py-2 rounded-xl text-[10px] font-black ${status === 'absent' ? 'bg-red-500 text-white shadow-md' : 'bg-white text-red-600 border border-red-100 hover:bg-red-50'}`}>Bunked</button>
                      <button onClick={() => {
                        const ns = status === 'cancelled' ? 'none' : 'cancelled';
                        supabase.from('attendance_logs').upsert({ user_id: user.id, date: todayStr, subject_id: entry.subjectId, status: ns }).then();
                        setLogs(prev => ({ ...prev, [todayStr]: { ...(prev[todayStr] || {}), [entry.subjectId]: ns } }));
                      }} className={`flex-1 py-2 rounded-xl text-[10px] font-black ${status === 'cancelled' ? 'bg-amber-500 text-white shadow-md' : 'bg-white text-amber-600 border border-amber-100 hover:bg-amber-50'}`}>Cancelled</button>
                    </div>
                  </div>
                );
              })}
            {(!activePhaseForToday || allTimetableEntries.filter(e => e.phaseId === activePhaseForToday.id && e.dayOfWeek === todayWeekday).length === 0) && (
              <div className="col-span-full py-12 text-center bg-slate-50 border border-dashed border-slate-200 rounded-[1.5rem]">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">No Routine Configured For This Period</p>
                <button onClick={() => { setShowSettings(true); setActiveTab('timetable'); }} className="mt-4 text-indigo-600 font-black text-[10px] uppercase underline">Setup Routine</button>
              </div>
            )}
          </div>
        </section>

        <AttendanceStats subjects={subjectsWithStats} fineConfig={fineConfig} totalPossibleSinceStart={totalPossibleSinceStart} />

        <div className="bg-indigo-600 p-8 rounded-[2rem] shadow-2xl text-white relative overflow-hidden group">
          <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div>
              <h3 className="text-2xl font-black italic tracking-tight">Pocket Guard AI</h3>
              <p className="text-indigo-100 text-[10px] font-bold uppercase tracking-widest opacity-70">Strategic Bunk Optimization</p>
            </div>
            <button onClick={async () => {
              setLoadingAi(true);
              const advice = await getBunkAdvice(subjectsWithStats, fineConfig);
              setAiAdvice(advice);
              setLoadingAi(false);
            }} disabled={loadingAi} className="bg-white text-indigo-600 px-8 py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl transition-all hover:scale-105 active:scale-95">{loadingAi ? 'Analyzing...' : 'Analyze Bunks'}</button>
          </div>
          {aiAdvice && <div className="mt-8 p-5 bg-white/10 rounded-2xl border border-white/20 backdrop-blur-md animate-in fade-in slide-in-from-bottom-2">
            <p className="text-sm font-bold italic">"{aiAdvice.summary}"</p>
          </div>}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {subjectsWithStats.map(subject => (
            <SubjectCard key={subject.id} subject={subject} fineConfig={fineConfig} />
          ))}
        </div>
      </main>

      <footer className="bg-white border-t border-slate-200 py-12 px-4 mt-auto">
        <div className="max-w-4xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 mb-12">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
                  <i className="fas fa-university text-sm"></i>
                </div>
                <h3 className="text-lg font-black text-slate-900 tracking-tighter">BunkWise</h3>
              </div>
              <p className="text-slate-500 text-xs font-medium leading-relaxed">
                Empowering students with smart attendance strategies and financial optimization. 
                Don't just attend, strategize.
              </p>
            </div>
            
            <div className="space-y-4">
              <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Quick Links</h4>
              <ul className="space-y-2">
                <li><button onClick={() => setCurrentView('privacy')} className="text-xs font-bold text-slate-600 hover:text-indigo-600 transition-colors">Privacy Policy</button></li>
                <li><button onClick={() => setCurrentView('terms')} className="text-xs font-bold text-slate-600 hover:text-indigo-600 transition-colors">Terms of Service</button></li>
                <li><button onClick={() => setCurrentView('support')} className="text-xs font-bold text-slate-600 hover:text-indigo-600 transition-colors">Support Center</button></li>
                <li><button onClick={() => setCurrentView('guide')} className="text-xs font-bold text-slate-600 hover:text-indigo-600 transition-colors">Pocket Guard Guide</button></li>
              </ul>
            </div>

            <div className="space-y-4">
              <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Contact & Connect</h4>
              <div className="flex gap-4">
                <a href="https://github.com/per-shree" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 hover:bg-indigo-600 hover:text-white transition-all">
                  <i className="fab fa-github"></i>
                </a>
                <a href="https://www.instagram.com/per_shree/" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 hover:bg-indigo-600 hover:text-white transition-all">
                  <i className="fab fa-instagram"></i>
                </a>
              </div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">support@bunkwise.ai</p>
            </div>
          </div>

          <div className="pt-8 border-t border-slate-100 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.3em]">
              © {new Date().getFullYear()} BUNKWISE CLOUD. ALL RIGHTS RESERVED.
            </p>
            <p className="text-[9px] font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2">
              <i className="fas fa-code"></i>
              BUILT FOR STUDENTS, BY STUDENTS
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
