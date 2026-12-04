'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Clock, Plus, Search, UserPlus, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api/client';
import { appointmentsApi, clinicApi, patientsApi } from '@/lib/api/endpoints';
import { useAuth } from '@/providers/auth-provider';
import { Patient, Role } from '@/types';

interface NewAppointmentModalProps {
  open: boolean;
  defaultDate: string;
  onClose: () => void;
  onBooked: () => void;
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function minutesToHHMM(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}

export function NewAppointmentModal({
  open,
  defaultDate,
  onClose,
  onBooked,
}: NewAppointmentModalProps) {
  const { user } = useAuth();
  const isDentist = user?.role === Role.DENTIST;
  const queryClient = useQueryClient();
  const todayStr = new Date().toISOString().slice(0, 10);

  // Main booking state
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [dentistId, setDentistId] = useState('');
  const [chairId, setChairId] = useState('');
  const [dateStr, setDateStr] = useState(defaultDate || todayStr);
  const [durationMin, setDurationMin] = useState(30);
  const [selectedSlotHHMM, setSelectedSlotHHMM] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [bookingError, setBookingError] = useState<string | null>(null);

  // Nested Register Patient modal state
  const [registerOpen, setRegisterOpen] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState<'' | 'child' | 'man' | 'women' | 'other'>('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [registerError, setRegisterError] = useState<string | null>(null);

  const { data: settings } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: clinicApi.getSettings,
    enabled: open,
  });

  const { data: dentists = [] } = useQuery({
    queryKey: ['dentists'],
    queryFn: clinicApi.getDentists,
    enabled: open,
  });

  const { data: chairs = [] } = useQuery({
    queryKey: ['chairs'],
    queryFn: () => clinicApi.getChairs(false),
    enabled: open,
  });

  const { data: patientsData } = useQuery({
    queryKey: ['patients', 'modal-search', patientSearch],
    queryFn: () => patientsApi.list({ search: patientSearch, page: 1, limit: 8 }),
    enabled: open,
  });

  const activeDentistId = isDentist
    ? (user?.id ?? user?._id ?? dentists[0]?._id ?? '')
    : dentistId || dentists[0]?._id || '';
  const activeChairId = chairId || chairs[0]?._id || '';

  const rangeStart = `${dateStr}T00:00:00.000Z`;
  const rangeEnd = `${addDays(dateStr, 1)}T00:00:00.000Z`;

  const { data: daySchedule } = useQuery({
    queryKey: ['appointments', 'slots', rangeStart, rangeEnd],
    queryFn: () => appointmentsApi.listRange({ start: rangeStart, end: rangeEnd }),
    enabled: open,
  });

  const timeSlots = useMemo(() => {
    const selectedDate = new Date(`${dateStr}T00:00:00.000Z`);
    const dayCfg = settings?.workingHours?.find((w) => w.dayOfWeek === selectedDate.getUTCDay());
    if (!dayCfg || !dayCfg.isOpen) return [];

    const openMin = parseMinutes(dayCfg.openTime);
    const closeMin = parseMinutes(dayCfg.closeTime);
    const appts = daySchedule?.appointments ?? [];
    const blocks = daySchedule?.blockedTimes ?? [];

    const slots: Array<{ hhmm: string; available: boolean }> = [];
    for (let m = openMin; m + durationMin <= closeMin; m += 30) {
      const slotStart = new Date(`${dateStr}T${minutesToHHMM(m)}:00.000Z`).getTime();
      const slotEnd = slotStart + durationMin * 60000;

      const hasApptConflict = appts.some((a) => {
        if (a.status === 'cancelled' || a.status === 'no-show') return false;
        const sameDentistOrChair =
          a.dentistId?._id === activeDentistId || a.chairId?._id === activeChairId;
        if (!sameDentistOrChair) return false;
        const aStart = new Date(a.startTime).getTime();
        const aEnd = new Date(a.endTime).getTime();
        return aStart < slotEnd && aEnd > slotStart;
      });

      const hasBlockConflict = blocks.some((b) => {
        const bStart = new Date(b.startTime).getTime();
        const bEnd = new Date(b.endTime).getTime();
        if (!(bStart < slotEnd && bEnd > slotStart)) return false;
        if (!b.chairId && !b.dentistId) return true;
        return b.chairId === activeChairId || b.dentistId === activeDentistId;
      });

      slots.push({
        hhmm: minutesToHHMM(m),
        available: !hasApptConflict && !hasBlockConflict,
      });
    }
    return slots;
  }, [dateStr, durationMin, settings, daySchedule, activeDentistId, activeChairId]);

