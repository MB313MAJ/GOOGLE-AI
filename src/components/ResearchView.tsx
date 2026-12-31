import {
  AlertCircle,
  ExternalLink,
  Loader2,
  Play,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ResearchRecord } from '../types/app';
import { MarkdownView } from './MarkdownView';

interface ResearchViewProps {
  records: ResearchRecord[];
  onSaveRecord: (record: ResearchRecord) => void;
  onDeleteRecord: (id: string) => void;
  onLogActivity: (title: string, subtitle: string) => void;
}

export function ResearchView({
  records,
  onSaveRecord,
  onDeleteRecord,
  onLogActivity,
}: ResearchViewProps) {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'fast' | 'deep'>('fast');
  const [collaborative, setCollaborative] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(records[0]?.id ?? null);
  const [refineText, setRefineText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeRecord = records.find((r) => r.id === activeId) ?? records[0] ?? null;

  // Background polling for active deep research jobs
  useEffect(() => {
    if (
      !activeRecord ||
      activeRecord.mode !== 'deep' ||
      !activeRecord.interactionId ||
      activeRecord.status !== 'in_progress'
    ) {
      return;
    }

    let cancelled = false;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/research/${encodeURIComponent(activeRecord.interactionId!)}`);
        const data = await res.json();
        if (cancelled) return;

        if (!res.ok) {
          onSaveRecord({
            ...activeRecord,
            status: 'failed',
            error: data.error || 'تعذر متابعة حالة البحث.',
          });
          return;
        }

        if (data.status === 'completed') {
          const nextStatus = activeRecord.collaborative ? 'awaiting_approval' : 'completed';
          onSaveRecord({
            ...activeRecord,
            status: nextStatus,
            report: data.report || activeRecord.report,
            citations: Array.isArray(data.citations) ? data.citations : activeRecord.citations,
            thoughts: Array.isArray(data.thoughts) ? data.thoughts : activeRecord.thoughts,
            images: Array.isArray(data.images) ? data.images : activeRecord.images,
          });
          if (nextStatus === 'completed') {
            onLogActivity(`اكتمل البحث العميق: ${activeRecord.query.slice(0, 30)}`, 'Deep Research');
          }
        } else if (data.status === 'failed') {
          onSaveRecord({
            ...activeRecord,
            status: 'failed',
            error: data.error || 'فشلت مهمة البحث العميق.',
          });
        } else {
          onSaveRecord({
            ...activeRecord,
            thoughts: Array.isArray(data.thoughts) ? data.thoughts : activeRecord.thoughts,
            report: data.report || activeRecord.report,
          });
        }
      } catch {
        // Keep polling on transient network issue
      }
    }, 5000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeRecord?.id, activeRecord?.interactionId, activeRecord?.status, activeRecord?.collaborative]);

  const handleStart = async () => {
    const trimmed = query.trim();
    if (!trimmed) {
      setError('يرجى كتابة موضوع البحث المطلوب.');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/research/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          mode,
          collaborative: mode === 'deep' ? collaborative : false,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'تعذر بدء عملية البحث.');
      }

      const id = `res-${Date.now()}`;
      if (data.mode === 'fast') {
        const rec: ResearchRecord = {
          id,
          query: trimmed,
          mode: 'fast',
          status: 'completed',
          report: data.report || '',
          citations: Array.isArray(data.citations) ? data.citations : [],
          thoughts: Array.isArray(data.thoughts) ? data.thoughts : [],
          images: [],
          createdAt: new Date().toISOString(),
        };
        onSaveRecord(rec);
        setActiveId(id);
        setQuery('');
        onLogActivity(`بحث سريع موثق: ${trimmed.slice(0, 32)}`, 'Gemini Helium · بحث جوجل');
      } else {
        const rec: ResearchRecord = {
          id,
          query: trimmed,
          mode: 'deep',
          interactionId: data.interactionId,
          status: 'in_progress',
          collaborative: Boolean(data.collaborative),
          report: '',
          citations: [],
          thoughts: [],
          images: [],
          createdAt: new Date().toISOString(),
        };
        onSaveRecord(rec);
        setActiveId(id);
        setQuery('');
        onLogActivity(`بدء بحث عميق: ${trimmed.slice(0, 32)}`, 'Deep Research');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء تشغيل البحث.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleContinuePlan = async (approvePlan: boolean) => {
    if (!activeRecord?.interactionId) return;
    if (!approvePlan && !refineText.trim()) {
      setError('يرجى كتابة التعديل الذي ترغب بإضافته إلى خطة البحث.');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/research/continue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          previousInteractionId: activeRecord.interactionId,
          input: approvePlan ? undefined : refineText.trim(),
          approvePlan,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'تعذر متابعة خطة البحث.');
      }

      // Update to the newly returned child interaction ID!
      onSaveRecord({
        ...activeRecord,
        interactionId: data.interactionId,
        status: 'in_progress',
        collaborative: !approvePlan,
        report: approvePlan ? '' : activeRecord.report,
      });
      setRefineText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء متابعة البحث.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      {/* Start research form */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              البحث العميق وإعداد التقارير الموثقة
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              اختر البحث السريع الموثق عبر بحث جوجل، أو وكيل Deep Research المستقل (يتطلب مفتاح API مدفوعاً)
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('fast')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'fast'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              بحث سريع (Helium)
            </button>
            <button
              type="button"
              onClick={() => setMode('deep')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'deep'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              بحث عميق (Agent)
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="research-query" className="sr-only">
            موضوع البحث
          </label>
          <input
            id="research-query"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleStart();
            }}
            placeholder="مثال: قارن بين تقنيات تخزين الطاقة الشمسية الحديثة وتكاليفها في 2026..."
            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-google-blue/40"
          />
          <button
            type="button"
            onClick={handleStart}
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-google-blue px-5 py-2.5 text-sm font-medium text-white hover:bg-google-blue-dark disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>بدء البحث</span>
          </button>
        </div>

        {mode === 'deep' && (
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={collaborative}
              onChange={(e) => setCollaborative(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>مراجعة خطة البحث والموافقة عليها قبل التنفيذ الكامل</span>
          </label>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Split view: History + Active Report */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <aside className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              سجل الأبحاث
            </span>
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {records.length}
            </span>
          </div>

          {records.length === 0 ? (
            <p className="p-5 text-center text-xs text-slate-500 dark:text-slate-400">
              لم تبدأ أي أبحاث بعد. أدخل موضوعك أعلاه لإنشاء أول تقرير موثق.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {records.map((rec) => {
                const selected = rec.id === activeRecord?.id;
                const statusLabel =
                  rec.status === 'completed'
                    ? 'مكتمل'
                    : rec.status === 'awaiting_approval'
                      ? 'بانتظار الموافقة'
                      : rec.status === 'failed'
                        ? 'فشل'
                        : 'قيد التنفيذ';

                return (
                  <div
                    key={rec.id}
                    className={`flex items-start justify-between gap-2 px-4 py-3 transition-colors ${
                      selected
                        ? 'bg-blue-50/70 dark:bg-blue-500/10'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveId(rec.id)}
                      className="flex-1 min-w-0 text-start cursor-pointer"
                    >
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {rec.query}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {rec.mode === 'deep' ? 'Deep Research' : 'Helium'} · {statusLabel}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={`حذف بحث ${rec.query}`}
                      onClick={() => onDeleteRecord(rec.id)}
                      className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 min-h-[300px]">
          {!activeRecord ? (
            <div className="h-64 flex flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400 gap-2">
              <Sparkles className="h-7 w-7 text-slate-400" />
              <p className="text-sm">ستظهر تقارير البحث والمصادر الموثقة هنا.</p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-3 space-y-1">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {activeRecord.query}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeRecord.mode === 'deep' ? 'Deep Research Agent' : 'Gemini Helium + بحث جوجل'}
                  {' · '}
                  {activeRecord.status === 'in_progress'
                    ? 'جارٍ جمع المعلومات والتحليل...'
                    : activeRecord.status === 'awaiting_approval'
                      ? 'خطة البحث جاهزة للمراجعة'
                      : activeRecord.status === 'failed'
                        ? 'تعذر إكمال المهمة'
                        : 'تقرير مكتمل'}
                </p>
              </div>

              {activeRecord.status === 'in_progress' && (
                <div className="flex items-center gap-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 px-4 py-3 text-sm text-slate-700 dark:text-slate-200">
                  <Loader2 className="h-4 w-4 animate-spin text-google-blue dark:text-blue-400 shrink-0" />
                  <span>يعمل الوكيل الآن على البحث والتحليل في الخلفية ويتم تحديث التقدم تلقائياً...</span>
                </div>
              )}

              {activeRecord.thoughts.length > 0 && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 p-4 space-y-2">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">ملخص خطوات التفكير</p>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {activeRecord.thoughts.map((t, idx) => (
                      <li key={idx}>{t}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeRecord.error && (
                <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300">
                  {activeRecord.error}
                </div>
              )}

              {activeRecord.report && <MarkdownView content={activeRecord.report} />}

              {activeRecord.images.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {activeRecord.images.map((img, i) => (
                    <img
                      key={i}
                      src={img.dataUrl}
                      alt={`مخطط توضيحي رقم ${i + 1}`}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 w-full object-contain"
                    />
                  ))}
                </div>
              )}

              {activeRecord.status === 'awaiting_approval' && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 space-y-3">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    مراجعة خطة البحث قبل التنفيذ الكامل
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={refineText}
                      onChange={(e) => setRefineText(e.target.value)}
                      placeholder="عدّل الخطة (اختياري): مثل ركّز أكثر على السوق العربي..."
                      className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleContinuePlan(false)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                    >
                      تحديث الخطة
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleContinuePlan(true)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-google-blue px-4 py-2 text-xs font-medium text-white hover:bg-google-blue-dark cursor-pointer whitespace-nowrap"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>اعتماد وتنفيذ</span>
                    </button>
                  </div>
                </div>
              )}

              {activeRecord.citations.length > 0 && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    المصادر والمراجع ({activeRecord.citations.length})
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {activeRecord.citations.map((cite) => (
                      <a
                        key={cite.url}
                        href={cite.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-google-blue dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 truncate"
                      >
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{cite.title || cite.url}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
