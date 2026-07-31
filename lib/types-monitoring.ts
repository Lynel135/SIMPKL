export interface Department {
  id: string;
  name: string;
  createdAt: string;
}

export interface Teacher {
  id: string;
  userId: string;
  departmentId?: string;
  createdAt: string;
  fullName?: string;
  email?: string;
  departmentName?: string;
}

export interface Student {
  id: string;
  userId: string;
  departmentId?: string;
  createdAt: string;
  fullName?: string;
  email?: string;
  nis?: string;
  class?: string;
  departmentName?: string;
}

export interface TeacherStudent {
  id: string;
  teacherId: string;
  studentId: string;
  userId?: string;
  createdAt: string;
  studentName?: string;
  studentClass?: string;
  studentNis?: string;
  locationId?: string;
  locationName?: string;
}

export interface PKLAssignment {
  id: string;
  studentId: string;
  teacherId: string;
  companyName: string;
  startDate: string;
  endDate: string;
  status: 'Active' | 'Completed' | 'Suspended';
  createdAt: string;
  updatedAt: string;
  studentName?: string;
  teacherName?: string;
  nis?: string;
  class?: string;
}

export interface JournalTemplate {
  id: string;
  teacherId: string;
  locationId?: string;
  locationName?: string;
  title: string;
  description?: string;
  version: number;
  isActive: boolean;
  createdAt: string;
  fields?: JournalField[];
}

export type JournalFieldType = 'Text' | 'Textarea' | 'Number' | 'Date' | 'Radio' | 'Checkbox' | 'Select' | 'File Upload';

export interface JournalField {
  id: string;
  templateId: string;
  label: string;
  fieldType: JournalFieldType;
  required: boolean;
  position: number;
  timelineTitle: boolean;
  options?: string[];
}

export type JournalEntryStatus = 'present' | 'leave' | 'sick';

export interface JournalEntry {
  id: string;
  studentId: string;
  templateId: string;
  entryDate: string;
  status: JournalEntryStatus;
  notes?: string;
  attachmentUrl?: string;
  createdAt: string;
  answers?: JournalAnswer[];
  studentName?: string;
  timelineText?: string;
}

export interface JournalAnswer {
  id: string;
  entryId: string;
  fieldId: string;
  value?: string;
}

export type CalendarEventType = 'National Holiday' | 'School Holiday' | 'Exam Day' | 'School Event' | 'Other';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  type: CalendarEventType;
  description?: string | null;
  createdAt: string;
}

// Heatmap state types for visual rendering
export type HeatmapStatus = 'GREEN' | 'RED' | 'YELLOW' | 'BLUE' | 'GRAY' | 'DARK_GRAY';

export interface HeatmapDay {
  date: string;
  status: HeatmapStatus;
  entry?: JournalEntry;
  event?: CalendarEvent;
  isOptionalWeekend?: boolean;
}

export interface StudentProgressSummary {
  id: string;
  fullName: string;
  nis: string;
  class: string;
  companyName: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  completedDays: number;
  missingDays: number;
  leaveDays: number;
  sickDays: number;
  completionRate: number;
  lastJournalDate?: string;
  teacherName?: string;
  heatmap: HeatmapDay[];
}
