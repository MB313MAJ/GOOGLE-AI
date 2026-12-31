import { ArrowLeft, FileText, Layers, MessageSquare, Search, Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { ActivityEntry, AppView } from '../types/app';

interface OverviewViewProps {
  onNavigate: (view: AppView) => void;
  recentActivity: ActivityEntry[];
  stats: {
    chats: number;
    research: number;
    library: number;
  };
}

interface ToolCardDef {
  id: AppView;
  title: string;
  description: string;
  engineLabel: string;
  availability: string;
  icon: typeof MessageSquare;
}

const TOOLS: ToolCardDef[] = [
  {
    id: 'chat',
    title: 'المحادثة الذكية وبحث جوجل',
    description: 'حوار متكامل باللغة العربية مع إمكانية التوثيق المباشر من بحث جوجل الحي وحفظ المحادثات.',
    engineLabel: 'Gemini Helium',
    availability: 'جاهز للاستخدام',
    icon: MessageSquare,
  },
  {
    id: 'documents',
    title: 'تحليل المستندات والملفات',
    description: 'ارفع ملفات PDF أو Word أو Excel أو PowerPoint للتلخيص، استخراج البيانات المنظمة، وطرح الأسئلة.',
    engineLabel: 'Gemini Helium',
    availability: 'جاهز للاستخدام',
    icon: FileText,
  },
  {
    id: 'search',
    title: 'البحث الدلالي والتطابق الذكي',
    description: 'ابحث في النصوص والصور والمقاطع الصوتية حسب المعنى باستخدام متجهات التضمين والتشابه الرياضي.',
    engineLabel: 'Gemini Embedding 2',
    availability: 'جاهز للاستخدام',
    icon: Search,
  },
  {
    id: 'layers',
    title: 'استوديو الطبقات القابلة للتعديل',
    description: 'إدارة طبقات SVG وتعديل النصوص والألوان والتصدير الفوري، مع توليد الطبقات عبر Nano Banana 3.',
    engineLabel: 'Nano Banana 3',
    availability: 'يتضمن قوالب جاهزة + توليد مدفوع',
    icon: Layers,
  },
  {
    id: 'research',
    title: 'البحث العميق والتقارير الموثقة',
    description: 'إعداد تقارير شاملة بمصادر موثقة عبر البحث السريع المباشر أو وكيل Deep Research المستقل.',
    engineLabel: 'Helium / Deep Research',
    availability: 'وضع سريع جاهز + وضع عميق مدفوع',
    icon: Sparkles,
  },
];

export function OverviewView({ onNavigate, recentActivity, stats }: OverviewViewProps) {
  const [heroError, setHeroError] = useState(false);

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-10">
      {/* Hero section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center gap-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            إصدار سطح المكتب · جميع الأدوات في مكان واحد
          </p>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight text-slate-900 dark:text-slate-100">
            مساحة عمل Google AI الشاملة على حاسوبك
          </h1>
          <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
            أداة مكتبية سريعة تجمع قدرات الذكاء الاصطناعي من جوجل لتحليل ملفاتك، تحرير التصاميم المتجهية،
            إجراء الأبحاث الموثقة، والبحث الدلالي في محتواك من واجهة عربية واحدة.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="inline-flex items-center gap-2 rounded-lg bg-google-blue px-5 py-2.5 text-sm font-medium text-white hover:bg-google-blue-dark transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>ابدأ محادثة جديدة</span>
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('documents')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>تحليل مستند الآن</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-[300px] bg-slate-100 dark:bg-slate-800">
          {!heroError ? (
            <img
              src="/src/assets/images/google_ai_hub_hero_1798683785772.jpg"
              alt="تكوين هندسي زجاجي يعبر عن مساحة عمل Google AI المكتبية"
              referrerPolicy="no-referrer"
              onError={() => setHeroError(true)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-blue-50 via-slate-100 to-amber-50 dark:from-slate-900 dark:via-slate-800 dark:to-blue-950 p-6 text-center">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Google AI — مساحة العمل المكتبية
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Summary metrics strip (full-width below hero) */}
      <section className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="px-6 py-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">المحادثات المحفوظة</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {stats.chats}
          </p>
        </div>
        <div className="px-6 py-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">التقارير البحثية</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {stats.research}
          </p>
        </div>
        <div className="px-6 py-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">عناصر مكتبة البحث الدلالي</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {stats.library}
          </p>
        </div>
      </section>

      {/* Tools grid */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">الخدمات والأدوات</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">5 أدوات رئيسية</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onNavigate(tool.id)}
                className="group flex flex-col justify-between text-start rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-google-blue/60 dark:hover:border-blue-500/60 transition-colors duration-150 cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-google-blue dark:bg-slate-800 dark:text-blue-400 shrink-0">
                      <Icon className="h-5 w-5" />
                    </div>
                    <ArrowLeft className="h-4 w-4 text-slate-400 group-hover:text-google-blue dark:group-hover:text-blue-400 group-hover:-translate-x-0.5 transition-transform" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                      {tool.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {tool.description}
                    </p>
                  </div>
                </div>
                <p className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  {tool.engineLabel} · {tool.availability}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent activity */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">النشاط الأخير</h2>
        {recentActivity.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-8 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              لا توجد عمليات مسجلة بعد. ابدأ بفتح إحدى الأدوات أعلاه لتظهر أنشطتك هنا تلقائياً.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {recentActivity.slice(0, 6).map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => onNavigate(entry.view)}
                className="w-full flex items-center justify-between gap-4 px-5 py-3.5 text-start hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {entry.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {entry.subtitle}
                  </p>
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                  {new Date(entry.timestamp).toLocaleTimeString('ar-EG', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
