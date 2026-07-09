import type {
  ApiSettings,
  GeneratedAsset,
  Product,
  ProductGroup,
  ProductSubGroup,
  TemplateSettings,
  User,
} from '../domain/catalog';

export const mockProducts: Product[] = [
  {
    id: 'prod-bora-xl-black-36',
    externalId: '10001',
    articleNumber: 'BORA-XL-ZW-36',
    modelName: 'Bora XL',
    color: 'Zwart',
    shaftWidth: 'XL schacht',
    category: 'Laarzen',
    brand: 'JJ Footwear',
    description: 'Leren laars met extra brede schacht.',
    status: 'linked',
    groupId: 'group-bora-xl',
    subgroupId: 'subgroup-bora-xl-xl',
  },
  {
    id: 'prod-bora-xl-brown-37',
    externalId: '10002',
    articleNumber: 'BORA-XL-BR-37',
    modelName: 'Bora XL',
    color: 'Bruin',
    shaftWidth: 'XL schacht',
    category: 'Laarzen',
    brand: 'JJ Footwear',
    description: 'Bruine uitvoering binnen dezelfde maattabel.',
    status: 'linked',
    groupId: 'group-bora-xl',
    subgroupId: 'subgroup-bora-xl-xl',
  },
  {
    id: 'prod-bora-xxl-black-38',
    externalId: '10003',
    articleNumber: 'BORA-XXL-ZW-38',
    modelName: 'Bora XL',
    color: 'Zwart',
    shaftWidth: 'XXL schacht',
    category: 'Laarzen',
    brand: 'JJ Footwear',
    description: 'XXL schachtvariant, nog te controleren.',
    status: 'needs_review',
    groupId: 'group-bora-xl',
    subgroupId: 'subgroup-bora-xl-xxl',
  },
  {
    id: 'prod-nora-wide-navy-39',
    externalId: '10004',
    articleNumber: 'NORA-WD-NV-39',
    modelName: 'Nora Wide',
    color: 'Navy',
    shaftWidth: 'Wide fit',
    category: 'Enkellaarsjes',
    brand: 'JJ Footwear',
    description: 'Nog niet gekoppeld aan een groep.',
    status: 'unlinked',
  },
];

export const mockGroups: ProductGroup[] = [
  {
    id: 'group-bora-xl',
    modelName: 'Bora XL',
    slug: 'bora-xl',
    title: 'Bora XL',
    status: 'ready',
    subgroupIds: ['subgroup-bora-xl-xl', 'subgroup-bora-xl-xxl'],
  },
];

export const mockSubgroups: ProductSubGroup[] = [
  {
    id: 'subgroup-bora-xl-xl',
    groupId: 'group-bora-xl',
    title: 'XL schacht',
    shaftWidth: 'XL schacht',
    status: 'ready',
    colorNames: ['Zwart', 'Bruin'],
    productIds: ['prod-bora-xl-black-36', 'prod-bora-xl-brown-37'],
    sizeRows: [
      { size: '36', ankleCircumference: 29.4, ankleStretch: 2.1, calfCircumference: 41.5, calfStretch: 3.2, shaftHeight: 39.2 },
      { size: '37', ankleCircumference: 30.1, ankleStretch: 2.2, calfCircumference: 42.2, calfStretch: 3.3, shaftHeight: 39.8 },
      { size: '38', ankleCircumference: 30.8, ankleStretch: 2.3, calfCircumference: 42.9, calfStretch: 3.4, shaftHeight: 40.4 },
      { size: '39', ankleCircumference: 31.5, ankleStretch: 2.4, calfCircumference: 43.6, calfStretch: 3.5, shaftHeight: 41.0 },
      { size: '40', ankleCircumference: 32.2, ankleStretch: 2.5, calfCircumference: 44.3, calfStretch: 3.6, shaftHeight: 41.6 },
      { size: '41', ankleCircumference: 32.9, ankleStretch: 2.6, calfCircumference: 45.0, calfStretch: 3.7, shaftHeight: 42.2 },
      { size: '42', ankleCircumference: 33.6, ankleStretch: 2.7, calfCircumference: 45.7, calfStretch: 3.8, shaftHeight: 42.8 },
      { size: '43', ankleCircumference: 34.3, ankleStretch: 2.8, calfCircumference: 46.4, calfStretch: 3.9, shaftHeight: 43.4 },
      { size: '44', ankleCircumference: 35.0, ankleStretch: 2.9, calfCircumference: 47.1, calfStretch: 4.0, shaftHeight: 44.0 },
    ],
  },
  {
    id: 'subgroup-bora-xl-xxl',
    groupId: 'group-bora-xl',
    title: 'XXL schacht',
    shaftWidth: 'XXL schacht',
    status: 'draft',
    colorNames: ['Zwart'],
    productIds: ['prod-bora-xxl-black-38'],
    sizeRows: [
      { size: '36' },
      { size: '37' },
      { size: '38' },
      { size: '39' },
      { size: '40' },
      { size: '41' },
      { size: '42' },
      { size: '43' },
      { size: '44' },
    ],
  },
];

export const mockGeneratedAssets: GeneratedAsset[] = [
  {
    id: 'asset-bora-xl-html',
    subgroupId: 'subgroup-bora-xl-xl',
    type: 'html',
    fileName: 'bora-xl-xl-schacht.html',
    generatedAt: '2026-07-01T14:30:00.000Z',
    version: 1,
  },
  {
    id: 'asset-bora-xl-pdf',
    subgroupId: 'subgroup-bora-xl-xl',
    type: 'pdf',
    fileName: 'bora-xl-xl-schacht.pdf',
    generatedAt: '2026-07-01T14:31:00.000Z',
    version: 1,
  },
];

export const mockApiSettings: ApiSettings = {
  name: 'JJ Footwear productfeed',
  baseUrl: '',
  apiKey: '',
};

export const mockTemplateSettings: TemplateSettings = {
  headerText: 'JJ Footwear maattabel',
  footerText: 'Meetgegevens zijn indicatief en gebaseerd op interne productmetingen.',
};

export const mockUsers: User[] = [
  { id: 'user-admin', name: 'Admin', email: 'admin@jjfootwear.com', role: 'ADMIN', active: true },
  { id: 'user-editor', name: 'Editor', email: 'editor@jjfootwear.com', role: 'EDITOR', active: true },
];
