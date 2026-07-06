import { User, Location } from './types';

// Time windows (in HH:MM format)
export const CHECK_IN_START = '06:30';
export const CHECK_IN_END = '08:30';
export const CHECK_OUT_START = '16:00';
export const CHECK_OUT_END = '17:00';   // jam checkout tepat waktu
export const CHECK_OUT_LATE_END = '23:59'; // batas akhir checkout (terlambat checkout)

// Status colors
export const STATUS_COLORS = {
  on_time: 'bg-green-100 text-green-800 border-green-300',
  late: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  early: 'bg-blue-100 text-blue-800 border-blue-300',
  absent: 'bg-red-100 text-red-800 border-red-300',
  no_checkout: 'bg-orange-100 text-orange-800 border-orange-300',
  late_checkout: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  izin: 'bg-indigo-100 text-indigo-800 border-indigo-300',
  sakit: 'bg-purple-100 text-purple-800 border-purple-300',
  pending_izin: 'bg-gray-100 text-gray-800 border-gray-300',
  pending_sakit: 'bg-gray-100 text-gray-800 border-gray-300',
  libur: 'bg-slate-100 text-slate-800 border-slate-300',
};

export const CHECK_IN_STATUS_LABEL = {
  on_time: 'Tepat Waktu',
  late: 'Terlambat',
  absent: 'Alpa / Belum Masuk',
  izin: 'Izin',
  sakit: 'Sakit',
  pending_izin: 'Pending Izin',
  pending_sakit: 'Pending Sakit',
  libur: 'Libur',
};

export const CHECK_OUT_STATUS_LABEL = {
  on_time: 'Tepat Waktu',
  late: 'Terlambat Keluar',
  late_checkout: 'Terlambat Checkout',
  early: 'Pulang Awal',
  no_checkout: 'Belum Checkout',
  izin: 'Izin',
  sakit: 'Sakit',
  pending_izin: 'Pending Izin',
  pending_sakit: 'Pending Sakit',
  libur: 'Libur',
};

// Seed data
// export const SEED_LOCATIONS: Location[] = [
//   {
//     id: '1',
//     name: 'PT. Digital Nusantara',
//     latitude: -6.2088,
//     longitude: 106.8456,
//     radius: 500,
//     mapUrl: 'https://maps.google.com/?q=-6.2088,106.8456',
//     type: 'onsite',
//     createdAt: new Date().toISOString(),
//   },
//   {
//     id: '2',
//     name: 'PT. Tech Innovation',
//     latitude: -6.2090,
//     longitude: 106.8460,
//     radius: 500,
//     mapUrl: 'https://maps.google.com/?q=-6.2090,106.8460',
//     type: 'onsite',
//     createdAt: new Date().toISOString(),
//   },
// ];

// export const SEED_USERS: User[] = [
//   {
//     id: 'student-1',
//     email: 'ahmad.rizky@student.com',
//     fullName: 'Ahmad Rizky',
//     role: 'student',
//     nis: '2024001',
//     class: 'XII RPL 1',
//     locationId: '1',
//     createdAt: new Date().toISOString(),
//   },
//   {
//     id: 'student-2',
//     email: 'siti.nurhaliza@student.com',
//     fullName: 'Siti Nurhaliza',
//     role: 'student',
//     nis: '2024002',
//     class: 'XII RPL 1',
//     locationId: '1',
//     createdAt: new Date().toISOString(),
//   },
//   {
//     id: 'student-3',
//     email: 'budi.santoso@student.com',
//     fullName: 'Budi Santoso',
//     role: 'student',
//     nis: '2024003',
//     class: 'XII RPL 2',
//     locationId: '1',
//     createdAt: new Date().toISOString(),
//   },
//   {
//     id: 'student-4',
//     email: 'dewi.lestari@student.com',
//     fullName: 'Dewi Lestari',
//     role: 'student',
//     nis: '2024004',
//     class: 'XII RPL 2',
//     locationId: '1',
//     createdAt: new Date().toISOString(),
//   },
//   {
//     id: 'student-5',
//     email: 'eko.prasetyo@student.com',
//     fullName: 'Eko Prasetyo',
//     role: 'student',
//     nis: '2024005',
//     class: 'XII TKJ 1',
//     locationId: '2',
//     createdAt: new Date().toISOString(),
//   },
//   {
//     id: 'student-6',
//     email: 'fitri.handayani@student.com',
//     fullName: 'Fitri Handayani',
//     role: 'student',
//     nis: '2024006',
//     class: 'XII TKJ 1',
//     locationId: '2',
//     createdAt: new Date().toISOString(),
//   },
//   {
//     id: 'student-7',
//     email: 'gilang.ramadhan@student.com',
//     fullName: 'Gilang Ramadhan',
//     role: 'student',
//     nis: '2024007',
//     class: 'XII RPL 1',
//     locationId: '1',
//     createdAt: new Date().toISOString(),
//   },
//   {
//     id: 'student-8',
//     email: 'hana.permata@student.com',
//     fullName: 'Hana Permata',
//     role: 'student',
//     nis: '2024008',
//     class: 'XII TKJ 2',
//     locationId: '2',
//     createdAt: new Date().toISOString(),
//   },
//   {
//     id: 'admin-1',
//     email: 'admin@pkl.com',
//     fullName: 'Admin User',
//     role: 'admin',
//     createdAt: new Date().toISOString(),
//   },
//   {
//     id: 'super-admin-1',
//     email: 'superadmin@pkl.com',
//     fullName: 'Super Admin',
//     role: 'super_admin',
//     createdAt: new Date().toISOString(),
//   },
// ];

// Demo credentials (password: demo123)
export const DEMO_CREDENTIALS = {
  student: {
    email: 'ahmad.rizky@student.com',
    password: 'demo123',
  },
  admin: {
    email: 'admin@pkl.com',
    password: 'demo123',
  },
  superAdmin: {
    email: 'superadmin@pkl.com',
    password: 'demo123',
  },
};
