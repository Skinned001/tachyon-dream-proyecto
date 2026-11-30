import { useMemo, useRef, useState } from 'react';
import { AtSign, X } from 'lucide-react';
import type { CoauthorCandidate } from '../../api/articulos.api';

interface CoauthorsMentionInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  candidates: CoauthorCandidate[];
  placeholder?: string;
  inputClassName?: string;
  disabled?: boolean;
}

const parseNames = (raw: string): string[] =>
  Array.from(
    new Set(
      raw
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0 && !item.startsWith('@')),
    ),
  );

const getInitials = (candidate: CoauthorCandidate): string =>
  `${candidate.first_name.charAt(0)}${candidate.last_name.charAt(0)}`.toUpperCase() ||
  candidate.username.slice(0, 2).toUpperCase();

export const CoauthorsMentionInput = ({
  value,
  onChange,
  candidates,
  placeholder = 'Escribí @ para elegir usuarios o separá nombres por coma...',
  inputClassName = '',
  disabled = false,
}: CoauthorsMentionInputProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [cursorPosition, setCursorPosition] = useState(value.length);
  const [isFocused, setIsFocused] = useState(false);

  const selectedNames = useMemo(() => parseNames(value), [value]);

  const mentionMatch = useMemo(() => {
    const pos = Math.min(cursorPosition, value.length);
    const beforeCursor = value.slice(0, pos);
    const match = /(?:^|[\s,])@([^,@]*)$/.exec(beforeCursor);
    if (!match) return null;
    const atIndex = beforeCursor.lastIndexOf('@');
    return {
      query: (match[1] ?? '').trim().toLocaleLowerCase('es'),
      start: atIndex,
      end: pos,
    };
  }, [cursorPosition, value]);

  const filteredCandidates = useMemo(() => {
    if (!mentionMatch) return [];
    const selectedSet = new Set(
      selectedNames.map((name) => name.toLocaleLowerCase('es')),
    );

    return candidates
      .filter((candidate) => !selectedSet.has(candidate.fullName.toLocaleLowerCase('es')))
      .filter((candidate) => {
        if (!mentionMatch.query) return true;
        const searchable = [
          candidate.fullName,
          candidate.username,
          candidate.specialtyName ?? '',
        ]
          .join(' ')
          .toLocaleLowerCase('es');
        return searchable.includes(mentionMatch.query);
      })
      .slice(0, 8);
  }, [candidates, mentionMatch, selectedNames]);

  const showDropdown = isFocused && mentionMatch !== null;

  const insertCandidate = (candidate: CoauthorCandidate) => {
    if (!mentionMatch) return;
    const beforeAt = value.slice(0, mentionMatch.start).replace(/[\s,]+$/, '');
    const afterCursor = value.slice(mentionMatch.end).replace(/^[\s,]+/, '');
    const parts = [beforeAt, candidate.fullName, afterCursor].filter(Boolean);
    const nextValue = `${parts.join(', ')}, `;
    onChange(nextValue);
    setCursorPosition(nextValue.length);
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(nextValue.length, nextValue.length);
    });
  };

  const handleRemoveName = (nameToRemove: string) => {
    const remaining = selectedNames.filter((name) => name !== nameToRemove);
    onChange(remaining.length > 0 ? `${remaining.join(', ')}, ` : '');
  };

  const handleTriggerMention = () => {
    if (disabled) return;
    const trimmed = value.trimEnd();
    const needsSeparator =
      trimmed.length > 0 && !trimmed.endsWith(',') && !trimmed.endsWith('@');
    const nextValue = trimmed.endsWith('@')
      ? value
      : needsSeparator
        ? `${trimmed}, @`
        : `${trimmed}${trimmed.endsWith(',') ? ' ' : ''}@`;
    onChange(nextValue);
    setIsFocused(true);
    setCursorPosition(nextValue.length);
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(nextValue.length, nextValue.length);
    });
  };

  return (
    <div className="relative">
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          disabled={disabled}
          value={value}
          onFocus={(event) => {
            setIsFocused(true);
            setCursorPosition(
              event.currentTarget.selectionStart ?? value.length,
            );
          }}
          onBlur={() => {
            window.setTimeout(() => setIsFocused(false), 150);
          }}
          onChange={(event) => {
            onChange(event.target.value);
            setCursorPosition(
              event.target.selectionStart ?? event.target.value.length,
            );
          }}
          onClick={(event) => {
            setCursorPosition(
              event.currentTarget.selectionStart ?? value.length,
            );
          }}
          onKeyUp={(event) => {
            setCursorPosition(
              event.currentTarget.selectionStart ?? value.length,
            );
          }}
          onKeyDown={(event) => {
            if (
              showDropdown &&
              filteredCandidates.length > 0 &&
              (event.key === 'Enter' || event.key === 'Tab')
            ) {
              event.preventDefault();
              insertCandidate(filteredCandidates[0]);
            }
          }}
          placeholder={placeholder}
          autoComplete="off"
          className={`${inputClassName} pr-10`.trim()}
        />
        <button
          type="button"
          disabled={disabled || candidates.length === 0}
          onMouseDown={(event) => event.preventDefault()}
          onClick={handleTriggerMention}
          title="Mencionar usuario registrado con @"
          aria-label="Mencionar usuario con @"
          className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#087d70] transition hover:bg-[#e1f3eb] disabled:opacity-40"
        >
          <AtSign size={15} />
        </button>
      </div>

      {showDropdown && (
        <div
          role="listbox"
          aria-label="Usuarios disponibles para mencionar"
          className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-[#b9d8ca] bg-white py-1.5 shadow-[0_14px_35px_rgba(23,61,59,.16)]"
        >
          {filteredCandidates.length > 0 ? (
            filteredCandidates.map((candidate) => (
              <button
                key={candidate.id}
                type="button"
                role="option"
                aria-selected={false}
                onMouseDown={(event) => {
                  event.preventDefault();
                  insertCandidate(candidate);
                }}
                className="flex w-full items-center gap-3 px-3.5 py-2 text-left transition hover:bg-[#edf8f3]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#d4f2e6] text-[11px] font-bold text-[#07584f]">
                  {getInitials(candidate)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-[#173d3b]">
                    {candidate.fullName}
                  </span>
                  <span className="block truncate text-[11px] text-[#52766d]">
                    @{candidate.username}
                    {candidate.specialtyName ? ` · ${candidate.specialtyName}` : ''}
                  </span>
                </span>
              </button>
            ))
          ) : (
            <p className="px-3.5 py-2.5 text-xs text-[#668079]">
              No hay usuarios disponibles que coincidan con &quot;{mentionMatch?.query}&quot;.
            </p>
          )}
        </div>
      )}

      {selectedNames.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {selectedNames.map((name) => (
            <span
              key={name}
              className="inline-flex items-center gap-1 rounded-full border border-[#b9e2d2] bg-[#e8f5f1] px-2.5 py-1 text-[11px] font-medium text-[#07584f]"
            >
              {name}
              <button
                type="button"
                disabled={disabled}
                onClick={() => handleRemoveName(name)}
                aria-label={`Quitar a ${name}`}
                className="rounded-full p-0.5 text-[#385f56] hover:bg-[#cfeae0] hover:text-[#173d3b]"
              >
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
