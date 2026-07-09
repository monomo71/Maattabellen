import { useEffect, useRef, useState } from 'react';
import type { SizeRow } from '../domain/catalog';
import { formatNumber } from '../lib/format';
import { updateSizeRow } from '../services/apiCatalogService';
import { Button } from './ui/Button';
import { Save } from 'lucide-react';

export function SizeRowEditor({
  subgroupTitle,
  row,
  highlighted = false,
  onSaved,
}: {
  subgroupTitle: string;
  row: SizeRow;
  highlighted?: boolean;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState(() => createDraft(row));
  const [status, setStatus] = useState<string | null>(null);
  const lastSavedRef = useRef(serializeDraft(createDraft(row)));
  const savingRef = useRef(false);
  const pendingDraftRef = useRef<ReturnType<typeof createDraft> | null>(null);
  const pendingNotifyRef = useRef(false);

  useEffect(() => {
    const nextDraft = createDraft(row);
    setDraft(nextDraft);
    lastSavedRef.current = serializeDraft(nextDraft);
  }, [
    row.id,
    row.ankleCircumference,
    row.ankleStretch,
    row.calfCircumference,
    row.calfStretch,
    row.shaftHeight,
  ]);

  async function handleSave(nextDraft = draft, options: { notifyParent?: boolean } = {}) {
    if (!row.id) {
      setStatus('Geen database-id.');
      return;
    }

    const serialized = serializeDraft(nextDraft);

    if (serialized === lastSavedRef.current) {
      return;
    }

    if (savingRef.current) {
      pendingDraftRef.current = nextDraft;
      pendingNotifyRef.current = pendingNotifyRef.current || Boolean(options.notifyParent);
      return;
    }

    try {
      savingRef.current = true;
      setStatus('Opslaan...');
      await updateSizeRow(row.id, {
        ...row,
        ankleCircumference: inputToNumber(nextDraft.ankleCircumference),
        ankleStretch: inputToNumber(nextDraft.ankleStretch),
        calfCircumference: inputToNumber(nextDraft.calfCircumference),
        calfStretch: inputToNumber(nextDraft.calfStretch),
        shaftHeight: inputToNumber(nextDraft.shaftHeight),
      });
      lastSavedRef.current = serialized;
      setStatus('Opgeslagen');
      if (options.notifyParent) {
        onSaved();
      }
    } catch {
      setStatus('Mislukt');
    } finally {
      savingRef.current = false;
      const pendingDraft = pendingDraftRef.current;
      const notifyParent = pendingNotifyRef.current;
      pendingDraftRef.current = null;
      pendingNotifyRef.current = false;

      if (pendingDraft && serializeDraft(pendingDraft) !== lastSavedRef.current) {
        void handleSave(pendingDraft, { notifyParent });
      }
    }
  }

  return (
    <tr className={highlighted ? 'bg-blue-50 ring-1 ring-inset ring-blue-200' : undefined}>
      <td className="px-4 py-3 font-medium">{subgroupTitle}</td>
      <td className="px-4 py-3">{row.size}</td>
      <td className="px-4 py-3">
        <MeasurementInput
          value={draft.ankleCircumference}
          placeholder={formatNumber(row.ankleCircumference)}
          onChange={(value) => setDraft({ ...draft, ankleCircumference: value })}
          onBlur={(value) => void handleSave({ ...draft, ankleCircumference: value })}
        />
      </td>
      <td className="px-4 py-3">
        <MeasurementInput
          value={draft.ankleStretch}
          placeholder={formatNumber(row.ankleStretch)}
          onChange={(value) => setDraft({ ...draft, ankleStretch: value })}
          onBlur={(value) => void handleSave({ ...draft, ankleStretch: value })}
        />
      </td>
      <td className="px-4 py-3">
        <MeasurementInput
          value={draft.calfCircumference}
          placeholder={formatNumber(row.calfCircumference)}
          onChange={(value) => setDraft({ ...draft, calfCircumference: value })}
          onBlur={(value) => void handleSave({ ...draft, calfCircumference: value })}
        />
      </td>
      <td className="px-4 py-3">
        <MeasurementInput
          value={draft.calfStretch}
          placeholder={formatNumber(row.calfStretch)}
          onChange={(value) => setDraft({ ...draft, calfStretch: value })}
          onBlur={(value) => void handleSave({ ...draft, calfStretch: value })}
        />
      </td>
      <td className="px-4 py-3">
        <MeasurementInput
          value={draft.shaftHeight}
          placeholder={formatNumber(row.shaftHeight)}
          onChange={(value) => setDraft({ ...draft, shaftHeight: value })}
          onBlur={(value) => void handleSave({ ...draft, shaftHeight: value })}
        />
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={() => void handleSave(draft, { notifyParent: true })} aria-label="Maatregel opslaan">
            <Save className="h-4 w-4" />
          </Button>
          {status ? <span className="text-xs text-slate-500">{status}</span> : null}
        </div>
      </td>
    </tr>
  );
}

function MeasurementInput({
  value,
  placeholder,
  onChange,
  onBlur,
}: {
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  onBlur: (value: string) => void;
}) {
  return (
    <input
      className="h-9 w-24 rounded-md border border-[hsl(var(--border))] bg-white px-2 text-sm outline-none focus:border-[hsl(var(--primary))] focus:ring-2 focus:ring-blue-100"
      inputMode="decimal"
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      onBlur={(event) => onBlur(event.currentTarget.value)}
    />
  );
}

function createDraft(row: SizeRow) {
  return {
    ankleCircumference: numberToInput(row.ankleCircumference),
    ankleStretch: numberToInput(row.ankleStretch),
    calfCircumference: numberToInput(row.calfCircumference),
    calfStretch: numberToInput(row.calfStretch),
    shaftHeight: numberToInput(row.shaftHeight),
  };
}

function serializeDraft(draft: ReturnType<typeof createDraft>) {
  return JSON.stringify(draft);
}

function numberToInput(value?: number) {
  return value == null ? '' : String(value);
}

function inputToNumber(value: string) {
  if (!value.trim()) {
    return undefined;
  }

  const normalized = value.replace(',', '.');
  const number = Number(normalized);

  return Number.isFinite(number) ? number : undefined;
}
