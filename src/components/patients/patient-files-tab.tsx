'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, FileText, Trash2, Upload } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Modal } from '@/components/ui/modal';
import { attachmentsApi } from '@/lib/api/endpoints';
import { useAuth } from '@/providers/auth-provider';
import { AttachmentCategory, AttachmentItem, ModuleName } from '@/types';

export function PatientFilesTab({ patientId }: { patientId: string }) {
  const { hasModuleAccess } = useAuth();
  const canEdit = hasModuleAccess(ModuleName.ATTACHMENTS, 'edit');
  const queryClient = useQueryClient();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState<AttachmentCategory>(AttachmentCategory.XRAY);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<{
    item: AttachmentItem;
    url: string;
  } | null>(null);

  const { data: files = [], isLoading } = useQuery({
    queryKey: ['attachments', patientId],
    queryFn: () => attachmentsApi.listByPatient(patientId),
  });

  const uploadMutation = useMutation({
    mutationFn: () => attachmentsApi.upload(patientId, file!, category, notes || undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attachments', patientId] });
      queryClient.invalidateQueries({ queryKey: ['timeline', patientId] });
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setNotes('');
      setError(null);
      setSuccessMsg('File saved successfully.');
    },
    onError: (err) => {
      setSuccessMsg(null);
      setError(err instanceof Error ? err.message : 'Upload failed');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (attachmentId: string) => attachmentsApi.delete(patientId, attachmentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attachments', patientId] });
      queryClient.invalidateQueries({ queryKey: ['timeline', patientId] });
    },
  });

  const handleUpload = (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setError(null);
    uploadMutation.mutate();
  };

  const handlePreview = async (item: AttachmentItem) => {
    try {
      const url = await attachmentsApi.fetchBlobUrl(patientId, item._id);
      setPreviewItem({ item, url });
    } catch {
      setError('Could not load file preview');
    }
  };

  const closePreview = () => {
    if (previewItem) {
      URL.revokeObjectURL(previewItem.url);
      setPreviewItem(null);
    }
  };

  return (
    <div className="space-y-6">
      {canEdit && (
        <Card>
          <form onSubmit={handleUpload} className="space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Upload X-ray, Photo, or PDF
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                required
                onChange={(e) => {
                  setSuccessMsg(null);
                  setFile(e.target.files?.[0] ?? null);
                }}
                className="text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-teal-700 hover:file:bg-teal-100 dark:text-slate-300"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AttachmentCategory)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value={AttachmentCategory.XRAY}>X-Ray</option>
                <option value={AttachmentCategory.PHOTO}>Clinical Photo</option>
                <option value={AttachmentCategory.PDF}>PDF Document</option>
                <option value={AttachmentCategory.OTHER}>Other</option>
              </select>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notes (optional)"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            {error && <p className="text-sm text-rose-600">{error}</p>}
            {successMsg && <p className="text-sm text-teal-600 dark:text-teal-400">{successMsg}</p>}
            <Button type="submit" size="sm" disabled={!file || uploadMutation.isPending}>
              <Upload className="h-4 w-4" />
              {uploadMutation.isPending ? 'Saving...' : 'Save File'}
            </Button>
          </form>
        </Card>
      )}

      <Card>
        <h3 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-100">
          Patient Files
        </h3>
        {isLoading ? (
          <p className="text-sm text-slate-500">Loading files...</p>
        ) : !files.length ? (
          <p className="py-6 text-center text-sm text-slate-500">No files uploaded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {files.map((f) => (
              <div key={f._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-teal-600" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {f.originalName}
                      </span>
                      <Badge tone="blue">{f.category}</Badge>
                    </div>
                    <p className="text-xs text-slate-500">
                      {(f.sizeBytes / 1024).toFixed(1)} KB · Uploaded by {f.uploadedByName} ·{' '}
                      {new Date(f.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => handlePreview(f)}>
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </Button>
                  {canEdit && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => deleteMutation.mutate(f._id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(previewItem)}
        title={previewItem?.item.originalName ?? 'File Preview'}
        onClose={closePreview}
      >
        {previewItem && (
          <div className="space-y-4">
            {previewItem.item.mimeType === 'application/pdf' ? (
              <iframe
                src={previewItem.url}
                title={previewItem.item.originalName}
                className="h-96 w-full rounded-lg border border-slate-200"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewItem.url}
                alt={previewItem.item.originalName}
                className="max-h-96 w-full rounded-lg object-contain"
              />
            )}
            <div className="flex justify-end">
              <Button variant="outline" onClick={closePreview}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