  const createPatientMutation = useMutation({
    mutationFn: patientsApi.create,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      setSelectedPatient(created);
      setPatientSearch('');
      setRegisterOpen(false);
      setFirstName('');
      setLastName('');
      setPhone('');
      setEmail('');
      setGender('');
      setDateOfBirth('');
      setRegisterError(null);
    },
    onError: (err) =>
      setRegisterError(err instanceof ApiError ? err.message : 'Could not create patient'),
  });

  const bookMutation = useMutation({
    mutationFn: appointmentsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      setBookingError(null);
      setSelectedSlotHHMM(null);
      setReason('');
      onBooked();
      onClose();
    },
    onError: (err) =>
      setBookingError(err instanceof ApiError ? err.message : 'Booking failed'),
  });

  if (!open) return null;

  const openRegisterModal = () => {
    setRegisterError(null);
    const trimmed = patientSearch.trim();
    if (/^[+\d\s-]{5,}$/.test(trimmed)) {
      setPhone(trimmed);
    } else if (trimmed) {
      const parts = trimmed.split(/\s+/);
      setFirstName(parts[0] ?? '');
      setLastName(parts.slice(1).join(' '));
    }
    setRegisterOpen(true);
  };

  const handleRegisterSubmit = (e: FormEvent) => {
    e.preventDefault();
    setRegisterError(null);
    createPatientMutation.mutate({
      firstName,
      lastName: lastName.trim() || 'Patient',
      phone,
      email: email.trim() || undefined,
      gender: gender || undefined,
      dateOfBirth: dateOfBirth || undefined,
    });
  };

  const handleConfirmBook = () => {
    if (!selectedPatient || !selectedSlotHHMM || !activeDentistId || !activeChairId) return;
    setBookingError(null);
    const startIso = `${dateStr}T${selectedSlotHHMM}:00.000Z`;
    const endIso = new Date(new Date(startIso).getTime() + durationMin * 60000).toISOString();
    bookMutation.mutate({
      patientId: selectedPatient._id,
      chairId: activeChairId,
      dentistId: activeDentistId,
      startTime: startIso,
      endTime: endIso,
      reason: reason.trim() || undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="mb-5 flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              New Appointment
            </h2>
            <p className="text-xs text-slate-500">
              Select or register a patient, choose a doctor, and pick an available time slot
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Left Column: Patient & Doctor */}
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Patient *
                </label>
                <button
                  type="button"
                  onClick={openRegisterModal}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:underline"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Add New Patient
                </button>
              </div>

              {selectedPatient ? (
                <div className="flex items-center justify-between rounded-xl border border-teal-300 bg-teal-50/60 px-3.5 py-2.5 dark:border-teal-800 dark:bg-teal-950/40">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {selectedPatient.fullName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {selectedPatient.phone} · {selectedPatient.patientCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPatient(null)}
                    className="text-xs font-medium text-rose-600 hover:underline"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={patientSearch}
                      onChange={(e) => setPatientSearch(e.target.value)}
                      placeholder="Search patient by name or phone..."
                      className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>

                  <div className="max-h-40 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                    {patientsData?.items.map((p) => (
                      <button
                        key={p._id}
                        type="button"
                        onClick={() => setSelectedPatient(p)}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          {p.fullName}
                        </span>
                        <span className="text-slate-500">{p.phone}</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={openRegisterModal}
                      className="flex w-full items-center gap-2 bg-slate-50 px-3 py-2 text-left text-xs font-semibold text-teal-600 hover:bg-teal-50 dark:bg-slate-950 dark:hover:bg-teal-950/40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Register New Patient
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200">
                Select Doctor *
              </label>
              <select
                disabled={isDentist}
                value={activeDentistId}
                onChange={(e) => {
                  setDentistId(e.target.value);
                  setSelectedSlotHHMM(null);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-70 dark:border-slate-700 dark:bg-slate-950"
              >
                {dentists.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.fullName} {d.specialty ? `(${d.specialty})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200">
                Select Chair *
              </label>
              <select
                value={activeChairId}
                onChange={(e) => {
                  setChairId(e.target.value);
                  setSelectedSlotHHMM(null);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {chairs.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <Input
              id="queueBookReason"
              label="Reason / Visit Type (optional)"
              placeholder="Routine Checkup, Pain Exam..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          {/* Right Column: Doctor Time Schedule */}
          <div className="flex flex-col justify-between space-y-4 border-t border-slate-100 pt-4 md:border-t-0 md:border-l md:pl-6 md:pt-0 dark:border-slate-800">
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1.5 font-medium">
                  <Calendar className="h-3.5 w-3.5 text-teal-600" />
                  {dateStr} · {selectedSlotHHMM ? `${selectedSlotHHMM} UTC` : 'Pick a slot'}
                </span>
                <span className="flex items-center gap-1 font-medium">
                  <Clock className="h-3.5 w-3.5 text-teal-600" />
                  {durationMin} min
                </span>
              </div>

              {/* Date Quick Select */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase text-slate-500">
                  Select Date
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Today', value: todayStr },
                    { label: 'Tomorrow', value: addDays(todayStr, 1) },
                    { label: addDays(todayStr, 2).slice(5), value: addDays(todayStr, 2) },
                  ].map((d) => (
                    <Button
                      key={d.value}
                      size="sm"
                      variant={dateStr === d.value ? 'primary' : 'outline'}
                      onClick={() => {
                        setDateStr(d.value);
                        setSelectedSlotHHMM(null);
                      }}
                    >
                      {d.label}
                    </Button>
                  ))}
                  <input
                    type="date"
                    value={dateStr}
                    onChange={(e) => {
                      setDateStr(e.target.value);
                      setSelectedSlotHHMM(null);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              {/* Visit Duration */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase text-slate-500">
                  Visit Duration
                </label>
                <div className="flex gap-1.5">
                  {[15, 30, 45, 60].map((min) => (
                    <Button
                      key={min}
                      size="sm"
                      variant={durationMin === min ? 'primary' : 'outline'}
                      onClick={() => {
                        setDurationMin(min);
                        setSelectedSlotHHMM(null);
                      }}
                    >
                      {min} M
                    </Button>
                  ))}
                </div>
              </div>

              {/* Doctor Time Schedule Slots */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase text-slate-500">
                  Doctor Schedule Slots (UTC)
                </label>
                {timeSlots.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800">
                    Clinic is closed or no available slots on {dateStr}.
                  </p>
                ) : (
                  <div className="grid max-h-52 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                    {timeSlots.map((slot) => {
                      const active = selectedSlotHHMM === slot.hhmm;
                      return (
                        <button
                          key={slot.hhmm}
                          type="button"
                          disabled={!slot.available}
                          onClick={() => setSelectedSlotHHMM(slot.hhmm)}
                          className={`rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                            !slot.available
                              ? 'cursor-not-allowed border-slate-100 bg-slate-100 text-slate-400 line-through dark:border-slate-800 dark:bg-slate-950'
                              : active
                                ? 'border-teal-600 bg-teal-600 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-teal-500 hover:bg-teal-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                          }`}
                        >
                          {slot.hhmm}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {bookingError && <p className="text-xs text-rose-600">{bookingError}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button
                disabled={
                  !selectedPatient ||
                  !selectedSlotHHMM ||
                  !activeDentistId ||
                  !activeChairId ||
                  bookMutation.isPending
                }
                onClick={handleConfirmBook}
              >
                {bookMutation.isPending ? 'Booking...' : 'Confirm Book'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Nested Modal: Register New Patient */}
      {registerOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Register New Patient
                </h3>
                <p className="text-xs text-slate-500">Quick patient intake for booking</p>
              </div>
              <button
                type="button"
                onClick={() => setRegisterOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Input
                  id="newPtFirst"
                  label="First Name *"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
                <Input
                  id="newPtLast"
                  label="Last Name *"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </div>
              <Input
                id="newPtPhone"
                label="Phone Number *"
                required
                placeholder="+1-555-0199"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <Input
                id="newPtEmail"
                label="Email (optional)"
                type="email"
                placeholder="patient@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Gender (optional)
                  </label>
                  <select
                    value={gender}
                    onChange={(e) =>
                      setGender(e.target.value as '' | 'child' | 'man' | 'women' | 'other')
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">Select</option>
                    <option value="child">Child</option>
                    <option value="man">Man</option>
                    <option value="women">Women</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <Input
                  id="newPtDob"
                  label="Date of Birth (optional)"
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                />
              </div>

              {registerError && <p className="text-xs text-rose-600">{registerError}</p>}

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setRegisterOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createPatientMutation.isPending}>
                  {createPatientMutation.isPending ? 'Creating...' : 'Create Patient'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
