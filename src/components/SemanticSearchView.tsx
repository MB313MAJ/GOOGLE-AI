import {
  AlertCircle,
  Loader2,
  Mic,
  Plus,
  Search,
  Trash2,
  Upload,
  Image as ImageIcon,
  FileText,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { LibraryEntry, MatchScoreItem } from '../types/app';
import { normalizeMediaMimeType } from '../utils/documentTypes';

interface SemanticSearchViewProps {
  library: LibraryEntry[];
  onAddEntry: (entry: LibraryEntry) => void;
  onDeleteEntry: (id: string) => void;
  onLogActivity: (title: string, subtitle: string) => void;
}

function fileToBase64(file: File): Promise<{ raw: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      resolve({
        raw: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
        dataUrl,
      });
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف المحدد.'));
    reader.readAsDataURL(file);
  });
}

export function SemanticSearchView({
  library,
  onAddEntry,
  onDeleteEntry,
  onLogActivity,
}: SemanticSearchViewProps) {
  const [queryMode, setQueryMode] = useState<'text' | 'image' | 'audio'>('text');
  const [queryText, setQueryText] = useState('');
  const [queryMedia, setQueryMedia] = useState<{
    name: string;
    mimeType: string;
    raw: string;
    dataUrl: string;
  } | null>(null);
  const [typeFilter, setTypeFilter] = useState<'all' | 'text' | 'image' | 'audio'>('all');
  const [matches, setMatches] = useState<MatchScoreItem[] | null>(null);
  const [dimensions, setDimensions] = useState<number | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add new item form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('معرفة عامة');
  const [newType, setNewType] = useState<'text' | 'image' | 'audio'>('text');
  const [newText, setNewText] = useState('');
  const [newMedia, setNewMedia] = useState<{
    mimeType: string;
    raw: string;
    dataUrl: string;
    name: string;
  } | null>(null);

  const queryFileRef = useRef<HTMLInputElement>(null);
  const newItemFileRef = useRef<HTMLInputElement>(null);

  const filteredLibrary = library.filter((item) => typeFilter === 'all' || item.type === typeFilter);

  const handlePickQueryFile = async (file: File | undefined) => {
    if (!file) return;
    const isImage = file.type.startsWith('image/');
    const isAudio = file.type.startsWith('audio/');
    if (queryMode === 'image' && !isImage) {
      setError('يرجى اختيار ملف صورة (PNG / JPEG / WebP).');
      return;
    }
    if (queryMode === 'audio' && !isAudio) {
      setError('يرجى اختيار ملف صوتي (MP3 / WAV / OGG).');
      return;
    }
    const { raw, dataUrl } = await fileToBase64(file);
    setQueryMedia({
      name: file.name,
      mimeType: normalizeMediaMimeType(file.type, isImage ? 'image/png' : 'audio/mpeg'),
      raw,
      dataUrl,
    });
    setError(null);
  };

  const handlePickNewItemFile = async (file: File | undefined) => {
    if (!file) return;
    const isImage = file.type.startsWith('image/');
    const isAudio = file.type.startsWith('audio/');
    if (newType === 'image' && !isImage) {
      setError('يرجى اختيار صورة صالحة لإضافتها إلى المكتبة.');
      return;
    }
    if (newType === 'audio' && !isAudio) {
      setError('يرجى اختيار مقطع صوتي صالح لإضافته إلى المكتبة.');
      return;
    }
    const { raw, dataUrl } = await fileToBase64(file);
    setNewMedia({
      name: file.name,
      mimeType: normalizeMediaMimeType(file.type, isImage ? 'image/png' : 'audio/mpeg'),
      raw,
      dataUrl,
    });
    if (!newTitle.trim()) {
      setNewTitle(file.name.replace(/\.[^.]+$/, ''));
    }
    setError(null);
  };

  const handleSearch = async () => {
    setError(null);

    if (filteredLibrary.length === 0) {
      setError('لا توجد عناصر في المكتبة ضمن هذا التصنيف. أضف عنصراً أولاً.');
      return;
    }

    let queryPayload: {
      type: 'text' | 'image' | 'audio';
      text?: string;
      data?: string;
      mimeType?: string;
    };

    if (queryMode === 'text') {
      if (!queryText.trim()) {
        setError('يرجى كتابة عبارة أو فكرة للبحث الدلالي.');
        return;
      }
      queryPayload = { type: 'text', text: queryText.trim() };
    } else {
      if (!queryMedia) {
        setError(queryMode === 'image' ? 'يرجى رفع صورة للبحث عن المشابه لها.' : 'يرجى رفع مقطع صوتي للمطابقة.');
        return;
      }
      queryPayload = {
        type: queryMode,
        data: queryMedia.raw,
        mimeType: queryMedia.mimeType,
      };
    }

    setIsSearching(true);
    try {
      const response = await fetch('/api/embeddings/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: queryPayload,
          items: filteredLibrary.map((entry) => ({
            id: entry.id,
            type: entry.type,
            title: entry.title,
            text: entry.text,
            data: entry.data,
            mimeType: entry.mimeType,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'تعذر تنفيذ البحث الدلالي.');
      }

      setMatches(Array.isArray(data.matches) ? data.matches : []);
      setDimensions(typeof data.dimensions === 'number' ? data.dimensions : null);
      onLogActivity(
        queryMode === 'text' ? `بحث دلالي: ${queryText.slice(0, 28)}` : `بحث بالوسائط (${queryMode})`,
        `gemini-embedding-2 · ${filteredLibrary.length} عناصر`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء حساب التشابه الدلالي.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSaveNewItem = () => {
    const title = newTitle.trim();
    if (!title) {
      setError('يرجى إدخال عنوان واضح للعنصر الجديد.');
      return;
    }
    if (newType === 'text' && !newText.trim()) {
      setError('يرجى كتابة المحتوى النصي للعنصر.');
      return;
    }
    if ((newType === 'image' || newType === 'audio') && !newMedia) {
      setError('يرجى اختيار ملف الوسائط المطلوب.');
      return;
    }

    const entry: LibraryEntry = {
      id: `lib-${Date.now()}`,
      type: newType,
      title,
      category: newCategory.trim() || 'عام',
      ...(newType === 'text'
        ? { text: newText.trim() }
        : {
            data: newMedia!.raw,
            mimeType: newMedia!.mimeType,
            previewUrl: newMedia!.dataUrl,
          }),
      createdAt: new Date().toISOString(),
    };

    onAddEntry(entry);
    setNewTitle('');
    setNewText('');
    setNewMedia(null);
    setShowAddForm(false);
    setError(null);
    setMatches(null);
  };

  const matchMap = new Map<string, MatchScoreItem>();
  for (const m of matches ?? []) {
    matchMap.set(m.id, m);
  }

  const orderedItems = matches
    ? [...filteredLibrary].sort((a, b) => (matchMap.get(b.id)?.score ?? -1) - (matchMap.get(a.id)?.score ?? -1))
    : filteredLibrary;

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      {/* Search box */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              البحث الدلالي والتطابق متعدد الوسائط
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              يعتمد على متجهات التضمين من gemini-embedding-2 وترتيب العناصر بالتشابه الجيبي (Cosine Similarity)
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(
              [
                { id: 'text', label: 'بحث نصي' },
                { id: 'image', label: 'بحث بصورة' },
                { id: 'audio', label: 'بحث بصوت' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setQueryMode(tab.id);
                  setQueryMedia(null);
                  setError(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  queryMode === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          {queryMode === 'text' ? (
            <>
              <label htmlFor="semantic-query" className="sr-only">
                عبارة البحث الدلالي
              </label>
              <input
                id="semantic-query"
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSearch();
                }}
                placeholder="مثال: حلول تقنية لتقليل استهلاك الطاقة في المباني الذكية..."
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-google-blue/40"
              />
            </>
          ) : (
            <div className="flex-1 flex items-center gap-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2">
              <input
                ref={queryFileRef}
                type="file"
                accept={queryMode === 'image' ? 'image/*' : 'audio/*'}
                className="hidden"
                onChange={(e) => handlePickQueryFile(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => queryFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{queryMode === 'image' ? 'رفع صورة' : 'رفع ملف صوتي'}</span>
              </button>
              <span className="text-xs text-slate-600 dark:text-slate-300 truncate">
                {queryMedia ? queryMedia.name : 'لم يتم اختيار ملف بعد'}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleSearch}
            disabled={isSearching}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-google-blue px-5 py-2.5 text-sm font-medium text-white hover:bg-google-blue-dark disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            <span>مطابقة وترتيب</span>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Library Controls */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              مكتبة المحتوى ({filteredLibrary.length})
            </h3>
            {dimensions && (
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                · {dimensions} بُعد
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'text', label: 'نصوص' },
                  { id: 'image', label: 'صور' },
                  { id: 'audio', label: 'صوتيات' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setTypeFilter(f.id);
                    setMatches(null);
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    typeFilter === f.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>إضافة عنصر</span>
            </button>
          </div>
        </div>

        {showAddForm && (
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="new-item-title" className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                  العنوان
                </label>
                <input
                  id="new-item-title"
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="عنوان العنصر"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="new-item-category" className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                  التصنيف
                </label>
                <input
                  id="new-item-category"
                  type="text"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="مثال: تقنية، تصميم"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="new-item-type" className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                  النوع
                </label>
                <select
                  id="new-item-type"
                  value={newType}
                  onChange={(e) => {
                    setNewType(e.target.value as 'text' | 'image' | 'audio');
                    setNewMedia(null);
                  }}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="text">نص</option>
                  <option value="image">صورة</option>
                  <option value="audio">مقطع صوتي</option>
                </select>
              </div>
            </div>

            {newType === 'text' ? (
              <div>
                <label htmlFor="new-item-text" className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                  المحتوى النصي
                </label>
                <textarea
                  id="new-item-text"
                  rows={2}
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  placeholder="اكتب الفقرة أو الملاحظة المراد فهرستها دلالياً..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <input
                  ref={newItemFileRef}
                  type="file"
                  accept={newType === 'image' ? 'image/*' : 'audio/*'}
                  className="hidden"
                  onChange={(e) => handlePickNewItemFile(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => newItemFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>اختيار {newType === 'image' ? 'صورة' : 'ملف صوتي'}</span>
                </button>
                <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {newMedia ? newMedia.name : 'لم يتم اختيار ملف'}
                </span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-lg px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSaveNewItem}
                className="rounded-lg bg-google-blue px-4 py-1.5 text-xs font-medium text-white hover:bg-google-blue-dark cursor-pointer"
              >
                حفظ في المكتبة
              </button>
            </div>
          </div>
        )}

        {orderedItems.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            لا توجد عناصر مطابقة لهذا التصنيف حالياً.
          </div>
        ) : (
          <>
            {/* Mobile clean stacked layout */}
            <div className="sm:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {orderedItems.map((entry) => {
                const match = matchMap.get(entry.id);
                const TypeIcon = entry.type === 'image' ? ImageIcon : entry.type === 'audio' ? Mic : FileText;
                const typeLabel = entry.type === 'image' ? 'صورة' : entry.type === 'audio' ? 'صوت' : 'نص';

                return (
                  <div key={`m-${entry.id}`} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        {entry.type === 'image' && entry.previewUrl ? (
                          <img
                            src={entry.previewUrl}
                            alt={entry.title}
                            className="h-10 w-10 rounded-md object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
                            <TypeIcon className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {entry.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {typeLabel} · {entry.category}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`حذف ${entry.title}`}
                        onClick={() => onDeleteEntry(entry.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {entry.text && (
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {entry.text}
                      </p>
                    )}
                    {entry.type === 'audio' && entry.previewUrl && (
                      <audio controls src={entry.previewUrl} className="w-full h-8" />
                    )}
                    {match && (
                      <div className="flex items-center gap-2.5 pt-1">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div
                            className="h-full bg-google-blue dark:bg-blue-400 rounded-full"
                            style={{ width: `${Math.max(4, Math.min(100, match.percentage))}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs tabular-nums font-medium text-slate-900 dark:text-slate-100">
                          {match.percentage.toFixed(1)}%
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop table layout */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-5 text-start font-medium">العنصر</th>
                    <th className="py-2.5 px-4 text-start font-medium">النوع · التصنيف</th>
                    <th className="py-2.5 px-4 text-start font-medium">نسبة التطابق</th>
                    <th className="py-2.5 px-4 text-end font-medium w-12">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {orderedItems.map((entry) => {
                    const match = matchMap.get(entry.id);
                    const TypeIcon = entry.type === 'image' ? ImageIcon : entry.type === 'audio' ? Mic : FileText;
                    const typeLabel = entry.type === 'image' ? 'صورة' : entry.type === 'audio' ? 'صوت' : 'نص';

                    return (
                      <tr
                        key={entry.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3.5 px-5">
                          <div className="flex items-start gap-3">
                            {entry.type === 'image' && entry.previewUrl ? (
                              <img
                                src={entry.previewUrl}
                                alt={entry.title}
                                className="h-10 w-10 rounded-md object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                              />
                            ) : (
                              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
                                <TypeIcon className="h-4 w-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-medium text-slate-900 dark:text-slate-100">{entry.title}</p>
                              {entry.text && (
                                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 max-w-xl">
                                  {entry.text}
                                </p>
                              )}
                              {entry.type === 'audio' && entry.previewUrl && (
                                <audio controls src={entry.previewUrl} className="mt-1.5 h-8 max-w-xs" />
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {typeLabel} · {entry.category}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {match ? (
                            <div className="flex items-center gap-2.5">
                              <div className="w-24 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                <div
                                  className="h-full bg-google-blue dark:bg-blue-400 rounded-full"
                                  style={{ width: `${Math.max(4, Math.min(100, match.percentage))}%` }}
                                />
                              </div>
                              <span className="font-mono text-xs tabular-nums font-medium text-slate-900 dark:text-slate-100">
                                {match.percentage.toFixed(1)}%
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-end">
                          <button
                            type="button"
                            aria-label={`حذف ${entry.title}`}
                            onClick={() => onDeleteEntry(entry.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
