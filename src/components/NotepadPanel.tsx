import { useEffect, useRef, useState } from 'react';
import { getNoteTabLabel, type NoteItem } from '../utils/widgetLogic';
import {
  loadRemoteDesktopState,
  saveNotesToDesktop,
} from '../utils/desktopBridge';

export type { NoteItem };

const STORAGE_KEY = 'desktop_widget_notes_v1';

const INITIAL_NOTES: NoteItem[] = [
  {
    id: 'n-1',
    title: '12/17 工作周报草稿',
    body: '1. 完成小巧桌面日历天气组件视觉对齐与交互优化；\n2. 确认冬至（12月22日）及元旦假期（1月1日-3日）排班；\n3. 周末降温至 1°C-2°C，提醒同事注意防寒保暖。',
  },
  {
    id: 'n-2',
    title: '冬至聚餐菜单',
    body: '冬至（12月22日）：羊肉萝卜汤锅、手工韭菜水饺、清炒豌豆尖、桂花酒酿小圆子。',
  },
  {
    id: 'n-3',
    title: '采购清单',
    body: '- 加湿器滤芯 x2\n- 挂耳咖啡（中深烘）\n- 鲜牛奶与全麦吐司',
  },
];

export function NotepadPanel() {
  const [notes, setNotes] = useState<NoteItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_NOTES;
  });
  const [activeIdx, setActiveIdx] = useState(0);
  const [savedNotice, setSavedNotice] = useState('已自动保存');
  const didHydrateRef = useRef(false);

  const safeIdx = Math.min(activeIdx, notes.length - 1);
  const currentNote = notes[safeIdx] ?? INITIAL_NOTES[0];

  useEffect(() => {
    let active = true;
    loadRemoteDesktopState().then((remote) => {
      if (!active) return;
      if (remote?.notes && remote.notes.length > 0) {
        setNotes(remote.notes);
      }
      didHydrateRef.current = true;
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // ignore storage errors
    }
    if (didHydrateRef.current) {
      void saveNotesToDesktop(notes);
    }
  }, [notes]);

  const updateCurrentNote = (patch: Partial<NoteItem>) => {
    setNotes((prev) =>
      prev.map((item, idx) => (idx === safeIdx ? { ...item, ...patch } : item))
    );
    setSavedNotice('已自动保存');
  };

  const handleNewNote = () => {
    const created: NoteItem = {
      id: `n-${Date.now()}`,
      title: `新笔记 ${notes.length + 1}`,
      body: '',
    };
    setNotes((prev) => [created, ...prev]);
    setActiveIdx(0);
  };

  const handleDeleteNote = () => {
    setNotes((prev) => {
      const next = prev.filter((_, idx) => idx !== safeIdx);
      if (next.length === 0) {
        return [{ id: `n-${Date.now()}`, title: '新笔记', body: '' }];
      }
      return next;
    });
    setActiveIdx((prevIdx) => Math.max(0, Math.min(prevIdx, notes.length - 2)));
  };

  const handleManualSave = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // ignore
    }
    setSavedNotice('已手动保存');
  };

  return (
    <section
      id="panel-notepad"
      role="tabpanel"
      aria-labelledby="tab-notepad"
      className="flex-1 min-h-0 overflow-y-auto p-gutter-lg flex flex-col gap-gutter-sm"
    >
      <div className="flex items-center justify-between gap-gutter-sm">
        <div
          className="flex items-center gap-gutter-xs overflow-x-auto"
          role="tablist"
          aria-label="笔记列表"
        >
          {notes.map((note, idx) => {
            const isSelected = idx === safeIdx;
            return (
              <button
                key={note.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveIdx(idx)}
                className={`px-gutter-sm py-0.5 rounded font-label text-body-sm whitespace-nowrap shrink-0 transition-colors ${
                  isSelected
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {getNoteTabLabel(note.title)}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={handleNewNote}
          className="px-gutter-sm py-0.5 rounded border border-light-outline-variant/60 font-label text-body-sm text-light-primary hover:bg-holiday-mint-tint whitespace-nowrap shrink-0"
        >
          + 新建
        </button>
      </div>

      <input
        type="text"
        value={currentNote.title}
        onChange={(e) => updateCurrentNote({ title: e.target.value })}
        aria-label="笔记标题"
        className="w-full bg-transparent border-0 border-b border-light-outline-variant/40 px-0 py-gutter-xs font-title text-title-md text-light-on-surface focus:outline-none focus:ring-0 focus:border-light-primary"
      />

      <textarea
        rows={5}
        value={currentNote.body}
        onChange={(e) => updateCurrentNote({ body: e.target.value })}
        aria-label="笔记正文"
        placeholder="在这里记录灵感、备忘或工作事项..."
        className="flex-1 min-h-0 w-full rounded border border-light-outline-variant/60 bg-light-surface-container-low/40 p-gutter-sm font-body text-body-md text-light-on-surface leading-relaxed focus:bg-light-surface-container-lowest focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary resize-none"
      />

      <div className="flex items-center justify-between pt-gutter-xs">
        <span className="font-body text-body-sm text-light-on-surface-variant">
          {savedNotice} ·{' '}
          <span className="tabular-nums">{currentNote.body.length} 字</span>
        </span>
        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={handleDeleteNote}
            className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant/60 font-label text-label-md text-light-tertiary hover:bg-light-surface-container-low whitespace-nowrap shrink-0"
          >
            删除记事
          </button>
          <button
            type="button"
            onClick={handleManualSave}
            className="px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container whitespace-nowrap shrink-0"
          >
            保存笔记
          </button>
        </div>
      </div>
    </section>
  );
}
