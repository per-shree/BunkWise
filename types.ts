
export interface Subject {
  id: string;
  name: string;
  attended: number;
  bunked: number;
  total: number; 
  targetPercentage: number;
}

export interface TimetablePhase {
  id: string;
  name: string;
  effectiveFrom: string; // YYYY-MM-DD
}

export interface TimetableEntry {
  id: string;
  subjectId: string;
  dayOfWeek: string;
  startTime: string; // "HH:mm"
  endTime: string;   // "HH:mm"
  phaseId: string;   // Linking to a specific timetable version
}

export type AttendanceStatus = 'present' | 'absent' | 'cancelled' | 'none';

export interface DailyAttendance {
  [subjectId: string]: AttendanceStatus;
}

export interface AttendanceLogs {
  [date: string]: DailyAttendance; // Format: YYYY-MM-DD
}

export interface FineConfig {
  threshold: number; // e.g., 75%
  finePerPercentBelow: number; // e.g., $10 per 1% below threshold
  currency: string;
  startDate: string; // ISO string
}

export interface AIAdvice {
  summary: string;
  recommendations: {
    subjectId: string;
    action: 'bunk' | 'attend';
    reason: string;
  }[];
  projectedFine: number;
}
