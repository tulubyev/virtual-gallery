import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Users, GalleryVerticalEnd, Image, Gavel,
} from 'lucide-react';
import AiModelsTable from '../components/AiModelsTable';
import UsersPanel from '../components/admin/UsersPanel';
import { useOverview, fmt, ago } from '../lib/dashboardStats';

interface ArtworkRow { id: number; title: string; artist: string; style?: string | null; image_url?: string | null; status?: string | null }

const AdminPanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const { data, loading, error, reload } = useOverview();

  // ── Экспонаты ────────────────────────────────────────────────────────────
  const [artworks, setArtworks] = useState<ArtworkRow[] | null>(null);
  const [artworksTotal, setArtworksTotal] = useState(0);
  const [artworksError, setArtworksError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [style, setStyle] = useState('');
  const [filters, setFilters] = useState<{ styles: string[]; statuses: { status: string | null }[] }>({ styles: [], statuses: [] });
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    if (activeTab !== 'artworks') return;
    const controller = new AbortController();
    const params = new URLSearchParams({ limit: '24', offset: String(offset) });
    if (search.trim()) params.set('search', search.trim());
    if (status) params.set('status', status);
    if (style) params.set('style', style);
    setArtworks(null);
    setArtworksError(null);
    fetch(`/api/artworks?${params}`, { signal: controller.signal })
      .then(async r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(j => { setArtworks(j.artworks); setArtworksTotal(Number(j.total)); })
      .catch(e => { if (e.name !== 'AbortError') setArtworksError(e.message || 'Ошибка'); });
    return () => controller.abort();
  }, [activeTab, search, status, style, offset]);

  useEffect(() => {
    if (activeTab !== 'artworks') return;
    const controller = new AbortController();
    fetch('/api/artworks/filters', { signal: controller.signal })
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(j => setFilters({ styles: j.styles || [], statuses: j.statuses || [] }))
      .catch(e => { if (e.name !== 'AbortError') setArtworksError('Не удалось загрузить варианты фильтрации'); });
    return () => controller.abort();
  }, [activeTab]);

  const tabBtn = (id: string, label: string) => (
    <button
      className={`pb-3 px-1 ${activeTab === id ? 'border-b-2 border-primary text-primary font-medium' : 'text-muted-foreground'}`}
      onClick={() => setActiveTab(id)}
    >{label}</button>
  );

  return (
    <div className="container mx-auto py-8">
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <p className="text-muted-foreground">Управление платформой виртуальной галереи</p>
        </div>
        <Button variant="outline" size="sm" onClick={reload} disabled={loading}>{loading ? 'Обновление…' : 'Обновить'}</Button>
      </div>

      {error && <div className="mb-6 p-3 rounded-lg bg-red-50 text-red-700 text-sm">Не удалось загрузить статистику ({error}). Показаны прочерки.</div>}

      <div className="flex space-x-4 mb-6 border-b">
        {tabBtn('overview', 'Обзор')}
        {tabBtn('users', 'Пользователи')}
        {tabBtn('artworks', 'Экспонаты')}
        {tabBtn('ai-models', 'Модели ИИ')}

      </div>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Недавние события</CardTitle>
              <CardDescription>Новые произведения, пользователи и ставки</CardDescription>
            </CardHeader>
            <CardContent>
              {data?.recentActivity?.length ? (
                <div className="space-y-4">
                  {data.recentActivity.map((a, i) => (
                    <div key={i} className="flex items-start space-x-4">
                      <div className={`p-2 rounded-full ${a.type === 'artwork' ? 'bg-blue-100 text-blue-600' : a.type === 'user' ? 'bg-orange-100 text-orange-600' : 'bg-purple-100 text-purple-600'}`}>
                        {a.type === 'artwork' ? <GalleryVerticalEnd className="h-4 w-4" /> : a.type === 'user' ? <Users className="h-4 w-4" /> : <Gavel className="h-4 w-4" />}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm">{a.text}</p>
                        <p className="text-xs text-muted-foreground">{ago(a.at)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-muted-foreground">{loading ? 'Загрузка…' : 'Событий пока нет'}</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Топ экспонатов</CardTitle>
              <CardDescription>По лайкам и просмотрам за всё время</CardDescription>
            </CardHeader>
            <CardContent>
              {data?.topArtworks?.length ? (
                <div className="space-y-4">
                  {data.topArtworks.map(a => (
                    <div key={a.id} className="flex items-center space-x-4">
                      <div className="bg-muted rounded-lg p-2"><Image className="h-8 w-8 text-primary" /></div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{a.title}</p>
                        <p className="text-xs text-muted-foreground truncate">{a.artist}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium">{fmt(a.likes)} лайков</p>
                        <p className="text-xs text-muted-foreground">{fmt(a.views)} просмотров</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-muted-foreground">{loading ? 'Загрузка…' : 'Пока нет просмотров и лайков'}</p>}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'users' && <UsersPanel total={data?.users?.total ?? undefined} onChanged={reload} />}

      {activeTab === 'artworks' && (
        <Card>
          <CardHeader>
            <CardTitle>Экспонаты</CardTitle>
            <CardDescription>Найдено: {fmt(artworksTotal)}. Загрузка и редактирование — в панели куратора.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 mb-4 sm:grid-cols-3">
              <label className="text-sm">Поиск по названию или автору<input aria-label="Поиск экспонатов" value={search} onChange={e => { setSearch(e.target.value); setOffset(0); }} className="mt-1 w-full rounded-md border bg-background px-3 py-2" /></label>
              <label className="text-sm">Статус<select aria-label="Статус экспоната" value={status} onChange={e => { setStatus(e.target.value); setOffset(0); }} className="mt-1 w-full rounded-md border bg-background px-3 py-2"><option value="">Все статусы</option>{filters.statuses.filter(x => x.status).map(x => <option key={x.status!} value={x.status!}>{x.status}</option>)}</select></label>
              <label className="text-sm">Стиль<select aria-label="Стиль экспоната" value={style} onChange={e => { setStyle(e.target.value); setOffset(0); }} className="mt-1 w-full rounded-md border bg-background px-3 py-2"><option value="">Все стили</option>{filters.styles.map(x => <option key={x} value={x}>{x}</option>)}</select></label>
            </div>
            {artworksError && <p className="text-sm text-red-600 mb-3" role="alert">{artworksError}</p>}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(artworks ?? []).map(a => (
                <Card key={a.id} className="overflow-hidden">
                  <div className="bg-muted aspect-video flex items-center justify-center overflow-hidden">
                    {a.image_url
                      ? <img src={a.image_url.startsWith('/uploads/') ? `/media/t/512/u/${a.image_url.slice('/uploads/'.length)}` : a.image_url} alt={a.title} loading="lazy" className="w-full h-full object-cover" />
                      : <Image className="h-12 w-12 text-primary/20" />}
                  </div>
                  <CardHeader>
                    <CardTitle className="text-lg truncate">{a.title}</CardTitle>
                    <CardDescription className="truncate">{a.artist}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex gap-2 flex-wrap">
                      {a.style && <Badge variant="outline">{a.style}</Badge>}
                      {a.status && <Badge variant="secondary">{a.status}</Badge>}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            {artworks && artworks.length === 0 && <p className="text-sm text-muted-foreground">Экспонаты не найдены</p>}
            {!artworks && !artworksError && <p className="text-sm text-muted-foreground">Загрузка…</p>}
            {artworksTotal > 24 && <div className="mt-5 flex items-center justify-between gap-3"><Button type="button" variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 24))}>Назад</Button><span className="text-sm">{offset + 1}–{Math.min(offset + 24, artworksTotal)} из {artworksTotal}</span><Button type="button" variant="outline" disabled={offset + 24 >= artworksTotal} onClick={() => setOffset(offset + 24)}>Далее</Button></div>}
          </CardContent>
        </Card>
      )}

      {activeTab === 'ai-models' && <AiModelsTable />}


    </div>
  );
};

export default AdminPanel;
