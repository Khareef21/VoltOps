import React, { useEffect, useRef } from 'react';
import { CloseIcon, SearchIcon } from './Icons.jsx';

export function HeaderSearch({
  value,
  onChange,
  isOpen,
  onOpenChange,
  onSubmitSearch,
  placeholder = 'Search vehicles, bay, status…',
}) {
  const inputRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        if (value) {
          onChange('');
        } else {
          onOpenChange(false);
        }
      }
    };
    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target) && !value) {
        onOpenChange(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [isOpen, value, onChange, onOpenChange]);

  const handleClear = () => {
    onChange('');
    if (inputRef.current) inputRef.current.focus();
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    onSubmitSearch?.();
  };

  return (
    <form
      ref={containerRef}
      className={`header-search${isOpen || value ? ' open' : ''}`}
      onSubmit={handleFormSubmit}
      role="search"
      aria-label="Search fleet vehicles"
    >
      <button
        type="button"
        className="header-search-trigger"
        onClick={() => {
          if (isOpen && !value) {
            onOpenChange(false);
          } else {
            onOpenChange(true);
            inputRef.current?.focus();
          }
        }}
        aria-label={isOpen ? 'Focus vehicle search' : 'Open vehicle search'}
        aria-expanded={Boolean(isOpen || value)}
      >
        <SearchIcon size={17} />
      </button>
      <input
        ref={inputRef}
        type="search"
        className="header-search-input"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          if (!isOpen) onOpenChange(true);
        }}
        placeholder={placeholder}
        aria-label="Search vehicles by ID, bay, priority, or status"
        tabIndex={isOpen || value ? 0 : -1}
      />
      {(value || isOpen) && (
        <button
          type="button"
          className="header-search-clear"
          onClick={() => {
            if (value) {
              handleClear();
            } else {
              onOpenChange(false);
            }
          }}
          aria-label={value ? 'Clear search' : 'Close search'}
        >
          <CloseIcon size={15} />
        </button>
      )}
    </form>
  );
}
