import {
  mockApiSettings,
  mockGeneratedAssets,
  mockGroups,
  mockProducts,
  mockSubgroups,
  mockTemplateSettings,
  mockUsers,
} from '../data/mockCatalog';
import type { ProductGroupWithSubgroups, ProductStatus } from '../domain/catalog';

export function getDashboardStats() {
  const missingMeasurements = mockSubgroups.filter((subgroup) =>
    subgroup.sizeRows.some(
      (row) =>
        row.ankleCircumference == null ||
        row.ankleStretch == null ||
        row.calfCircumference == null ||
        row.calfStretch == null ||
        row.shaftHeight == null,
    ),
  ).length;

  return {
    productCount: mockProducts.length,
    groupCount: mockGroups.length,
    subgroupCount: mockSubgroups.length,
    missingMeasurements,
    lastImportLabel: mockApiSettings.lastSyncAt ? new Date(mockApiSettings.lastSyncAt).toLocaleString('nl-NL') : '-',
  };
}

export function listProducts(filters?: { query?: string; status?: ProductStatus | 'all' }) {
  const query = filters?.query?.trim().toLowerCase();
  const status = filters?.status ?? 'all';

  return mockProducts.filter((product) => {
    const matchesQuery =
      !query ||
      [product.articleNumber, product.modelName, product.color, product.shaftWidth, product.category]
        .join(' ')
        .toLowerCase()
        .includes(query);

    const matchesStatus = status === 'all' || product.status === status;

    return matchesQuery && matchesStatus;
  });
}

export function listGroupsWithSubgroups(): ProductGroupWithSubgroups[] {
  return mockGroups.map((group) => ({
    ...group,
    subgroups: group.subgroupIds
      .map((subgroupId) => mockSubgroups.find((subgroup) => subgroup.id === subgroupId))
      .filter((subgroup) => subgroup != null),
  }));
}

export function listExports() {
  return mockGeneratedAssets.map((asset) => {
    const subgroup = mockSubgroups.find((item) => item.id === asset.subgroupId);
    const group = subgroup ? mockGroups.find((item) => item.id === subgroup.groupId) : undefined;

    return {
      ...asset,
      subgroupTitle: subgroup?.title ?? 'Onbekend',
      groupTitle: group?.title ?? 'Onbekend',
    };
  });
}

export function getApiSettings() {
  return mockApiSettings;
}

export function getTemplateSettings() {
  return mockTemplateSettings;
}

export function listUsers() {
  return mockUsers;
}
