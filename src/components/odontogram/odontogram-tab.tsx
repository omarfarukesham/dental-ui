'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, Plus, RotateCcw } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { SvgTooth } from '@/components/odontogram/svg-tooth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Modal } from '@/components/ui/modal';
import { clinicApi, odontogramApi, proceduresApi, treatmentPlansApi } from '@/lib/api/endpoints';
import {
  ADULT_LOWER_TEETH,
  ADULT_UPPER_TEETH,
  CHILD_LOWER_TEETH,
  CHILD_UPPER_TEETH,
  CONDITION_PALETTE,
  ToothMeta,
} from '@/lib/constants/odontogram';
import { useAuth } from '@/providers/auth-provider';
import {
  DentitionType,
  ModuleName,
  Role,
  ToothCondition,
  ToothSurface,
} from '@/types';

export function OdontogramTab({ patientId }: { patientId: string }) {
  const { user, hasModuleAccess } = useAuth();
  const queryClient = useQueryClient();

  const canEdit =
    hasModuleAccess(ModuleName.ODONTOGRAM, 'edit') &&
    (user?.role === Role.ADMIN || user?.role === Role.DENTIST);

  const [dentition, setDentition] = useState<DentitionType>('adult');
  const [numbering, setNumbering] = useState<'FDI' | 'UNIVERSAL'>('FDI');
  const [selectedCondition, setSelectedCondition] = useState<ToothCondition>(ToothCondition.CAVITY);
  const [wholeToothMode, setWholeToothMode] = useState(false);
  const [selectedTooth, setSelectedTooth] = useState<string>('36');
  const [asOfDate, setAsOfDate] = useState<string>('');
  const [noteContent, setNoteContent] = useState('');
  const [noteTeeth, setNoteTeeth] = useState('');
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [selectedProcId, setSelectedProcId] = useState('');

  const { data: procedures = [] } = useQuery({
    queryKey: ['procedures'],
    queryFn: () => proceduresApi.list(false),
    enabled: canEdit,
  });

  const { data: existingPlans = [] } = useQuery({
    queryKey: ['treatment-plans', patientId],
    queryFn: () => treatmentPlansApi.listByPatient(patientId),
    enabled: canEdit,
  });

  const addToPlanMutation = useMutation({
    mutationFn: async () => {
      const procId = selectedProcId || procedures[0]?._id;
      if (!procId) return;
      const targetPlan = existingPlans[0];
      if (targetPlan) {
        return treatmentPlansApi.addItem(patientId, targetPlan._id, {
          procedureId: procId,
          toothCode: selectedTooth,
        });
      }
      return treatmentPlansApi.create(patientId, {
        title: 'Treatment Plan',
        items: [{ procedureId: procId, toothCode: selectedTooth }],
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['treatment-plans', patientId] });
      setPlanModalOpen(false);
    },
  });

  const { data: settings } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: clinicApi.getSettings,
  });

  useEffect(() => {
    if (settings?.toothNumberingSystem) {
      setNumbering(settings.toothNumberingSystem);
    }
  }, [settings?.toothNumberingSystem]);

  const asOfIso = asOfDate ? `${asOfDate}T23:59:59.999Z` : undefined;

  const { data, isLoading } = useQuery({
    queryKey: ['odontogram', patientId, asOfIso ?? 'live'],
    queryFn: () => odontogramApi.getChart(patientId, asOfIso),
  });

  const recordMutation = useMutation({
    mutationFn: (payload: Parameters<typeof odontogramApi.recordEvent>[1]) =>
      odontogramApi.recordEvent(patientId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['odontogram', patientId] });
    },
  });

  const noteMutation = useMutation({
    mutationFn: (payload: { content: string; toothCodes?: string[] }) =>
      odontogramApi.createVisitNote(patientId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['odontogram', patientId] });
      setNoteContent('');
      setNoteTeeth('');
    },
  });

  const upperTeeth = dentition === 'adult' ? ADULT_UPPER_TEETH : CHILD_UPPER_TEETH;
  const lowerTeeth = dentition === 'adult' ? ADULT_LOWER_TEETH : CHILD_LOWER_TEETH;

  const handleSelectCondition = (cond: ToothCondition, wholeRecommended?: boolean) => {
    setSelectedCondition(cond);
    setWholeToothMode(Boolean(wholeRecommended));
  };

  const handleSurfaceClick = (fdiCode: string, surface: ToothSurface) => {
    setSelectedTooth(fdiCode);
    if (!canEdit || asOfDate) return;

    recordMutation.mutate({
      toothCode: fdiCode,
      dentition,
      surface,
      condition: selectedCondition,
    });
  };

  const handleAddNote = (e: FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    const codes = noteTeeth
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    noteMutation.mutate({
      content: noteContent,
      toothCodes: codes.length ? codes : selectedTooth ? [selectedTooth] : [],
    });
  };

  const renderRow = (teeth: ToothMeta[]) => (
    <div className="flex flex-wrap justify-center gap-2 sm:gap-2.5">
      {teeth.map((t) => (
        <SvgTooth
          key={t.fdi}
          fdiCode={t.fdi}
          displayLabel={numbering === 'FDI' ? t.fdi : t.universal}
          state={data?.chart?.[t.fdi]}
          selected={selectedTooth === t.fdi}
          canEdit={canEdit && !asOfDate}
          wholeToothMode={wholeToothMode}
          onSelectSurface={handleSurfaceClick}
        />
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-800">
            <Button
              size="sm"
              variant={dentition === 'adult' ? 'primary' : 'ghost'}
              onClick={() => setDentition('adult')}
            >
              Adult (32)
            </Button>
            <Button
              size="sm"
              variant={dentition === 'child' ? 'primary' : 'ghost'}
              onClick={() => setDentition('child')}
            >
              Child (20)
            </Button>
          </div>

          <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-800">
            <Button
              size="sm"
              variant={numbering === 'FDI' ? 'secondary' : 'ghost'}
              onClick={() => setNumbering('FDI')}
            >
              FDI
            </Button>
            <Button
              size="sm"
              variant={numbering === 'UNIVERSAL' ? 'secondary' : 'ghost'}
              onClick={() => setNumbering('UNIVERSAL')}
            >
              Universal
            </Button>
          </div>
        </div>

        {/* History As-Of-Date */}
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-slate-400" />
          <span className="text-xs font-medium text-slate-500">As of date:</span>
          <input
            type="date"
            value={asOfDate}
            onChange={(e) => setAsOfDate(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          {asOfDate && (
            <Button size="sm" variant="outline" onClick={() => setAsOfDate('')}>
              <RotateCcw className="h-3.5 w-3.5" />
              Live
            </Button>
          )}
        </div>
      </Card>

      {asOfDate && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300">
          Viewing historical chart snapshot as of <strong>{asOfDate}</strong> (read-only). Click
          Live to resume charting.
        </div>
      )}

      {!canEdit && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          Read-only view. Only Dentist and Admin roles can record odontogram changes.
        </div>
      )}

      {/* Condition Palette & Legend */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Condition Palette
          </span>
          {canEdit && (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSelectedProcId(procedures[0]?._id ?? '');
                  setPlanModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Tooth #{selectedTooth} to Plan
              </Button>
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={wholeToothMode}
                  onChange={(e) => setWholeToothMode(e.target.checked)}
                  className="accent-teal-600"
                />
                Apply to whole tooth
              </label>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {CONDITION_PALETTE.map((item) => {
            const active = selectedCondition === item.condition;
            return (
              <button
                key={item.condition}
                type="button"
                onClick={() => handleSelectCondition(item.condition, item.wholeToothRecommended)}
                className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'border-teal-600 bg-teal-50 text-teal-800 dark:bg-teal-950/50 dark:text-teal-200'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                <span
                  className="h-3 w-3 rounded-full border border-slate-400"
                  style={{ backgroundColor: item.color }}
                />
                {item.label}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Tooth Chart */}
      <Card className="space-y-6 py-6">
        {isLoading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading tooth chart...</p>
        ) : (
          <>
            <div>
              <p className="mb-3 text-center text-xs font-medium uppercase text-slate-400">
                Upper Arch (Maxillary)
              </p>
              {renderRow(upperTeeth)}
            </div>
            <div className="border-t border-dashed border-slate-200 dark:border-slate-800" />
            <div>
              {renderRow(lowerTeeth)}
              <p className="mt-3 text-center text-xs font-medium uppercase text-slate-400">
                Lower Arch (Mandibular)
              </p>
            </div>
          </>
        )}
      </Card>

      {/* Visit Notes & Event History */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Visit Notes Linked to Teeth
          </h3>

          {canEdit && !asOfDate && (
            <form onSubmit={handleAddNote} className="space-y-3">
              <textarea
                rows={3}
                required
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Clinical findings, patient symptoms, or treatment notes..."
                className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={noteTeeth}
                  onChange={(e) => setNoteTeeth(e.target.value)}
                  placeholder={`Linked teeth (default: ${selectedTooth})`}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <Button type="submit" size="sm" disabled={noteMutation.isPending}>
                  Add Note
                </Button>
              </div>
            </form>
          )}

          <div className="max-h-64 space-y-2 overflow-y-auto">
            {!data?.visitNotes?.length ? (
              <p className="text-xs text-slate-400">No visit notes recorded yet.</p>
            ) : (
              data.visitNotes.map((n) => (
                <div
                  key={n._id}
                  className="rounded-lg border border-slate-100 p-3 text-xs dark:border-slate-800"
                >
                  <div className="mb-1 flex items-center justify-between text-slate-500">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {n.dentistName}
                    </span>
                    <span>{new Date(n.recordedAt).toLocaleString()}</span>
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-200">{n.content}</p>
                  {n.toothCodes.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {n.toothCodes.map((code) => (
                        <Badge key={code} tone="blue">
                          Tooth {code}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Chart Event Log
          </h3>
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {!data?.events?.length ? (
              <p className="text-xs text-slate-400">No chart events recorded yet.</p>
            ) : (
              data.events.map((ev) => (
                <div
                  key={ev._id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-xs dark:border-slate-800"
                >
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      Tooth {ev.toothCode}
                    </span>{' '}
                    <span className="text-slate-500">({ev.surface})</span> →{' '}
                    <Badge tone="teal">{ev.condition}</Badge>
                    <p className="mt-0.5 text-[11px] text-slate-400">by {ev.dentistName}</p>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {new Date(ev.recordedAt).toLocaleDateString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <Modal
        open={planModalOpen}
        title={`Add Tooth #${selectedTooth} to Treatment Plan`}
        onClose={() => setPlanModalOpen(false)}
      >
        <div className="space-y-4">
          <div className="space-y-1">
            <label className="block text-sm font-medium">Select Procedure</label>
            <select
              value={selectedProcId}
              onChange={(e) => setSelectedProcId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              {procedures.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.code} — {p.name} ({p.defaultPrice})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPlanModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={addToPlanMutation.isPending || !procedures.length}
              onClick={() => addToPlanMutation.mutate()}
            >
              {addToPlanMutation.isPending ? 'Adding...' : 'Add to Plan'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
