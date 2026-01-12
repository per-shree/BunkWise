
import React from 'react';
import { Subject, FineConfig } from '../types';

interface SubjectCardProps {
  subject: Subject & { currentPossible?: number; weeklyFrequency?: number };
  fineConfig: FineConfig;
}

export const SubjectCard: React.FC<SubjectCardProps> = ({ subject, fineConfig }) => {
  // Now 'totalInPeriod' is effectively 'currentPossible' (scheduled till today)
  const totalTillToday = subject.currentPossible || 1;
  
  // Current performance relative to START DATE up to TODAY
  const currentPercentage = (subject.attended / totalTillToday) * 100;
  
  // Goal Logic for the period so far
  const requiredAttendedSoFar = Math.ceil((totalTillToday * fineConfig.threshold) / 100);
  
  // Bunks logic based on classes occurred so far
  // This shows if the student is currently in a bunk surplus or deficit
  const totalBunksAllowedTillToday = Math.max(0, totalTillToday - requiredAttendedSoFar);
  const remainingBunks = Math.max(0, totalBunksAllowedTillToday - subject.bunked);
  
  // Potential fine if current percentage persists
  const deficitPercentage = Math.max(0, fineConfig.threshold - currentPercentage);
  const currentPotentialFine = deficitPercentage > 0 ? deficitPercentage * fineConfig.finePerPercentBelow : 0;

  return (
    <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 hover:shadow-md transition-all group overflow-hidden relative">
      <div className="flex justify-between items-start mb-4 relative z-10">
        <div className="min-w-0">
          <h3 className="font-bold text-slate-800 text-lg group-hover:text-indigo-600 transition-colors uppercase tracking-tight truncate pr-4">{subject.name}</h3>
          <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-0.5">
            {subject.weeklyFrequency || 0} Lectures / Week
          </p>
        </div>
      </div>

      <div className="mb-4 relative z-10">
        <div className="flex justify-between items-end mb-1">
          <div className="flex flex-col">
            <span className={`text-3xl font-black ${currentPercentage < fineConfig.threshold ? 'text-red-500' : 'text-emerald-500'}`}>
              {subject.attended}<span className="text-slate-300 text-sm font-medium">/{totalTillToday}</span>
            </span>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter">Attended till today</span>
          </div>
          <div className="text-right">
            <span className={`inline-block text-[9px] font-black px-2 py-0.5 rounded-md ${remainingBunks > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
              {remainingBunks > 0 ? `${remainingBunks} BUNKS LEFT` : 'LIMIT EXCEEDED'}
            </span>
          </div>
        </div>
        
        <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden mt-3 relative">
          <div 
            className="absolute top-0 bottom-0 w-0.5 bg-slate-400 z-10 opacity-50"
            style={{ left: `${fineConfig.threshold}%` }}
          />
          <div 
            className={`h-full transition-all duration-700 ${currentPercentage < fineConfig.threshold ? 'bg-red-500' : 'bg-emerald-500'}`} 
            style={{ width: `${Math.min(100, currentPercentage)}%` }} 
          />
        </div>
        <div className="flex justify-between mt-2">
           <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
              CURR: {currentPercentage.toFixed(1)}%
           </span>
           <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">
              GOAL: {fineConfig.threshold}%
           </span>
        </div>
      </div>

      <div className="space-y-2 relative z-10 pt-3 border-t border-slate-50">
        <div className="flex justify-between items-center text-[10px] font-bold text-slate-500 uppercase tracking-tight">
          <span>Scheduled Till Today:</span>
          <span className="text-slate-700">{totalTillToday}</span>
        </div>
        <div className="flex justify-between items-center text-[10px] font-bold text-slate-500 uppercase tracking-tight">
          <span>Bunked Till Today:</span>
          <span className="text-slate-700">{subject.bunked}</span>
        </div>

        {currentPotentialFine > 0 && (
          <div className="mt-2 py-2 px-3 bg-red-50 rounded-xl flex justify-between items-center text-red-600 font-bold text-[10px] border border-red-100">
            <span className="uppercase tracking-widest flex items-center gap-2">
              <i className="fas fa-exclamation-triangle"></i>
              Estimated Fine
            </span>
            <span className="text-sm font-black">{fineConfig.currency}{currentPotentialFine.toFixed(0)}</span>
          </div>
        )}

        {currentPotentialFine === 0 && currentPercentage >= fineConfig.threshold && (
          <div className="mt-2 py-2 px-3 bg-emerald-50 rounded-xl flex justify-between items-center text-emerald-600 font-bold text-[9px] border border-emerald-100">
            <span className="uppercase tracking-widest flex items-center gap-2">
              <i className="fas fa-shield-check"></i>
              ON TRACK
            </span>
            <i className="fas fa-check-circle"></i>
          </div>
        )}
      </div>
    </div>
  );
};
