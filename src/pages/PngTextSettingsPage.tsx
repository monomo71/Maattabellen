import { useEffect, useState } from 'react';
import { PageShell } from '../components/PageShell';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { Input, Label } from '../components/ui/Input';
import type { PngTextSettings } from '../domain/catalog';
import { fetchExportTextSettings, savePngTextSettings } from '../services/apiCatalogService';
import { Save } from 'lucide-react';

const defaultPngTexts: PngTextSettings = {
  eyebrow: 'JJ Footwear maattabel',
  noDrawingText: 'Geen tekening',
  footerLine1: 'De stretch-kolommen tonen de uiteindelijke omvang inclusief rek van het elastische materiaal.',
  footerLine2: 'Voorbeeld: meet de laars 30 cm en rekt deze 2 cm mee, dan staat er 32 cm in de tabel.',
};

export function PngTextSettingsPage() {
  const [texts, setTexts] = useState<PngTextSettings>(defaultPngTexts);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    fetchExportTextSettings()
      .then((settings) => setTexts(settings.pngTexts))
      .catch(() => undefined);
  }, []);

  async function handleSave() {
    try {
      const savedTexts = await savePngTextSettings(texts);
      setTexts(savedTexts);
      setStatus('PNG teksten opgeslagen.');
    } catch {
      setStatus('Opslaan mislukt. Controleer of de API server draait.');
    }
  }

  return (
    <PageShell title="PNG teksten" description="Teksten voor de PNG productafbeelding van 940 x 1250 pixels.">
      <Card>
        <CardHeader
          title="PNG exportteksten"
          description="Deze teksten worden gebruikt bij nieuwe PNG exports. Bestaande bestanden worden niet automatisch aangepast."
        />
        <CardContent>
          <div className="space-y-4">
            <TextInput
              id="png-eyebrow"
              label="Bovenregel"
              value={texts.eyebrow}
              onChange={(value) => setTexts((current) => ({ ...current, eyebrow: value }))}
            />
            <TextInput
              id="png-no-drawing"
              label="Tekst als er geen tekening is"
              value={texts.noDrawingText}
              onChange={(value) => setTexts((current) => ({ ...current, noDrawingText: value }))}
            />
            <TextArea
              id="png-footer-1"
              label="Uitleg onder tabel - regel 1"
              value={texts.footerLine1}
              onChange={(value) => setTexts((current) => ({ ...current, footerLine1: value }))}
            />
            <TextArea
              id="png-footer-2"
              label="Uitleg onder tabel - regel 2"
              value={texts.footerLine2}
              onChange={(value) => setTexts((current) => ({ ...current, footerLine2: value }))}
            />
            <Button type="button" onClick={handleSave}>
              <Save className="h-4 w-4" />
              PNG teksten opslaan
            </Button>
            {status ? <div className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-700">{status}</div> : null}
          </div>
        </CardContent>
      </Card>
    </PageShell>
  );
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
