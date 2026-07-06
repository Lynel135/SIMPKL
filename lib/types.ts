// User types
export type UserRole = 'student' | 'admin' | 'super_admin';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  nis?: string; // For students only
  class?: string; // For students only
  locationId?: string; // For students only
  supervisorId?: string; // For students only (points to admin/super_admin)
  faceDescriptor?: number[] | number[][]; // For Face ID validation (1D or 2D array)
  isFlexible?: boolean; // For students only (flexible working hours)
  customCheckInTime?: string | null; // e.g. "09:00"
  customCheckOutTime?: string | null; // e.g. "16:00"
  createdAt: string;
}

// Attendance types
export type AttendanceStatus = 'on_time' | 'late' | 'absent' | 'no_checkout' | 'izin' | 'sakit' | 'pending_izin' | 'pending_sakit' | 'libur';

export interface Attendance {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  checkInTime?: string; // HH:MM:SS
  checkOutTime?: string; // HH:MM:SS
  checkInPhoto?: string; // Base64
  checkOutPhoto?: string; // Base64
  checkInLat?: number;
  checkInLng?: number;
  checkOutLat?: number;
  checkOutLng?: number;
  status: AttendanceStatus;
  customStatusIn?: string | null;
  customStatusOut?: string | null;
  reason?: string;
  createdAt: string;
}

// Location types
export type LocationType = 'onsite' | 'remote';

export interface Location {
  id: string;
  name: string;
  latitude?: number | null;   // null untuk tipe remote
  longitude?: number | null;  // null untuk tipe remote
  radius?: number | null;     // null untuk tipe remote
  mapUrl?: string;
  type: LocationType;
  customCheckInTime?: string | null;
  customCheckOutTime?: string | null;
  createdAt: string;
}

// Auth state
export interface AuthState {
  user: User | null;
  isLoading: boolean;
  error: string | null;
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// Settings
export interface Setting {
  key: string;
  value: string;
  updatedAt?: string;
}
