'use client';

import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { clinicApi } from '@/lib/api/endpoints';

export function AuditLogsTab() {
  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => clinicApi.getAuditLogs(1, 30),
  });

  if (isLoading) return <p className="text-sm text-slate-500">Loading audit logs...</p>;

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Audit Logs</h2>
        <p className="text-xs text-slate-500">Recent authentication, patient, and admin events</p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 uppercase text-slate-500 dark:border-slate-800">
            <tr>
              <th className="py-2.5 pr-3">Time</th>
              <th className="py-2.5 pr-3">Actor</th>
              <th className="py-2.5 pr-3">Action</th>
              <th className="py-2.5 pr-3">Resource</th>
              <th className="py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {data?.items.map((log) => (
              <tr key={log._id}>
                <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">
                  {new Date(log.createdAt).toLocaleString()}
                </td>
                <td className="py-2.5 pr-3">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {log.actorEmail ?? 'Anonymous'}
                  </span>
                  {log.actorRole && <span className="ml-1 text-slate-400">({log.actorRole})</span>}
                </td>
                <td className="py-2.5 pr-3 font-mono">{log.action}</td>
                <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{log.resource}</td>
                <td className="py-2.5">
                  <Badge tone={log.status === 'SUCCESS' ? 'teal' : 'rose'}>{log.status}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
