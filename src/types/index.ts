export enum Role {
  ADMIN = 'Admin',
  DENTIST = 'Dentist',
  RECEPTIONIST = 'Receptionist',
  USER = 'User',
}

export enum ModuleName {
  APPOINTMENTS = 'appointments',
  PATIENTS = 'patients',
  ODONTOGRAM = 'odontogram',
  TREATMENT_PLANS = 'treatment_plans',
  PROCEDURES = 'procedures',
  BILLING = 'billing',
  REMINDERS = 'reminders',
  ATTACHMENTS = 'attachments',
  SITE_CMS = 'site_cms',
  CLINIC_SETTINGS = 'clinic_settings',
  USERS = 'users',
  AUDIT_LOGS = 'audit_logs',
}

export interface ModuleAccess {
  view: boolean;
  edit: boolean;
}

export type ModulePermissionsMap = Record<string, ModuleAccess>;

export interface AuthUser {
  id: string;
  _id?: string;
  email: string;
  fullName: string;
  role: Role;
  isEmailVerified: boolean;
  isActive?: boolean;
  specialty?: string;
  bio?: string;
  calendarColor?: string;
  phone?: string;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
  permissions: ModulePermissionsMap;
}

export interface WorkingHour {
  dayOfWeek: number;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

export interface ClinicSettings {
  _id: string;
  clinicName: string;
  phone: string;
  email: string;
  address: string;
  timezone: string;
  currency: string;
  taxRate: number;
  toothNumberingSystem: 'FDI' | 'UNIVERSAL';
  workingHours: WorkingHour[];
}

export interface Chair {
  _id: string;
  name: string;
  code: string;
  room?: string;
  isActive: boolean;
  notes?: string;
}

export interface Patient {
  _id: string;
  patientCode: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string;
  email?: string;
  dateOfBirth?: string;
  gender?: 'child' | 'man' | 'women' | 'male' | 'female' | 'other';
  address?: string;
  emergencyContact?: {
    name?: string;
    phone?: string;
    relation?: string;
  };
  medicalAlerts: string[];
  allergies: string[];
  notes?: string;
  isActive: boolean;
  createdAt?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface RolePermissionRecord {
  _id: string;
  role: Role;
  modules: ModulePermissionsMap;
}

export interface AuditLogEntry {
  _id: string;
  actorEmail?: string;
  actorRole?: Role;
  action: string;
  resource: string;
  resourceId?: string;
  status: 'SUCCESS' | 'FAILURE';
  ipAddress?: string;
  createdAt: string;
}

export enum AppointmentStatus {
  BOOKED = 'booked',
  CONFIRMED = 'confirmed',
  CHECKED_IN = 'checked-in',
  COMPLETED = 'completed',
  NO_SHOW = 'no-show',
  CANCELLED = 'cancelled',
}

export interface DentistOption {
  _id: string;
  fullName: string;
  email: string;
  specialty?: string;
  calendarColor?: string;
}

export interface AppointmentItem {
  _id: string;
  patientId: {
    _id: string;
    fullName: string;
    phone: string;
    patientCode: string;
  };
  chairId: {
    _id: string;
    name: string;
    code: string;
  };
  dentistId: {
    _id: string;
    fullName: string;
    calendarColor?: string;
    specialty?: string;
  };
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  reason?: string;
  serviceName?: string;
  doctorFee?: number;
  invoiceId?: string;
  flowVisitId?: string;
  paymentStatus?: 'unpaid' | 'free' | 'partial' | 'paid';
  flowVisitClosedAt?: string;
  notes?: string;
}

export interface BlockedTimeItem {
  _id: string;
  chairId?: string;
  dentistId?: string;
  startTime: string;
  endTime: string;
  reason: string;
}

export enum ToothSurface {
  MESIAL = 'mesial',
  DISTAL = 'distal',
  OCCLUSAL = 'occlusal',
  BUCCAL = 'buccal',
  LINGUAL = 'lingual',
  WHOLE = 'whole',
}

export enum ToothCondition {
  HEALTHY = 'healthy',
  CAVITY = 'cavity',
  FILLING = 'filling',
  CROWN = 'crown',
  MISSING = 'missing',
  ROOT_CANAL = 'root_canal',
  IMPLANT = 'implant',
  FRACTURE = 'fracture',
  WATCH = 'watch',
}

export type DentitionType = 'adult' | 'child';

export interface DerivedSurfaceState {
  condition: ToothCondition;
  dentistName: string;
  recordedAt: string;
  note?: string;
}

export interface DerivedToothState {
  toothCode: string;
  whole?: DerivedSurfaceState;
  surfaces: Partial<Record<ToothSurface, DerivedSurfaceState>>;
}

export interface ToothRecordEvent {
  _id: string;
  toothCode: string;
  dentition: DentitionType;
  surface: ToothSurface;
  condition: ToothCondition;
  note?: string;
  dentistName: string;
  recordedAt: string;
}

export interface VisitNoteItem {
  _id: string;
  dentistName: string;
  toothCodes: string[];
  content: string;
  recordedAt: string;
}

export interface OdontogramResponse {
  patientId: string;
  asOf: string | null;
  chart: Record<string, DerivedToothState>;
  events: ToothRecordEvent[];
  visitNotes: VisitNoteItem[];
}

export interface ProcedureItem {
  _id: string;
  code: string;
  name: string;
  description?: string;
  category: string;
  defaultPrice: number;
  isPublic: boolean;
  isActive: boolean;
}

export enum TreatmentItemStatus {
  PROPOSED = 'proposed',
  APPROVED = 'approved',
  COMPLETED = 'completed',
}

export enum TreatmentPlanApprovalStatus {
  DRAFT = 'draft',
  APPROVED = 'approved',
  PARTIALLY_COMPLETED = 'partially_completed',
  COMPLETED = 'completed',
}

export interface TreatmentPlanItem {
  _id: string;
  procedureId: string;
  procedureCode: string;
  procedureName: string;
  toothCode?: string;
  surface?: ToothSurface;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  status: TreatmentItemStatus;
  completedAt?: string;
  invoiced: boolean;
  notes?: string;
}

export interface TreatmentPlan {
  _id: string;
  patientId: string;
  dentistId: string;
  dentistName: string;
  title: string;
  approvalStatus: TreatmentPlanApprovalStatus;
  totalEstimate: number;
  approvedEstimate: number;
  completedEstimate: number;
  items: TreatmentPlanItem[];
  notes?: string;
  createdAt: string;
}

export enum InvoiceStatus {
  UNPAID = 'unpaid',
  PARTIAL = 'partial',
  PAID = 'paid',
  VOID = 'void',
}

export enum PaymentMethod {
  CASH = 'cash',
  CARD = 'card',
  APPLE_PAY = 'apple_pay',
  GOOGLE_PAY = 'google_pay',
  TAP_TO_PAY = 'tap_to_pay',
  BANK_TRANSFER = 'bank_transfer',
}

export interface InvoiceItem {
  treatmentPlanItemId?: string;
  procedureCode: string;
  procedureName: string;
  toothCode?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface InvoiceRecord {
  _id: string;
  invoiceNumber: string;
  patientId:
    | string
    | {
        _id: string;
        fullName: string;
        patientCode: string;
        phone?: string;
      };
  currency: string;
  taxRate: number;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  status: InvoiceStatus;
  flowVisitId?: string;
  items: InvoiceItem[];
  issuedByName: string;
  issuedAt: string;
}

export interface PaymentRecord {
  _id: string;
  invoiceId: string;
  amount: number;
  method: PaymentMethod;
  paidAt: string;
  reference?: string;
  recordedByName: string;
}

export interface PatientBillingSummary {
  invoices: InvoiceRecord[];
  payments: PaymentRecord[];
  totalBilled: number;
  totalPaid: number;
  totalBalanceDue: number;
}

export interface RevenueReportSummary {
  invoiceCount: number;
  unpaidOrPartialCount: number;
  totalInvoiced: number;
  totalCollected: number;
  totalOutstanding: number;
}

export interface MessageTemplateItem {
  _id: string;
  key: string;
  name: string;
  channel: 'email' | 'sms';
  subject?: string;
  body: string;
  isActive: boolean;
}

export interface ReminderLogItem {
  _id: string;
  appointmentId: string;
  patientId: string | { _id: string; fullName: string; patientCode: string };
  channel: 'email' | 'sms';
  recipient: string;
  templateKey: string;
  status: 'sent' | 'skipped' | 'failed';
  providerMessageId?: string;
  errorMessage?: string;
  sentAt: string;
}

export enum AttachmentCategory {
  XRAY = 'xray',
  PHOTO = 'photo',
  PDF = 'pdf',
  OTHER = 'other',
}

export interface AttachmentItem {
  _id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  category: AttachmentCategory;
  notes?: string;
  uploadedByName: string;
  createdAt: string;
}

export interface PatientTimelineEvent {
  id: string;
  type: 'appointment' | 'visit_note' | 'chart_change' | 'treatment_plan' | 'invoice' | 'attachment';
  date: string;
  title: string;
  description: string;
}

export interface SiteCmsSettings {
  _id: string;
  heroTitle: string;
  heroSubtitle: string;
  clinicStory: string;
  whatsappUrl?: string;
  mapEmbedUrl?: string;
  showPricesOnPublicSite: boolean;
  testimonials: Array<{ authorName: string; rating: number; quote: string }>;
  faqs: Array<{ question: string; answer: string }>;
  gallery: Array<{ title: string; imageUrl: string; caption?: string }>;
}

export interface PublicSitePayload {
  clinic: {
    clinicName: string;
    phone: string;
    email: string;
    address: string;
    currency: string;
    workingHours: WorkingHour[];
  };
  site: SiteCmsSettings;
  dentists: Array<{
    _id: string;
    fullName: string;
    specialty?: string;
    bio?: string;
  }>;
  services: Array<{
    _id: string;
    code: string;
    name: string;
    description?: string;
    category: string;
    defaultPrice?: number;
  }>;
}

export interface PrescriptionMedication {
  medicineName: string;
  strength?: string;
  dose?: string;
  route?: string;
  frequency?: string;
  duration?: string;
  notes?: string;
}

export interface PrescriptionRecord {
  _id: string;
  rxNumber: string;
  patientId: string;
  flowVisitId?: string;
  dentistId: string;
  dentistName: string;
  encounterType: string;
  symptoms: string[];
  diagnosis?: string;
  toothCodes?: string;
  medications: PrescriptionMedication[];
  treatmentPlanAdvice: string;
  doctorRemark: string;
  importantInformation?: string;
  followUpDate?: string;
  qrToken: string;
  status: 'signed' | 'draft';
  signedAt: string;
  createdAt: string;
}

export interface BookingRequestItem {
  _id: string;
  name: string;
  phone: string;
  email: string;
  serviceOrReason: string;
  preferredDentistId?: { _id: string; fullName: string; specialty?: string };
  preferredDate: string;
  preferredTimeWindow: string;
  notes?: string;
  status: 'pending' | 'approved' | 'declined';
  linkedPatientId?: string;
  linkedAppointmentId?: string;
  createdAt: string;
}

export interface QuoteRequestItem {
  _id: string;
  name: string;
  phone: string;
  email: string;
  serviceOfInterest: string;
  description: string;
  status: 'new' | 'in_review' | 'quoted' | 'closed';
  files: Array<{ originalName: string; mimeType: string; sizeBytes: number }>;
  estimatedAmount?: number;
  quoteReplyNotes?: string;
  linkedPatientId?: string;
  linkedTreatmentPlanId?: string;
  createdAt: string;
}
