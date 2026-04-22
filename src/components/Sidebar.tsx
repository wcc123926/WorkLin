import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Search,
  Settings,
  X,
  FileText,
  Home,
  Star,
  Trash2,
  Moon,
  Sun,
  BarChart2,
  RotateCcw,
  Trash,
  Layers,
  LogOut,
  Clock,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Page } from '../types/workspace';
import { Template } from '../types/template';
import { TemplateGallery } from './templates/TemplateGallery';
import { motion, AnimatePresence } from 'framer-motion';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase/config';

import { useToast } from '../hooks/use-toast';
import { useDarkMode } from '../hooks/useDarkMode';
import { IconPicker } from './ui/icon-picker';
import { usePageSearch } from '../hooks/use-page-search';
import { Logo } from './Logo';
import { EmptyState } from './ui/empty-state';

interface SidebarProps {
  pages: Page[];
  archivedPages?: Page[];
  recentPages?: Page[];
  favoritePages?: Page[];
  currentPageId: string | null;
  onSelectPage: (pageId: string | null) => void;
  onAddPage: (template?: Template) => void;
  onDeletePage: (pageId: string) => void;
  onRestorePage?: (pageId: string) => void;
  onPermanentlyDeletePage?: (pageId: string) => void;
  onUpdatePage?: (pageId: string, newIcon: string) => void;
  onToggleFavorite?: (pageId: string) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
}

const HighlightedText = ({ text, highlight }: { text: string; highlight: string }) => {
  if (!highlight.trim()) {
    return <span className="truncate">{text}</span>;
  }

  const escapedHighlight = highlight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escapedHighlight})`, 'gi'));
  return (
    <span className="truncate">
      {parts.map((part, i) =>
        part.toLowerCase() === highlight.toLowerCase() ? (
          <span key={i} className="bg-yellow-200 dark:bg-yellow-900/50 text-gray-900 dark:text-gray-100 rounded-[2px] px-0.5">{part}</span>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </span>
  );
};

interface PageItemProps {
  page: Page;
  isSelected: boolean;
  searchQuery: string;
  onSelect: () => void;
  onDelete?: () => void;
  onToggleFavorite?: () => void;
  onUpdateIcon?: (pageId: string, icon: string) => void;
  showFavorite?: boolean;
}

const PageItem: React.FC<PageItemProps> = ({
  page,
  isSelected,
  searchQuery,
  onSelect,
  onDelete,
  onToggleFavorite,
  onUpdateIcon,
  showFavorite = true,
}) => {
  return (
    <motion.div
      key={page.id}
      whileHover={{ x: 2 }}
      className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all ${isSelected
        ? 'bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/30 dark:to-indigo-900/30 text-blue-700 dark:text-blue-300 shadow-sm'
        : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800'
        }`}
      onClick={onSelect}
    >
      <div onClick={(e) => e.stopPropagation()}>
        <IconPicker onChange={(icon) => onUpdateIcon?.(page.id, icon)}>
          <span className="text-base flex-shrink-0 hover:bg-gray-200 dark:hover:bg-gray-700 rounded p-0.5 transition-colors cursor-pointer">
            {page.icon}
          </span>
        </IconPicker>
      </div>

      <span className="flex-1 text-sm font-medium truncate">
        <HighlightedText text={page.title} highlight={searchQuery} />
      </span>

      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        {showFavorite && onToggleFavorite && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite();
            }}
            className={`p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-all ${page.isFavorite ? 'text-yellow-500' : 'text-gray-400 hover:text-yellow-500'
              }`}
            title={page.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <Star size={14} fill={page.isFavorite ? 'currentColor' : 'none'} />
          </button>
        )}
        {onDelete && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 rounded transition-all text-gray-400 hover:text-red-600 dark:hover:text-red-400"
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>
    </motion.div>
  );
};

interface SectionProps {
  title: string;
  icon: React.ReactNode;
  pages: Page[];
  currentPageId: string | null;
  searchQuery: string;
  onSelectPage: (pageId: string) => void;
  onDeletePage?: (pageId: string) => void;
  onToggleFavorite?: (pageId: string) => void;
  onUpdatePage?: (pageId: string, icon: string) => void;
  showFavorite?: boolean;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
}

