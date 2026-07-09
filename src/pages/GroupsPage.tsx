import { Fragment, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageShell } from '../components/PageShell';
import { SizeRowEditor } from '../components/SizeRowEditor';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { listGroupsWithSubgroups } from '../services/catalogService';
import { autoBuildGroups, fetchGroups, uploadGroupDrawing } from '../services/apiCatalogService';
import { useAsyncData } from '../lib/useAsyncData';
import { ChevronDown, ChevronRight, ImageUp, Plus, RefreshCw, Search } from 'lucide-react';
import type { ProductGroupWithSubgroups } from '../domain/catalog';

export function GroupsPage() {
  const [searchParams] = useSearchParams();
  const targetGroupId = searchParams.get('groupId');
  const targetSubgroupId = searchParams.get('subgroupId');
  const targetSize = searchParams.get('size');
  const [refreshKey, setRefreshKey] = useState(0);
  const [query, setQuery] = useState('');
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const [actionStatus, setActionStatus] = useState<string | null>(null);
  const { data: groups, error } = useAsyncData(fetchGroups, listGroupsWithSubgroups(), [refreshKey]);
  const filteredGroups = groups.filter((group) => groupMatchesQuery(group, query));

  useEffect(() => {
    if (targetGroupId && groups.some((group) => group.id === targetGroupId)) {
      setOpenGroupId(targetGroupId);
      window.setTimeout(() => {
        document.getElementById(`group-${targetGroupId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }, [groups, targetGroupId]);

  async function handleAutoBuild() {
    try {
      const result = await autoBuildGroups();
      setActionStatus(
        `${result.groupsCreated} groep(en), ${result.subgroupsCreated} subgroep(en), ${result.productsLinked} product(en) gekoppeld, ${result.subgroupsRemoved ?? 0} lege oude subgroep(en) verwijderd.`,
      );
      setRefreshKey((value) => value + 1);
    } catch {
      setActionStatus('Automatisch groeperen mislukt. Controleer of de API server draait.');
    }
  }

  return (
    <PageShell
      title="Groepen"
      description="Beheer modelgroepen en subgroepen op basis van modelnaam en schachtwijdte."
    >
      <div className="space-y-4">
        {actionStatus ? <div className="rounded-md bg-slate-50 px-4 py-3 text-sm text-slate-700">{actionStatus}</div> : null}
        {error ? (
          <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            API niet bereikbaar, tijdelijke groepen worden getoond.
          </div>
        ) : null}

        <Card>
          <CardHeader
            title="Modelgroepen"
            description={`${filteredGroups.length} van ${groups.length} groepen zichtbaar.`}
            action={
              <Button variant="secondary" onClick={handleAutoBuild}>
                <RefreshCw className="h-4 w-4" />
                Groepen genereren
              </Button>
            }
          />
          <CardContent>
            <div className="mb-4 flex max-w-xl items-center gap-2">
              <Search className="h-4 w-4 text-slate-500" />
              <Input
                placeholder="Zoek op model, wijdte, kleur of categorie"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <div className="overflow-hidden rounded-md border border-[hsl(var(--border))]">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="w-10 px-4 py-3"></th>
                    <th className="px-4 py-3">Titel</th>
                    <th className="px-4 py-3">Subgroepen</th>
                    <th className="px-4 py-3">Kleuren</th>
                    <th className="px-4 py-3">Productregels</th>
                    <th className="px-4 py-3">Maten</th>
                    <th className="px-4 py-3">Meetwaarden</th>
                    <th className="px-4 py-3">Tekening</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[hsl(var(--border))] bg-white">
                  {filteredGroups.map((group) => {
                    const open = openGroupId === group.id;
                    const measurementProgress = getMeasurementProgress(group);

                    return (
                      <Fragment key={group.id}>
                        <tr
                          id={`group-${group.id}`}
                          className="cursor-pointer hover:bg-slate-50"
                          onClick={() => setOpenGroupId(open ? null : group.id)}
                        >
                          <td className="px-4 py-3 text-slate-500">
                            {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium">{group.title}</div>
                            <div className="mt-1 text-xs text-slate-500">{getGroupCategories(group)}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div>{group.subgroups.length}</div>
                            <div className="mt-1 max-w-64 truncate text-xs text-slate-500">
                              {getGroupShaftWidthLabels(group).join(', ') || '-'}
                            </div>
                          </td>
                          <td className="px-4 py-3">{getGroupColors(group).length}</td>
                          <td className="px-4 py-3">{getGroupProductCount(group)}</td>
                          <td className="px-4 py-3">{getGroupSizeRange(group)}</td>
                          <td className="px-4 py-3">
                            {measurementProgress.complete}/{measurementProgress.total}
                          </td>
                          <td className="px-4 py-3" onClick={(event) => event.stopPropagation()}>
                            <GroupDrawingUpload
                              group={group}
                              onUploaded={() => setRefreshKey((value) => value + 1)}
                            />
                          </td>
                        </tr>
                        {open ? (
                          <tr>
                            <td className="bg-slate-50 px-4 py-5" colSpan={8}>
                              <ExpandedGroupDetails
                                group={group}
                                targetSubgroupId={targetSubgroupId}
                                targetSize={targetSize}
                                onSaved={() => setRefreshKey((value) => value + 1)}
                              />
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                  {filteredGroups.length === 0 ? (
                    <tr>
                      <td className="px-4 py-8 text-center text-slate-500" colSpan={8}>
                        Geen groepen gevonden.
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

function GroupDrawingUpload({
  group,
  onUploaded,
}: {
  group: ProductGroupWithSubgroups;
  onUploaded: () => void;
}) {
  const [status, setStatus] = useState<string | null>(null);

  async function handleFileSelected(file?: File) {
    if (!file) {
      return;
    }

    if (!file.type.startsWith('image/')) {
      setStatus('Geen afbeelding');
      return;
    }

    try {
      setStatus('Uploaden...');
      const drawingUrl = await readFileAsDataUrl(file);
      await uploadGroupDrawing(group.id, { fileName: file.name, drawingUrl });
      setStatus('Geupload');
      onUploaded();
    } catch {
      setStatus('Mislukt');
    }
  }

  return (
    <label className="inline-flex cursor-pointer flex-col items-start gap-1">
      <input
        className="sr-only"
        type="file"
        accept="image/*"
        onChange={(event) => {
          void handleFileSelected(event.currentTarget.files?.[0]);
          event.currentTarget.value = '';
        }}
      />
      {group.drawingUrl ? (
        <img
          className="h-11 w-16 rounded-md border border-[hsl(var(--border))] object-contain bg-white"
          src={group.drawingUrl}
          alt={`Tekening ${group.title}`}
          title={group.drawingFileName ?? 'Tekening geupload'}
        />
      ) : (
        <span className="inline-flex h-9 items-center gap-2 rounded-md border border-dashed border-slate-300 px-3 text-xs text-slate-600 hover:bg-slate-50">
          <ImageUp className="h-4 w-4" />
          Upload
        </span>
      )}
      {status ? <span className="text-[11px] text-slate-500">{status}</span> : null}
    </label>
  );
}

function ExpandedGroupDetails({
  group,
  targetSubgroupId,
  targetSize,
  onSaved,
}: {
  group: ProductGroupWithSubgroups;
  targetSubgroupId: string | null;
  targetSize: string | null;
  onSaved: () => void;
}) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-base font-semibold">{group.title}</div>
          <div className="mt-1 text-sm text-slate-600">
            {group.subgroups.length} subgroep(en), {getGroupProductCount(group)} productregels.
          </div>
        </div>
        <Button variant="secondary">
          <Plus className="h-4 w-4" />
          Subgroep
        </Button>
      </div>

      <div className="overflow-hidden rounded-md border border-[hsl(var(--border))] bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Schachtwijdte</th>
              <th className="px-4 py-3">Kleuren</th>
              <th className="px-4 py-3">Maten</th>
              <th className="px-4 py-3">Productregels</th>
              <th className="px-4 py-3">Meetwaarden</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[hsl(var(--border))]">
            {group.subgroups.map((subgroup) => {
              const completeRows = subgroup.sizeRows.filter(isCompleteSizeRow).length;

              return (
                <tr key={subgroup.id}>
                  <td
                    className={`px-4 py-3 ${
                      subgroup.id === targetSubgroupId ? 'border-l-4 border-[hsl(var(--primary))] bg-blue-50' : ''
                    }`}
                  >
                    <div className="font-medium">{formatShaftWidthLabel(group, subgroup.shaftWidth)}</div>
                    <div className="mt-1 text-xs text-slate-500">{group.title}</div>
                  </td>
                  <td className="px-4 py-3">{subgroup.colorNames.join(', ') || '-'}</td>
                  <td className="px-4 py-3">{getSizeRange(subgroup.sizeRows)}</td>
                  <td className="px-4 py-3">{subgroup.productIds.length}</td>
                  <td className="px-4 py-3">
                    {completeRows}/{subgroup.sizeRows.length}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={completeRows === subgroup.sizeRows.length && completeRows > 0 ? 'success' : 'neutral'}>
                      {completeRows === subgroup.sizeRows.length && completeRows > 0 ? 'ready' : 'draft'}
                    </Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="rounded-md border border-[hsl(var(--border))] bg-white">
        <div className="border-b border-[hsl(var(--border))] bg-slate-50 px-4 py-3 text-sm font-medium">
          Maatmatrix invullen
        </div>
        <div className="overflow-auto">
          <table className="w-full min-w-[1040px] border-collapse text-left text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Schachtwijdte</th>
                <th className="px-4 py-3">Maat</th>
                <th className="px-4 py-3">Enkel omvang (cm)</th>
                <th className="px-4 py-3">Extra Stretch enkel (cm)</th>
                <th className="px-4 py-3">Kuit omvang (cm)</th>
                <th className="px-4 py-3">Extra stretch kuit (cm)</th>
                <th className="px-4 py-3">Schachthoogte (cm)</th>
                <th className="px-4 py-3">Actie</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[hsl(var(--border))]">
              {group.subgroups.flatMap((subgroup) =>
                subgroup.sizeRows.map((row) => (
                  <SizeRowEditor
                    key={`${subgroup.id}-${row.size}`}
                    subgroupTitle={formatShaftWidthLabel(group, subgroup.shaftWidth)}
                    row={row}
                    highlighted={subgroup.id === targetSubgroupId && row.size === targetSize}
                    onSaved={onSaved}
                  />
                )),
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Bestand lezen mislukt.'));
    reader.readAsDataURL(file);
  });
}

function groupMatchesQuery(group: ProductGroupWithSubgroups, query: string) {
  const normalized = query.trim().toLowerCase();

  if (!normalized) {
    return true;
  }

  return [
    group.title,
    group.modelName,
    ...group.subgroups.flatMap((subgroup) => [
      subgroup.title,
      subgroup.shaftWidth,
      formatShaftWidthLabel(group, subgroup.shaftWidth),
      ...subgroup.colorNames,
      ...(subgroup.products?.map((product) => product.category) ?? []),
    ]),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .includes(normalized);
}

function getGroupProductCount(group: ProductGroupWithSubgroups) {
  return group.subgroups.reduce((total, subgroup) => total + subgroup.productIds.length, 0);
}

function getGroupColors(group: ProductGroupWithSubgroups) {
  return Array.from(new Set(group.subgroups.flatMap((subgroup) => subgroup.colorNames).filter(Boolean)));
}

function getGroupShaftWidthLabels(group: ProductGroupWithSubgroups) {
  return group.subgroups.map((subgroup) => formatShaftWidthLabel(group, subgroup.shaftWidth));
}

function getGroupCategories(group: ProductGroupWithSubgroups) {
  const categories = Array.from(
    new Set(group.subgroups.flatMap((subgroup) => subgroup.products?.map((product) => product.category) ?? []).filter(Boolean)),
  );

  return categories.slice(0, 3).join(', ') || 'Geen categorie';
}

function getGroupSizeRange(group: ProductGroupWithSubgroups) {
  const sizes = group.subgroups.flatMap((subgroup) => subgroup.sizeRows.map((row) => row.size));

  return getSizeRangeFromValues(sizes);
}

function getSizeRange(rows: Array<{ size: string }>) {
  return getSizeRangeFromValues(rows.map((row) => row.size));
}

function getSizeRangeFromValues(sizes: string[]) {
  const uniqueSizes = Array.from(new Set(sizes.filter(Boolean))).sort((a, b) => Number(a) - Number(b));

  if (uniqueSizes.length === 0) {
    return '-';
  }

  if (uniqueSizes.length === 1) {
    return uniqueSizes[0];
  }

  return `${uniqueSizes[0]}-${uniqueSizes.at(-1)}`;
}

function getMeasurementProgress(group: ProductGroupWithSubgroups) {
  const rows = group.subgroups.flatMap((subgroup) => subgroup.sizeRows);

  return {
    complete: rows.filter(isCompleteSizeRow).length,
    total: rows.length,
  };
}

function isCompleteSizeRow(row: {
  ankleCircumference?: number;
  ankleStretch?: number;
  calfCircumference?: number;
  calfStretch?: number;
  shaftHeight?: number;
}) {
  return (
    row.ankleCircumference != null &&
    row.ankleStretch != null &&
    row.calfCircumference != null &&
    row.calfStretch != null &&
    row.shaftHeight != null
  );
}

function formatShaftWidthLabel(group: ProductGroupWithSubgroups, value?: string | null) {
  const normalized = value?.trim();

  if (!normalized) {
    return `${group.title} schachtwijdte onbekend`;
  }

  if (normalized.toLowerCase().includes(group.title.toLowerCase()) || /schacht|wijdte/i.test(normalized)) {
    return normalized;
  }

  return `${group.title} ${normalized}`;
}
