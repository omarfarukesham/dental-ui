'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { siteCmsApi } from '@/lib/api/endpoints';

export default function SiteCmsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['site-cms'],
    queryFn: siteCmsApi.get,
  });

  const [heroTitle, setHeroTitle] = useState('');
  const [heroSubtitle, setHeroSubtitle] = useState('');
  const [clinicStory, setClinicStory] = useState('');
  const [whatsappUrl, setWhatsappUrl] = useState('');
  const [showPricesOnPublicSite, setShowPricesOnPublicSite] = useState(true);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    setHeroTitle(data.heroTitle);
    setHeroSubtitle(data.heroSubtitle);
    setClinicStory(data.clinicStory);
    setWhatsappUrl(data.whatsappUrl ?? '');
    setShowPricesOnPublicSite(data.showPricesOnPublicSite);
  }, [data]);

  const mutation = useMutation({
    mutationFn: () =>
      siteCmsApi.update({
        heroTitle,
        heroSubtitle,
        clinicStory,
        whatsappUrl: whatsappUrl || undefined,
        showPricesOnPublicSite,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['site-cms'] });
      queryClient.invalidateQueries({ queryKey: ['public-site'] });
      setSavedMsg('Public website content updated.');
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    mutation.mutate();
  };

  if (isLoading) return <p className="text-sm text-slate-500">Loading site CMS...</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Public Website Content
        </h1>
        <p className="text-sm text-slate-500">
          Edit your public landing page headline, clinic story, WhatsApp link, and pricing display
        </p>
      </div>

      <Card>
        <form onSubmit={handleSubmit} className="max-w-2xl space-y-4">
          <Input
            id="heroTitle"
            label="Hero Headline"
            required
            value={heroTitle}
            onChange={(e) => setHeroTitle(e.target.value)}
          />
          <div className="space-y-1">
            <label className="block text-sm font-medium">Hero Subtitle</label>
            <textarea
              rows={2}
              required
              value={heroSubtitle}
              onChange={(e) => setHeroSubtitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-sm font-medium">Clinic Story</label>
            <textarea
              rows={3}
              required
              value={clinicStory}
              onChange={(e) => setClinicStory(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <Input
            id="whatsappUrl"
            label="WhatsApp Link (optional)"
            placeholder="https://wa.me/15550100"
            value={whatsappUrl}
            onChange={(e) => setWhatsappUrl(e.target.value)}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showPricesOnPublicSite}
              onChange={(e) => setShowPricesOnPublicSite(e.target.checked)}
              className="accent-teal-600"
            />
            Show starting prices on public Services page
          </label>
          {savedMsg && <p className="text-sm text-teal-600">{savedMsg}</p>}
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving...' : 'Save Website Content'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
