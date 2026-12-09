import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';

interface SmartCatalogInputProps {
  value: string;
  onChange: (val: string) => void;
  suggestions: string[];
  placeholder: string;
  ariaLabel: string;
  newItemHint: string;
  required?: boolean;
  maxLength?: number;
}

export const SmartCatalogInput: React.FC<SmartCatalogInputProps> = ({
  value,
  onChange,
  suggestions,
  placeholder,
  ariaLabel,
  newItemHint,
  required = true,
  maxLength = 150,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return suggestions.slice(0, 10);
    return suggestions.filter((s) => s.toLowerCase().includes(q)).slice(0, 12);
  }, [suggestions, value]);

  const trimmed = value.trim();
  const exactExists = useMemo(
    () => suggestions.some((s) => s.trim().toLowerCase() === trimmed.toLowerCase()),
    [suggestions, trimmed]
  );

  return (
    <div className="space-y-1.5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          required={required}
          maxLength={maxLength}
          value={value}
          onFocus={() => setDropdownOpen(true)}
          onBlur={() => setTimeout(() => setDropdownOpen(false), 160)}
          onChange={(e) => {
            onChange(e.target.value);
            setDropdownOpen(true);
          }}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F2D52] focus:outline-none"
        />
        {value && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChange('');
              setDropdownOpen(true);
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
            aria-label={`Clear ${ariaLabel}`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        {dropdownOpen && filtered.length > 0 && (
          <div className="absolute z-30 mt-1.5 max-h-52 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
            {filtered.map((item) => {
              const isSelected = item.toLowerCase() === trimmed.toLowerCase();
              return (
                <button
                  key={item}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange(item);
                    setDropdownOpen(false);
                  }}
                  className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-xs transition-colors ${
                    isSelected ? 'bg-slate-100 text-[#0F2D52] font-semibold' : 'hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  <span className="truncate">{item}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 ml-2" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {trimmed.length > 0 && !exactExists && (
        <p className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700">
          <Plus className="h-3 w-3 shrink-0" />
          <span>{newItemHint}</span>
        </p>
      )}
    </div>
  );
};
