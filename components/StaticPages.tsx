
import React, { useState } from 'react';

interface PageProps {
  onBack: () => void;
}

const PageWrapper: React.FC<{ title: string; children: React.ReactNode; onBack: () => void; showPrint?: boolean }> = ({ title, children, onBack, showPrint }) => {
  const [showTip, setShowTip] = useState(false);

  const handlePrint = () => {
    setShowTip(true);
    setTimeout(() => {
      try {
        window.print();
      } catch (e) {
        console.error("Print failed", e);
        alert("Printing is not supported in this browser environment. Please use a standard browser like Chrome or Safari.");
      }
    }, 500);
    // Hide tip after a while
    setTimeout(() => setShowTip(false), 8000);
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="max-w-4xl mx-auto">
        <div className="no-print flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <button 
            onClick={onBack}
            className="flex items-center gap-2 text-indigo-600 font-black text-[10px] uppercase tracking-widest hover:gap-4 transition-all"
          >
            <i className="fas fa-arrow-left"></i> Back to Dashboard
          </button>
          
          {showPrint && (
            <div className="relative flex flex-col items-end">
              <button 
                onClick={handlePrint}
                className="bg-indigo-600 text-white px-5 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-700 shadow-xl shadow-indigo-200 transition-all flex items-center gap-2 active:scale-95"
              >
                <i className="fas fa-file-pdf"></i> Generate PDF Manual
              </button>
              {showTip && (
                <div className="absolute top-full mt-3 w-64 bg-slate-900 text-white p-3 rounded-xl shadow-2xl z-50 animate-in fade-in slide-in-from-top-2 duration-300">
                  <p className="text-[10px] font-bold leading-relaxed mb-1">
                    <i className="fas fa-info-circle text-indigo-400 mr-1"></i> 
                    HOW TO DOWNLOAD:
                  </p>
                  <p className="text-[9px] text-slate-300 leading-relaxed">
                    In the print dialog, change the <strong>Destination</strong> to <strong>"Save as PDF"</strong>. 
                    <br/><br/>
                    On Mobile: Look for the <strong>Share</strong> or <strong>PDF</strong> icon.
                  </p>
                  <div className="absolute -top-1 right-8 w-2 h-2 bg-slate-900 rotate-45"></div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Print Only Header */}
        <div className="print-only mb-12 border-b-2 border-slate-900 pb-6">
          <h2 className="text-3xl font-black tracking-tighter">BunkWise Official Documentation</h2>
          <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Attendance Strategy & Fine Optimization — bunkwise.qwicit.com</p>
        </div>

        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-xl">
             <i className="fas fa-book-open text-xl"></i>
          </div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tighter">{title}</h1>
        </div>
        <div className="bg-white p-8 md:p-12 rounded-[3rem] shadow-sm border border-slate-100 prose prose-slate max-w-none">
          {children}
        </div>

        {/* Print Only Footer */}
        <div className="print-only mt-12 pt-6 border-t border-slate-100 text-center">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">
            This document was generated via BunkWise Cloud. Use responsibly.
          </p>
        </div>
      </div>
    </div>
  );
};

export const PrivacyPolicy: React.FC<PageProps> = ({ onBack }) => (
  <PageWrapper title="Privacy Policy" onBack={onBack}>
    <section className="space-y-6 text-slate-600 text-sm leading-relaxed">
      <p className="font-bold text-slate-900">Last Updated: March 2024</p>
      <p>At BunkWise, we value your privacy as much as your pocket money. This policy outlines how your data is handled.</p>
      <h3 className="text-lg font-bold text-slate-900">1. Data Collection</h3>
      <p>We store your email and attendance logs securely using Supabase. This data is private to your account and is never sold to third parties or university administrations.</p>
      <h3 className="text-lg font-bold text-slate-900">2. AI Processing</h3>
      <p>Your attendance percentages are processed by Google Gemini API to generate "Pocket Guard" advice. No personally identifiable information (PII) other than raw attendance numbers is sent to the AI model.</p>
      <h3 className="text-lg font-bold text-slate-900">3. Cookies</h3>
      <p>We use local session cookies to keep you logged in. That's it.</p>
    </section>
  </PageWrapper>
);

export const TermsOfService: React.FC<PageProps> = ({ onBack }) => (
  <PageWrapper title="Terms of Service" onBack={onBack}>
    <section className="space-y-6 text-slate-600 text-sm leading-relaxed">
      <h3 className="text-lg font-bold text-slate-900">1. Academic Responsibility</h3>
      <p>BunkWise is a strategic estimation tool. Users are solely responsible for their academic standing. We do not guarantee that following AI bunking advice will prevent you from being debarred from exams.</p>
      <h3 className="text-lg font-bold text-slate-900">2. Accuracy of Data</h3>
      <p>The "Fine Optimization" is based on user-inputted configurations. Ensure your "Fine Per Percent" and "Threshold" are set according to your specific college rules for accurate results.</p>
      <h3 className="text-lg font-bold text-slate-900">3. Fair Use</h3>
      <p>This app is built for students, by students. Don't use it to manage attendance for an entire army of bots. Be cool.</p>
    </section>
  </PageWrapper>
);

export const SupportCenter: React.FC<PageProps> = ({ onBack }) => (
  <PageWrapper title="Support Center" onBack={onBack}>
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100">
          <h4 className="font-black text-xs uppercase tracking-widest text-indigo-600 mb-2">Sync Issues?</h4>
          <p className="text-xs text-slate-500">If your logs aren't updating, try logging out and back in. We use real-time Supabase sync which requires a stable connection.</p>
        </div>
        <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100">
          <h4 className="font-black text-xs uppercase tracking-widest text-indigo-600 mb-2">Wrong Bunk Count?</h4>
          <p className="text-xs text-slate-500">Check your "Semester Start" date in Config. The app calculates "Total Possible" lectures starting from that specific day.</p>
        </div>
      </div>
      <div className="pt-6 border-t border-slate-100">
        <h3 className="text-lg font-bold text-slate-900 mb-4">Contact Human Support</h3>
        <p className="text-sm text-slate-600 mb-4">Found a bug? Want a feature? Reach out via our social handles or drop an issue on GitHub.</p>
        <div className="flex gap-4">
           <a href="https://github.com/per-shree" target="_blank" className="bg-slate-900 text-white px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest no-print">Open GitHub Issue</a>
        </div>
      </div>
    </div>
  </PageWrapper>
);

export const PocketGuardGuide: React.FC<PageProps> = ({ onBack }) => (
  <PageWrapper title="BunkWise Manual" onBack={onBack} showPrint={true}>
    <div className="space-y-12">
      <section>
        <div className="flex items-center gap-3 mb-6">
          <span className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-black text-xs">1</span>
          <h3 className="text-2xl font-black text-slate-900 m-0">Initialization & Baseline</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="text-sm text-slate-600 space-y-4">
            <p>The core of BunkWise is the <strong>Semester Start Date</strong>. You must set this in the <span className="text-indigo-600 font-bold uppercase text-[10px]">Config</span> tab.</p>
            <p>BunkWise uses this date as a "Day Zero" to calculate exactly how many classes *should* have occurred for every subject on your timetable. If this date is wrong, your bunk surplus will be inaccurate.</p>
          </div>
          <div className="bg-indigo-50 p-6 rounded-[2rem] border border-indigo-100">
            <h4 className="text-xs font-black text-indigo-900 uppercase tracking-widest mb-2">Pro Tip</h4>
            <p className="text-xs text-indigo-700 leading-relaxed font-medium">Set your <strong>Target Threshold</strong> to 75% or 80%. BunkWise will calculate how much you need to attend to hit this, and then tell you exactly how much "surplus" you have for bunks.</p>
          </div>
        </div>
      </section>

      <section>
        <div className="flex items-center gap-3 mb-6">
          <span className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center font-black text-xs">2</span>
          <h3 className="text-2xl font-black text-slate-900 m-0">Mastering Routines</h3>
        </div>
        <div className="space-y-6">
          <p className="text-sm text-slate-600">Many colleges change timetables halfway through the year. Don't delete your old schedule! Use <strong>Phases</strong>.</p>
          <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100 space-y-4">
            <div className="flex gap-4 items-start">
              <i className="fas fa-layer-group mt-1 text-slate-400 no-print"></i>
              <div>
                <h5 className="font-black text-xs text-slate-800 uppercase tracking-tight">Timeline Continuity</h5>
                <p className="text-xs text-slate-500">When you create a new phase (e.g., "Mid-Sem Lab Schedule"), give it an <strong>Effective Date</strong>. BunkWise will automatically use your old schedule for logs before that date and the new one for logs after.</p>
              </div>
            </div>
            <div className="flex gap-4 items-start">
              <i className="fas fa-copy mt-1 text-slate-400 no-print"></i>
              <div>
                <h5 className="font-black text-xs text-slate-800 uppercase tracking-tight">Cloning Schedules</h5>
                <p className="text-xs text-slate-500">When creating a phase, you can copy your previous routine. This saves time—just tweak the classes that changed.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="flex items-center gap-3 mb-6">
          <span className="w-8 h-8 rounded-full bg-red-100 text-red-600 flex items-center justify-center font-black text-xs">3</span>
          <h3 className="text-2xl font-black text-slate-900 m-0">Daily Ops & Logging</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-5 bg-emerald-50 border border-emerald-100 rounded-2xl">
            <h5 className="font-black text-[10px] text-emerald-700 uppercase mb-2">Present (P)</h5>
            <p className="text-[11px] text-emerald-600">The class happened and you were there. Your percentage goes UP.</p>
          </div>
          <div className="p-5 bg-red-50 border border-red-100 rounded-2xl">
            <h5 className="font-black text-[10px] text-red-700 uppercase mb-2">Bunked (B)</h5>
            <p className="text-[11px] text-red-600">The class happened but you weren't there. Your percentage goes DOWN.</p>
          </div>
          <div className="p-5 bg-amber-50 border border-amber-100 rounded-2xl">
            <h5 className="font-black text-[10px] text-amber-700 uppercase mb-2">Cancelled (C)</h5>
            <p className="text-[11px] text-amber-600">The lecturer didn't show up. This class is removed from the "Possible" total.</p>
          </div>
        </div>
        <p className="mt-6 text-xs text-slate-500 italic">Note: Use the <strong>History</strong> tab in settings to fix mistakes from previous days.</p>
      </section>

      <section>
        <div className="flex items-center gap-3 mb-6">
          <span className="w-8 h-8 rounded-full bg-violet-100 text-violet-600 flex items-center justify-center font-black text-xs">4</span>
          <h3 className="text-2xl font-black text-slate-900 m-0">Pocket Guard AI Strategy</h3>
        </div>
        <div className="space-y-6">
          <p className="text-sm text-slate-600">The <strong>Analyze Bunks</strong> button isn't just a calculator—it's the Gemini AI reasoning engine.</p>
          <div className="bg-violet-600 p-8 rounded-[2.5rem] text-white shadow-xl shadow-violet-200">
            <h4 className="text-lg font-black italic mb-4">How the AI thinks:</h4>
            <ul className="text-xs space-y-3 opacity-90 list-none p-0">
              <li className="flex items-center gap-3"><i className="fas fa-check-circle text-violet-300"></i> Evaluates which subjects have enough "cushion" to survive a bunk.</li>
              <li className="flex items-center gap-3"><i className="fas fa-check-circle text-violet-300"></i> Calculates the "Financial Penalty" you face if you bunk today.</li>
              <li className="flex items-center gap-3"><i className="fas fa-check-circle text-violet-300"></i> Recommends attending "Critical" subjects where you are near the threshold.</li>
            </ul>
          </div>
        </div>
      </section>

      <div className="pt-12 border-t border-slate-100">
        <div className="bg-amber-50 border border-amber-100 p-8 rounded-[2.5rem] flex flex-col md:flex-row gap-6 items-center">
          <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center text-3xl">
            <i className="fas fa-exclamation-triangle no-print"></i>
          </div>
          <div>
            <h4 className="font-black text-slate-900 uppercase tracking-tight mb-2">The Golden Rule of Bunking</h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              BunkWise is a tool, not a permission slip. Always aim for 5% higher than your college minimum. This "Safety Buffer" accounts for medical emergencies or unforeseen lecture cancellations.
            </p>
          </div>
        </div>
      </div>
    </div>
  </PageWrapper>
);
