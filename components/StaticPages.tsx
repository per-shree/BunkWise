
import React from 'react';

interface PageProps {
  onBack: () => void;
}

const PageWrapper: React.FC<{ title: string; children: React.ReactNode; onBack: () => void }> = ({ title, children, onBack }) => (
  <div className="min-h-screen bg-slate-50 py-12 px-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
    <div className="max-w-3xl mx-auto">
      <button 
        onClick={onBack}
        className="mb-8 flex items-center gap-2 text-indigo-600 font-black text-[10px] uppercase tracking-widest hover:gap-4 transition-all"
      >
        <i className="fas fa-arrow-left"></i> Back to Dashboard
      </button>
      <h1 className="text-4xl font-black text-slate-900 tracking-tighter mb-8">{title}</h1>
      <div className="bg-white p-8 md:p-12 rounded-[2.5rem] shadow-sm border border-slate-100 prose prose-slate max-w-none">
        {children}
      </div>
    </div>
  </div>
);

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
           <a href="https://github.com/per-shree" target="_blank" className="bg-slate-900 text-white px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest">Open GitHub Issue</a>
        </div>
      </div>
    </div>
  </PageWrapper>
);

export const PocketGuardGuide: React.FC<PageProps> = ({ onBack }) => (
  <PageWrapper title="Pocket Guard Guide" onBack={onBack}>
    <section className="space-y-8">
      <div>
        <h3 className="text-xl font-black text-slate-900 mb-2">Level 1: The Timeline</h3>
        <p className="text-sm text-slate-600">Set your <strong>Semester Start</strong> accurately. BunkWise doesn't just count logs; it calculates how many classes <em>should</em> have happened based on your timetable from that day onwards.</p>
      </div>
      <div>
        <h3 className="text-xl font-black text-slate-900 mb-2">Level 2: Timetable Phases</h3>
        <p className="text-sm text-slate-600">Schedule changed mid-semester? Don't overwrite your old timetable. Use <strong>Phases</strong>. This allows BunkWise to know exactly which classes were possible in January vs. what's possible in March.</p>
      </div>
      <div>
        <h3 className="text-xl font-black text-slate-900 mb-2">Level 3: AI Strategic Bunks</h3>
        <p className="text-sm text-slate-600">The <strong>Analyze Bunks</strong> button uses Gemini AI to look at your entire module list. It identifies which subjects can handle a "Tactical Bunk" and which ones are in the "Danger Zone".</p>
      </div>
      <div className="p-6 bg-indigo-600 rounded-3xl text-white">
        <h4 className="font-black italic text-lg mb-2">Pro Tip</h4>
        <p className="text-xs font-medium opacity-90 leading-relaxed">Always set your target threshold 5% higher than your college requirement (e.g., set 80% if you need 75%). This gives you a "buffer zone" for unexpected emergencies or sleepy mornings.</p>
      </div>
    </section>
  </PageWrapper>
);
