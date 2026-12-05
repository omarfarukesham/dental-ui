import {
  AppointmentItem,
  AppointmentStatus,
  AttachmentCategory,
  AttachmentItem,
  AuditLogEntry,
  AuthSession,
  AuthUser,
  BlockedTimeItem,
  BookingRequestItem,
  Chair,
  ClinicSettings,
  DentistOption,
  DentitionType,
  InvoiceRecord,
  MessageTemplateItem,
  ModuleName,
  ModulePermissionsMap,
  OdontogramResponse,
  PaginatedResponse,
  Patient,
  PatientBillingSummary,
  PatientTimelineEvent,
  PaymentMethod,
  PaymentRecord,
  PrescriptionMedication,
  PrescriptionRecord,
  ProcedureItem,
  PublicSitePayload,
  QuoteRequestItem,
  ReminderLogItem,
  RevenueReportSummary,
  Role,
  RolePermissionRecord,
  SiteCmsSettings,
  ToothCondition,
  ToothRecordEvent,
  ToothSurface,
  TreatmentItemStatus,
  TreatmentPlan,
  VisitNoteItem,
} from '@/types';
import { apiRequest, getStoredTokens } from './client';

export const authApi = {
  login: (payload: { email: string; password: string }) =>
    apiRequest<AuthSession>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  demoLogin: (payload: { role: Role; password?: string }) =>
    apiRequest<AuthSession>('/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  register: (payload: { email: string; password: string; fullName: string }) =>
    apiRequest<{ message: string; email: string; devVerificationToken?: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  verifyEmail: (payload: { email: string; token: string }) =>
    apiRequest<{ message: string }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () => apiRequest<{ message: string }>('/auth/logout', { method: 'POST' }),

  me: () => apiRequest<{ user: AuthUser; permissions: ModulePermissionsMap }>('/auth/me'),
};

export const clinicApi = {
  getSettings: () => apiRequest<ClinicSettings>('/clinic-settings'),

  updateSettings: (payload: Partial<ClinicSettings>) =>
    apiRequest<ClinicSettings>('/clinic-settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getChairs: (includeInactive = false) =>
    apiRequest<Chair[]>(`/chairs?includeInactive=${includeInactive}`),

  createChair: (payload: { name: string; code: string; room?: string; notes?: string }) =>
    apiRequest<Chair>('/chairs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateChair: (id: string, payload: Partial<Chair>) =>
    apiRequest<Chair>(`/chairs/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getUsers: (page = 1, limit = 50) =>
    apiRequest<PaginatedResponse<AuthUser>>(`/users?page=${page}&limit=${limit}`),

  createUser: (payload: {
    email: string;
    password: string;
    fullName: string;
    role: Role;
    specialty?: string;
    phone?: string;
  }) =>
    apiRequest<AuthUser>('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateUser: (id: string, payload: Partial<AuthUser>) =>
    apiRequest<AuthUser>(`/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getRolePermissions: () => apiRequest<RolePermissionRecord[]>('/role-permissions'),

  updateRolePermissions: (
    role: Role,
    permissions: Array<{ module: ModuleName; view: boolean; edit: boolean }>,
  ) =>
    apiRequest<RolePermissionRecord>(`/role-permissions/${role}`, {
      method: 'PATCH',
      body: JSON.stringify({ permissions }),
    }),

  getAuditLogs: (page = 1, limit = 25) =>
    apiRequest<PaginatedResponse<AuditLogEntry>>(`/audit-logs?page=${page}&limit=${limit}`),

  getDentists: () => apiRequest<DentistOption[]>('/users/dentists'),
};

export const appointmentsApi = {
  listRange: (params: { start: string; end: string; chairId?: string; dentistId?: string }) => {
    const query = new URLSearchParams({ start: params.start, end: params.end });
    if (params.chairId) query.set('chairId', params.chairId);
    if (params.dentistId) query.set('dentistId', params.dentistId);
    return apiRequest<{ appointments: AppointmentItem[]; blockedTimes: BlockedTimeItem[] }>(
      `/appointments?${query.toString()}`,
    );
  },

  create: (payload: {
    patientId: string;
    chairId: string;
    dentistId: string;
    startTime: string;
    endTime: string;
    reason?: string;
    notes?: string;
  }) =>
    apiRequest<AppointmentItem>('/appointments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  update: (
    id: string,
    payload: {
      chairId?: string;
      dentistId?: string;
      startTime?: string;
      endTime?: string;
      reason?: string;
      notes?: string;
    },
  ) =>
    apiRequest<AppointmentItem>(`/appointments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  updateStatus: (
    id: string,
    status: AppointmentStatus,
    extra?: { serviceName?: string; doctorFee?: number },
  ) =>
    apiRequest<AppointmentItem>(`/appointments/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ...extra }),
    }),

  createBlockedTime: (payload: {
    chairId?: string;
    dentistId?: string;
    startTime: string;
    endTime: string;
    reason: string;
  }) =>
    apiRequest<BlockedTimeItem>('/appointments/blocked-times', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteBlockedTime: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/appointments/blocked-times/${id}`, {
      method: 'DELETE',
    }),
};

export const odontogramApi = {
  getChart: (patientId: string, asOf?: string) => {
    const query = asOf ? `?asOf=${encodeURIComponent(asOf)}` : '';
    return apiRequest<OdontogramResponse>(`/patients/${patientId}/odontogram${query}`);
  },

  recordEvent: (
    patientId: string,
    payload: {
      toothCode: string;
      dentition: DentitionType;
      surface: ToothSurface;
      condition: ToothCondition;
      note?: string;
    },
  ) =>
    apiRequest<ToothRecordEvent>(`/patients/${patientId}/odontogram/records`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createVisitNote: (
    patientId: string,
    payload: { content: string; toothCodes?: string[] },
  ) =>
    apiRequest<VisitNoteItem>(`/patients/${patientId}/odontogram/notes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const proceduresApi = {
  list: (includeInactive = false) =>
    apiRequest<ProcedureItem[]>(`/procedures?includeInactive=${includeInactive}`),

  create: (payload: {
    code: string;
    name: string;
    description?: string;
    category?: string;
    defaultPrice: number;
    isPublic?: boolean;
  }) =>
    apiRequest<ProcedureItem>('/procedures', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  update: (id: string, payload: Partial<ProcedureItem>) =>
    apiRequest<ProcedureItem>(`/procedures/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};

export const treatmentPlansApi = {
  listByPatient: (patientId: string) =>
    apiRequest<TreatmentPlan[]>(`/patients/${patientId}/treatment-plans`),

  create: (
    patientId: string,
    payload: {
      title: string;
      notes?: string;
      items?: Array<{
        procedureId: string;
        toothCode?: string;
        surface?: ToothSurface;
        quantity?: number;
        unitPrice?: number;
      }>;
    },
  ) =>
    apiRequest<TreatmentPlan>(`/patients/${patientId}/treatment-plans`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  addItem: (
    patientId: string,
    planId: string,
    payload: {
      procedureId: string;
      toothCode?: string;
      surface?: ToothSurface;
      quantity?: number;
      unitPrice?: number;
    },
  ) =>
    apiRequest<TreatmentPlan>(`/patients/${patientId}/treatment-plans/${planId}/items`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  approvePlan: (patientId: string, planId: string) =>
    apiRequest<TreatmentPlan>(`/patients/${patientId}/treatment-plans/${planId}/approve`, {
      method: 'PATCH',
    }),

  updateItemStatus: (
    patientId: string,
    planId: string,
    itemId: string,
    status: TreatmentItemStatus,
  ) =>
    apiRequest<TreatmentPlan>(
      `/patients/${patientId}/treatment-plans/${planId}/items/${itemId}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
    ),

  removeItem: (patientId: string, planId: string, itemId: string) =>
    apiRequest<TreatmentPlan>(`/patients/${patientId}/treatment-plans/${planId}/items/${itemId}`, {
      method: 'DELETE',
    }),
};

export const billingApi = {
  listInvoices: (page = 1, limit = 30) =>
    apiRequest<PaginatedResponse<InvoiceRecord>>(`/billing/invoices?page=${page}&limit=${limit}`),

  getRevenueReport: () => apiRequest<RevenueReportSummary>('/billing/reports/summary'),

  getPatientSummary: (patientId: string) =>
    apiRequest<PatientBillingSummary>(`/billing/patients/${patientId}`),

  generateFromPlan: (
    patientId: string,
    payload: { treatmentPlanId: string; itemIds?: string[]; notes?: string },
  ) =>
    apiRequest<InvoiceRecord>(`/billing/patients/${patientId}/from-plan`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createDirect: (
    patientId: string,
    payload: {
      items: Array<{
        procedureId: string;
        toothCode?: string;
        quantity?: number;
        unitPrice?: number;
      }>;
      notes?: string;
    },
  ) =>
    apiRequest<InvoiceRecord>(`/billing/patients/${patientId}/invoices`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  recordPayment: (
    invoiceId: string,
    payload: { amount: number; method: PaymentMethod; reference?: string; notes?: string },
  ) =>
    apiRequest<{ invoice: InvoiceRecord; payment: PaymentRecord }>(
      `/billing/invoices/${invoiceId}/payments`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  openPdf: async (invoiceId: string) => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
    const { accessToken } = getStoredTokens();
    const res = await fetch(`${baseUrl}/billing/invoices/${invoiceId}/pdf`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    });
    if (!res.ok) throw new Error('Unable to load invoice PDF');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
  },
};

export const paymentsApi = {
  checkout: (payload: {
    invoiceId: string;
    amount: number;
    method: PaymentMethod;
    reference?: string;
    notes?: string;
  }) =>
    apiRequest<{ invoice: InvoiceRecord; payment: PaymentRecord }>('/payments/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const remindersApi = {
  listLogs: (page = 1, limit = 30) =>
    apiRequest<PaginatedResponse<ReminderLogItem>>(`/reminders/logs?page=${page}&limit=${limit}`),

  listTemplates: () => apiRequest<MessageTemplateItem[]>('/reminders/templates'),

  updateTemplate: (
    id: string,
    payload: { subject?: string; body?: string; isActive?: boolean },
  ) =>
    apiRequest<MessageTemplateItem>(`/reminders/templates/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  sendNow: (appointmentId: string) =>
    apiRequest<{ sentCount: number }>(`/reminders/appointments/${appointmentId}/send-now`, {
      method: 'POST',
    }),

  respond: (token: string, action: 'confirm' | 'cancel') =>
    apiRequest<{
      status: string;
      startTime: string;
      patientName?: string;
      dentistName?: string;
      chairName?: string;
    }>('/reminders/respond', {
      method: 'POST',
      body: JSON.stringify({ token, action }),
    }),
};

export const patientsApi = {
  list: (params: { search?: string; page?: number; limit?: number } = {}) => {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    return apiRequest<PaginatedResponse<Patient>>(`/patients?${query.toString()}`);
  },

  getById: (id: string) => apiRequest<Patient>(`/patients/${id}`),

  create: (payload: {
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    dateOfBirth?: string;
    gender?: 'child' | 'man' | 'women' | 'male' | 'female' | 'other';
    address?: string;
    medicalAlerts?: string[];
    allergies?: string[];
    notes?: string;
  }) =>
    apiRequest<Patient>('/patients', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  update: (id: string, payload: Partial<Patient>) =>
    apiRequest<Patient>(`/patients/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getTimeline: (id: string) =>
    apiRequest<PatientTimelineEvent[]>(`/patients/${id}/timeline`),
};

export const prescriptionsApi = {
  listByPatient: (patientId: string) =>
    apiRequest<PrescriptionRecord[]>(`/patients/${patientId}/prescriptions`),

  create: (
    patientId: string,
    payload: {
      encounterType: string;
      symptoms: string[];
      diagnosis?: string;
      toothCodes?: string;
      medications: PrescriptionMedication[];
      treatmentPlanAdvice: string;
      doctorRemark: string;
      importantInformation?: string;
      followUpDate?: string;
    },
  ) =>
    apiRequest<PrescriptionRecord>(`/patients/${patientId}/prescriptions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  fetchPdfBlobUrl: async (id: string) => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
    const { accessToken } = getStoredTokens();
    const res = await fetch(`${baseUrl}/prescriptions/${id}/pdf`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    });
    if (!res.ok) throw new Error('Unable to load prescription PDF');
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },
};

export const attachmentsApi = {
  listByPatient: (patientId: string) =>
    apiRequest<AttachmentItem[]>(`/patients/${patientId}/attachments`),

  upload: async (
    patientId: string,
    file: File,
    category: AttachmentCategory,
    notes?: string,
  ): Promise<AttachmentItem> => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
    const { accessToken } = getStoredTokens();
    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', category);
    if (notes) formData.append('notes', notes);

    const res = await fetch(`${baseUrl}/patients/${patientId}/attachments`, {
      method: 'POST',
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message ?? 'Upload failed');
    }
    return res.json() as Promise<AttachmentItem>;
  },

  fetchBlobUrl: async (patientId: string, attachmentId: string): Promise<string> => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
    const { accessToken } = getStoredTokens();
    const res = await fetch(`${baseUrl}/patients/${patientId}/attachments/${attachmentId}/file`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    });
    if (!res.ok) throw new Error('Unable to load file');
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  delete: (patientId: string, attachmentId: string) =>
    apiRequest<{ deleted: boolean }>(`/patients/${patientId}/attachments/${attachmentId}`, {
      method: 'DELETE',
    }),
};

export const publicPortalApi = {
  getSiteData: () => apiRequest<PublicSitePayload>('/public/site'),

  submitBooking: (payload: {
    name: string;
    phone: string;
    email: string;
    serviceOrReason: string;
    preferredDentistId?: string;
    preferredDate: string;
    preferredTimeWindow: string;
    notes?: string;
    consentAccepted: boolean;
    website?: string;
  }) =>
    apiRequest<{ id: string; status: string; message: string }>('/public/booking-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitQuote: async (formData: FormData) => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
    const res = await fetch(`${baseUrl}/public/quote-requests`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const msg = Array.isArray(err.message) ? err.message.join(', ') : err.message;
      throw new Error(msg ?? 'Failed to submit quote request');
    }
    return res.json() as Promise<{ id: string; status: string; message: string }>;
  },
};

export const inboxApi = {
  listBookings: () => apiRequest<BookingRequestItem[]>('/inbox/booking-requests'),

  approveBooking: (
    id: string,
    payload: {
      chairId: string;
      dentistId: string;
      startTime: string;
      endTime: string;
      staffNotes?: string;
    },
  ) =>
    apiRequest<{ request: BookingRequestItem }>(`/inbox/booking-requests/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  declineBooking: (id: string, staffNotes?: string) =>
    apiRequest<BookingRequestItem>(`/inbox/booking-requests/${id}/decline`, {
      method: 'PATCH',
      body: JSON.stringify({ staffNotes }),
    }),

  listQuotes: () => apiRequest<QuoteRequestItem[]>('/inbox/quote-requests'),

  updateQuote: (
    id: string,
    payload: {
      status: QuoteRequestItem['status'];
      estimatedAmount?: number;
      quoteReplyNotes?: string;
    },
  ) =>
    apiRequest<QuoteRequestItem>(`/inbox/quote-requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  convertQuote: (id: string, payload: { planTitle?: string; procedureIds?: string[] }) =>
    apiRequest<{ patientId: string; quote: QuoteRequestItem }>(`/inbox/quote-requests/${id}/convert`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const siteCmsApi = {
  get: () => apiRequest<SiteCmsSettings>('/site-cms'),
  update: (payload: Partial<SiteCmsSettings>) =>
    apiRequest<SiteCmsSettings>('/site-cms', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
