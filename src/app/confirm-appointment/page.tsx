'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { ApiError } from '@/lib/api/client';
import { remindersApi } from '@/lib/api/endpoints';

function ConfirmAppointmentContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const action = searchParams.get('action') === 'cancel' ? 'cancel' : 'confirm';

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const [details, setDetails] = useState<{
    patientName?: string;
    dentistName?: string;
    chairName?: string;
    startTime?: string;
    apptStatus?: string;
  }>({});

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Missing confirmation token.');
      return;
    }

    remindersApi
      .respond(token, action)
      .then((res) => {
        setStatus('success');
        setDetails({
          patientName: res.patientName,
          dentistName: res.dentistName,
          chairName: res.chairName,
          startTime: res.startTime,
          apptStatus: res.status,
        });
        setMessage(
          action === 'confirm'
            ? 'Your appointment has been confirmed.'
            : 'Your appointment has been cancelled.',
        );
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err instanceof ApiError ? err.message : 'Unable to update appointment.');
      });
  }, [token, action]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <Card className="w-full max-w-md space-y-3 text-center">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Appointment Response
        </h1>
        {status === 'loading' ? (
          <p className="text-sm text-slate-500">Processing your request...</p>
        ) : status === 'error' ? (
          <p className="text-sm text-rose-600">{message}</p>
        ) : (
          <div className="space-y-2 text-sm">
            <p className="font-medium text-teal-600 dark:text-teal-400">{message}</p>
            {details.patientName && <p>Patient: {details.patientName}</p>}
            {details.dentistName && <p>Dentist: {details.dentistName}</p>}
            {details.startTime && (
              <p>Time: {new Date(details.startTime).toUTCString()}</p>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

export default function ConfirmAppointmentPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
          Loading...
        </div>
      }
    >
      <ConfirmAppointmentContent />
    </Suspense>
  );
}
