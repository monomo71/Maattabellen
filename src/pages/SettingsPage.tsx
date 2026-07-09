import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageShell } from '../components/PageShell';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { Input, Label } from '../components/ui/Input';
import { getApiSettings, getTemplateSettings } from '../services/catalogService';
import {
  fetchApiSettings,
  fetchTemplateSettings,
  saveApiSettings,
  saveTemplateSettings,
  testApiSettings,
} from '../services/apiCatalogService';
import { FileText, ImageIcon, Save, TestTube2, Upload } from 'lucide-react';

export function SettingsPage() {
  const fallbackApiSettings = getApiSettings();
  const fallbackTemplateSettings = getTemplateSettings();
  const [apiName, setApiName] = useState(fallbackApiSettings.name);
  const [baseUrl, setBaseUrl] = useState(fallbackApiSettings.baseUrl);
  const [apiKey, setApiKey] = useState(fallbackApiSettings.apiKey);
  const [headerText, setHeaderText] = useState(fallbackTemplateSettings.headerText);
  const [footerText, setFooterText] = useState(fallbackTemplateSettings.footerText);
  const [logoUrl, setLogoUrl] = useState(fallbackTemplateSettings.logoUrl ?? '');
  const [apiStatus, setApiStatus] = useState<string | null>(null);
  const [templateStatus, setTemplateStatus] = useState<string | null>(null);

  useEffect(() => {
    fetchApiSettings()
      .then((settings) => {
        if (settings) {
          setApiName(settings.name);
          setBaseUrl(settings.baseUrl);
          setApiKey(settings.apiKey);
        }
      })
      .catch(() => undefined);

    fetchTemplateSettings()
      .then((settings) => {
        if (settings) {
          setHeaderText(settings.headerText);
          setFooterText(settings.footerText);
          setLogoUrl(settings.logoUrl ?? '');
        }
      })
      .catch(() => undefined);
  }, []);

  async function handleSaveApi() {
    try {
      await saveApiSettings({ name: apiName, baseUrl, apiKey });
      setApiStatus('API instellingen opgeslagen.');
    } catch {
      setApiStatus('Opslaan mislukt. Controleer of de API server draait.');
    }
  }

  async function handleTestApi() {
    try {
      const result = await testApiSettings({ baseUrl, apiKey });
      setApiStatus(result.message ?? `Configuratie geldig voor ${result.host}.`);
    } catch {
      setApiStatus('Test mislukt. Controleer URL en API key.');
    }
  }

  async function handleSaveTemplate() {
    try {
      await saveTemplateSettings({ headerText, footerText, logoUrl });
      setTemplateStatus('PDF template opgeslagen.');
    } catch {
      setTemplateStatus('Opslaan mislukt. Controleer of de API server draait.');
    }
  }

  async function handleLogoFile(file?: File) {
    if (!file) {
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setLogoUrl(dataUrl);
      setTemplateStatus('Logo klaar om op te slaan.');
    } catch {
      setTemplateStatus('Logo uploaden mislukt.');
    }
  }

  return (
    <PageShell
      title="Instellingen"
      description="API URL, API key, logo, PDF-opmaak en andere systeeminstellingen."
    >
      <div className="space-y-4">
        <Card>
          <CardHeader title="Exportteksten" description="Beheer de teksten die op nieuwe PNG en PDF exports komen." />
          <CardContent>
            <div className="grid gap-3 md:grid-cols-2">
              <Link
                to="/settings/png-texts"
                className="flex items-start gap-3 rounded-lg border border-[hsl(var(--border))] bg-white p-4 text-sm transition-colors hover:bg-slate-50"
              >
                <ImageIcon className="mt-0.5 h-5 w-5 text-slate-500" />
                <span>
                  <span className="block font-medium text-slate-900">PNG teksten</span>
                  <span className="mt-1 block text-slate-500">Bovenregel, tekst bij ontbrekende tekening en uitleg onder de tabel.</span>
                </span>
              </Link>
              <Link
                to="/settings/pdf-texts"
                className="flex items-start gap-3 rounded-lg border border-[hsl(var(--border))] bg-white p-4 text-sm transition-colors hover:bg-slate-50"
              >
                <FileText className="mt-0.5 h-5 w-5 text-slate-500" />
                <span>
                  <span className="block font-medium text-slate-900">PDF teksten</span>
                  <span className="mt-1 block text-slate-500">Titel, intro, meetstappen en tekst rondom tekeningen.</span>
                </span>
              </Link>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader title="API configuratie" description="Bron voor de XML productimport." />
            <CardContent>
              <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="api-name">Naam</Label>
                <Input id="api-name" value={apiName} onChange={(event) => setApiName(event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="api-url">API URL</Label>
                <Input id="api-url" placeholder="https://..." value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="api-key">API key</Label>
                <Input id="api-key" type="password" placeholder="API key" value={apiKey} onChange={(event) => setApiKey(event.target.value)} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={handleSaveApi}>
                  <Save className="h-4 w-4" />
                  Opslaan
                </Button>
                <Button variant="secondary" onClick={handleTestApi}>
                  <TestTube2 className="h-4 w-4" />
                  Test verbinding
                </Button>
              </div>
              {apiStatus ? <div className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-700">{apiStatus}</div> : null}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="PDF template" description="Basisinstellingen voor gegenereerde documenten." />
            <CardContent>
              <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="logo">Logo</Label>
                <div className="flex flex-wrap items-center gap-3">
                  {logoUrl ? (
                    <img src={logoUrl} alt="Logo preview" className="h-12 max-w-40 rounded-md border border-slate-200 bg-white object-contain p-2" />
                  ) : null}
                  <Input
                    id="logo"
                    type="file"
                    accept="image/jpeg,image/png,image/svg+xml"
                    onChange={(event) => void handleLogoFile(event.target.files?.[0])}
                  />
                  {logoUrl ? (
                    <Button type="button" variant="secondary" onClick={() => setLogoUrl('')}>
                      <Upload className="h-4 w-4" />
                      Logo verwijderen
                    </Button>
                  ) : null}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="header">Header tekst</Label>
                <Input
                  id="header"
                  placeholder="JJ Footwear maattabel"
                  value={headerText}
                  onChange={(event) => setHeaderText(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="footer">Footer tekst</Label>
                <Input
                  id="footer"
                  placeholder="Controleer altijd de productpagina voor actuele informatie."
                  value={footerText}
                  onChange={(event) => setFooterText(event.target.value)}
                />
              </div>
              <Button onClick={handleSaveTemplate}>
                <Save className="h-4 w-4" />
                Template opslaan
              </Button>
              {templateStatus ? <div className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-700">{templateStatus}</div> : null}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageShell>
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
