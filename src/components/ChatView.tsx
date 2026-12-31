import {
  Globe,
  Loader2,
  Plus,
  Send,
  Trash2,
  ExternalLink,
  AlertCircle,
  MessageSquare,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ChatMessage, ChatThread } from '../types/app';
import { MarkdownView } from './MarkdownView';

interface ChatViewProps {
  threads: ChatThread[];
  activeThreadId: string | null;
  onSelectThread: (id: string) => void;
  onCreateThread: () => string;
  onUpdateThread: (id: string, messages: ChatMessage[], title?: string) => void;
  onDeleteThread: (id: string) => void;
  onLogActivity: (title: string, subtitle: string) => void;
}

const QUICK_PROMPTS = [
  'لخص أهم الفروقات بين الحوسبة السحابية والحوسبة الطرفية في جدول مبسط',
  'اكتب خطة أسبوعية عملية لتعلم أساسيات تحليل البيانات بـ Python',
  'اشرح كيف تعمل محركات البحث الدلالية مقارنة بالبحث بالكلمات المفتاحية',
];

export function ChatView({
  threads,
  activeThreadId,
  onSelectThread,
  onCreateThread,
  onUpdateThread,
  onDeleteThread,
  onLogActivity,
}: ChatViewProps) {
  const [input, setInput] = useState('');
  const [useSearch, setUseSearch] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const activeThread = threads.find((t) => t.id === activeThreadId) ?? null;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length, isLoading]);

  const handleSend = async (promptOverride?: string) => {
    const text = (promptOverride ?? input).trim();
    if (!text) {
      setError('يرجى كتابة سؤال أو رسالة قبل الإرسال.');
      return;
    }
    if (isLoading) return;

    setError(null);
    setInput('');

    let targetId = activeThreadId;
    let existingMessages: ChatMessage[] = [];

    if (!targetId || !threads.some((t) => t.id === targetId)) {
      targetId = onCreateThread();
    } else {
      existingMessages = activeThread?.messages ?? [];
    }

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };

    const nextTitle = existingMessages.length === 0 ? text.slice(0, 44) : undefined;
    const optimisticMessages = [...existingMessages, userMsg];
    onUpdateThread(targetId, optimisticMessages, nextTitle);

    setIsLoading(true);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: existingMessages.map((m) => ({ role: m.role, content: m.content })),
          useSearch,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'تعذر إرسال الرسالة إلى الخادم.');
      }

      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now()}-a`,
        role: 'assistant',
        content: data.text || 'لم يتم إرجاع نص من النموذج.',
        citations: Array.isArray(data.citations) ? data.citations : [],
        usedSearch: useSearch,
        createdAt: new Date().toISOString(),
      };

      onUpdateThread(targetId, [...optimisticMessages, assistantMsg], nextTitle);
      onLogActivity(`محادثة: ${text.slice(0, 36)}`, useSearch ? 'Gemini Helium · بحث جوجل' : 'Gemini Helium');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بالخادم.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl h-[calc(100vh-8rem)] min-h-[540px] flex flex-col lg:flex-row gap-4">
      {/* Threads column */}
      <aside className="lg:w-64 shrink-0 flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden max-h-44 lg:max-h-full">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">المحادثات</span>
          <button
            type="button"
            onClick={() => {
              onCreateThread();
              setError(null);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>جديدة</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {threads.length === 0 ? (
            <p className="px-2 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
              لا توجد محادثات سابقة بعد.
            </p>
          ) : (
            threads.map((thread) => {
              const selected = thread.id === activeThreadId;
              return (
                <div
                  key={thread.id}
                  className={`group flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 transition-colors ${
                    selected
                      ? 'bg-blue-50 text-google-blue dark:bg-blue-500/15 dark:text-blue-400'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectThread(thread.id)}
                    className="flex-1 min-w-0 text-start text-xs font-medium truncate cursor-pointer"
                  >
                    {thread.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteThread(thread.id)}
                    aria-label={`حذف محادثة ${thread.title}`}
                    className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Main chat pane */}
      <section className="flex-1 min-w-0 flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {/* Chat toolbar */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {activeThread ? activeThread.title : 'محادثة جديدة'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Gemini Helium · ردود عربية منظمة
            </p>
          </div>

          <button
            type="button"
            onClick={() => setUseSearch((v) => !v)}
            aria-pressed={useSearch}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              useSearch
                ? 'border-google-blue bg-blue-50 text-google-blue dark:border-blue-500 dark:bg-blue-500/15 dark:text-blue-400'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{useSearch ? 'بحث جوجل مفعّل' : 'تفعيل بحث جوجل'}</span>
          </button>
        </div>

        {/* Messages stream */}
        <div className="flex-1 overflow-y-auto px-5 py-6 space-y-6">
          {!activeThread || activeThread.messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto gap-5">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-google-blue dark:text-blue-400">
                <MessageSquare className="h-6 w-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  كيف يمكنني مساعدتك اليوم؟
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  اسأل عن أي موضوع، اطلب صياغة تقارير أو كود برمجي، أو فعّل بحث جوجل للحصول على مصادر محدثة.
                </p>
              </div>
              <div className="w-full grid grid-cols-1 gap-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSend(q)}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-4 py-3 text-start text-sm text-slate-700 dark:text-slate-200 hover:border-google-blue/60 dark:hover:border-blue-500/60 transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            activeThread.messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-start' : 'items-stretch'}`}
              >
                <div
                  className={
                    msg.role === 'user'
                      ? 'max-w-[85%] rounded-xl bg-slate-100 dark:bg-slate-800 px-4 py-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100'
                      : 'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 px-5 py-4'
                  }
                >
                  {msg.role === 'user' ? (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                        Google AI {msg.usedSearch ? '· موثق ببحث جوجل' : ''}
                      </p>
                      <MarkdownView content={msg.content} />
                      {msg.citations && msg.citations.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">المصادر</p>
                          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                            {msg.citations.map((cite) => (
                              <a
                                key={cite.url}
                                href={cite.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-google-blue dark:text-blue-400 hover:underline max-w-xs truncate"
                              >
                                <ExternalLink className="h-3 w-3 shrink-0" />
                                <span className="truncate">{cite.title || cite.url}</span>
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))
          )}

          {isLoading && (
            <div className="flex items-center gap-2.5 text-sm text-slate-500 dark:text-slate-400 py-2">
              <Loader2 className="h-4 w-4 animate-spin text-google-blue dark:text-blue-400" />
              <span>جارٍ توليد الإجابة...</span>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Error banner */}
        {error && (
          <div
            role="alert"
            className="mx-5 mb-2 flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="border-t border-slate-200 dark:border-slate-800 p-3 flex items-end gap-2 shrink-0"
        >
          <label htmlFor="chat-input" className="sr-only">
            اكتب رسالتك
          </label>
          <textarea
            id="chat-input"
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="اكتب سؤالك أو طلبك هنا..."
            className="flex-1 resize-none rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-google-blue/40 max-h-36"
          />
          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-lg bg-google-blue px-4 py-2.5 text-sm font-medium text-white hover:bg-google-blue-dark disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="h-4 w-4" />
            <span>إرسال</span>
          </button>
        </form>
      </section>
    </div>
  );
}
