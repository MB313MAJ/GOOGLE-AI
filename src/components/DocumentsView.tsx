import {
  AlertCircle,
  Check,
  Copy,
  FileText,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { validateDocumentFile } from '../utils/documentTypes';
import { formatFileSize } from '../utils/math';
import { MarkdownView } from './MarkdownView';

interface DocumentsViewProps {
  onLogActivity: (title: string, subtitle: string) => void;
}

type AnalyzeMode = 'summary' | 'structured' | 'qa';

interface StructuredResult {
  title?: string;
  documentType?: string;
  executiveSummary?: string;
  keyPoints?: string[];
  entitiesAndMetrics?: Array<{ label: string; value: string }>;
  actionItems?: string[];
}

export function DocumentsView({ onLogActivity }: DocumentsViewProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mode, setMode] = useState<AnalyzeMode>('summary');
  const [question, setQuestion] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<{
    filename: string;
    format: string;
    extractionMethod: string;
    text: string;
    structuredData: StructuredResult | null;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handlePickFile = (file: File | undefined) => {
    if (!file) return;
    const validation = validateDocumentFile(file);
    if (!validation.ok) {
      setError(validation.error);
      return;
    }
    setError(null);
    setSelectedFile(file);
    setResult(null);
  };

  const handleAnalyze = async () => {
    if (!selectedFile) {
      setError('يرجى اختيار ملف أولاً قبل بدء التحليل.');
      return;
    }
    if (mode === 'qa' && !question.trim()) {
      setError('يرجى كتابة السؤال الذي تريد الإجابة عنه من المستند.');
      return;
    }

    setError(null);
    setIsAnalyzing(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('mode', mode);
      if (mode === 'qa') {
        formData.append('question', question.trim());
      }

      const response = await fetch('/api/documents/analyze', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'تعذر تحليل المستند.');
      }

      setResult({
        filename: data.filename,
        format: data.format,
        extractionMethod: data.extractionMethod,
        text: data.text || '',
        structuredData: data.structuredData || null,
      });

      onLogActivity(
        `تحليل ${data.format}: ${selectedFile.name}`,
        mode === 'summary' ? 'ملخص شامل' : mode === 'structured' ? 'بيانات منظمة' : 'سؤال وجواب'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء تحليل الملف.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    const textToCopy = result.structuredData
      ? JSON.stringify(result.structuredData, null, 2)
      : result.text;
    await navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              تحليل المستندات والملفات المكتبية
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              يدعم ملفات PDF و Word (.docx) و Excel (.xlsx) و PowerPoint (.pptx) بحد أقصى 25 ميجابايت
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(
              [
                { id: 'summary', label: 'ملخص شامل' },
                { id: 'structured', label: 'بيانات منظمة' },
                { id: 'qa', label: 'سؤال وجواب' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id);
                  setError(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  mode === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Upload Dropzone */}
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,.xlsx,.pptx"
          className="hidden"
          onChange={(e) => handlePickFile(e.target.files?.[0])}
        />

        {!selectedFile ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handlePickFile(e.dataTransfer.files?.[0]);
            }}
            className={`rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
              isDragging
                ? 'border-google-blue bg-blue-50/50 dark:bg-blue-500/10'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/30'
            }`}
          >
            <Upload className="h-8 w-8 mx-auto text-slate-400 mb-3" />
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              اسحب وأفلت المستند هنا أو اختره من جهازك
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
              PDF · DOCX · XLSX · PPTX
            </p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              اختيار ملف
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <FileText className="h-5 w-5 text-google-blue dark:text-blue-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                  {selectedFile.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {formatFileSize(selectedFile.size)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="text-xs text-google-blue dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                استبدال
              </button>
              <button
                type="button"
                aria-label="إزالة الملف"
                onClick={() => {
                  setSelectedFile(null);
                  setResult(null);
                }}
                className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {mode === 'qa' && (
          <div className="space-y-1.5">
            <label
              htmlFor="doc-question"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              سؤالك حول المستند
            </label>
            <input
              id="doc-question"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAnalyze();
              }}
              placeholder="مثال: ما إجمالي التكاليف المذكورة في الجدول الثاني؟"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-google-blue/40"
            />
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={isAnalyzing}
            className="inline-flex items-center gap-2 rounded-lg bg-google-blue px-5 py-2.5 text-sm font-medium text-white hover:bg-google-blue-dark disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isAnalyzing && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isAnalyzing ? 'جارٍ تحليل المستند...' : 'تحليل المستند'}</span>
          </button>
        </div>
      </section>

      {/* Output area */}
      {result && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                نتيجة تحليل: {result.filename}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {result.format} · Gemini Helium
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'تم النسخ' : 'نسخ النتيجة'}</span>
            </button>
          </div>

          {result.structuredData ? (
            <div className="space-y-5">
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {result.structuredData.documentType || 'مستند'}
                </p>
                <h4 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {result.structuredData.title || result.filename}
                </h4>
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {result.structuredData.executiveSummary}
                </p>
              </div>

              {Array.isArray(result.structuredData.entitiesAndMetrics) &&
                result.structuredData.entitiesAndMetrics.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                          <th className="py-2 text-start font-medium">البند</th>
                          <th className="py-2 text-start font-medium">القيمة المستخرجة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {result.structuredData.entitiesAndMetrics.map((row, idx) => (
                          <tr key={`${row.label}-${idx}`}>
                            <td className="py-2.5 text-slate-600 dark:text-slate-400">{row.label}</td>
                            <td className="py-2.5 font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                              {row.value}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

              {Array.isArray(result.structuredData.keyPoints) &&
                result.structuredData.keyPoints.length > 0 && (
                  <div className="space-y-2">
                    <h5 className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      أبرز النقاط المستخرجة
                    </h5>
                    <ul className="list-disc ps-5 space-y-1.5 text-sm text-slate-800 dark:text-slate-200">
                      {result.structuredData.keyPoints.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                )}

              {Array.isArray(result.structuredData.actionItems) &&
                result.structuredData.actionItems.length > 0 && (
                  <div className="space-y-2">
                    <h5 className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      التوصيات والخطوات المقترحة
                    </h5>
                    <ul className="list-disc ps-5 space-y-1.5 text-sm text-slate-800 dark:text-slate-200">
                      {result.structuredData.actionItems.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                )}
            </div>
          ) : (
            <MarkdownView content={result.text} />
          )}
        </section>
      )}
    </div>
  );
}
