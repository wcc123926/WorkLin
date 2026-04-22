// src/pages/Workspace.tsx
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Sidebar } from '../components/Sidebar';
import { PageEditor } from '../components/PageEditor';
import { AdvancedSearch } from '../components/search/AdvancedSearch';
import { AnalyticsDashboard } from '../components/analytics/Dashboard';
import { WebhookManager } from '../components/integrations/WebhookManager';
import { useWorkspace } from '../hooks/useWorkspace';
import { Menu, Loader2, Save, AlertCircle, Check } from 'lucide-react';
import { Toaster } from '../components/ui/toaster';
import { PageHeader } from '../components/PageHeader';
import { subscribeToAuth } from '../lib/firebase/auth';

import { MobileBottomNav } from '../components/mobile';
import { useIsMobile } from '../hooks/useMobileDetect';
import { useToast } from '../hooks/use-toast';

export const Workspace: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isSearchView = location.pathname === '/app/search';
  const isAnalyticsView = location.pathname === '/app/analytics';
  const isWebhooksView = location.pathname === '/app/webhooks';

  const {
    workspace,
    archivedPages,
    currentPage,
    currentPageId,
    setCurrentPageId,
    addPage,
    addPageFromTemplate,
    deletePage,
    restorePage,
    permanentlyDeletePage,
    updatePageTitle,
    updatePageIcon,
    updatePageCover,
    addBlock,
    updateBlock,
    deleteBlock,
    updatePageProperties,
    toggleFavorite,
    updateLastOpened,
    getRecentPages,
    getFavoritePages,
    isLoading,
    saveStatus,
    hasUnsavedChanges,
    forceSave,
    simulateSaveError,
    toggleSaveErrorMode,
  } = useWorkspace();

  const { toast } = useToast();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (isMobile) {
      setSidebarOpen(false);
    }
  }, [isMobile]);

  const recentPages = useMemo(() => getRecentPages(), [getRecentPages]);
  const favoritePages = useMemo(() => getFavoritePages(), [getFavoritePages]);

  const isLocalDev = import.meta.env.DEV || 
  import.meta.env.VITE_FIREBASE_PROJECT_ID === 'local-dev-project';

  useEffect(() => {
    if (isLocalDev) {
      return;
    }
    const unsubscribe = subscribeToAuth((user) => {
      if (!user) {
        navigate('/login');
      }
    });
    return () => unsubscribe();
  }, [navigate, isLocalDev]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'b') {
        e.preventDefault();
        setSidebarOpen((prev) => !prev);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        forceSave();
        toast({
          title: 'Saved',
          description: 'All changes have been saved.',
          duration: 2000,
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [forceSave, toast]);

  useEffect(() => {
    if (currentPageId) {
      updateLastOpened(currentPageId);
    }
  }, [currentPageId, updateLastOpened]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
        return e.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const handleSelectPage = (pageId: string | null) => {
    if (pageId) {
      setCurrentPageId(pageId);
      if (isMobile) {
        setSidebarOpen(false);
      }
      if (isAnalyticsView || isSearchView || isWebhooksView) {
        navigate('/app');
      }
    } else {
      setCurrentPageId(null);
      navigate('/app');
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-screen bg-white dark:bg-[#1e1e1e] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          <p className="text-gray-500 dark:text-gray-400 text-sm">Loading workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-white dark:bg-[#1e1e1e] overflow-hidden">
      <button
        onClick={() => setSidebarOpen(true)}
        className="fixed top-4 left-4 z-30 lg:hidden p-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
      >
        <Menu size={20} className="text-gray-700 dark:text-gray-300" />
      </button>

      <div className="fixed top-4 right-4 z-30 flex items-center gap-2">
        {saveStatus === 'saving' && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 dark:bg-gray-800 rounded-full text-sm text-gray-600 dark:text-gray-300">
            <Loader2 size={14} className="animate-spin" />
            <span>Saving...</span>
          </div>
        )}
        {saveStatus === 'saved' && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-green-50 dark:bg-green-900/30 rounded-full text-sm text-green-600 dark:text-green-400">
            <Check size={14} />
            <span>Saved</span>
          </div>
        )}
        {saveStatus === 'error' && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-red-50 dark:bg-red-900/30 rounded-full text-sm text-red-600 dark:text-red-400 cursor-pointer hover:bg-red-100 dark:hover:bg-red-900/50" onClick={forceSave}>
            <AlertCircle size={14} />
            <span>Save failed - Click to retry</span>
          </div>
        )}
        {hasUnsavedChanges && saveStatus === 'idle' && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-yellow-50 dark:bg-yellow-900/20 rounded-full text-sm text-yellow-700 dark:text-yellow-400">
            <Save size={14} />
            <span>Unsaved changes</span>
          </div>
        )}
      </div>

      <Sidebar
        pages={workspace.pages}
        archivedPages={archivedPages}
        recentPages={recentPages}
        favoritePages={favoritePages}
        currentPageId={currentPageId}
        onSelectPage={handleSelectPage}
        onAddPage={(template) => {
          if (template) {
            addPageFromTemplate(template);
          } else {
            addPage();
          }
        }}
        onDeletePage={(pageId) => {
          if (confirm('Are you sure you want to move this page to trash?')) {
            deletePage(pageId);
          }
        }}
        onRestorePage={(pageId) => restorePage(pageId)}
        onPermanentlyDeletePage={(pageId) => {
          if (confirm('Are you sure you want to permanently delete this page? This action cannot be undone.')) {
            permanentlyDeletePage(pageId);
          }
        }}
        onUpdatePage={(pageId, icon) => updatePageIcon(pageId, icon)}
        onToggleFavorite={toggleFavorite}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
      />

      {isSearchView ? (
        <div className="flex-1 overflow-y-auto bg-gray-50 dark:bg-[#1e1e1e] p-8">
          <AdvancedSearch />
        </div>
      ) : isWebhooksView ? (
        <div className="flex-1 overflow-y-auto bg-gray-50 dark:bg-[#1e1e1e] p-8">
          <WebhookManager />
        </div>
      ) : isAnalyticsView ? (
        <div className="flex-1 h-full overflow-hidden relative">
          <AnalyticsDashboard />
        </div>
      ) : (
        <div className="flex-1 h-full overflow-hidden">
          {currentPage && (
            <div className="h-full">
              <PageEditor
                page={currentPage}
                allPages={workspace.pages}
                onAddBlock={(type) => currentPageId && addBlock(currentPageId, type)}
                onUpdateBlock={(blockId, updates) =>
                  currentPageId && updateBlock(currentPageId, blockId, updates)
                }
                onDeleteBlock={(blockId) =>
                  currentPageId && deleteBlock(currentPageId, blockId)
                }
                onUpdatePageTitle={(title) =>
                  currentPageId && updatePageTitle(currentPageId, title)
                }
                onUpdatePageCover={(url) =>
                  currentPageId && updatePageCover(currentPageId, url || null)
                }
                onUpdatePage={(pageId, updates) => {
                  updatePageProperties(pageId, updates.properties);
                }}
                saveStatus={saveStatus}
                hasUnsavedChanges={hasUnsavedChanges}
                onForceSave={forceSave}
              />
            </div>
          )}
          {!currentPage && !currentPageId && (
            <div className="flex-1 flex flex-col items-center justify-center h-full text-gray-400">
              <div className="text-center max-w-md px-6">
                <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-2">
                  No page selected
                </h2>
                <p className="text-gray-500 dark:text-gray-400 mb-6">
                  Select a page from the sidebar or create a new one to get started
                </p>
                <button
                  onClick={() => addPage()}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-colors text-sm font-medium"
                >
                  Create New Page
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <Toaster />

      {isMobile && (
        <MobileBottomNav
          onNewPage={() => addPage()}
          currentPageId={currentPageId}
        />
      )}
    </div>
  );
};