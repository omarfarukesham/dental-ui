'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Download,
  Eye,
  Printer,
  QrCode,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { ApiError } from '@/lib/api/client';
import { clinicApi, prescriptionsApi } from '@/lib/api/endpoints';
import { useAuth } from '@/providers/auth-provider';
import { Patient, PrescriptionMedication, PrescriptionRecord, Role } from '@/types';

const ENCOUNTER_TYPES = [
  'Consultation',
  'Emergency Visit',
  'Root Canal / Endodontic',
  'Extraction / Oral Surgery',
  'Follow-up',
  'Routine Checkup',
];

const ROUTE_OPTIONS = ['Oral', 'Topical', 'Mouthwash / Rinse', 'IM', 'IV'];
const FREQUENCY_OPTIONS = ['1-0-1', '1-1-1', '1-0-0', '0-0-1', 'SOS (As needed)', 'Twice daily'];
const DURATION_OPTIONS = ['3 Days', '5 Days', '7 Days', '10 Days', '14 Days', '1 Month'];

const DEFAULT_MEDICATION: PrescriptionMedication = {
  medicineName: '',
  strength: '500mg',
  dose: '1 Tablet',
  route: 'Oral',
  frequency: '1-0-1',
  duration: '5 Days',
  notes: 'After Food',
};

