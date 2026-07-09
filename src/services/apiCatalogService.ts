import type {
  ApiSettings,
  ExportType,
  GeneratedAsset,
  GroupStatus,
  PdfTextSettings,
  PngTextSettings,
  Product,
  ProductGroup,
  ProductGroupWithSubgroups,
  ProductSubGroup,
  SizeRow,
  TemplateSettings,
  User,
  UserRole,
} from '../domain/catalog';
import { deleteJson, getJson, postJson, putJson } from './apiClient';

export type DashboardStats = {
  productCount: number;
  groupCount: number;
  subgroupCount: number;
  missingMeasurements: number;
  lastImportLabel: string;
};

type RawGroup = Omit<ProductGroup, 'status' | 'subgroupIds'> & {
  status: string;
  subgroups: Array<
    Omit<ProductSubGroup, 'status' | 'colorNames' | 'productIds' | 'sizeRows'> & {
      products: Product[];
      sizeRows: Array<Record<string, unknown>>;
    }
  >;
};

export async function fetchDashboardStats() {
  return getJson<DashboardStats>('/api/dashboard');
}

export async function login(input: { email: string; password: string }) {
  return postJson<{
    token: string;
    user: { id: string; name: string; email: string; role: UserRole };
  }>('/api/auth/login', input);
}

export async function fetchProducts(query = '') {
  const search = query ? `?query=${encodeURIComponent(query)}` : '';
  const data = await getJson<{ products: Product[] }>(`/api/products${search}`);
  return data.products;
}

export async function fetchGroups(): Promise<ProductGroupWithSubgroups[]> {
  const data = await getJson<{ groups: RawGroup[] }>('/api/groups');

  return data.groups.map((group) => ({
    ...group,
    status: normalizeStatus(group.status),
    subgroupIds: group.subgroups.map((subgroup) => subgroup.id),
    subgroups: group.subgroups.map((subgroup) => ({
      ...subgroup,
      status: 'draft' as GroupStatus,
      colorNames: Array.from(new Set(subgroup.products.map((product) => product.color).filter(Boolean))),
      productIds: subgroup.products.map((product) => product.id),
      sizeRows: subgroup.sizeRows.map((row) => ({
        id: typeof row.id === 'string' ? row.id : undefined,
        size: String(row.size),
        ankleCircumference: toNumber(row.ankleCircumference),
        ankleStretch: toNumber(row.ankleStretch),
        calfCircumference: toNumber(row.calfCircumference),
        calfStretch: toNumber(row.calfStretch),
        footLength: toNumber(row.footLength),
        shaftWidthValue: toNumber(row.shaftWidthValue),
        calfWidth: toNumber(row.calfWidth),
        shaftHeight: toNumber(row.shaftHeight),
        notes: typeof row.notes === 'string' ? row.notes : undefined,
      })),
    })),
  }));
}

export async function fetchUsers() {
  const data = await getJson<{ users: User[] }>('/api/users');
  return data.users;
}

export async function fetchExports() {
  const data = await getJson<{
    assets: Array<GeneratedAsset & { groupTitle: string; subgroupTitle: string }>;
  }>('/api/exports');
  return data.assets;
}

export async function generateExport(type: ExportType, subgroupId: string) {
  const data = await postJson<{
    asset: GeneratedAsset & { groupTitle: string; subgroupTitle: string };
  }>(`/api/exports/${type}`, { subgroupId });
  return data.asset;
}

export async function generateAllExports(subgroupId: string) {
  const data = await postJson<{
    assets: Array<GeneratedAsset & { groupTitle: string; subgroupTitle: string }>;
  }>('/api/exports/all', { subgroupId });
  return data.assets;
}

export async function deleteExport(id: string) {
  return deleteJson<{ ok: boolean }>(`/api/exports/${id}`);
}

export async function createUser(input: { name: string; email: string; password: string; role: UserRole; active: boolean }) {
  const data = await postJson<{ user: User }>('/api/users', input);
  return data.user;
}

export async function updateUser(
  id: string,
  input: Partial<{ name: string; email: string; password: string; role: UserRole; active: boolean }>,
) {
  const data = await putJson<{ user: User }>(`/api/users/${id}`, input);
  return data.user;
}

