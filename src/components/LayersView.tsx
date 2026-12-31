import DOMPurify from 'dompurify';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Loader2,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import {
  ensureResponsiveSvg,
  extractSvgLayers,
  reorderSvgLayers,
  STARTER_SVG_TEMPLATES,
  toggleSvgLayerVisibility,
  updateSvgLayerColor,
  updateSvgLayerText,
} from '../utils/svgLayers';

interface LayersViewProps {
  svgCode: string;
  onChangeSvg: (nextSvg: string) => void;
  onLogActivity: (title: string, subtitle: string) => void;
}

const COLOR_SWATCHES = ['#1A73E8', '#0F172A', '#10B981', '#F59E0B', '#EF4444', '#6366F1', '#FFFFFF'];

export function LayersView({ svgCode, onChangeSvg, onLogActivity }: LayersViewProps) {
  const [prompt, setPrompt] = useState('');
  const [mode, setMode] = useState<'svg_layering' | 'image'>('svg_layering');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [imageSize, setImageSize] = useState('1K');
  const [transparent, setTransparent] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [selectedLayerIndex, setSelectedLayerIndex] = useState<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const sanitizedSvg = useMemo(() => {
    const clean = DOMPurify.sanitize(svgCode, {
      USE_PROFILES: { svg: true },
      ADD_ATTR: ['data-name', 'display', 'visibility', 'text-anchor', 'direction', 'unicode-bidi'],
    });
    return ensureResponsiveSvg(clean);
  }, [svgCode]);

  const layers = useMemo(() => extractSvgLayers(sanitizedSvg), [sanitizedSvg]);

  const activeLayer = layers[selectedLayerIndex] ?? layers[0] ?? null;

  const handleGenerate = async () => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      setError('يرجى كتابة وصف التصميم المطلوب إنشاؤه.');
      return;
    }

    setError(null);
    setIsGenerating(true);
    try {
      const response = await fetch('/api/layers/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          mode,
          aspectRatio,
          imageSize,
          transparent,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'تعذر توليد التصميم عبر Nano Banana 3.');
      }

      if (data.mode === 'image' && data.imageDataUrl) {
        setGeneratedImageUrl(data.imageDataUrl);
        onLogActivity(`توليد صورة: ${trimmed.slice(0, 32)}`, 'Nano Banana 3');
      } else if (data.svg) {
        const clean = DOMPurify.sanitize(data.svg, { USE_PROFILES: { svg: true } });
        onChangeSvg(clean);
        setGeneratedImageUrl(null);
        setSelectedLayerIndex(0);
        onLogActivity(`تصميم طبقات SVG: ${trimmed.slice(0, 30)}`, 'Nano Banana 3');
      } else if (data.previewDataUrl) {
        setGeneratedImageUrl(data.previewDataUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بالخادم.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUploadSvg = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.svg') && file.type !== 'image/svg+xml') {
      setError('يرجى اختيار ملف بصيغة SVG (.svg) فقط.');
      return;
    }
    const text = await file.text();
    const clean = DOMPurify.sanitize(text, {
      USE_PROFILES: { svg: true },
      ADD_ATTR: ['data-name', 'display', 'visibility', 'text-anchor', 'direction', 'unicode-bidi'],
    });
    if (!clean.includes('<svg')) {
      setError('الملف المرفوع لا يحتوي على بنية SVG صالحة.');
      return;
    }
    setError(null);
    setGeneratedImageUrl(null);
    onChangeSvg(clean);
    setSelectedLayerIndex(0);
    onLogActivity(`استيراد ملف SVG: ${file.name}`, 'استوديو الطبقات');
  };

  const handleExportSvg = () => {
    const clean = DOMPurify.sanitize(svgCode, {
      USE_PROFILES: { svg: true },
      ADD_ATTR: ['data-name', 'display', 'visibility', 'text-anchor', 'direction', 'unicode-bidi'],
    });
    const blob = new Blob([clean], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `google-ai-design-${Date.now()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    onLogActivity('تصدير تصميم SVG', `${layers.length} طبقات`);
  };

  const handleExportImage = () => {
    if (!generatedImageUrl) return;
    const a = document.createElement('a');
    a.href = generatedImageUrl;
    a.download = `google-ai-image-${Date.now()}.png`;
    a.click();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      {/* Generation bar */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              استوديو الطبقات القابلة للتعديل والتصميم المتجهي
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              يدعم توليد طبقات SVG والصور عبر Nano Banana 3 (يتطلب مفتاح API مدفوعاً) · أو استيراد وتعديل ملفات SVG محلياً
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('svg_layering')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'svg_layering'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              طبقات SVG
            </button>
            <button
              type="button"
              onClick={() => setMode('image')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'image'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              توليد صورة
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="layers-prompt" className="sr-only">
            وصف التصميم
          </label>
          <input
            id="layers-prompt"
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleGenerate();
            }}
            placeholder={
              mode === 'svg_layering'
                ? 'صف تصميماً بطبقات منظمة، مثل: ملصق تعريفي عن الطاقة الشمسية بألوان هادئة...'
                : 'صف الصورة التي تريد إنشاءها بدقة...'
            }
            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-google-blue/40"
          />
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-google-blue px-5 py-2.5 text-sm font-medium text-white hover:bg-google-blue-dark disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{mode === 'svg_layering' ? 'توليد طبقات' : 'توليد صورة'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
          <label className="flex items-center gap-2">
            <span>النسبة:</span>
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value)}
              className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
            >
              <option value="16:9">16:9</option>
              <option value="4:3">4:3</option>
              <option value="1:1">1:1</option>
              <option value="3:4">3:4</option>
            </select>
          </label>

          {mode === 'image' && (
            <>
              <label className="flex items-center gap-2">
                <span>الدقة:</span>
                <select
                  value={imageSize}
                  onChange={(e) => setImageSize(e.target.value)}
                  className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                >
                  <option value="1K">1K</option>
                  <option value="2K">2K</option>
                  <option value="4K">4K</option>
                </select>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={transparent}
                  onChange={(e) => setTransparent(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>خلفية شفافة (PNG)</span>
              </label>
            </>
          )}

          <div className="flex-1" />

          <input
            ref={fileInputRef}
            type="file"
            accept=".svg,image/svg+xml"
            className="hidden"
            onChange={(e) => handleUploadSvg(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>استيراد SVG</span>
          </button>

          <button
            type="button"
            onClick={generatedImageUrl ? handleExportImage : handleExportSvg}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{generatedImageUrl ? 'تنزيل PNG' : 'تصدير SVG'}</span>
          </button>
        </div>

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

      {/* Canvas & layer inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Canvas */}
        <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {generatedImageUrl ? 'معاينة الصورة المولّدة' : 'لوحة التحرير المباشر'}
            </p>
            <div className="flex items-center gap-2">
              {STARTER_SVG_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    onChangeSvg(tpl.svg);
                    setGeneratedImageUrl(null);
                    setSelectedLayerIndex(0);
                    setError(null);
                  }}
                  className="text-xs text-slate-600 dark:text-slate-400 hover:text-google-blue dark:hover:text-blue-400 underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  {tpl.title}
                </button>
              ))}
            </div>
          </div>

          <div
            data-testid="svg-preview-canvas"
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950 p-4 flex items-center justify-center min-h-[340px]"
          >
            {generatedImageUrl ? (
              <img
                src={generatedImageUrl}
                alt="صورة مولدة بواسطة Nano Banana 3"
                className="max-h-[420px] w-auto rounded-md object-contain"
              />
            ) : (
              <div
                dir="ltr"
                className="w-full max-w-2xl"
                // SVG is sanitized with DOMPurify SVG profile before mounting
                dangerouslySetInnerHTML={{ __html: sanitizedSvg }}
              />
            )}
          </div>
          {generatedImageUrl && (
            <button
              type="button"
              onClick={() => setGeneratedImageUrl(null)}
              className="inline-flex items-center gap-1.5 text-xs text-google-blue dark:text-blue-400 hover:underline cursor-pointer"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>العودة إلى لوحة طبقات SVG</span>
            </button>
          )}
        </section>

        {/* Layer Controls */}
        <aside className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Layers className="h-4 w-4 text-google-blue dark:text-blue-400" />
              <span>الطبقات</span>
            </span>
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {layers.length} طبقات
            </span>
          </div>

          {layers.length === 0 ? (
            <div className="p-5 text-center text-xs text-slate-500 dark:text-slate-400">
              لا توجد مجموعات &lt;g&gt; قابلة للتعديل في هذا الملف. جرّب أحد القوالب الجاهزة أو استورد ملف SVG منظم بطبقات.
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {layers.map((layer) => {
                  const selected = layer.index === (activeLayer?.index ?? 0);
                  return (
                    <div
                      key={`${layer.id}-${layer.index}`}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 transition-colors ${
                        selected
                          ? 'bg-blue-50/70 dark:bg-blue-500/10'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedLayerIndex(layer.index)}
                        className="flex-1 min-w-0 flex items-center gap-2.5 text-start cursor-pointer"
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-sm border border-slate-300 dark:border-slate-600 shrink-0"
                          style={{ backgroundColor: layer.primaryColor }}
                          aria-hidden="true"
                        />
                        <span
                          className={`text-sm truncate ${
                            layer.visible
                              ? 'text-slate-900 dark:text-slate-100 font-medium'
                              : 'text-slate-400 line-through'
                          }`}
                        >
                          {layer.label}
                        </span>
                      </button>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onChangeSvg(reorderSvgLayers(sanitizedSvg, layer.index, layer.index - 1));
                            setSelectedLayerIndex(Math.max(0, layer.index - 1));
                          }}
                          disabled={layer.index === 0}
                          aria-label={`تحريك طبقة ${layer.label} للخلف`}
                          className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onChangeSvg(reorderSvgLayers(sanitizedSvg, layer.index, layer.index + 1));
                            setSelectedLayerIndex(Math.min(layers.length - 1, layer.index + 1));
                          }}
                          disabled={layer.index === layers.length - 1}
                          aria-label={`تحريك طبقة ${layer.label} للأمام`}
                          className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onChangeSvg(toggleSvgLayerVisibility(sanitizedSvg, layer.index))}
                          aria-label={
                            layer.visible ? `إخفاء طبقة ${layer.label}` : `إظهار طبقة ${layer.label}`
                          }
                          className="p-1.5 text-slate-500 hover:text-google-blue dark:hover:text-blue-400 cursor-pointer"
                        >
                          {layer.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Active layer properties */}
              {activeLayer && (
                <div className="border-t border-slate-200 dark:border-slate-800 p-4 space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                      تعديل لون: {activeLayer.label}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {COLOR_SWATCHES.map((swatch) => (
                        <button
                          key={swatch}
                          type="button"
                          aria-label={`تطبيق اللون ${swatch}`}
                          onClick={() => onChangeSvg(updateSvgLayerColor(sanitizedSvg, activeLayer.index, swatch))}
                          className={`h-6 w-6 rounded-md border cursor-pointer transition-transform hover:scale-105 ${
                            activeLayer.primaryColor.toLowerCase() === swatch.toLowerCase()
                              ? 'border-google-blue ring-2 ring-google-blue/40'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                          style={{ backgroundColor: swatch }}
                        />
                      ))}
                      <input
                        type="color"
                        aria-label="اختيار لون مخصص للطبقة"
                        value={activeLayer.primaryColor}
                        onChange={(e) =>
                          onChangeSvg(updateSvgLayerColor(sanitizedSvg, activeLayer.index, e.target.value))
                        }
                        className="h-6 w-8 rounded border border-slate-300 dark:border-slate-600 cursor-pointer bg-transparent"
                      />
                    </div>
                  </div>

                  {activeLayer.textItems.length > 0 && (
                    <div className="space-y-2.5">
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        تعديل النصوص المباشر
                      </p>
                      {activeLayer.textItems.map((item) => (
                        <div key={item.textIndex}>
                          <label
                            htmlFor={`svg-text-${activeLayer.index}-${item.textIndex}`}
                            className="sr-only"
                          >
                            نص {item.textIndex + 1}
                          </label>
                          <input
                            id={`svg-text-${activeLayer.index}-${item.textIndex}`}
                            type="text"
                            value={item.content}
                            onChange={(e) =>
                              onChangeSvg(
                                updateSvgLayerText(
                                  sanitizedSvg,
                                  activeLayer.index,
                                  item.textIndex,
                                  e.target.value
                                )
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-google-blue/40"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
