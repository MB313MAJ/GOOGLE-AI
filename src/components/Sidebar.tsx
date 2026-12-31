import {
  FileText,
  Home,
  Layers,
  MessageSquare,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { AppView } from '../types/app';

interface SidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  counts: {
    chats: number;
    research: number;
    library: number;
  };
}

interface NavItemDef {
  id: AppView;
  label: string;
  hint: string;
  icon: typeof Home;
}

const NAV_ITEMS: NavItemDef[] = [
  { id: 'overview', label: 'الرئيسية', hint: 'نظرة عامة', icon: Home },
  { id: 'chat', label: 'المحادثة الذكية', hint: 'Gemini Helium', icon: MessageSquare },
  { id: 'layers', label: 'استوديو الطبقات', hint: 'SVG قابل للتعديل', icon: Layers },
  { id: 'documents', label: 'تحليل المستندات', hint: 'PDF و Office', icon: FileText },
  { id: 'research', label: 'البحث العميق', hint: 'تقارير موثقة', icon: Sparkles },
  { id: 'search', label: 'البحث الدلالي', hint: 'تطابق ذكي', icon: Search },
];

export function GoogleAiMark() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z" fill="#1A73E8" />
      <path d="M12 2L14.8 9.2L12 12V2Z" fill="#4285F4" />
      <path d="M22 12L14.8 14.8L12 12H22Z" fill="#F59E0B" />
      <path d="M12 22L9.2 14.8L12 12V22Z" fill="#10B981" />
    </svg>
  );
}

export function Sidebar({
  activeView,
  onSelectView,
  isDark,
  onToggleTheme,
  mobileOpen,
  onCloseMobile,
  counts,
}: SidebarProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const handleSelect = (view: AppView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('overview')}
          className="flex items-center gap-2.5 text-slate-900 dark:text-slate-100 hover:opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
        >
          <GoogleAiMark />
          <span className="text-lg font-bold tracking-tight">Google AI</span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="إغلاق القائمة الجانبية"
          className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="الأدوات الرئيسية" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          const count =
            item.id === 'chat'
              ? counts.chats
              : item.id === 'research'
                ? counts.research
                : item.id === 'search'
                  ? counts.library
                  : null;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-start text-sm transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-blue-50 text-google-blue font-semibold dark:bg-blue-500/15 dark:text-blue-400'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/80'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof count === 'number' && count > 0 ? (
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Bottom utilities */}
      <div className="border-t border-slate-200 dark:border-slate-800 p-4 space-y-3 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <span className="flex items-center gap-2.5">
            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-500" />}
            <span>{isDark ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
          </span>
        </button>

        <div className="flex items-center gap-3 px-2 pt-1">
          {!avatarFailed ? (
            <img
              src="/src/assets/images/desktop_user_avatar_1798683789090.jpg"
              alt="صورة حساب المستخدم"
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-9 w-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-google-blue font-semibold text-sm shrink-0">
              م
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">مساحة العمل المحلية</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">حفظ تلقائي على الجهاز</p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 h-full">{sidebarContent}</aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="إغلاق الخلفية"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-950/50 cursor-pointer"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw]">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
