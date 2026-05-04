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
  faceDescriptor?: number[]; // For Face ID validation
  createdAt: string;
}

// Attendance types
export type AttendanceStatus = 'on_time' | 'late' | 'absent' | 'no_checkout' | 'izin' | 'sakit' | 'pending_izin' | 'pending_sakit';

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
  reason?: string;
  createdAt: string;
}

// Location types
export type LocationType = 'onsite' | 'remote';

export interface Location {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radius: number; // in meters
  mapUrl?: string;
  type: LocationType;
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
