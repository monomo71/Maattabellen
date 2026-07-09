import { useEffect, useState } from 'react';
import { PageShell } from '../components/PageShell';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { Input, Label } from '../components/ui/Input';
import type { PdfTextSettings } from '../domain/catalog';
import { fetchExportTextSettings, savePdfTextSettings } from '../services/apiCatalogService';
import { Save } from 'lucide-react';

const defaultPdfTexts: PdfTextSettings = {
  title: 'JJ Footwear maattabel',
  intro: 'Gebruik deze flyer om de juiste schachtwijdte te bepalen.',
  step1: 'Meet de enkelomvang rondom het smalste punt.',
  step1ImageUrl: '',
  step2: 'Meet de kuitomvang op het breedste punt van de kuit.',
  step2ImageUrl: '',
  step3: 'Meet de schachthoogte vanaf de binnenzijde van de voet tot bovenkant schacht.',
  step3ImageUrl: '',
  step4: 'De stretchkolommen tonen de uiteindelijke comfortabele maat inclusief elastische rek.',
  step4ImageUrl: '',
  drawingAttachedText: 'Tekening gekoppeld',
  noDrawingText: 'Geen tekening gekoppeld.',
};

export function PdfTextSettingsPage() {
  const [texts, setTexts] = useState<PdfTextSettings>(defaultPdfTexts);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    fetchExportTextSettings()
      .then((settings) => setTexts(settings.pdfTexts))
      .catch(() => undefined);
  }, []);

  async function handleSave() {
    try {
      const savedTexts = await savePdfTextSettings(texts);
      setTexts(savedTexts);
      setStatus('PDF teksten opgeslagen.');
    } catch {
      setStatus('Opslaan mislukt. Controleer of de API server draait.');
    }
  }

  return (
    <PageShell title="PDF teksten" description="Teksten voor de PDF flyer met meetuitleg.">
      <Card>
        <CardHeader
          title="PDF exportteksten"
          description="Deze teksten worden gebruikt bij nieuwe PDF exports. Bestaande bestanden worden niet automatisch aangepast."
        />
        <CardContent>
          <div className="space-y-4">
            <div className="rounded-md border border-[hsl(var(--border))] bg-slate-50 px-3 py-2 text-sm text-slate-600">
              Ondersteunde opmaak in tekstvelden: <code>&lt;b&gt;vet&lt;/b&gt;</code>,{' '}
              <code>&lt;strong&gt;vet&lt;/strong&gt;</code>, <code>&lt;br&gt;</code>, <code>&lt;/br&gt;</code> en{' '}
              <code>&lt;p&gt;tekst&lt;/p&gt;</code>.
            </div>
            <TextInput
              id="pdf-title"
              label="Titel"
              value={texts.title}
              onChange={(value) => setTexts((current) => ({ ...current, title: value }))}
            />
            <TextArea
              id="pdf-intro"
              label="Intro"
              value={texts.intro}
              onChange={(value) => setTexts((current) => ({ ...current, intro: value }))}
            />
            <TextArea
              id="pdf-step-1"
              label="Meetstap 1"
              value={texts.step1}
              onChange={(value) => setTexts((current) => ({ ...current, step1: value }))}
            />
            <StepImageUpload
              id="pdf-step-1-image"
              label="Afbeelding bij meetstap 1"
              value={texts.step1ImageUrl}
              onChange={(value) => setTexts((current) => ({ ...current, step1ImageUrl: value }))}
            />
            <TextArea
              id="pdf-step-2"
              label="Meetstap 2"
              value={texts.step2}
              onChange={(value) => setTexts((current) => ({ ...current, step2: value }))}
            />
            <StepImageUpload
              id="pdf-step-2-image"
              label="Afbeelding bij meetstap 2"
              value={texts.step2ImageUrl}
              onChange={(value) => setTexts((current) => ({ ...current, step2ImageUrl: value }))}
            />
            <TextArea
              id="pdf-step-3"
              label="Meetstap 3"
              value={texts.step3}
              onChange={(value) => setTexts((current) => ({ ...current, step3: value }))}
            />
            <StepImageUpload
              id="pdf-step-3-image"
              label="Afbeelding bij meetstap 3"
              value={texts.step3ImageUrl}
              onChange={(value) => setTexts((current) => ({ ...current, step3ImageUrl: value }))}
            />
            <TextArea
              id="pdf-step-4"
              label="Meetstap 4"
              value={texts.step4}
              onChange={(value) => setTexts((current) => ({ ...current, step4: value }))}
            />
            <StepImageUpload
              id="pdf-step-4-image"
              label="Afbeelding bij meetstap 4"
              value={texts.step4ImageUrl}
              onChange={(value) => setTexts((current) => ({ ...current, step4ImageUrl: value }))}
            />
            <TextInput
              id="pdf-drawing-attached"
              label="Tekst bij gekoppelde tekening"
              value={texts.drawingAttachedText}
              onChange={(value) => setTexts((current) => ({ ...current, drawingAttachedText: value }))}
            />
            <TextInput
              id="pdf-no-drawing"
              label="Tekst als er geen tekening is"
              value={texts.noDrawingText}
              onChange={(value) => setTexts((current) => ({ ...current, noDrawingText: value }))}
            />
            <Button type="button" onClick={handleSave}>
              <Save className="h-4 w-4" />
              PDF teksten opslaan
            </Button>
            {status ? <div className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-700">{status}</div> : null}
          </div>
        </CardContent>
      </Card>
    </PageShell>
  );
}

function StepImageUpload({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value?: string;
  onChange: (value: string) => void;
}) {
  async function handleFile(file?: File) {
    if (!file) {
      return;
    }

    const dataUrl = await readFileAsDataUrl(file);
    onChange(dataUrl);
  }

  return (
    <div className="space-y-2 rounded-lg border border-[hsl(var(--border))] bg-slate-50 p-3">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex flex-wrap items-center gap-3">
        {value ? (
          <img
            src={value}
            alt={label}
            className="h-20 w-28 rounded-md border border-slate-200 bg-white object-contain"
          />
        ) : null}
        <Input
          id={id}
          type="file"
          accept="image/jpeg,image/png"
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
        {value ? (
          <Button type="button" variant="secondary" onClick={() => onChange('')}>
            Verwijderen
          </Button>
        ) : null}
      </div>
      <p className="text-xs text-slate-500">Gebruik bij voorkeur JPG of PNG. Deze afbeelding komt bij de meetstappen op de PDF.</p>
    </div>
  );
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function TextInput({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function TextArea({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={3}
        className="w-full rounded-md border border-[hsl(var(--border))] bg-white px-3 py-2 text-sm outline-none transition-colors placeholder:text-slate-400 focus:border-[hsl(var(--primary))] focus:ring-2 focus:ring-blue-100"
      />
    </div>
  );
}
