import { useState, useMemo, useRef, useEffect } from 'react';
import { Page } from '../types/workspace';

export type SortOrder = 'recent' | 'title';

export const usePageSearch = (pages: Page[]) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('recent');
  const inputRef = useRef<HTMLInputElement>(null);

  const sortedPages = useMemo(() => {
    const sorted = [...pages];
    if (sortOrder === 'recent') {
      sorted.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    } else {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    }
    return sorted;
  }, [pages, sortOrder]);

  const filteredPages = useMemo(() => {
    if (!searchQuery.trim()) return sortedPages;

    return sortedPages.filter((page) =>
      page.title.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [sortedPages, searchQuery]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return {
    searchQuery,
    setSearchQuery,
    sortOrder,
    setSortOrder,
    filteredPages,
    sortedPages,
    inputRef
  };
};