import { useState } from 'react';
import { PageShell } from '../components/PageShell';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { formatDateTime } from '../lib/format';
import { listExports, listGroupsWithSubgroups } from '../services/catalogService';
import { deleteExport, fetchExports, fetchGroups, generateAllExports } from '../services/apiCatalogService';
import { useAsyncData } from '../lib/useAsyncData';
import { Download, Trash2 } from 'lucide-react';

export function ExportsPage() {
  const [selectedSubgroupId, setSelectedSubgroupId] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [exportQuery, setExportQuery] = useState('');
  const { data: groups, error: groupsError } = useAsyncData(fetchGroups, listGroupsWithSubgroups(), []);
  const { data: assets, error: exportsError } = useAsyncData(fetchExports, listExports(), [refreshKey]);
  const selectedSubgroup =
    groups.flatMap((group) => group.subgroups.map((subgroup) => ({ group, subgroup }))).find((item) => item.subgroup.id === selectedSubgroupId) ??
    null;
  const filteredAssets = assets.filter((asset) =>
    [asset.groupTitle, asset.subgroupTitle, asset.type, asset.fileName, `v${asset.version}`]
      .join(' ')
      .toLowerCase()
      .includes(exportQuery.trim().toLowerCase()),
  );

  async function handleGenerateAll() {
    if (!selectedSubgroupId) {
      setStatus('Kies eerst een subgroep.');
      return;
    }

    try {
      setBusy(true);
      setStatus('HTML, PDF, PNG en CSV genereren...');
      const generatedAssets = await generateAllExports(selectedSubgroupId);
      const versionLabel = generatedAssets.map((asset) => `${asset.type.toUpperCase()} v${asset.version}`).join(', ');
      setStatus(`Alle exports zijn gegenereerd: ${versionLabel}.`);
      setRefreshKey((value) => value + 1);
    } catch {
      setStatus('Exports genereren mislukt.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string, fileName: string) {
    if (!window.confirm(`Export verwijderen: ${fileName}?`)) {
      return;
    }

    try {
      setDeletingId(id);
      await deleteExport(id);
      setStatus(`${fileName} is verwijderd.`);
      setRefreshKey((value) => value + 1);
    } catch {
      setStatus('Export verwijderen mislukt.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <PageShell
      title="Exports"
      description="Genereer HTML-tabellen, PDF flyers, PNG productimages en CSV bestanden per productgroep/subgroep."
    >
      <Card>
        <CardHeader
          title="Outputgenerator"
          description="Elke export heeft een eigen layout en een bestandsnaam met artikelnummer, productnaam en schachtwijdte."
        />
        <CardContent>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div>
              <label className="text-sm font-medium text-slate-700" htmlFor="subgroup-export">
                Productgroep / schachtwijdte
              </label>
              <select
                id="subgroup-export"
                className="mt-2 h-10 w-full rounded-md border border-[hsl(var(--border))] bg-white px-3 text-sm outline-none"
                value={selectedSubgroupId}
                onChange={(event) => setSelectedSubgroupId(event.target.value)}
              >
                <option value="">Kies een subgroep</option>
                {groups.map((group) =>
                  group.subgroups.map((subgroup) => (
                    <option key={subgroup.id} value={subgroup.id}>
                      {group.title} - {subgroup.shaftWidth} - {subgroup.productIds.length} producten
                    </option>
                  )),
                )}
              </select>
              {selectedSubgroup ? (
                <p className="mt-2 text-xs text-slate-500">
                  Bestandsnaam bevat o.a. {selectedSubgroup.subgroup.products?.[0]?.articleNumber ?? 'artikelnummer'},{' '}
                  {selectedSubgroup.group.title} en {selectedSubgroup.subgroup.shaftWidth}.
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void handleGenerateAll()} disabled={busy}>
                <Download className="h-4 w-4" />
                {busy ? 'Genereren...' : 'Alle exports genereren'}
              </Button>
            </div>
          </div>
          {status ? <div className="mt-4 rounded-md bg-slate-50 px-4 py-3 text-sm text-slate-700">{status}</div> : null}
          {groupsError || exportsError ? (
            <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              API niet bereikbaar, tijdelijke exportdata wordt getoond.
            </div>
          ) : null}
          <div className="mt-5">
            <label className="text-sm font-medium text-slate-700" htmlFor="export-search">
              Zoek in exports
            </label>
            <Input
              id="export-search"
              className="mt-2"
              placeholder="Zoek op product, schachtwijdte, type, bestand of versie..."
              value={exportQuery}
              onChange={(event) => setExportQuery(event.target.value)}
            />
          </div>
          <div className="mt-5 overflow-hidden rounded-md border border-[hsl(var(--border))]">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Groep</th>
                  <th className="px-4 py-3">Subgroep</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Bestand</th>
                  <th className="px-4 py-3">Gegenereerd</th>
                  <th className="px-4 py-3">Versie</th>
                  <th className="px-4 py-3 text-right">Actie</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[hsl(var(--border))] bg-white">
                {filteredAssets.map((asset) => (
                  <tr key={asset.id}>
                    <td className="px-4 py-3 font-medium">{asset.groupTitle}</td>
                    <td className="px-4 py-3">{asset.subgroupTitle}</td>
                    <td className="px-4 py-3">
                      <Badge>{asset.type.toUpperCase()}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      {asset.fileUrl ? (
                        <a className="text-[hsl(var(--primary))] underline" href={asset.fileUrl} target="_blank" rel="noreferrer">
                          {asset.fileName}
                        </a>
                      ) : (
                        asset.fileName
                      )}
                    </td>
                    <td className="px-4 py-3">{formatDateTime(asset.generatedAt)}</td>
                    <td className="px-4 py-3">v{asset.version}</td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-9 px-3 text-red-600 hover:bg-red-50"
                        disabled={deletingId === asset.id}
                        onClick={() => void handleDelete(asset.id, asset.fileName)}
                        aria-label={`${asset.fileName} verwijderen`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
                {filteredAssets.length === 0 ? (
                  <tr>
                    <td className="px-4 py-8 text-center text-slate-500" colSpan={7}>
                      {assets.length === 0 ? 'Nog geen exports gegenereerd.' : 'Geen exports gevonden voor deze zoekopdracht.'}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </PageShell>
  );
}
