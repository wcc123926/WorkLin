import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Workspace, Page, Block, BlockType } from '../types/workspace';
import { Template } from '../types/template';
import { createVersion } from '../lib/firebase/history';
import { triggerWebhooks } from '../lib/integrations/webhooks';

const STORAGE_KEY = 'worklin-workspace';
const RECENT_PAGES_KEY = 'worklin-recent-pages';
const AUTOSAVE_DEBOUNCE_MS = 2000;
const FORCE_SAVE_FAILURE_KEY = 'worklin-force-save-failure';

export const useWorkspace = () => {
  const [workspace, setWorkspace] = useState<Workspace>({
    id: 'default',
    name: 'My Workspace',
    ownerId: 'local-user',
    members: [],
    pages: [],
    createdAt: new Date(),
    updatedAt: new Date()
  });

  const [currentPageId, setCurrentPageId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [recentPagesVersion, setRecentPagesVersion] = useState(0);
  
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedWorkspaceRef = useRef<Workspace | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);

        const workspaceWithDates: Workspace = {
          ...parsed,
          createdAt: new Date(parsed.createdAt || Date.now()),
          updatedAt: new Date(parsed.updatedAt || Date.now()),
          id: parsed.id || 'default',
          name: parsed.name || 'My Workspace',
          ownerId: parsed.ownerId || 'local-user',
          members: parsed.members || [],
          pages: parsed.pages.map((page: any) => ({
            ...page,
            createdAt: new Date(page.createdAt),
            updatedAt: new Date(page.updatedAt),
            lastOpenedAt: page.lastOpenedAt ? new Date(page.lastOpenedAt) : undefined,
          })),
        };
        setWorkspace(workspaceWithDates);
        lastSavedWorkspaceRef.current = workspaceWithDates;

        if (workspaceWithDates.pages.length > 0) {
          setCurrentPageId(workspaceWithDates.pages[0].id);
        }
      } catch (error) {
        console.error('Failed to parse workspace:', error);
        initializeDefault();
      }
    } else {
      initializeDefault();
    }
    setIsLoading(false);
  }, []);

  const performSave = useCallback((workspaceToSave: Workspace) => {
    setSaveStatus('saving');
    try {
      const forceFailure = localStorage.getItem(FORCE_SAVE_FAILURE_KEY) === 'true';
      if (forceFailure) {
        throw new Error('Simulated save failure for testing');
      }
      
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspaceToSave));
      lastSavedWorkspaceRef.current = JSON.parse(JSON.stringify(workspaceToSave));
      setSaveStatus('saved');
      setHasUnsavedChanges(false);
      
      setTimeout(() => setSaveStatus('idle'), 2000);
    } catch (error) {
      console.error('Save error:', error);
      setSaveStatus('error');
    }
  }, []);

  const scheduleAutoSave = useCallback((workspaceToSave: Workspace) => {
    setHasUnsavedChanges(true);
    
    if (saveStatus === 'error') {
      setSaveStatus('idle');
    }
    
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
    }

    autosaveTimerRef.current = setTimeout(() => {
      performSave(workspaceToSave);
    }, AUTOSAVE_DEBOUNCE_MS);
  }, [performSave, saveStatus]);

  useEffect(() => {
    if (!isLoading && workspace.pages.length > 0 && lastSavedWorkspaceRef.current) {
      const hasChanges = JSON.stringify(workspace) !== JSON.stringify(lastSavedWorkspaceRef.current);
      if (hasChanges) {
        scheduleAutoSave(workspace);
      }
    }
  }, [workspace, isLoading, scheduleAutoSave]);

  const forceSave = useCallback(() => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
    }
    performSave(workspace);
  }, [workspace, performSave]);

  const initializeDefault = () => {
    const defaultPage: Page = {
      id: '1',
      title: 'Welcome to WorkLin',
      icon: '👋',
      blocks: [
        { id: 'b1', type: 'heading1', text: 'Welcome to WorkLin', content: 'Welcome to WorkLin', createdAt: new Date(), updatedAt: new Date() },
        { id: 'b2', type: 'paragraph', text: '✍️ Start typing to create your first note...', content: '✍️ Start typing to create your first note...', createdAt: new Date(), updatedAt: new Date() },
        { id: 'b3', type: 'paragraph', text: '📄 Click "New Page" in the sidebar to add more pages', content: '📄 Click "New Page" in the sidebar to add more pages', createdAt: new Date(), updatedAt: new Date() },
        { id: 'b4', type: 'bulleted-list', text: 'Supports headings, paragraphs, lists, and checklists', content: 'Supports headings, paragraphs, lists, and checklists', createdAt: new Date(), updatedAt: new Date() },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const defaultWorkspace: Workspace = {
      id: 'ws-default',
      name: 'My Workspace',
      ownerId: 'local-user',
      members: [],
      pages: [defaultPage],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    if (localStorage.getItem('worklin_local_seeded')) {
      localStorage.removeItem('worklin_local_seeded');
    }

    setWorkspace(defaultWorkspace);
    setCurrentPageId('1');
    lastSavedWorkspaceRef.current = defaultWorkspace;
  };

  const addPage = (title: string = 'Untitled Page', icon: string = '📝', templateBlocks: any[] = []) => {
    const newPage: Page = {
      id: Date.now().toString(),
      title,
      icon,
      blocks: templateBlocks.map((b, i) => ({
        id: (Date.now() + i).toString(),
        type: b.type || 'paragraph',
        text: b.content || b.text || '',
        content: b.content || b.text || '',
        checked: b.checked || false,
        properties: b.properties || {},
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: 'local-user',
      } as Block)),
      createdAt: new Date(),
      updatedAt: new Date(),
      workspaceId: workspace.id,
      lastOpenedAt: new Date(),
    };

    const updatedWorkspace = {
      ...workspace,
      pages: [...workspace.pages, newPage],
      updatedAt: new Date()
    };

    setWorkspace(updatedWorkspace);
    setCurrentPageId(newPage.id);
    addToRecentPages(newPage.id);

    if (workspace.id) {
      triggerWebhooks(workspace.id, 'page.created', {
        event: 'page.created',
        workspaceId: workspace.id,
        pageId: newPage.id,
        timestamp: Date.now(),
        data: newPage,
      }).catch(err => console.error('[useWorkspace] Error triggering webhook:', err));
    }
  };

  const addPageFromTemplate = (template: Template) => {
    if (template.content) {
      addPage(template.content.title, template.icon, template.content.blocks);
    }
  };

  const deletePage = (pageId: string) => {
    const page = workspace.pages.find(p => p.id === pageId);

    setWorkspace((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === pageId ? { ...p, isArchived: true, updatedAt: new Date() } : p
      ),
      updatedAt: new Date()
    }));
    if (currentPageId === pageId) {
      const remaining = workspace.pages.filter((p) => p.id !== pageId && !p.isArchived);
      setCurrentPageId(remaining.length > 0 ? remaining[0].id : null);
    }

    if (workspace.id && page) {
      console.log('[useWorkspace] Triggering webhook for page.deleted', { pageId: pageId, workspaceId: workspace.id });
      triggerWebhooks(workspace.id, 'page.deleted', {
        event: 'page.deleted',
        workspaceId: workspace.id,
        pageId: pageId,
        timestamp: Date.now(),
        data: page,
      }).catch(err => console.error('[useWorkspace] Error triggering webhook:', err));
    }
  };

  const restorePage = (pageId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === pageId ? { ...p, isArchived: false, updatedAt: new Date() } : p
      ),
      updatedAt: new Date()
    }));
  };

  const permanentlyDeletePage = (pageId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      pages: prev.pages.filter((p) => p.id !== pageId),
      updatedAt: new Date()
    }));
    if (currentPageId === pageId) {
      const remaining = workspace.pages.filter((p) => p.id !== pageId);
      setCurrentPageId(remaining.length > 0 ? remaining[0].id : null);
    }
  };

  const toggleFavorite = (pageId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === pageId ? { ...p, isFavorite: !p.isFavorite, updatedAt: new Date() } : p
      ),
      updatedAt: new Date()
    }));
  };

  const updateLastOpened = (pageId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === pageId ? { ...p, lastOpenedAt: new Date() } : p
      ),
      updatedAt: new Date()
    }));
    addToRecentPages(pageId);
  };

  const addToRecentPages = (pageId: string) => {
    try {
      const recentStr = localStorage.getItem(RECENT_PAGES_KEY);
      let recentPages: string[] = recentStr ? JSON.parse(recentStr) : [];
      recentPages = [pageId, ...recentPages.filter(id => id !== pageId)].slice(0, 20);
      localStorage.setItem(RECENT_PAGES_KEY, JSON.stringify(recentPages));
      setRecentPagesVersion(prev => prev + 1);
    } catch (e) {
      console.error('Failed to update recent pages:', e);
    }
  };

  const getRecentPages = useCallback((): Page[] => {
    try {
      const recentStr = localStorage.getItem(RECENT_PAGES_KEY);
      if (!recentStr) return [];
      const recentIds: string[] = JSON.parse(recentStr);
      const activePages = workspace.pages.filter((p) => !p.isArchived);
      return recentIds
        .map(id => activePages.find(p => p.id === id))
        .filter((p): p is Page => p !== undefined);
    } catch (e) {
      return [];
    }
  }, [workspace.pages, recentPagesVersion]);

  const getFavoritePages = useCallback((): Page[] => {
    return workspace.pages.filter((p) => !p.isArchived && p.isFavorite);
  }, [workspace.pages]);

  const toggleSaveFailureMode = useCallback(() => {
    const current = localStorage.getItem(FORCE_SAVE_FAILURE_KEY) === 'true';
    localStorage.setItem(FORCE_SAVE_FAILURE_KEY, (!current).toString());
    return !current;
  }, []);

  const getSaveFailureMode = useCallback(() => {
    return localStorage.getItem(FORCE_SAVE_FAILURE_KEY) === 'true';
  }, []);

  const updatePageTitle = (pageId: string, title: string) => {
    const oldPage = workspace.pages.find(p => p.id === pageId);
    if (!oldPage) return;

    setWorkspace((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === pageId ? { ...p, title, updatedAt: new Date() } : p
      ),
      updatedAt: new Date()
    }));

    const newPage = { ...oldPage, title, updatedAt: new Date() };
    createVersion(pageId, oldPage, newPage, 'local-user', 'Local User').catch(err => {
      console.error('Failed to create version:', err);
    });

    if (workspace.id) {
      console.log('[useWorkspace] Triggering webhook for page.updated', { pageId: pageId, workspaceId: workspace.id });
      triggerWebhooks(workspace.id, 'page.updated', {
        event: 'page.updated',
        workspaceId: workspace.id,
        pageId: pageId,
        timestamp: Date.now(),
        data: newPage,
      }).catch(err => console.error('[useWorkspace] Error triggering webhook:', err));
    }
  };

  const updatePageIcon = (pageId: string, icon: string) => {
    setWorkspace((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === pageId ? { ...p, icon, updatedAt: new Date() } : p
      ),
      updatedAt: new Date()
    }));
  };

  const updatePageCover = (pageId: string, cover: string | null) => {
    const oldPage = workspace.pages.find(p => p.id === pageId);
    if (!oldPage) return;

    const coverValue = cover || null;

    setWorkspace((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === pageId ? { ...p, cover: coverValue as any, updatedAt: new Date() } : p
      ),
      updatedAt: new Date()
    }));

    const newPage = { ...oldPage, cover: coverValue as any, updatedAt: new Date() };
    createVersion(pageId, oldPage, newPage, 'local-user', 'Local User').catch(err => {
      console.error('Failed to create version:', err);
    });
  };

  const addBlock = (pageId: string, type: BlockType = 'paragraph') => {
    const newBlock: Block = {
      id: Date.now().toString(),
      type,
      text: '',
      content: '',
      checked: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: 'local-user',
    };

    setWorkspace((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === pageId
          ? {
            ...p,
            blocks: [...p.blocks, newBlock],
            updatedAt: new Date(),
          }
          : p
      ),
      updatedAt: new Date()
    }));

    if (workspace.id) {
      console.log('[useWorkspace] Triggering webhook for block.created', { pageId: pageId, blockId: newBlock.id, workspaceId: workspace.id });
      triggerWebhooks(workspace.id, 'block.created', {
        event: 'block.created',
        workspaceId: workspace.id,
        pageId: pageId,
        blockId: newBlock.id,
        timestamp: Date.now(),
        data: newBlock,
      }).catch(err => console.error('[useWorkspace] Error triggering webhook:', err));
    }
  };

  const updateBlock = (pageId: string, blockId: string, updates: Partial<Block>) => {
    const page = workspace.pages.find(p => p.id === pageId);
    const block = page?.blocks.find(b => b.id === blockId);

    setWorkspace((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === pageId
          ? {
            ...p,
            blocks: p.blocks.map((b) =>
              b.id === blockId ? { ...b, ...updates, updatedAt: new Date() } : b
            ),
            updatedAt: new Date(),
          }
          : p
      ),
      updatedAt: new Date()
    }));

    if (workspace.id && block) {
      const updatedBlock = { ...block, ...updates };
      console.log('[useWorkspace] Triggering webhook for block.updated', { pageId: pageId, blockId: blockId, workspaceId: workspace.id });
      triggerWebhooks(workspace.id, 'block.updated', {
        event: 'block.updated',
        workspaceId: workspace.id,
        pageId: pageId,
        blockId: blockId,
        timestamp: Date.now(),
        data: updatedBlock,
      }).catch(err => console.error('[useWorkspace] Error triggering webhook:', err));
    }
  };

  const deleteBlock = (pageId: string, blockId: string) => {
    const page = workspace.pages.find(p => p.id === pageId);
    const block = page?.blocks.find(b => b.id === blockId);

    setWorkspace((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === pageId
          ? {
            ...p,
            blocks: p.blocks.filter((b) => b.id !== blockId),
            updatedAt: new Date(),
          }
          : p
      ),
      updatedAt: new Date()
    }));

    if (workspace.id && block) {
      console.log('[useWorkspace] Triggering webhook for block.deleted', { pageId: pageId, blockId: blockId, workspaceId: workspace.id });
      triggerWebhooks(workspace.id, 'block.deleted', {
        event: 'block.deleted',
        workspaceId: workspace.id,
        pageId: pageId,
        blockId: blockId,
        timestamp: Date.now(),
        data: block,
      }).catch(err => console.error('[useWorkspace] Error triggering webhook:', err));
    }
  };

  const currentPage = workspace.pages.find((p) => p.id === currentPageId);
  const updatePageProperties = (pageId: string, properties: any) => {
    setWorkspace((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === pageId
          ? { ...p, properties, updatedAt: new Date() }
          : p
      ),
      updatedAt: new Date()
    }));
  };

  const activePages = workspace.pages.filter((p) => !p.isArchived);
  const archivedPages = workspace.pages.filter((p) => p.isArchived);

  const recentPages = useMemo(() => {
    try {
      const recentStr = localStorage.getItem(RECENT_PAGES_KEY);
      if (!recentStr) return [];
      const recentIds: string[] = JSON.parse(recentStr);
      return recentIds
        .map(id => activePages.find(p => p.id === id))
        .filter((p): p is Page => p !== undefined);
    } catch (e) {
      return [];
    }
  }, [activePages, recentPagesVersion]);

  const favoritePages = useMemo(() => {
    return activePages.filter((p) => p.isFavorite);
  }, [activePages]);

  return {
    workspace: { ...workspace, pages: activePages },
    archivedPages,
    currentPage,
    currentPageId,
    setCurrentPageId,
    updatePageProperties,
    restorePage,
    permanentlyDeletePage,
    addPage,
    addPageFromTemplate,
    deletePage,
    updatePageTitle,
    updatePageIcon,
    updatePageCover,
    addBlock,
    updateBlock,
    deleteBlock,
    toggleFavorite,
    updateLastOpened,
    recentPages,
    favoritePages,
    toggleSaveFailureMode,
    getSaveFailureMode,
    isLoading,
    saveStatus,
    hasUnsavedChanges,
    forceSave,
  };
};