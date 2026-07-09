import { useState } from 'react';
import { PageShell } from '../components/PageShell';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { parseProductXml } from '../services/xmlImportService';
import { previewConfiguredFeed, previewXmlImport, runConfiguredFeedImport, runXmlImport } from '../services/apiCatalogService';
import type { Product } from '../domain/catalog';
import { FileSearch, RefreshCw } from 'lucide-react';

const sampleXml = `<products>
  <product>
    <id>10001</id>
    <artikelnummer>BORA-XL-ZW-36</artikelnummer>
    <modelnaam>Bora XL</modelnaam>
    <kleur>Zwart</kleur>
    <schachtwijdte>XL schacht</schachtwijdte>
    <categorie>Laarzen</categorie>
    <merk>JJ Footwear</merk>
    <omschrijving>Leren laars met extra brede schacht.</omschrijving>
  </product>
</products>`;

export function ImportPage() {
  const [xml, setXml] = useState(sampleXml);
  const [previewProducts, setPreviewProducts] = useState<Product[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  async function handlePreview() {
    setStatus(null);
    try {
      const result = await previewXmlImport(xml);
      setPreviewProducts(result.products);
      setWarnings(result.warnings);
    } catch {
      const result = parseProductXml(xml);
      setPreviewProducts(result.products);
      setWarnings([...result.warnings, 'API niet bereikbaar, lokale preview parser gebruikt.']);
    }
  }

  async function handleImport() {
    try {
      const result = await runXmlImport(xml);
      setStatus(`${result.created} product(en) aangemaakt, ${result.updated} product(en) bijgewerkt.`);
      setWarnings(result.warnings);
    } catch {
      setStatus('Import mislukt. Controleer of de API server draait en de XML geldig is.');
    }
  }

  async function handleFeedPreview() {
    setStatus('Feed wordt opgehaald...');
    try {
      const result = await previewConfiguredFeed();
      setPreviewProducts(result.products.slice(0, 200));
      setWarnings([
        ...result.warnings,
        `${result.products.length} productregels gevonden. Eerste ${Math.min(result.products.length, 200)} worden getoond.`,
      ]);
      setStatus('Feed preview geladen.');
    } catch {
      setStatus('Feed preview mislukt. Controleer de API instellingen.');
    }
  }

  async function handleFeedImport() {
    setStatus('Feed import loopt...');
    try {
      const result = await runConfiguredFeedImport();
      setStatus(`${result.created} product(en) aangemaakt, ${result.updated} product(en) bijgewerkt vanuit de feed.`);
      setWarnings(result.warnings);
    } catch {
      setStatus('Feed import mislukt. Controleer de API instellingen en feed bereikbaarheid.');
    }
  }

  return (
    <PageShell
      title="Import"
      description="Voorbereiding voor het ophalen, controleren en verwerken van de XML productfeed."
    >
      <div className="grid gap-4 xl:grid-cols-[1fr_1.2fr]">
        <Card>
          <CardHeader title="XML preview" description="Tijdelijke importcontrole tot de API-koppeling actief is." />
          <CardContent>
            <textarea
              className="min-h-[320px] w-full rounded-md border border-[hsl(var(--border))] bg-white p-3 font-mono text-xs leading-5 outline-none focus:border-[hsl(var(--primary))] focus:ring-2 focus:ring-blue-100"
              value={xml}
              onChange={(event) => setXml(event.target.value)}
            />
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={handlePreview}>
                <FileSearch className="h-4 w-4" />
                Preview import
              </Button>
              <Button variant="secondary" type="button" onClick={handleImport}>
                <RefreshCw className="h-4 w-4" />
                XML import starten
              </Button>
              <Button variant="secondary" type="button" onClick={handleFeedPreview}>
                <FileSearch className="h-4 w-4" />
                Feed preview
              </Button>
              <Button variant="secondary" type="button" onClick={handleFeedImport}>
                <RefreshCw className="h-4 w-4" />
                Feed import
              </Button>
            </div>
            {status ? <div className="mt-4 rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-700">{status}</div> : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Importresultaat"
            description={`${previewProducts.length} product(en) gevonden in de huidige XML preview.`}
          />
          <CardContent>
            {warnings.length > 0 ? (
              <div className="mb-4 space-y-2">
                {warnings.map((warning) => (
                  <div key={warning} className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    {warning}
                  </div>
                ))}
              </div>
            ) : null}
            <div className="overflow-hidden rounded-md border border-[hsl(var(--border))]">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Artikel</th>
                    <th className="px-4 py-3">Model</th>
                    <th className="px-4 py-3">Kleur</th>
                    <th className="px-4 py-3">Schacht</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[hsl(var(--border))] bg-white">
                  {previewProducts.map((product) => (
                    <tr key={product.id}>
                      <td className="px-4 py-3 font-medium">{product.articleNumber}</td>
                      <td className="px-4 py-3">{product.modelName}</td>
                      <td className="px-4 py-3">{product.color}</td>
                      <td className="px-4 py-3">{product.shaftWidth}</td>
                      <td className="px-4 py-3">
                        <Badge tone={product.status === 'needs_review' ? 'warning' : 'neutral'}>{product.status}</Badge>
                      </td>
                    </tr>
                  ))}
                  {previewProducts.length === 0 ? (
                    <tr>
                      <td className="px-4 py-6 text-center text-slate-500" colSpan={5}>
                        Nog geen importpreview gemaakt.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </PageShell>
  );
}