export async function deleteUser(id: string) {
  return deleteJson<{ ok: boolean }>(`/api/users/${id}`);
}

export async function fetchApiSettings() {
  const data = await getJson<{ apiConfig: (ApiSettings & { id: string }) | null }>('/api/settings/api');
  return data.apiConfig;
}

export async function saveApiSettings(settings: ApiSettings) {
  const data = await putJson<{ apiConfig: ApiSettings & { id: string } }>('/api/settings/api', settings);
  return data.apiConfig;
}

export async function testApiSettings(settings: Pick<ApiSettings, 'baseUrl' | 'apiKey'>) {
  return postJson<{ ok: boolean; host?: string; message?: string; error?: string }>('/api/settings/api/test', settings);
}

export async function fetchTemplateSettings() {
  const data = await getJson<{ template: (TemplateSettings & { id: string }) | null }>('/api/settings/template');
  return data.template;
}

export async function saveTemplateSettings(settings: TemplateSettings) {
  const data = await putJson<{ template: TemplateSettings & { id: string } }>('/api/settings/template', settings);
  return data.template;
}

export async function fetchExportTextSettings() {
  return getJson<{ pngTexts: PngTextSettings; pdfTexts: PdfTextSettings }>('/api/settings/export-texts');
}

export async function savePngTextSettings(settings: PngTextSettings) {
  const data = await putJson<{ pngTexts: PngTextSettings }>('/api/settings/export-texts/png', settings);
  return data.pngTexts;
}

export async function savePdfTextSettings(settings: PdfTextSettings) {
  const data = await putJson<{ pdfTexts: PdfTextSettings }>('/api/settings/export-texts/pdf', settings);
  return data.pdfTexts;
}

export async function previewXmlImport(xml: string) {
  const data = await postJson<{ products: Array<Omit<Product, 'id' | 'status'>>; warnings: string[] }>(
    '/api/import/xml/preview',
    xml,
  );

  return {
    products: data.products.map((product, index) => ({
      ...product,
      id: `preview-${index + 1}`,
      status: product.modelName === 'Onbekend model' ? 'needs_review' : 'unlinked',
    })) satisfies Product[],
    warnings: data.warnings,
  };
}

export async function runXmlImport(xml: string) {
  return postJson<{
    products: Array<Omit<Product, 'id' | 'status'>>;
    warnings: string[];
    created: number;
    updated: number;
  }>('/api/import/xml', xml);
}

export async function previewConfiguredFeed() {
  const data = await postJson<{ products: Array<Omit<Product, 'id' | 'status'>>; warnings: string[] }>(
    '/api/import/feed/preview',
    {},
  );

  return {
    products: data.products.map((product, index) => ({
      ...product,
      id: `feed-preview-${index + 1}`,
      status: product.modelName === 'Onbekend model' ? 'needs_review' : 'unlinked',
    })) satisfies Product[],
    warnings: data.warnings,
  };
}

export async function runConfiguredFeedImport() {
  return postJson<{
    products: Array<Omit<Product, 'id' | 'status'>>;
    warnings: string[];
    created: number;
    updated: number;
  }>('/api/import/feed', {});
}

export async function autoBuildGroups() {
  return postJson<{
    groupsCreated: number;
    subgroupsCreated: number;
    subgroupsRemoved?: number;
    productsLinked: number;
  }>('/api/groups/auto-build', {});
}

export async function uploadGroupDrawing(id: string, input: { fileName: string; drawingUrl: string }) {
  const data = await putJson<{ group: ProductGroup }>(`/api/groups/${id}/drawing`, input);
  return data.group;
}

export async function updateSizeRow(id: string, input: SizeRow) {
  const data = await putJson<{ sizeRow: SizeRow }>(`/api/size-rows/${id}`, input);
  return data.sizeRow;
}

function normalizeStatus(status: string): GroupStatus {
  const lower = status.toLowerCase();
  return lower === 'ready' || lower === 'archived' ? lower : 'draft';
}

function toNumber(value: unknown) {
  if (value == null) {
    return undefined;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}
