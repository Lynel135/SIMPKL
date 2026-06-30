import { CHECK_IN_START, CHECK_IN_END, CHECK_OUT_START, CHECK_OUT_END, CHECK_OUT_LATE_END } from './constants';
import { AttendanceStatus } from './types';

/**
 * Convert time string HH:MM to minutes since midnight
 */
export function timeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * Get current time as HH:MM:SS string
 */
export function getCurrentTimeString(): string {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

/**
 * Get current date as YYYY-MM-DD string in Asia/Jakarta (WIB) timezone
 */
export function getCurrentDateString(): string {
  const d = new Date();
  const formatter = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return formatter.format(d);
}

/**
 * Validate if current time is within check-in window
 */
export function isWithinCheckInWindow(): boolean {
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = timeToMinutes(CHECK_IN_START);
  const endMinutes = timeToMinutes(CHECK_IN_END);
  return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
}

/**
 * Validate if current time is within ON-TIME check-out window (16:00 - 16:30)
 */
export function isWithinCheckOutWindow(): boolean {
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = timeToMinutes(CHECK_OUT_START);
  const endMinutes = timeToMinutes(CHECK_OUT_END);
  return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
}

/**
 * Validate if current time is within LATE check-out window (16:30 - 17:30)
 */
export function isWithinLateCheckOutWindow(): boolean {
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const onTimeEndMinutes = timeToMinutes(CHECK_OUT_END);
  const lateEndMinutes = timeToMinutes(CHECK_OUT_LATE_END);
  return currentMinutes > onTimeEndMinutes && currentMinutes <= lateEndMinutes;
}

/**
 * Returns true if check-out is still allowed (either on-time or late window)
 */
export function isCheckOutAllowed(): boolean {
  return isWithinCheckOutWindow() || isWithinLateCheckOutWindow();
}

/**
 * Calculate distance between two coordinates using Haversine formula
 * Returns distance in meters
 */
export function calculateDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // Earth's radius in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Check if location is within radius
 */
export function isWithinRadius(
  studentLat: number,
  studentLng: number,
  locationLat: number,
  locationLng: number,
  radiusMeters: number
): boolean {
  const distance = calculateDistance(studentLat, studentLng, locationLat, locationLng);
  return distance <= radiusMeters;
}

/**
 * Determine attendance status based on check-in time
 */
export function determineAttendanceStatus(
  checkInTime: string | undefined,
  checkOutTime: string | undefined,
  date: string,
  isFlexible: boolean = false
): AttendanceStatus {
  // No check-in = absent
  if (!checkInTime) {
    return 'absent';
  }

  // Jika siswa fleksibel, statusnya langsung on_time (atau no_checkout jika belum check-out)
  if (isFlexible) {
    if (!checkOutTime) {
      return 'no_checkout';
    }
    return 'on_time';
  }

  // No check-out = no_checkout
  if (!checkOutTime) {
    return 'no_checkout';
  }

  // Check if check-in is on time (before or at 08:00)
  const checkInMinutes = timeToMinutes(checkInTime);
  const checkInEndMinutes = timeToMinutes(CHECK_IN_END);

  // Check if check-out is late (after 16:30)
  const checkOutMinutes = timeToMinutes(checkOutTime);
  const checkOutOnTimeEnd = timeToMinutes(CHECK_OUT_END);

  if (checkOutMinutes > checkOutOnTimeEnd) {
    // Check-out terlambat — tidak peduli check-in tepat atau terlambat
    return 'late_checkout' as AttendanceStatus;
  }

  if (checkInMinutes <= checkInEndMinutes) {
    return 'on_time';
  }

  return 'late';
}

export type DetailedCheckInStatus = 'on_time' | 'late' | 'absent';
export type DetailedCheckOutStatus = 'on_time' | 'late' | 'early' | 'no_checkout';

export function getDetailedCheckInStatus(checkInTime: string | null | undefined): DetailedCheckInStatus {
  if (!checkInTime) return 'absent';
  const checkInMinutes = timeToMinutes(checkInTime);
  const checkInEndMinutes = timeToMinutes(CHECK_IN_END);
  
  if (checkInMinutes <= checkInEndMinutes) return 'on_time';
  return 'late';
}

export function getDetailedCheckOutStatus(checkOutTime: string | null | undefined): DetailedCheckOutStatus {
  if (!checkOutTime) return 'no_checkout';
  const checkOutMinutes = timeToMinutes(checkOutTime);
  const checkOutStartMinutes = timeToMinutes(CHECK_OUT_START);
  const checkOutEndMinutes = timeToMinutes('17:00'); // check-out ends at 17:00 in new rules
  
  if (checkOutMinutes < checkOutStartMinutes) return 'early';
  if (checkOutMinutes >= checkOutStartMinutes && checkOutMinutes <= checkOutEndMinutes) return 'on_time';
  return 'late';
}

/**
 * Format time for display (HH:MM from HH:MM:SS)
 */
export function formatTime(timeStr: string | undefined): string {
  if (!timeStr) return '---';
  return timeStr.slice(0, 5);
}

/**
 * Format date for display (DD/MM/YYYY from YYYY-MM-DD)
 */
export function formatDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-');
  return `${day}/${month}/${year}`;
}

/**
 * Format date for display (indonesian day, DD Month YYYY)
 */
export function formatDateIndonesian(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00');
  const options: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  };
  return date.toLocaleDateString('id-ID', options);
}

/**
 * Generate unique ID
 */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Get student count statistics
 */
export interface AttendanceStats {
  totalStudents: number;
  onTime: number;
  late: number;
  absent: number;
  noCheckout: number;
}

export function calculateAttendanceStats(
  attendance: Array<{ status: AttendanceStatus }>
): AttendanceStats {
  return {
    totalStudents: attendance.length,
    onTime: attendance.filter(a => a.status === 'on_time').length,
    late: attendance.filter(a => a.status === 'late').length,
    absent: attendance.filter(a => a.status === 'absent').length,
    noCheckout: attendance.filter(a => a.status === 'no_checkout').length,
  };
}

/**
 * Get current hour for greeting
 */
export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Selamat Pagi';
  if (hour < 15) return 'Selamat Siang';
  if (hour < 19) return 'Selamat Sore';
  return 'Selamat Malam';
}
