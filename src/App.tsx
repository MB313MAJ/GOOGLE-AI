import { Menu, Moon, Plus, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ChatView } from './components/ChatView';
import { DocumentsView } from './components/DocumentsView';
import { LayersView } from './components/LayersView';
import { OverviewView } from './components/OverviewView';
import { ResearchView } from './components/ResearchView';
import { SemanticSearchView } from './components/SemanticSearchView';
import { Sidebar } from './components/Sidebar';
import { SEED_LIBRARY_ENTRIES } from './data/seedLibrary';
import type {
  ActivityEntry,
  AppView,
  ChatMessage,
  ChatThread,
  LibraryEntry,
  ResearchRecord,
} from './types/app';
import { STARTER_SVG_TEMPLATES } from './utils/svgLayers';

const STORAGE_KEYS = {
  theme: 'gai_desktop_theme',
  chats: 'gai_desktop_chats',
  research: 'gai_desktop_research',
  library: 'gai_desktop_library',
  activity: 'gai_desktop_activity',
  svg: 'gai_desktop_svg',
};

const VIEW_LABELS: Record<AppView, string> = {
  overview: 'الرئيسية',
  chat: 'المحادثة الذكية',
  layers: 'استوديو الطبقات',
  documents: 'تحليل المستندات',
  research: 'البحث العميق',
  search: 'البحث الدلالي',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('overview');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.theme);
      return saved === 'dark';
    } catch {
      return false;
    }
  });

  const [threads, setThreads] = useState<ChatThread[]>(() => loadJson(STORAGE_KEYS.chats, []));
  const [activeThreadId, setActiveThreadId] = useState<string | null>(() => {
    const loaded = loadJson<ChatThread[]>(STORAGE_KEYS.chats, []);
    return loaded[0]?.id ?? null;
  });

  const [researchRecords, setResearchRecords] = useState<ResearchRecord[]>(() =>
    loadJson(STORAGE_KEYS.research, [])
  );

  const [library, setLibrary] = useState<LibraryEntry[]>(() => {
    const saved = loadJson<LibraryEntry[] | null>(STORAGE_KEYS.library, null);
    return Array.isArray(saved) && saved.length > 0 ? saved : SEED_LIBRARY_ENTRIES;
  });

  const [recentActivity, setRecentActivity] = useState<ActivityEntry[]>(() =>
    loadJson(STORAGE_KEYS.activity, [])
  );

  const [svgCode, setSvgCode] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.svg) || STARTER_SVG_TEMPLATES[0].svg;
    } catch {
      return STARTER_SVG_TEMPLATES[0].svg;
    }
  });

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage quota issues
    }
  }, [isDark]);

  // Persist local workspace records
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.chats, JSON.stringify(threads));
    } catch {
      // Ignore quota errors
    }
  }, [threads]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.research, JSON.stringify(researchRecords));
    } catch {
      // Ignore quota errors
    }
  }, [researchRecords]);

  useEffect(() => {
    try {
      // Avoid exceeding localStorage quota with large inline media blobs
      const persistable = library.filter((item) => item.type === 'text' || (item.data?.length ?? 0) < 400_000);
      localStorage.setItem(STORAGE_KEYS.library, JSON.stringify(persistable));
    } catch {
      // Ignore quota errors
    }
  }, [library]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.activity, JSON.stringify(recentActivity.slice(0, 20)));
    } catch {
      // Ignore quota errors
    }
  }, [recentActivity]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.svg, svgCode);
    } catch {
      // Ignore quota errors
    }
  }, [svgCode]);

  const logActivity = (view: AppView, title: string, subtitle: string) => {
    const entry: ActivityEntry = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      view,
      title,
      subtitle,
      timestamp: new Date().toISOString(),
    };
    setRecentActivity((prev) => [entry, ...prev].slice(0, 20));
  };

  const handleCreateThread = (): string => {
    const id = `chat-${Date.now()}`;
    const newThread: ChatThread = {
      id,
      title: 'محادثة جديدة',
      messages: [],
      updatedAt: new Date().toISOString(),
    };
    setThreads((prev) => [newThread, ...prev]);
    setActiveThreadId(id);
    return id;
  };

  const handleUpdateThread = (id: string, messages: ChatMessage[], title?: string) => {
    setThreads((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              messages,
              title: title ?? t.title,
              updatedAt: new Date().toISOString(),
            }
          : t
      )
    );
  };

  const handleDeleteThread = (id: string) => {
    setThreads((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (activeThreadId === id) {
        setActiveThreadId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleSaveResearch = (record: ResearchRecord) => {
    setResearchRecords((prev) => {
      const idx = prev.findIndex((r) => r.id === record.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = record;
        return copy;
      }
      return [record, ...prev];
    });
  };

  const handleDeleteResearch = (id: string) => {
    setResearchRecords((prev) => prev.filter((r) => r.id !== id));
  };

  const handleAddLibraryEntry = (entry: LibraryEntry) => {
    setLibrary((prev) => [entry, ...prev]);
    logActivity('search', `إضافة إلى المكتبة: ${entry.title}`, entry.category);
  };

  const handleDeleteLibraryEntry = (id: string) => {
    setLibrary((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="h-screen w-full flex overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        isDark={isDark}
        onToggleTheme={() => setIsDark((v) => !v)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        counts={{
          chats: threads.length,
          research: researchRecords.length,
          library: library.length,
        }}
      />

      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        {/* Clean single-row top workspace header */}
        <header className="h-16 shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="فتح القائمة الجانبية"
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0 text-sm whitespace-nowrap">
              <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">مساحة العمل</span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {VIEW_LABELS[activeView]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsDark((v) => !v)}
              aria-label={isDark ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                handleCreateThread();
                setActiveView('chat');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-google-blue px-3.5 py-2 text-xs font-medium text-white hover:bg-google-blue-dark transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>محادثة جديدة</span>
            </button>
          </div>
        </header>

        {/* Main viewport */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          {activeView === 'overview' && (
            <OverviewView
              onNavigate={setActiveView}
              recentActivity={recentActivity}
              stats={{
                chats: threads.length,
                research: researchRecords.length,
                library: library.length,
              }}
            />
          )}

          {activeView === 'chat' && (
            <ChatView
              threads={threads}
              activeThreadId={activeThreadId}
              onSelectThread={setActiveThreadId}
              onCreateThread={handleCreateThread}
              onUpdateThread={handleUpdateThread}
              onDeleteThread={handleDeleteThread}
              onLogActivity={(title, subtitle) => logActivity('chat', title, subtitle)}
            />
          )}

          {activeView === 'layers' && (
            <LayersView
              svgCode={svgCode}
              onChangeSvg={setSvgCode}
              onLogActivity={(title, subtitle) => logActivity('layers', title, subtitle)}
            />
          )}

          {activeView === 'documents' && (
            <DocumentsView
              onLogActivity={(title, subtitle) => logActivity('documents', title, subtitle)}
            />
          )}

          {activeView === 'research' && (
            <ResearchView
              records={researchRecords}
              onSaveRecord={handleSaveResearch}
              onDeleteRecord={handleDeleteResearch}
              onLogActivity={(title, subtitle) => logActivity('research', title, subtitle)}
            />
          )}

          {activeView === 'search' && (
            <SemanticSearchView
              library={library}
              onAddEntry={handleAddLibraryEntry}
              onDeleteEntry={handleDeleteLibraryEntry}
              onLogActivity={(title, subtitle) => logActivity('search', title, subtitle)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
