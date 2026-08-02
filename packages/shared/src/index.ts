/**
 * @file packages/shared/src/index.ts
 * @description Shared domain types and enumerations for IITH Fees Payment System.
 * Used by both backend API and frontend application.
 */

// ── Enumerations ──────────────────────────────────────────────────────────────

export enum UserRole {
  STUDENT = 'student',
  STAFF = 'staff',
  ADMIN = 'admin',
  SUPER_ADMIN = 'super_admin',
  BURSARY = 'bursary',         // Bursary office can view/export reports
}

export enum ProgrammeLevel {
  ND = 'nd',
  HND = 'hnd',
  CVES = 'cves',
}

export enum ProgrammeName {
  // ND & HND programmes
  BUSINESS_ADMIN = 'Business Administration and Management',
  COMPUTER_SCIENCE = 'Computer Science',
  TOURISM_MANAGEMENT = 'Tourism Management Technology',
  PUBLIC_ADMINISTRATION = 'Public Administration',
  ACCOUNTANCY = 'Accountancy',
  HOSPITALITY_MANAGEMENT = 'Hospitality Management Technology',
  FASHION_DESIGN = 'Fashion Design and Clothing Technology',
  // CVES courses
  CATERING = 'Catering and Confectioneries',
  FASHION_DESIGN_CVES = 'Fashion Design and Clothing',
  MAKEUP = 'Makeup and Artistry',
  BEAD_MAKING = 'Bead Making',
  ANKARA_BAGS = 'Ankara Bags and Shoes Production',
  PHOTOGRAPHY = 'Digital Photography',
  ENTREPRENEURSHIP = 'Entrepreneurship Development',
  EVENT_PLANNING = 'Event Planning and Decoration',
  HAIR_DRESSING = 'Hair Dressing, Pedicure and Manicure',
  PLUMBING = 'Plumbing and Electrical Installation',
  WELDING = 'Welding and Fabrication',
  COMPUTER_APPRECIATION = 'Computer Appreciation',
  TIE_DYE = 'Tie & Dye Fabrics',
  TOUR_GUIDE = 'Tour Guide Operations',
  MODELLING = 'Modelling',
  FOOD_SAFETY = 'Food Safety and Sanitation',
}

export enum FeeCategory {
  TUITION = 'tuition',
  APPLICATION = 'application',
  ACCEPTANCE = 'acceptance',
  REGISTRATION = 'registration',
  EXAMINATION = 'examination',
  LIBRARY = 'library',
  LABORATORY = 'laboratory',
  SPORT = 'sport',
  STUDENT_UNION = 'student_union',
  MEDICAL = 'medical',
  DEVELOPMENT = 'development',
  IDENTITY_CARD = 'identity_card',
  SIWES = 'siwes',
  PROJECT = 'project',
  OTHER = 'other',
}

export enum PaymentStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  SUCCESS = 'success',
  FAILED = 'failed',
  REFUNDED = 'refunded',
  CANCELLED = 'cancelled',
}

export enum PaymentProvider {
  PAYSTACK = 'paystack',
  FLUTTERWAVE = 'flutterwave',
}

export enum Semester {
  FIRST = 'first',
  SECOND = 'second',
}

export enum StudentStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  GRADUATED = 'graduated',
  WITHDRAWN = 'withdrawn',
  DEFERRED = 'deferred',
}

// ── Domain Entities ───────────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  role: UserRole;
  isEmailVerified: boolean;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Student {
  id: string;
  userId: string;
  matricNumber: string;
  firstName: string;
  lastName: string;
  otherName?: string;
  phone: string;
  dateOfBirth: string;
  gender: 'male' | 'female' | 'other';
  stateOfOrigin: string;
  address: string;
  programmeId: string;
  level: ProgrammeLevel;
  currentSemester: Semester;
  currentSession: string;          // e.g. "2025/2026"
  yearOfStudy: number;             // 1 or 2
  status: StudentStatus;
  guardianName?: string;
  guardianPhone?: string;
  profileImageUrl?: string;
  programme?: Programme;
  createdAt: string;
  updatedAt: string;
}

export interface Programme {
  id: string;
  name: string;
  level: ProgrammeLevel;
  schoolId: string;
  durationYears: number;
  description?: string;
  isActive: boolean;
  school?: School;
  createdAt: string;
  updatedAt: string;
}

export interface School {
  id: string;
  name: string;
  code: string;
  description?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FeeStructure {
  id: string;
  programmeId: string;
  academicSession: string;         // e.g. "2025/2026"
  semester: Semester;
  yearOfStudy: number;
  category: FeeCategory;
  description: string;
  amountNgn: number;               // Amount in Naira (stored as integer kobo)
  isMandatory: boolean;
  isActive: boolean;
  programme?: Programme;
  createdAt: string;
  updatedAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  studentId: string;
  academicSession: string;
  semester: Semester;
  items: InvoiceItem[];
  subtotalNgn: number;
  totalNgn: number;
  paidAmountNgn: number;
  balanceNgn: number;
  status: 'unpaid' | 'partial' | 'paid';
  dueDate: string;
  student?: Student;
  payments?: Payment[];
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceItem {
  id: string;
  invoiceId: string;
  feeStructureId: string;
  description: string;
  category: FeeCategory;
  amountNgn: number;
  feeStructure?: FeeStructure;
}

export interface Payment {
  id: string;
  paymentReference: string;        // Our internal reference (IITH-YYYYMMDD-XXXXXX)
  providerReference: string;       // Payment gateway reference
  invoiceId: string;
  studentId: string;
  provider: PaymentProvider;
  amountNgn: number;
  status: PaymentStatus;
  currency: string;
  payerName: string;
  payerEmail: string;
  payerPhone?: string;
  metadata?: Record<string, unknown>;
  webhookPayload?: Record<string, unknown>;
  paidAt?: string;
  failureReason?: string;
  receipt?: PaymentReceipt;
  invoice?: Invoice;
  student?: Student;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentReceipt {
  id: string;
  receiptNumber: string;
  paymentId: string;
  studentId: string;
  issuedAt: string;
  receiptUrl?: string;
}

// ── API Response Shapes ───────────────────────────────────────────────────────

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  meta?: PaginationMeta;
  errors?: ValidationError[];
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ValidationError {
  field: string;
  message: string;
}

export interface PaginationQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthResponse {
  user: User;
  student?: Student;
  tokens: AuthTokens;
}

export interface JwtPayload {
  sub: string;          // User ID
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

// ── Payment Initiation ────────────────────────────────────────────────────────

export interface InitiatePaymentRequest {
  invoiceId: string;
  provider: PaymentProvider;
  callbackUrl?: string;
}

export interface PaymentInitResponse {
  paymentUrl: string;
  reference: string;
  provider: PaymentProvider;
  amountNgn: number;
}
