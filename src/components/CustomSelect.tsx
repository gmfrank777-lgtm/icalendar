import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

interface CustomSelectProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  direction?: 'down' | 'up';
  align?: 'left' | 'right';
  maxHeightClass?: string;
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  optionClassName?: string;
}

export function CustomSelect({
  value,
  options,
  onChange,
  ariaLabel,
  direction = 'down',
  align = 'left',
  maxHeightClass = 'max-h-36',
  className = '',
  buttonClassName = '',
  menuClassName = '',
  optionClassName = '',
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const curIdx = options.findIndex((o) => o.value === value);
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx =
          curIdx === -1 ? 0 : (curIdx + delta + options.length) % options.length;
        onChange(options[nextIdx].value);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, options, value, onChange]);

  useEffect(() => {
    if (!open || !listboxRef.current) return;
    const activeEl = listboxRef.current.querySelector<HTMLElement>(
      '[aria-selected="true"]'
    );
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [open]);

  const positionClass =
    direction === 'up' ? 'bottom-full mb-1' : 'top-full mt-1';
  const alignClass = align === 'right' ? 'right-0' : 'left-0';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={`w-full inline-flex items-center justify-between gap-1 rounded border border-light-outline-variant/70 bg-light-surface-container-lowest px-2 py-1 text-body-sm text-light-on-surface hover:border-light-primary/60 focus:outline-none focus-visible:ring-1 focus-visible:ring-light-primary focus:border-light-primary transition-colors ${buttonClassName}`}
      >
        <span className="truncate whitespace-nowrap">{selectedOption?.label ?? ''}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-light-on-surface-variant shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-light-primary' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          ref={listboxRef}
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          onClick={(e) => e.stopPropagation()}
          className={`absolute z-50 ${positionClass} ${alignClass} min-w-full ${maxHeightClass} overflow-y-auto rounded border border-light-outline-variant/70 bg-light-surface-container-lowest shadow-md p-1 flex flex-col gap-0.5 ${menuClassName}`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full ${
                  optionClassName.includes('text-center') ? '' : 'text-left'
                } px-2 py-1 rounded-sm text-body-sm whitespace-nowrap transition-colors ${
                  isSelected
                    ? 'bg-holiday-mint-tint text-light-primary font-semibold'
                    : 'text-light-on-surface hover:bg-light-surface-container-low'
                } ${optionClassName}`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