const PageSection: React.FC<SectionProps> = ({
  title,
  icon,
  pages,
  currentPageId,
  searchQuery,
  onSelectPage,
  onDeletePage,
  onToggleFavorite,
  onUpdatePage,
  showFavorite = true,
  collapsible = false,
  defaultCollapsed = false,
}) => {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  if (pages.length === 0 && searchQuery) {
    return null;
  }

  return (
    <div className="mb-3">
      <button
        onClick={() => collapsible && setCollapsed(!collapsed)}
        className={`w-full flex items-center gap-2 px-2 py-2 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider ${collapsible ? 'cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-800 rounded-lg' : ''
          }`}
      >
        {collapsible && (
          collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />
        )}
        {!collapsible && icon}
        {collapsible && icon}
        <span>{title}</span>
        <span className="ml-auto text-xs bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded-full">
          {pages.length}
        </span>
      </button>
      {(!collapsible || !collapsed) && pages.length > 0 && (
        <div className="space-y-1">
          {pages.map((page) => (
            <PageItem
              key={page.id}
              page={page}
              isSelected={currentPageId === page.id}
              searchQuery={searchQuery}
              onSelect={() => onSelectPage(page.id)}
              onDelete={onDeletePage ? () => onDeletePage(page.id) : undefined}
              onToggleFavorite={onToggleFavorite ? () => onToggleFavorite(page.id) : undefined}
              onUpdateIcon={onUpdatePage}
              showFavorite={showFavorite}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({
  pages,
  archivedPages = [],
  recentPages = [],
  favoritePages = [],
  currentPageId,
  onSelectPage,
  onAddPage,
  onDeletePage,
  onRestorePage,
  onPermanentlyDeletePage,
  onUpdatePage,
  onToggleFavorite,
  sidebarOpen,
  setSidebarOpen,
}) => {
  const { toast } = useToast();
  const { isDark, toggleDarkMode } = useDarkMode();
  const { searchQuery, setSearchQuery, filteredPages, sortOrder, setSortOrder, inputRef } = usePageSearch(pages);
  const navigate = useNavigate();
  const [showTemplates, setShowTemplates] = useState(false);
  const [showTrash, setShowTrash] = useState(false);

  const filteredRecentPages = useMemo(() => {
    if (!searchQuery.trim()) return recentPages.slice(0, 10);
    return recentPages.filter((page) =>
      page.title.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [recentPages, searchQuery]);

  const filteredFavoritePages = useMemo(() => {
    if (!searchQuery.trim()) return favoritePages;
    return favoritePages.filter((page) =>
      page.title.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [favoritePages, searchQuery]);

  const showSearchResults = searchQuery.trim().length > 0;

  useEffect(() => {
    if (!sidebarOpen) {
      inputRef.current?.blur();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    }
  }, [sidebarOpen, inputRef]);

  const handleCreatePage = (template?: Template) => {
    onAddPage(template);
    setShowTemplates(false);
    toast({
      title: "Page created",
      description: template && template.id !== 'blank' ? `Created from ${template.name}` : "A new page has been added to your workspace.",
      duration: 3000,
    });
  };

  const handleDeletePage = (pageId: string) => {
    onDeletePage(pageId);
    toast({
      title: "Page moved to trash",
      description: "The page has been moved to trash. You can restore it later.",
      duration: 3000,
      variant: "destructive",
    });
  };

  const handleRestorePage = (pageId: string) => {
    if (onRestorePage) {
      onRestorePage(pageId);
      toast({
        title: "Page restored",
        description: "The page has been restored from trash.",
        duration: 3000,
      });
    }
  };

  const handlePermanentlyDeletePage = (pageId: string) => {
    if (onPermanentlyDeletePage) {
      onPermanentlyDeletePage(pageId);
      toast({
        title: "Page permanently deleted",
        description: "The page has been permanently deleted.",
        duration: 3000,
        variant: "destructive",
      });
    }
  };

  const handleToggleFavorite = (pageId: string) => {
    if (onToggleFavorite) {
      const page = pages.find(p => p.id === pageId);
      const wasFavorite = page?.isFavorite;
      onToggleFavorite(pageId);
      toast({
        title: wasFavorite ? "Removed from favorites" : "Added to favorites",
        description: wasFavorite ? "The page has been removed from your favorites." : "The page has been added to your favorites.",
        duration: 2000,
      });
    }
  };

  const handleSettings = () => {
    navigate('/app/settings');
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      toast({
        title: "Logged out",
        description: "You have been successfully logged out.",
        duration: 3000,
      });
      navigate('/login');
    } catch (error) {
      console.error('Logout error:', error);
      toast({
        title: "Logout failed",
        description: "There was an error logging out. Please try again.",
        variant: "destructive",
        duration: 3000,
      });
    }
  };

  return (
    <>
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      <motion.aside
        initial={false}
        animate={{ x: sidebarOpen ? 0 : -280 }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="fixed lg:static inset-y-0 left-0 z-50 w-72 bg-white dark:bg-slate-900 border-r border-gray-200/50 dark:border-slate-800/50 flex flex-col h-screen shadow-lg"
      >
        <div className="p-4 border-b border-gray-200/50 dark:border-slate-800/50 flex items-center justify-between bg-gradient-to-r from-blue-50/50 to-indigo-50/50 dark:from-slate-900 dark:to-slate-900">
          <Logo size={40} />
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors">
            <X size={18} className="text-gray-600 dark:text-gray-400" />
          </button>
        </div>

        <div className="p-3 space-y-2 border-b border-gray-200 dark:border-gray-800">
          <button
            onClick={() => setShowTemplates(true)}
            className="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            <Plus size={18} />
            <span>New Page</span>
          </button>
          <button
            onClick={() => inputRef.current?.focus()}
            className="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            <Search size={18} />
            <span>Search</span>
            <span className="ml-auto text-xs text-gray-400">⌘K</span>
          </button>
        </div>

        <div className="p-3 border-b border-gray-200 dark:border-gray-800">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              ref={inputRef}
              type="text"
              placeholder="Search pages..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-gray-100 placeholder:text-gray-400"
            />
          </div>
          {!showSearchResults && (
            <div className="flex items-center justify-end mt-2 gap-2">
              <span className="text-xs text-gray-400">Sort by:</span>
              <button
                onClick={() => setSortOrder(sortOrder === 'recent' ? 'title' : 'recent')}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                {sortOrder === 'recent' ? 'Recently edited' : 'Alphabetical'}
              </button>
            </div>
          )}
        </div>

        <div className="px-3 pb-3 border-b border-gray-200/50 dark:border-slate-800/50">
          <div className="space-y-1">
            <button
              onClick={() => {
                navigate('/app');
                onSelectPage(null);
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800 rounded-xl transition-all hover:scale-[1.02]"
            >
              <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-slate-800 flex items-center justify-center">
                <Home size={16} className="text-gray-600 dark:text-gray-400" />
              </div>
              <span>Home</span>
            </button>
            <button
              onClick={() => navigate('/app/search')}
              className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800 rounded-xl transition-all hover:scale-[1.02]"
            >
              <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-slate-800 flex items-center justify-center">
                <Search size={16} className="text-gray-600 dark:text-gray-400" />
              </div>
              <span>Advanced Search</span>
            </button>

            <button
              onClick={() => navigate('/app/analytics')}
              className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800 rounded-xl transition-all hover:scale-[1.02]"
            >
              <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-slate-800 flex items-center justify-center">
                <BarChart2 size={16} className="text-gray-600 dark:text-gray-400" />
              </div>
              <span>Analytics</span>
            </button>

            <button
              onClick={() => setShowTrash(!showTrash)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-xl transition-all hover:scale-[1.02] ${showTrash
                ? 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400'
                : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800'
                }`}
            >
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${showTrash
                ? 'bg-red-100 dark:bg-red-900/30'
                : 'bg-gray-100 dark:bg-slate-800'
                }`}>
                <Trash2 size={16} className={showTrash ? 'text-red-600 dark:text-red-400' : 'text-gray-600 dark:text-gray-400'} />
              </div>
              <span>Trash</span>
              {archivedPages.length > 0 && (
                <span className="ml-auto text-xs bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 px-2 py-0.5 rounded-full">
                  {archivedPages.length}
                </span>
              )}
            </button>

          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3">
          {showTrash ? (
            <>
              <div className="px-2 py-2 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                Trash ({archivedPages.length})
              </div>
              {archivedPages.length === 0 ? (
                <div className="text-center py-12 px-2">
                  <EmptyState
                    variant="compact"
                    title="Trash is empty"
                    description="Deleted pages will appear here."
                    icon={<Trash2 size={20} />}
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  {archivedPages.map((page) => (
                    <motion.div
                      key={page.id}
                      whileHover={{ x: 2 }}
                      className="group flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800"
                      onClick={() => onSelectPage(page.id)}
                    >
                      <span className="text-base flex-shrink-0 opacity-50">
                        {page.icon}
                      </span>
                      <span className="flex-1 text-sm font-medium truncate line-through opacity-60">
                        {page.title}
                      </span>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {onRestorePage && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRestorePage(page.id);
                            }}
                            className="p-1 hover:bg-green-100 dark:hover:bg-green-900/30 rounded transition-all text-gray-400 hover:text-green-600 dark:hover:text-green-400"
                            title="Restore"
                          >
                            <RotateCcw size={14} />
                          </button>
                        )}
                        {onPermanentlyDeletePage && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePermanentlyDeletePage(page.id);
                            }}
                            className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 rounded transition-all text-gray-400 hover:text-red-600 dark:hover:text-red-400"
                            title="Permanently delete"
                          >
                            <Trash size={14} />
                          </button>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </>
          ) : showSearchResults ? (
            <>
              <PageSection
                title="Search Results"
                icon={<FileText size={14} />}
                pages={filteredPages}
                currentPageId={currentPageId}
                searchQuery={searchQuery}
                onSelectPage={(id) => onSelectPage(id)}
                onDeletePage={handleDeletePage}
                onToggleFavorite={handleToggleFavorite}
                onUpdatePage={onUpdatePage}
              />
              {filteredRecentPages.length > 0 && (
                <PageSection
                  title="Recent (in results)"
                  icon={<Clock size={14} />}
                  pages={filteredRecentPages}
                  currentPageId={currentPageId}
                  searchQuery={searchQuery}
                  onSelectPage={(id) => onSelectPage(id)}
                  onDeletePage={handleDeletePage}
                  onToggleFavorite={handleToggleFavorite}
                  onUpdatePage={onUpdatePage}
                />
              )}
              {filteredFavoritePages.length > 0 && (
                <PageSection
                  title="Favorites (in results)"
                  icon={<Star size={14} />}
                  pages={filteredFavoritePages}
                  currentPageId={currentPageId}
                  searchQuery={searchQuery}
                  onSelectPage={(id) => onSelectPage(id)}
                  onDeletePage={handleDeletePage}
                  onToggleFavorite={handleToggleFavorite}
                  onUpdatePage={onUpdatePage}
                />
              )}
              {filteredPages.length === 0 && filteredRecentPages.length === 0 && filteredFavoritePages.length === 0 && (
                <div className="text-center py-12 px-2">
                  <EmptyState
                    variant="compact"
                    title="No pages found"
                    description="Try a different search."
                    actionLabel="Clear search"
                    onAction={() => {
                      setSearchQuery('');
                      inputRef.current?.focus();
                    }}
                    icon={<FileText size={20} />}
                  />
                </div>
              )}
            </>
          ) : (
            <>
              {filteredFavoritePages.length > 0 && (
                <PageSection
                  title="Favorites"
                  icon={<Star size={14} />}
                  pages={filteredFavoritePages}
                  currentPageId={currentPageId}
                  searchQuery={searchQuery}
                  onSelectPage={(id) => onSelectPage(id)}
                  onDeletePage={handleDeletePage}
                  onToggleFavorite={handleToggleFavorite}
                  onUpdatePage={onUpdatePage}
                  collapsible
                  defaultCollapsed={false}
                />
              )}

              {filteredRecentPages.length > 0 && (
                <PageSection
                  title="Recent"
                  icon={<Clock size={14} />}
                  pages={filteredRecentPages}
                  currentPageId={currentPageId}
                  searchQuery={searchQuery}
                  onSelectPage={(id) => onSelectPage(id)}
                  onDeletePage={handleDeletePage}
                  onToggleFavorite={handleToggleFavorite}
                  onUpdatePage={onUpdatePage}
                  collapsible
                  defaultCollapsed={false}
                />
              )}

              <PageSection
                title="All Pages"
                icon={<Layers size={14} />}
                pages={filteredPages}
                currentPageId={currentPageId}
                searchQuery={searchQuery}
                onSelectPage={(id) => onSelectPage(id)}
                onDeletePage={handleDeletePage}
                onToggleFavorite={handleToggleFavorite}
                onUpdatePage={onUpdatePage}
              />

              {filteredPages.length === 0 && filteredFavoritePages.length === 0 && filteredRecentPages.length === 0 && (
                <div className="text-center py-12 px-2">
                  <EmptyState
                    variant="compact"
                    title="No pages yet"
                    description="Create your first page to get started."
                    actionLabel="New Page"
                    onAction={() => handleCreatePage()}
                    icon={<FileText size={20} />}
                  />
                </div>
              )}
            </>
          )}
        </div>

        <div className="border-t border-gray-200 dark:border-gray-800 p-2 space-y-1">
          <button
            onClick={toggleDarkMode}
            className="w-full flex items-center gap-2 px-2 py-1.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-md transition-colors"
          >
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
            <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
          </button>

          <button
            onClick={handleSettings}
            className="w-full flex items-center gap-2 px-2 py-1.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-md transition-colors"
          >
            <Settings size={16} />
            <span>Settings</span>
          </button>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-2 py-1.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md transition-colors"
          >
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </motion.aside>

      <TemplateGallery
        isOpen={showTemplates}
        onClose={() => setShowTemplates(false)}
        onSelectTemplate={handleCreatePage}
      />
    </>
  );
};
