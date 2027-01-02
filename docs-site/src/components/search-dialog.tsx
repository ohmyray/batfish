import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { createPortal } from 'react-dom';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import { getSiteStrings, type Locale } from '../i18n';
import { SearchIcon } from './icons';
import {
  highlightText,
  searchDocuments,
  tokenizeSearchQuery,
  type SearchDocument,
  type SearchIndex
} from '../search';

const cachedDocuments = new Map<Locale, SearchDocument[]>();
const pendingIndexes = new Map<Locale, Promise<SearchDocument[]>>();

function loadSearchDocuments(locale: Locale): Promise<SearchDocument[]> {
  const cached = cachedDocuments.get(locale);
  if (cached) return Promise.resolve(cached);
  const pending = pendingIndexes.get(locale);
  if (pending) return pending;
  const indexUrl =
    locale === 'zh' ? '/zh/search-index.json' : '/search-index.json';
  const request = fetch(prefixUrl(indexUrl))
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Failed to load search index (${response.status})`);
      }
      return response.json() as Promise<SearchIndex>;
    })
    .then((index) => {
      const documents = Array.isArray(index.documents) ? index.documents : [];
      cachedDocuments.set(locale, documents);
      pendingIndexes.delete(locale);
      return documents;
    })
    .catch((error) => {
      pendingIndexes.delete(locale);
      throw error;
    });
  pendingIndexes.set(locale, request);
  return request;
}

function Highlighted(props: { text: string; tokens: string[] }) {
  return (
    <>
      {highlightText(props.text, props.tokens).map((part, index) =>
        part.match ? (
          <mark key={index}>{part.text}</mark>
        ) : (
          <React.Fragment key={index}>{part.text}</React.Fragment>
        )
      )}
    </>
  );
}

export function openDocsSearch() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('batfish:open-search'));
  }
}

export function DocsSearch(props: { locale?: Locale }) {
  const locale = props.locale || 'en';
  const strings = getSiteStrings(locale);
  const searchStrings = strings.search;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [documents, setDocuments] = useState<SearchDocument[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const resultRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const previousLocaleRef = useRef(locale);

  const openDialog = useCallback(() => {
    setOpen(true);
    loadSearchDocuments(locale).catch(() => {
      // The dialog shows a retry state if eager loading fails.
    });
  }, [locale]);

  useEffect(() => {
    // Reset dialog data only when actually switching between English and
    // Chinese. Fast Refresh re-runs effects after editing this component, and
    // a ref survives that refresh, so the current query is kept in place.
    if (previousLocaleRef.current === locale) return;
    previousLocaleRef.current = locale;
    // oxlint-disable-next-line react/set-state-in-effect
    setDocuments(null);
    setQuery('');
    setLoadError(false);
    setActiveIndex(0);
    setLoadAttempt(0);
  }, [locale]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (open) setOpen(false);
        else openDialog();
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [open, openDialog]);

  useEffect(() => {
    const handleOpenSearch = () => openDialog();
    window.addEventListener('batfish:open-search', handleOpenSearch);
    return () =>
      window.removeEventListener('batfish:open-search', handleOpenSearch);
  }, [openDialog]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const triggerElement = triggerRef.current;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
    const handleDialogKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.getClientRects().length > 0);
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!dialog.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleDialogKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleDialogKeyDown);
      document.body.style.overflow = previousOverflow;
      triggerElement?.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (!open || documents) return;
    let cancelled = false;
    loadSearchDocuments(locale)
      .then((loaded) => {
        if (cancelled) return;
        setDocuments(loaded);
        setLoadError(false);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, documents, loadAttempt, locale]);

  const tokens = useMemo(() => tokenizeSearchQuery(query), [query]);
  const results = useMemo(
    () => (documents ? searchDocuments(documents, query, 10) : []),
    [documents, query]
  );

  useEffect(() => {
    resultRefs.current[activeIndex]?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex]);

  const handleQueryChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(event.target.value);
    setActiveIndex(0);
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (results.length > 0) {
        setActiveIndex((index) => (index + 1) % results.length);
      }
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (results.length > 0) {
        setActiveIndex(
          (index) => (index - 1 + results.length) % results.length
        );
      }
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      resultRefs.current[activeIndex]?.click();
    }
  };

  const handleRetry = () => {
    setLoadError(false);
    setLoadAttempt((attempt) => attempt + 1);
  };

  const trimmedQuery = query.trim();
  const dialog =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="search-overlay"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setOpen(false);
            }}
          >
            <div
              ref={dialogRef}
              className="search-dialog"
              role="dialog"
              aria-modal="true"
              aria-label={searchStrings.dialogAria}
            >
              <div className="search-dialog-header">
                <SearchIcon />
                <input
                  ref={inputRef}
                  className="search-input"
                  type="search"
                  placeholder={searchStrings.placeholder}
                  value={query}
                  onChange={handleQueryChange}
                  onKeyDown={handleInputKeyDown}
                  role="combobox"
                  aria-label={searchStrings.inputAria}
                  aria-expanded={results.length > 0}
                  aria-controls={
                    results.length > 0 ? 'docs-search-results' : undefined
                  }
                  aria-autocomplete="list"
                  aria-activedescendant={
                    results.length > 0
                      ? `docs-search-result-${activeIndex}`
                      : undefined
                  }
                  autoComplete="off"
                  spellCheck={false}
                />
                {query ? (
                  <button
                    type="button"
                    className="search-clear-button"
                    onClick={() => {
                      setQuery('');
                      setActiveIndex(0);
                      inputRef.current?.focus();
                    }}
                    aria-label={searchStrings.clearAria}
                  >
                    <svg
                      viewBox="0 0 16 16"
                      width="13"
                      height="13"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path
                        d="m4 4 8 8M12 4l-8 8"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                ) : null}
                <button
                  type="button"
                  className="search-close-button"
                  onClick={() => setOpen(false)}
                  aria-label={searchStrings.closeAria}
                >
                  <kbd>Esc</kbd>
                </button>
              </div>

              <div className="search-dialog-body">
                {loadError ? (
                  <div className="search-state" role="alert">
                    <div className="search-state-title">
                      {searchStrings.errorTitle}
                    </div>
                    <p>{searchStrings.errorBody}</p>
                    <button
                      type="button"
                      className="search-retry-button"
                      onClick={handleRetry}
                    >
                      {searchStrings.retry}
                    </button>
                  </div>
                ) : !documents ? (
                  <div
                    className="search-state"
                    role="status"
                    aria-live="polite"
                  >
                    {searchStrings.loading}
                  </div>
                ) : !trimmedQuery ? (
                  <div className="search-empty-start">
                    <div className="search-state-title">
                      {searchStrings.emptyTitle}
                    </div>
                    <p className="search-hint-label">{searchStrings.hint}</p>
                    <div className="search-suggestions">
                      {searchStrings.quickSearches.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          className="search-suggestion"
                          onClick={() => {
                            setQuery(suggestion);
                            setActiveIndex(0);
                            inputRef.current?.focus();
                          }}
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : results.length === 0 ? (
                  <div
                    className="search-state"
                    role="status"
                    aria-live="polite"
                  >
                    <div className="search-state-title">
                      {searchStrings.noResultsTitle(trimmedQuery)}
                    </div>
                    <p>{searchStrings.noResultsBody}</p>
                  </div>
                ) : (
                  <>
                    <div
                      className="search-result-meta"
                      role="status"
                      aria-live="polite"
                    >
                      {searchStrings.resultsCount(results.length)}
                    </div>
                    <ul
                      id="docs-search-results"
                      className="search-results"
                      role="listbox"
                      aria-label={searchStrings.resultsAria}
                    >
                      {results.map((result, index) => (
                        <li
                          key={`${result.url}-${result.document.title}`}
                          role="presentation"
                        >
                          <a
                            id={`docs-search-result-${index}`}
                            ref={(element) => {
                              resultRefs.current[index] = element;
                            }}
                            className={`search-result${
                              index === activeIndex ? ' is-active' : ''
                            }`}
                            href={prefixUrl(result.url)}
                            role="option"
                            aria-selected={index === activeIndex}
                            onMouseEnter={() => setActiveIndex(index)}
                            onClick={() => setOpen(false)}
                          >
                            <span className="search-result-heading">
                              <span className="search-result-title">
                                <Highlighted
                                  text={
                                    result.section.heading ||
                                    result.document.title
                                  }
                                  tokens={tokens}
                                />
                              </span>
                              {result.section.heading ? (
                                <span className="search-result-page">
                                  {result.document.title}
                                </span>
                              ) : null}
                            </span>
                            <span className="search-result-snippet">
                              <Highlighted
                                text={
                                  result.snippet || result.document.description
                                }
                                tokens={tokens}
                              />
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>

              <div className="search-dialog-footer">
                <span>
                  <kbd>↑</kbd>
                  <kbd>↓</kbd> {searchStrings.footerNavigate}
                </span>
                <span>
                  <kbd>Enter</kbd> {searchStrings.footerOpen}
                </span>
                <span>
                  <kbd>Esc</kbd> {searchStrings.footerClose}
                </span>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="search-trigger"
        onClick={openDialog}
        onPointerEnter={() => {
          loadSearchDocuments(locale).catch(() => {});
        }}
        onFocus={() => {
          loadSearchDocuments(locale).catch(() => {});
        }}
        aria-label={searchStrings.openAria}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <SearchIcon />
        <span className="search-trigger-label">{searchStrings.trigger}</span>
        <kbd className="search-trigger-shortcut">⌘K</kbd>
      </button>
      {dialog}
    </>
  );
}
