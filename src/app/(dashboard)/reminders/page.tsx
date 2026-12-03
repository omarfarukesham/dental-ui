'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { remindersApi } from '@/lib/api/endpoints';
import { useAuth } from '@/providers/auth-provider';
import { MessageTemplateItem, ModuleName } from '@/types';

const LOG_TONE: Record<'sent' | 'skipped' | 'failed', 'teal' | 'amber' | 'rose'> = {
  sent: 'teal',
  skipped: 'amber',
  failed: 'rose',
};

export default function RemindersPage() {
  const { hasModuleAccess } = useAuth();
  const canEdit = hasModuleAccess(ModuleName.REMINDERS, 'edit');
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'logs' | 'templates'>('logs');
  const [editing, setEditing] = useState<MessageTemplateItem | null>(null);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [isActive, setIsActive] = useState(true);

  const { data: logsData, isLoading: logsLoading } = useQuery({
    queryKey: ['reminders', 'logs'],
    queryFn: () => remindersApi.listLogs(1, 30),
  });

  const { data: templates = [], isLoading: tplsLoading } = useQuery({
    queryKey: ['reminders', 'templates'],
    queryFn: remindersApi.listTemplates,
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      remindersApi.updateTemplate(editing!._id, {
        subject: editing?.channel === 'email' ? subject : undefined,
        body,
        isActive,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reminders', 'templates'] });
      setEditing(null);
    },
  });

  const openEdit = (tpl: MessageTemplateItem) => {
    setEditing(tpl);
    setSubject(tpl.subject ?? '');
    setBody(tpl.body);
    setIsActive(tpl.isActive);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    updateMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Appointment Reminders
        </h1>
        <p className="text-sm text-slate-500">
          Email &amp; Twilio SMS delivery logs and editable message templates
        </p>
      </div>

      <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setTab('logs')}
          className={`border-b-2 px-4 py-2 text-sm font-medium ${
            tab === 'logs'
              ? 'border-teal-600 text-teal-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Delivery Logs
        </button>
        <button
          type="button"
          onClick={() => setTab('templates')}
          className={`border-b-2 px-4 py-2 text-sm font-medium ${
            tab === 'templates'
              ? 'border-teal-600 text-teal-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Message Templates
        </button>
      </div>

      {tab === 'logs' ? (
        <Card>
          {logsLoading ? (
            <p className="py-8 text-center text-sm text-slate-500">Loading reminder logs...</p>
          ) : !logsData?.items.length ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No reminders sent yet. Booked appointments automatically schedule 24h and 2h
              reminders.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 uppercase text-slate-500 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 pr-3">Sent At</th>
                    <th className="py-2.5 pr-3">Channel</th>
                    <th className="py-2.5 pr-3">Recipient</th>
                    <th className="py-2.5 pr-3">Template</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {logsData.items.map((log) => (
                    <tr key={log._id}>
                      <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">
                        {new Date(log.sentAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-3 uppercase font-semibold">{log.channel}</td>
                      <td className="py-2.5 pr-3">{log.recipient}</td>
                      <td className="py-2.5 pr-3 font-mono">{log.templateKey}</td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={LOG_TONE[log.status]}>{log.status}</Badge>
                      </td>
                      <td className="py-2.5 text-slate-500">
                        {log.errorMessage ?? log.providerMessageId ?? '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {tplsLoading ? (
            <p className="text-sm text-slate-500">Loading templates...</p>
          ) : (
            templates.map((tpl) => (
              <Card key={tpl._id} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {tpl.name}
                    </h3>
                    <div className="mt-1 flex gap-1.5">
                      <Badge tone="blue">{tpl.channel.toUpperCase()}</Badge>
                      <Badge tone={tpl.isActive ? 'teal' : 'rose'}>
                        {tpl.isActive ? 'Active' : 'Disabled'}
                      </Badge>
                    </div>
                  </div>
                  {canEdit && (
                    <Button size="sm" variant="outline" onClick={() => openEdit(tpl)}>
                      Edit
                    </Button>
                  )}
                </div>
                {tpl.subject && (
                  <p className="text-xs text-slate-500">
                    <strong>Subject:</strong> {tpl.subject}
                  </p>
                )}
                <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                  {tpl.body}
                </pre>
              </Card>
            ))
          )}
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        title={`Edit Template: ${editing?.name ?? ''}`}
        onClose={() => setEditing(null)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {editing?.channel === 'email' && (
            <Input
              id="tplSubject"
              label="Email Subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          )}
          <div className="space-y-1">
            <label className="block text-sm font-medium">Body</label>
            <textarea
              rows={6}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <p className="text-[11px] text-slate-400">
              Placeholders: {'{{patientName}}'}, {'{{date}}'}, {'{{time}}'}, {'{{chair}}'},{' '}
              {'{{dentist}}'}, {'{{clinicName}}'}, {'{{confirmUrl}}'}, {'{{cancelUrl}}'}
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="accent-teal-600"
            />
            Template active
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              Save Template
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
