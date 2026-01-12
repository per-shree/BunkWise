
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';
import { Subject, FineConfig } from '../types';

interface AttendanceStatsProps {
  subjects: (Subject & { currentPossible?: number })[];
  fineConfig: FineConfig;
  totalPossibleSinceStart: number;
}

export const AttendanceStats: React.FC<AttendanceStatsProps> = ({ subjects, fineConfig, totalPossibleSinceStart }) => {
  const currentTotalAttended = subjects.reduce((acc, s) => acc + s.attended, 0);
  
  const currentOverallPercentage = totalPossibleSinceStart > 0 
    ? (currentTotalAttended / totalPossibleSinceStart) * 100 
    : 100;

  // Calculate fine as the SUM of individual subject penalties
  const totalAggregatedFine = subjects.reduce((acc, s) => {
    const possibleSoFar = s.currentPossible || 1;
    const pct = (s.attended / possibleSoFar) * 100;
    const deficit = Math.max(0, fineConfig.threshold - pct);
    const subjectFine = deficit * fineConfig.finePerPercentBelow;
    return acc + subjectFine;
  }, 0);

  const chartData = subjects.map(s => {
    const possibleSoFar = s.currentPossible || 1;
    const pct = parseFloat(((s.attended / possibleSoFar) * 100).toFixed(1));
    return { name: s.name, percentage: pct, threshold: fineConfig.threshold };
  });

  return (
    <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6 mb-8">
        <div>
          <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Overall Average Attendance</h2>
          <div className="flex items-baseline gap-2">
            <p className="text-4xl font-black text-slate-900">{currentOverallPercentage.toFixed(1)}%</p>
            <span className="text-xs font-bold text-slate-400">({currentTotalAttended}/{totalPossibleSinceStart})</span>
          </div>
        </div>
        <div className="text-left sm:text-right">
          <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Current Fine Estimate (Aggregated)</h2>
          <p className={`text-4xl font-black ${totalAggregatedFine > 0 ? 'text-red-500' : 'text-emerald-500'}`}>
            {fineConfig.currency}{totalAggregatedFine.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </p>
          <p className="text-[9px] font-bold text-slate-400 uppercase mt-1 tracking-tighter">
            {totalAggregatedFine > 0 ? `Sum of all subject-wise penalties` : 'No penalties incurred'}
          </p>
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 800, fill: '#94a3b8' }} />
            <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#94a3b8' }} />
            <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', padding: '12px' }} />
            <ReferenceLine y={fineConfig.threshold} stroke="#6366f1" strokeDasharray="5 5" />
            <Bar dataKey="percentage" radius={[8, 8, 0, 0]}>
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.percentage < fineConfig.threshold ? '#ef4444' : '#10b981'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      
      <div className="mt-4 pt-4 border-t border-slate-50 flex justify-between items-center">
        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Baseline: {fineConfig.startDate}</span>
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
          <span className="text-[9px] font-bold text-slate-500 uppercase tracking-tighter">Above Target</span>
          <div className="w-2 h-2 rounded-full bg-red-500 ml-2"></div>
          <span className="text-[9px] font-bold text-slate-500 uppercase tracking-tighter">Penalty Zone</span>
        </div>
      </div>
    </div>
  );
};
