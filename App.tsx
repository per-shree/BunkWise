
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
  const [cancelledSessions, setCancelledSessions] = useState<Record<string, Record<string, boolean>>>({});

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
        supabase.from('subjects').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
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

      // Metadata State for Holidays and Cancellations
      const hMap: Record<string, boolean> = {};
      const cMap: Record<string, Record<string, boolean>> = {};
      
      if (setRes.data) {
        const metadataArray: string[] = setRes.data.holidays || [];
        metadataArray.forEach(item => {
          if (item.startsWith('C:')) {
            const [_, date, subId] = item.split(':');
            if (!cMap[date]) cMap[date] = {};
            cMap[date][subId] = true;
          } else {
            hMap[item] = true;
          }
        });

        setFineConfig({
          threshold: setRes.data.threshold || 75,
          finePerPercentBelow: setRes.data.fine_per_percent || 100,
          currency: setRes.data.currency || '₹',
          startDate: setRes.data.semester_start || fineConfig.startDate
        });
      }

      setHolidays(hMap);
      setCancelledSessions(cMap);

      if (logRes.data) {
        const logObj: AttendanceLogs = {};
        logRes.data.forEach(row => {
          if (!logObj[row.date]) logObj[row.date] = {};
          logObj[row.date][row.subject_id] = row.status as AttendanceStatus;
        });
        
        // Merge cancelled sessions into logs for UI display
        Object.entries(cMap).forEach(([date, subMap]) => {
          if (!logObj[date]) logObj[date] = {};
          Object.keys(subMap).forEach(subId => {
            logObj[date][subId] = 'cancelled';
          });
        });

        setLogs(logObj);
      }
    } catch (e) {
      console.error("Data Fetch Error:", e);
    }
  };

  const syncMetadata = async (newHolidays: Record<string, boolean>, newCancellations: Record<string, Record<string, boolean>>) => {
    if (!user || !supabase) return;

    const metadataArray: string[] = [];
    Object.entries(newHolidays).forEach(([date, isH]) => {
      if (isH) metadataArray.push(date);
    });
    Object.entries(newCancellations).forEach(([date, subMap]) => {
      Object.entries(subMap).forEach(([subId, isC]) => {
        if (isC) metadataArray.push(`C:${date}:${subId}`);
      });
    });

    try {
      await supabase.from('user_settings').update({ holidays: metadataArray }).eq('user_id', user.id);
    } catch (e) {
      console.error("Metadata Sync Failed", e);
    }
  };

  const updateAttendance = async (date: string, subjectId: string, status: AttendanceStatus) => {
    if (!user || !supabase) return;
    
    // Update local logs state
    setLogs(prev => ({
      ...prev,
      [date]: { ...(prev[date] || {}), [subjectId]: status }
    }));

    // Handle Cancellations separately because of DB constraints
    const newCMap = { ...cancelledSessions };
    if (!newCMap[date]) newCMap[date] = {};

    if (status === 'cancelled') {
      newCMap[date][subjectId] = true;
      setCancelledSessions(newCMap);
      await syncMetadata(holidays, newCMap);
      // Ensure it's removed from attendance_logs table
      await supabase.from('attendance_logs').delete().match({ user_id: user.id, date, subject_id: subjectId });
    } else {
      // Remove from cancellation map if it was there
      if (newCMap[date][subjectId]) {
        delete newCMap[date][subjectId];
        setCancelledSessions(newCMap);
        await syncMetadata(holidays, newCMap);
      }

      if (status === 'none') {
        await supabase.from('attendance_logs').delete().match({ user_id: user.id, date, subject_id: subjectId });
      } else {
        await supabase.from('attendance_logs').upsert({ user_id: user.id, date, subject_id: subjectId, status }, { onConflict: 'user_id,date,subject_id' });
      }
    }
  };

  const toggleHoliday = async (date: string) => {
    const newHMap = { ...holidays, [date]: !holidays[date] };
    setHolidays(newHMap);
    await syncMetadata(newHMap, cancelledSessions);
  };

  const getActivePhaseForDate = (dateStr: string): TimetablePhase | null => {
    if (phases.length === 0) return null;
    const sorted = [...phases].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
    if (dateStr < sorted[0].effectiveFrom) return sorted[0];
    let active = sorted[0];
    for (const phase of sorted) {
      if (dateStr >= phase.effectiveFrom) active = phase;
      else break;
    }
    return active;
  };

  // Fix: Added missing definition for activePhaseForToday
  const activePhaseForToday = getActivePhaseForDate(todayStr);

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
    const today = new Date();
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
      await supabase.from('user_settings').update({ semester_start: tempStartDate }).eq('user_id', user.id);
      setFineConfig(prev => ({ ...prev, startDate: tempStartDate }));
      setIsEditingStartDate(false);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!user || !supabase) return;
    setIsSyncing(true);
    try {
      await supabase.from('user_settings').update({ threshold: fineConfig.threshold, fine_per_percent: fineConfig.finePerPercentBelow, currency: fineConfig.currency }).eq('user_id', user.id);
      alert("Config updated!");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleResetStartDate = async () => {
    const defaultDate = getDefaultStartDate();
    setIsSyncing(true);
    try {
      await supabase.from('user_settings').update({ semester_start: defaultDate }).eq('user_id', user.id);
      setFineConfig(prev => ({ ...prev, startDate: defaultDate }));
      setIsEditingStartDate(false);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleCreatePhase = async () => {
    if (!user || !supabase) return;
    setIsSyncing(true);
    try {
      const { data: newPhase } = await supabase.from('timetable_phases').insert({ user_id: user.id, name: newPhaseName, effective_from: newPhaseDate }).select().single();
      if (newPhase) {
        setPhases(prev => [{ id: newPhase.id, name: newPhase.name, effectiveFrom: newPhase.effective_from }, ...prev].sort((a,b) => b.effectiveFrom.localeCompare(a.effectiveFrom)));
        setActivePhaseId(newPhase.id);
        setShowPhaseCreator(false);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    await supabase.from('timetable').delete().eq('id', entryId);
    setAllTimetableEntries(prev => prev.filter(e => e.id !== entryId));
  };

  const handleDeleteSubject = async (subjectId: string) => {
    if (!confirm("Delete subject? All logs and entries will be removed.")) return;
    setIsSyncing(true);
    try {
      await supabase.from('timetable').delete().eq('subject_id', subjectId);
      await supabase.from('attendance_logs').delete().eq('subject_id', subjectId);
      await supabase.from('subjects').delete().eq('id', subjectId);
      setSubjects(prev => prev.filter(s => s.id !== subjectId));
      setAllTimetableEntries(prev => prev.filter(e => e.subjectId !== subjectId));
    } finally {
      setIsSyncing(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#020617] flex items-center justify-center p-6 relative overflow-hidden">
        <div className="absolute top-[-20%] left-[-10%] w-[70%] h-[70%] bg-indigo-600/30 blur-[140px] rounded-full animate-pulse"></div>
        <div className="w-full max-w-md relative z-10">
          <div className="text-center mb-10">
            <div className="w-24 h-24 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-[2.5rem] flex items-center justify-center text-white shadow-2xl mx-auto mb-6">
              <i className="fas fa-university text-5xl"></i>
            </div>
            <h1 className="text-5xl font-black text-white tracking-tighter mb-2">BunkWise</h1>
            <p className="text-slate-400 font-black uppercase tracking-[0.3em] text-[10px]">Cloud Sync Enabled</p>
          </div>
          <div className="bg-white/5 backdrop-blur-3xl border border-white/10 rounded-[3rem] p-10 shadow-2xl">
            <form onSubmit={handleAuth} className="space-y-5">
              {authError && <div className="bg-red-500/10 border border-red-500/30 p-4 rounded-2xl text-red-300 text-[11px] font-black uppercase">{authError}</div>}
              <input required type="email" value={userEmail} onChange={(e) => setUserEmail(e.target.value)} placeholder="Email" className="w-full bg-slate-900/40 border border-white/10 rounded-2xl py-4 px-6 text-white outline-none focus:ring-2 ring-indigo-500/40 font-bold" />
              <input required type="password" value={userPin} onChange={(e) => setUserPin(e.target.value)} placeholder="Password" className="w-full bg-slate-900/40 border border-white/10 rounded-2xl py-4 px-6 text-white outline-none focus:ring-2 ring-indigo-500/40 font-bold" />
              <button type="submit" disabled={isLoggingIn} className="w-full bg-indigo-600 text-white font-black py-4 rounded-2xl uppercase tracking-[0.2em] text-xs">
                {isLoggingIn ? 'Syncing...' : authMode === 'signin' ? 'Login' : 'Sign Up'}
              </button>
              <button type="button" onClick={() => setAuthMode(authMode === 'signin' ? 'signup' : 'signin')} className="w-full text-[10px] text-slate-500 font-black uppercase tracking-widest mt-4">
                {authMode === 'signin' ? "Need an account?" : "Already have an account?"}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (currentView !== 'dashboard') {
    if (currentView === 'privacy') return <PrivacyPolicy onBack={() => setCurrentView('dashboard')} />;
    if (currentView === 'terms') return <TermsOfService onBack={() => setCurrentView('dashboard')} />;
    if (currentView === 'support') return <SupportCenter onBack={() => setCurrentView('dashboard')} />;
    if (currentView === 'guide') return <PocketGuardGuide onBack={() => setCurrentView('dashboard')} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {isSyncing && <div className="fixed inset-0 z-[100] bg-indigo-950/20 backdrop-blur-[2px] flex items-center justify-center">
        <div className="bg-white p-8 rounded-[2.5rem] shadow-2xl flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-[10px] font-black text-indigo-900 uppercase tracking-widest">Saving to Cloud...</p>
        </div>
      </div>}

      <header className="bg-white border-b border-slate-200 sticky top-0 z-20 px-4 py-4">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg cursor-pointer" onClick={() => setShowSettings(false)}>
              <i className="fas fa-university text-xl"></i>
            </div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">BunkWise</h1>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setShowSettings(!showSettings)} className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${showSettings ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 text-slate-600'}`}>
              <i className={`fas ${showSettings ? 'fa-times' : 'fa-cog'}`}></i>
            </button>
            <button onClick={() => supabase.auth.signOut()} className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-red-50 text-red-400">
              <i className="fas fa-sign-out-alt"></i>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6 flex-grow w-full">
        {showSettings && (
          <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden mb-8">
            <div className="flex border-b border-slate-100 bg-slate-50/50">
              {(['history', 'subjects', 'timetable', 'config'] as const).map(tab => (
                <button key={tab} onClick={() => setActiveTab(tab)} className={`flex-1 py-4 text-[9px] font-black uppercase tracking-widest ${activeTab === tab ? 'text-indigo-600 bg-white border-b-2 border-indigo-600' : 'text-slate-400'}`}>{tab}</button>
              ))}
            </div>
            <div className="p-6">
              {activeTab === 'history' && (
                <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                   {timelineDates.map(date => {
                     const activePhase = getActivePhaseForDate(date);
                     const d = new Date(date);
                     const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(d);
                     const entries = activePhase ? allTimetableEntries.filter(e => e.phaseId === activePhase.id && e.dayOfWeek === weekday) : [];
                     const isHoliday = holidays[date];
                     return (
                       <div key={date} className={`p-4 rounded-2xl border ${isHoliday ? 'bg-amber-50 border-amber-100' : 'bg-slate-50 border-slate-100'}`}>
                         <div className="flex justify-between items-center mb-3">
                           <span className="text-[10px] font-black text-slate-800 uppercase tracking-widest">{date} ({weekday})</span>
                           <button onClick={() => toggleHoliday(date)} className={`px-3 py-1.5 rounded-lg text-[8px] font-black uppercase border ${isHoliday ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-slate-400 border-slate-200'}`}>{isHoliday ? 'HOLIDAY' : 'SET HOLIDAY'}</button>
                         </div>
                         {!isHoliday && entries.map(entry => {
                           const subj = subjects.find(s => s.id === entry.subjectId);
                           if (!subj) return null;
                           const status = logs[date]?.[entry.subjectId] || 'none';
                           return (
                             <div key={entry.id} className="bg-white rounded-xl border border-slate-200 mb-2 p-3 flex items-center justify-between shadow-sm">
                               <p className="text-[10px] font-black text-slate-600 uppercase">{subj.name}</p>
                               <div className="flex gap-1">
                                 {(['present', 'absent', 'cancelled'] as AttendanceStatus[]).map(s => (
                                   <button key={s} onClick={() => updateAttendance(date, entry.subjectId, status === s ? 'none' : s)} className={`px-2 py-1 rounded-lg text-[9px] font-black border uppercase ${status === s ? 'bg-indigo-600 text-white' : 'text-slate-400'}`}>{s.charAt(0)}</button>
                                 ))}
                               </div>
                             </div>
                           );
                         })}
                       </div>
                     );
                   })}
                </div>
              )}
              {activeTab === 'config' && (
                <div className="space-y-6">
                  <div>
                    <label className="text-[9px] font-black text-slate-400 uppercase mb-2 block tracking-widest">Semester Start Date</label>
                    <div className="flex gap-2">
                      <input type="date" value={isEditingStartDate ? tempStartDate : fineConfig.startDate} onChange={(e) => setTempStartDate(e.target.value)} readOnly={!isEditingStartDate} className="flex-1 p-4 rounded-2xl border bg-white outline-none font-bold" />
                      {!isEditingStartDate ? (
                        <button onClick={() => { setTempStartDate(fineConfig.startDate); setIsEditingStartDate(true); }} className="bg-indigo-50 text-indigo-600 px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest">Edit</button>
                      ) : (
                        <div className="flex gap-2">
                           <button onClick={handleSaveStartDate} className="bg-emerald-600 text-white px-4 py-3 rounded-xl text-[10px] font-black uppercase">Save</button>
                           <button onClick={() => setIsEditingStartDate(false)} className="bg-slate-200 text-slate-600 px-4 py-3 rounded-xl text-[10px] font-black uppercase">X</button>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase mb-2 block tracking-widest">Target Threshold (%)</label>
                      <input type="number" value={fineConfig.threshold} onChange={(e) => setFineConfig({ ...fineConfig, threshold: Number(e.target.value) })} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none font-bold" />
                    </div>
                    <div>
                      <label className="text-[9px] font-black text-slate-400 uppercase mb-2 block tracking-widest">Fine per % Below</label>
                      <input type="number" value={fineConfig.finePerPercentBelow} onChange={(e) => setFineConfig({ ...fineConfig, finePerPercentBelow: Number(e.target.value) })} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none font-bold" />
                    </div>
                  </div>
                  <button onClick={handleSaveConfig} className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl">Update Strategy</button>
                </div>
              )}
              {activeTab === 'subjects' && (
                <div className="space-y-4">
                  <button onClick={async () => {
                    const { data } = await supabase.from('subjects').insert({ user_id: user.id, name: 'New Subject', target_percentage: fineConfig.threshold }).select().single();
                    if (data) setSubjects(prev => [data, ...prev]);
                  }} className="w-full bg-indigo-50 text-indigo-600 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest border border-indigo-100">+ Add Subject</button>
                  {subjects.map(s => (
                    <div key={s.id} className="flex gap-2 items-center bg-white p-3 rounded-2xl border border-slate-200">
                      <input value={s.name} onChange={(e) => {
                        const newName = e.target.value;
                        setSubjects(prev => prev.map(item => item.id === s.id ? { ...item, name: newName } : item));
                        supabase.from('subjects').update({ name: newName }).eq('id', s.id).then();
                      }} className="flex-1 bg-slate-50 p-3 rounded-xl border border-transparent text-xs font-bold text-slate-700 outline-none focus:bg-white" />
                      <button onClick={() => handleDeleteSubject(s.id)} className="w-12 h-12 flex items-center justify-center rounded-xl bg-red-50 text-red-400"><i className="fas fa-trash-alt"></i></button>
                    </div>
                  ))}
                </div>
              )}
              {activeTab === 'timetable' && (
                <div className="space-y-6">
                  <div className="flex gap-2 overflow-x-auto pb-4 custom-scrollbar">
                    {phases.map(p => (
                      <button key={p.id} onClick={() => setActivePhaseId(p.id)} className={`shrink-0 px-4 py-3 rounded-2xl border text-[10px] font-black uppercase ${activePhaseId === p.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-700 border-slate-200'}`}>{p.name}</button>
                    ))}
                    <button onClick={() => setShowPhaseCreator(true)} className="shrink-0 px-4 py-3 rounded-2xl border border-dashed border-indigo-300 text-indigo-600 font-black text-[10px] uppercase">+ New Phase</button>
                  </div>
                  {showPhaseCreator && (
                    <div className="bg-slate-50 border border-slate-200 p-6 rounded-[2rem] space-y-4">
                      <input value={newPhaseName} onChange={(e) => setNewPhaseName(e.target.value)} placeholder="Phase Name" className="w-full bg-white border border-slate-200 p-3 rounded-xl text-xs font-bold" />
                      <input type="date" value={newPhaseDate} onChange={(e) => setNewPhaseDate(e.target.value)} className="w-full bg-white border border-slate-200 p-3 rounded-xl text-xs font-bold" />
                      <button onClick={handleCreatePhase} className="w-full bg-indigo-600 text-white py-3 rounded-xl font-black text-[10px] uppercase">Create Version</button>
                    </div>
                  )}
                  {activePhaseId && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {DAYS.map(day => (
                        <div key={day} className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                          <h5 className="font-black text-slate-800 text-[10px] uppercase mb-3 tracking-widest">{day}</h5>
                          <div className="space-y-2">
                            {allTimetableEntries.filter(e => e.phaseId === activePhaseId && e.dayOfWeek === day).map(entry => {
                              const subj = subjects.find(s => s.id === entry.subjectId);
                              return (
                                <div key={entry.id} className="bg-white p-3 rounded-xl border border-slate-200 flex justify-between items-center group/item">
                                  <span className="text-[10px] font-black text-slate-700 uppercase truncate pr-4">{subj?.name || 'Subject'}</span>
                                  <button onClick={() => handleDeleteEntry(entry.id)} className="text-slate-300 hover:text-red-500 transition-colors"><i className="fas fa-times"></i></button>
                                </div>
                              );
                            })}
                            <div className="pt-2 border-t border-slate-200/50 mt-2">
                               <p className="text-[8px] font-black text-slate-400 uppercase mb-2">Add Lecture</p>
                               <div className="flex flex-wrap gap-1">
                                 {subjects.map(s => (
                                   <button key={s.id} onClick={async () => {
                                      const { data } = await supabase.from('timetable').insert({ user_id: user.id, day_of_week: day, subject_id: s.id, phase_id: activePhaseId, start_time: '09:00:00', end_time: '10:00:00' }).select().single();
                                      if (data) setAllTimetableEntries(prev => [...prev, { id: data.id, subjectId: data.subject_id, dayOfWeek: data.day_of_week, startTime: '09:00', endTime: '10:00', phaseId: data.phase_id }]);
                                   }} className="px-2 py-1 rounded-lg text-[8px] font-black border bg-white text-slate-500 uppercase">+ {s.name}</button>
                                 ))}
                               </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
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
                      <button onClick={() => updateAttendance(todayStr, entry.subjectId, status === 'present' ? 'none' : 'present')} className={`flex-1 py-2 rounded-xl text-[10px] font-black ${status === 'present' ? 'bg-emerald-500 text-white' : 'bg-white text-emerald-600 border border-emerald-100'}`}>Present</button>
                      <button onClick={() => updateAttendance(todayStr, entry.subjectId, status === 'absent' ? 'none' : 'absent')} className={`flex-1 py-2 rounded-xl text-[10px] font-black ${status === 'absent' ? 'bg-red-500 text-white' : 'bg-white text-red-600 border border-red-100'}`}>Bunked</button>
                      <button onClick={() => updateAttendance(todayStr, entry.subjectId, status === 'cancelled' ? 'none' : 'cancelled')} className={`flex-1 py-2 rounded-xl text-[10px] font-black ${status === 'cancelled' ? 'bg-amber-500 text-white' : 'bg-white text-amber-600 border border-amber-100'}`}>Cancelled</button>
                    </div>
                  </div>
                );
              })}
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
            }} disabled={loadingAi} className="bg-white text-indigo-600 px-8 py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest transition-all hover:scale-105 active:scale-95">{loadingAi ? 'Analyzing...' : 'Analyze Bunks'}</button>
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
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex gap-4">
             <button onClick={() => setCurrentView('privacy')} className="text-xs font-bold text-slate-400 uppercase tracking-widest">Privacy</button>
             <button onClick={() => setCurrentView('terms')} className="text-xs font-bold text-slate-400 uppercase tracking-widest">Terms</button>
             <button onClick={() => setCurrentView('support')} className="text-xs font-bold text-slate-400 uppercase tracking-widest">Support</button>
             <button onClick={() => setCurrentView('guide')} className="text-xs font-bold text-slate-400 uppercase tracking-widest">Guide</button>
          </div>
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.3em]">© {new Date().getFullYear()} BunkWise Cloud. Secured Strategy.</p>
        </div>
      </footer>
    </div>
  );
};

export default App;