export function PatientPrescriptionTab({ patient }: { patient: Patient }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canWrite = user?.role === Role.DENTIST || user?.role === Role.ADMIN;

  const { data: settings } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: clinicApi.getSettings,
  });

  const { data: prescriptions = [], isLoading } = useQuery({
    queryKey: ['prescriptions', patient._id],
    queryFn: () => prescriptionsApi.listByPatient(patient._id),
  });

  // null = live draft preview; string = viewing saved prescription
  const [selectedRxId, setSelectedRxId] = useState<string | null>(null);

  // Writing pad state
  const [encounterType, setEncounterType] = useState('Consultation');
  const [symptoms, setSymptoms] = useState<string[]>(['Toothache', 'Sensitivity']);
  const [symptomInput, setSymptomInput] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [toothCodes, setToothCodes] = useState('');
  const [medications, setMedications] = useState<PrescriptionMedication[]>([
    { ...DEFAULT_MEDICATION, medicineName: 'Paracetamol' },
  ]);
  const [advice, setAdvice] = useState('');
  const [remark, setRemark] = useState('');
  const [importantInfo, setImportantInfo] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [justSavedId, setJustSavedId] = useState<string | null>(null);

  // PDF Preview Modal
  const [pdfPreview, setPdfPreview] = useState<{ rxNumber: string; url: string } | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);

  const selectedSavedRx: PrescriptionRecord | null = useMemo(() => {
    if (!prescriptions.length) return null;
    if (selectedRxId) {
      return prescriptions.find((p) => p._id === selectedRxId) ?? null;
    }
    return canWrite ? null : prescriptions[0];
  }, [prescriptions, selectedRxId, canWrite]);

  const createMutation = useMutation({
    mutationFn: () =>
      prescriptionsApi.create(patient._id, {
        encounterType,
        symptoms,
        diagnosis: diagnosis.trim() || undefined,
        toothCodes: toothCodes.trim() || undefined,
        medications: medications.filter((m) => m.medicineName.trim()),
        treatmentPlanAdvice: advice.trim(),
        doctorRemark: remark.trim(),
        importantInformation: importantInfo.trim() || undefined,
        followUpDate: followUpDate.trim() || undefined,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['prescriptions', patient._id] });
      setSelectedRxId(created._id);
      setJustSavedId(created._id);
      setFormError(null);
    },
    onError: (err) =>
      setFormError(err instanceof ApiError ? err.message : 'Unable to save prescription'),
  });

  const handleAddSymptom = () => {
    const val = symptomInput.trim();
    if (!val) return;
    if (!symptoms.includes(val)) {
      setSymptoms((prev) => [...prev, val]);
    }
    setSymptomInput('');
    setSelectedRxId(null);
  };

  const handleMedChange = (idx: number, field: keyof PrescriptionMedication, val: string) => {
    setMedications((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m)));
    setSelectedRxId(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const validMeds = medications.filter((m) => m.medicineName.trim());
    if (!symptoms.length) {
      setFormError('Please add at least one symptom.');
      return;
    }
    if (!validMeds.length) {
      setFormError('Please add at least one medicine.');
      return;
    }
    createMutation.mutate();
  };

  const openPdfModal = async (rx: PrescriptionRecord) => {
    setPdfLoading(true);
    try {
      const url = await prescriptionsApi.fetchPdfBlobUrl(rx._id);
      setPdfPreview({ rxNumber: rx.rxNumber, url });
    } catch {
      setFormError('Could not load prescription PDF');
    } finally {
      setPdfLoading(false);
    }
  };

  const downloadPdf = async (rx: PrescriptionRecord) => {
    try {
      const url = await prescriptionsApi.fetchPdfBlobUrl(rx._id);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${rx.rxNumber}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setFormError('Could not download prescription PDF');
    }
  };

  const clinicName = settings?.clinicName ?? 'Brightwell Dental';
  const clinicAddress = settings?.address ?? 'Dental Clinic';
  const clinicPhone = settings?.phone ?? '';
  const clinicEmail = settings?.email ?? '';

  // Preview source: either selected saved prescription or live draft from the left pad
  const previewData = selectedSavedRx
    ? {
        isSaved: true as const,
        rx: selectedSavedRx,
        rxNumber: selectedSavedRx.rxNumber,
        dateLabel: new Date(selectedSavedRx.signedAt).toLocaleDateString(),
        dentistName: selectedSavedRx.dentistName,
        encounterType: selectedSavedRx.encounterType,
        symptoms: selectedSavedRx.symptoms,
        diagnosis: selectedSavedRx.diagnosis,
        toothCodes: selectedSavedRx.toothCodes,
        medications: selectedSavedRx.medications,
        advice: selectedSavedRx.treatmentPlanAdvice,
        remark: selectedSavedRx.doctorRemark,
        importantInfo: selectedSavedRx.importantInformation,
        followUpDate: selectedSavedRx.followUpDate,
        qrToken: selectedSavedRx.qrToken,
      }
    : {
        isSaved: false as const,
        rx: null,
        rxNumber: 'DRAFT',
        dateLabel: new Date().toLocaleDateString(),
        dentistName: user?.fullName ?? 'Dentist',
        encounterType,
        symptoms,
        diagnosis,
        toothCodes,
        medications: medications.filter((m) => m.medicineName.trim()),
        advice,
        remark,
        importantInfo,
        followUpDate,
        qrToken: null,
      };

  return (
    <div className="space-y-5">
      {justSavedId && selectedSavedRx?._id === justSavedId && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              <strong>Prescription {selectedSavedRx.rxNumber} saved and signed.</strong> Added to{' '}
              {patient.fullName}&apos;s record.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setJustSavedId(null);
              setSelectedRxId(null);
            }}
            className="font-semibold text-[#0D7377] underline"
          >
            Write another
          </button>
        </div>
      )}

      {/* Side-by-Side Writing Pad (Left) + Preview & Earlier Prescriptions (Right) */}
      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        {/* LEFT: Writing Pad */}
        <div className="space-y-4">
          {!canWrite ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              {isLoading
                ? 'Loading prescriptions...'
                : 'Only Dentist or Admin can write prescriptions. Select a prescription on the right to preview or download its PDF.'}
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Prescription Pad</h2>
                  <p className="text-xs text-slate-500">
                    Write medicines and clinical advice for {patient.fullName}
                  </p>
                </div>
                {selectedSavedRx && (
                  <button
                    type="button"
                    onClick={() => setSelectedRxId(null)}
                    className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-[#0D7377] hover:bg-teal-100"
                  >
                    Switch to Live Draft Preview
                  </button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Encounter Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={encounterType}
                    onChange={(e) => {
                      setEncounterType(e.target.value);
                      setSelectedRxId(null);
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-[#0D7377] focus:outline-none"
                  >
                    {ENCOUNTER_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Diagnosis (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Irreversible pulpitis"
                    value={diagnosis}
                    onChange={(e) => {
                      setDiagnosis(e.target.value);
                      setSelectedRxId(null);
                    }}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-800 focus:border-[#0D7377] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Tooth # (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 36 (FDI)"
                    value={toothCodes}
                    onChange={(e) => {
                      setToothCodes(e.target.value);
                      setSelectedRxId(null);
                    }}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-800 focus:border-[#0D7377] focus:outline-none"
                  />
                </div>
              </div>

              {/* Symptoms */}
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Symptoms <span className="text-rose-500">*</span>
                </label>
                <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5">
                  {symptoms.map((sym) => (
                    <span
                      key={sym}
                      className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {sym}
                      <button
                        type="button"
                        onClick={() => {
                          setSymptoms((prev) => prev.filter((s) => s !== sym));
                          setSelectedRxId(null);
                        }}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={symptomInput}
                    onChange={(e) => setSymptomInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSymptom();
                      }
                    }}
                    placeholder="Type symptom & press Enter..."
                    className="min-w-[140px] flex-1 bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
                  />
                  {symptomInput.trim() && (
                    <button
                      type="button"
                      onClick={handleAddSymptom}
                      className="text-xs font-semibold text-[#0D7377]"
                    >
                      + Add
                    </button>
                  )}
                </div>
              </div>

              {/* Medication Record Table */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Medication Record <span className="text-rose-500">*</span>
                </label>
                <div className="overflow-x-auto rounded-xl border border-slate-200 p-2.5">
                  <div className="min-w-[660px] space-y-2">
                    <div className="grid grid-cols-[1.8fr_80px_80px_85px_90px_85px_1.3fr_30px] gap-1.5 px-1 text-[10px] font-medium text-slate-400">
                      <span>Medicine</span>
                      <span>Strength</span>
                      <span>Dose</span>
                      <span>Route</span>
                      <span>Frequency</span>
                      <span>Duration</span>
                      <span>Notes</span>
                      <span />
                    </div>

                    {medications.map((med, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-[1.8fr_80px_80px_85px_90px_85px_1.3fr_30px] items-center gap-1.5"
                      >
                        <div className="relative">
                          <Search className="pointer-events-none absolute right-2 top-2 h-3 w-3 text-slate-400" />
                          <input
                            type="text"
                            required
                            placeholder="Medicine name"
                            value={med.medicineName}
                            onChange={(e) => handleMedChange(idx, 'medicineName', e.target.value)}
                            className="w-full rounded-lg border border-slate-200 py-1.5 pl-2 pr-6 text-xs text-slate-800 focus:border-[#0D7377] focus:outline-none"
                          />
                        </div>
                        <input
                          type="text"
                          value={med.strength ?? ''}
                          onChange={(e) => handleMedChange(idx, 'strength', e.target.value)}
                          placeholder="500mg"
                          className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-800 focus:border-[#0D7377] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={med.dose ?? ''}
                          onChange={(e) => handleMedChange(idx, 'dose', e.target.value)}
                          placeholder="1 Tablet"
                          className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-800 focus:border-[#0D7377] focus:outline-none"
                        />
                        <select
                          value={med.route ?? 'Oral'}
                          onChange={(e) => handleMedChange(idx, 'route', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-1.5 py-1.5 text-xs text-slate-800 focus:border-[#0D7377] focus:outline-none"
                        >
                          {ROUTE_OPTIONS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                        <select
                          value={med.frequency ?? '1-0-1'}
                          onChange={(e) => handleMedChange(idx, 'frequency', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-1.5 py-1.5 text-xs text-slate-800 focus:border-[#0D7377] focus:outline-none"
                        >
                          {FREQUENCY_OPTIONS.map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                        <select
                          value={med.duration ?? '5 Days'}
                          onChange={(e) => handleMedChange(idx, 'duration', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-1.5 py-1.5 text-xs text-slate-800 focus:border-[#0D7377] focus:outline-none"
                        >
                          {DURATION_OPTIONS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={med.notes ?? ''}
                          onChange={(e) => handleMedChange(idx, 'notes', e.target.value)}
                          placeholder="After Food"
                          className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-800 focus:border-[#0D7377] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setMedications((prev) =>
                              prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev,
                            );
                            setSelectedRxId(null);
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() => {
                        setMedications((prev) => [...prev, { ...DEFAULT_MEDICATION }]);
                        setSelectedRxId(null);
                      }}
                      className="pt-1 text-xs font-semibold text-sky-600 hover:text-sky-700"
                    >
                      + Click to add medicine
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Treatment Plan / Advice: <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="Avoid chewing on the lower left side..."
                  value={advice}
                  onChange={(e) => {
                    setAdvice(e.target.value);
                    setSelectedRxId(null);
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-[#0D7377] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Doctor&apos;s Remark <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="Clinical remarks and follow-up instructions..."
                  value={remark}
                  onChange={(e) => {
                    setRemark(e.target.value);
                    setSelectedRxId(null);
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-[#0D7377] focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-[1fr_170px]">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Important Information
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Optional precautions..."
                    value={importantInfo}
                    onChange={(e) => {
                      setImportantInfo(e.target.value);
                      setSelectedRxId(null);
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-[#0D7377] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Follow-up Date
                  </label>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => {
                      setFollowUpDate(e.target.value);
                      setSelectedRxId(null);
                    }}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs text-slate-800 focus:border-[#0D7377] focus:outline-none"
                  />
                </div>
              </div>

              {formError && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{formError}</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <div>
                  <p className="text-[11px] text-slate-400">Signed by</p>
                  <p className="font-serif text-base italic text-[#0D7377]">{user?.fullName}</p>
                </div>
                <Button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="bg-[#0D7377] text-xs text-white hover:bg-[#0B6164]"
                >
                  {createMutation.isPending ? 'Saving...' : 'Save & Sign Prescription'}
                </Button>
              </div>
            </form>
          )}
        </div>

        {/* RIGHT: Live / Saved Prescription Preview + Earlier Prescriptions & PDF */}
        <div className="space-y-4">
          {/* Preview Action Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900">
                {previewData.isSaved ? previewData.rxNumber : 'Live Draft Preview'}
              </span>
              <Badge tone={previewData.isSaved ? 'teal' : 'amber'}>
                {previewData.isSaved ? 'Signed' : 'Draft'}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                onClick={() => window.print()}
                className="text-xs"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </Button>
              {previewData.rx && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pdfLoading}
                    onClick={() => openPdfModal(previewData.rx!)}
                    className="text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    PDF Preview
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => downloadPdf(previewData.rx!)}
                    className="bg-[#0D7377] text-xs text-white hover:bg-[#0B6164]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    PDF
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Digital Prescription Sheet */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-[#0B2D36]">{clinicName}</h3>
                <p className="text-[11px] text-slate-500">{clinicAddress}</p>
                {(clinicPhone || clinicEmail) && (
                  <p className="text-[11px] text-slate-500">
                    {[clinicPhone, clinicEmail].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
              <div className="text-right text-[11px]">
                <p className="font-semibold text-slate-900">Prescription</p>
                <p className="text-slate-500">No. {previewData.rxNumber}</p>
                <p className="text-slate-500">{previewData.dateLabel}</p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl bg-[#F4F8F9] p-3 text-[11px] sm:grid-cols-3">
              <div>
                <p className="text-slate-400">Patient</p>
                <p className="font-semibold text-slate-900">{patient.fullName}</p>
              </div>
              <div>
                <p className="text-slate-400">Encounter</p>
                <p className="font-semibold text-slate-900">{previewData.encounterType}</p>
              </div>
              <div>
                <p className="text-slate-400">Tooth</p>
                <p className="font-semibold text-slate-900">
                  {previewData.toothCodes || 'General'}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Allergies</p>
                <p className="font-semibold text-rose-600">
                  {patient.allergies.length ? patient.allergies.join(', ') : 'None'}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-slate-400">Diagnosis / Symptoms</p>
                <p className="font-semibold text-slate-900">
                  {previewData.diagnosis || previewData.symptoms.join(', ') || '—'}
                </p>
              </div>
            </div>

            <div className="mt-4">
              <p className="font-serif text-2xl font-bold text-[#0D7377]">℞</p>
              {!previewData.medications.length ? (
                <p className="py-3 text-xs text-slate-400">Add medicines on the left...</p>
              ) : (
                <div className="mt-2 divide-y divide-dashed divide-slate-200">
                  {previewData.medications.map((med, idx) => (
                    <div key={idx} className="py-2">
                      <p className="text-xs font-bold text-slate-900">
                        {idx + 1}. {med.medicineName} {med.strength ?? ''}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        {[med.dose, med.route, med.frequency, med.duration, med.notes]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-[11px]">
              <div>
                <p className="font-semibold uppercase text-slate-400">Advice</p>
                <p className="text-slate-700">{previewData.advice || '—'}</p>
              </div>
              <div>
                <p className="font-semibold uppercase text-slate-400">Doctor&apos;s Remark</p>
                <p className="text-slate-700">{previewData.remark || '—'}</p>
              </div>
              {previewData.importantInfo && (
                <div>
                  <p className="font-semibold uppercase text-slate-400">Important</p>
                  <p className="text-slate-700">{previewData.importantInfo}</p>
                </div>
              )}
              {previewData.followUpDate && (
                <div>
                  <p className="font-semibold uppercase text-slate-400">Follow-up</p>
                  <p className="font-medium text-slate-800">{previewData.followUpDate}</p>
                </div>
              )}
            </div>

            <div className="mt-5 flex items-end justify-between border-t border-slate-100 pt-3">
              <div>
                <p className="font-serif text-lg italic text-[#0D7377]">
                  {previewData.dentistName}
                </p>
                <p className="text-[11px] font-semibold text-slate-700">
                  {previewData.dentistName}
                </p>
              </div>
              <div className="flex flex-col items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                <QrCode className="h-9 w-9 text-[#0B2D36]" />
                <span className="mt-0.5 font-mono text-[8px] text-slate-500">
                  {previewData.qrToken ? `QR:${previewData.qrToken.slice(0, 8)}` : 'QR on save'}
                </span>
              </div>
            </div>
          </div>

          {/* Earlier Prescriptions + PDF Preview */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-500">
              Earlier prescriptions ({prescriptions.length})
            </h3>
            {!prescriptions.length ? (
              <p className="text-xs text-slate-400">No previous prescriptions saved yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {prescriptions.map((rx) => (
                  <div
                    key={rx._id}
                    className={`flex items-center justify-between gap-2 py-2 ${
                      selectedSavedRx?._id === rx._id
                        ? 'font-semibold text-[#0D7377]'
                        : 'text-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedRxId(rx._id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate">
                        {new Date(rx.signedAt).toLocaleDateString()} · {rx.rxNumber}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {rx.medications.map((m) => m.medicineName).join(', ')}
                      </p>
                    </button>
                    <button
                      type="button"
                      title="Preview PDF"
                      onClick={() => openPdfModal(rx)}
                      className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* PDF Preview Modal */}
      <Modal
        open={Boolean(pdfPreview)}
        title={`Prescription PDF · ${pdfPreview?.rxNumber ?? ''}`}
        onClose={() => {
          if (pdfPreview?.url) URL.revokeObjectURL(pdfPreview.url);
          setPdfPreview(null);
        }}
      >
        {pdfPreview && (
          <iframe
            src={pdfPreview.url}
            title={pdfPreview.rxNumber}
            className="h-[75vh] w-full rounded-lg border border-slate-200"
          />
        )}
      </Modal>
    </div>
  );
}
