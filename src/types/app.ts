export type AppView = 'overview' | 'chat' | 'layers' | 'documents' | 'research' | 'search';

export interface CitationItem {
  url: string;
  title?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: CitationItem[];
  usedSearch?: boolean;
  createdAt: string;
}

export interface ChatThread {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
}

export interface ActivityEntry {
  id: string;
  view: AppView;
  title: string;
  subtitle: string;
  timestamp: string;
}

export interface ResearchRecord {
  id: string;
  query: string;
  mode: 'fast' | 'deep';
  interactionId?: string;
  status: 'idle' | 'in_progress' | 'awaiting_approval' | 'completed' | 'failed';
  collaborative?: boolean;
  report: string;
  citations: CitationItem[];
  thoughts: string[];
  images: Array<{ dataUrl: string; mimeType: string }>;
  error?: string;
  createdAt: string;
}

export interface LibraryEntry {
  id: string;
  type: 'text' | 'image' | 'audio';
  title: string;
  category: string;
  text?: string;
  data?: string; // raw base64 without data: prefix
  mimeType?: string;
  previewUrl?: string; // data URL for image/audio preview
  createdAt: string;
}

export interface MatchScoreItem {
  id: string;
  title: string;
  type: 'text' | 'image' | 'audio';
  score: number;
  percentage: number;
}
