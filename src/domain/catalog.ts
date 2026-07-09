export type ProductStatus = 'linked' | 'needs_review' | 'unlinked';
export type GroupStatus = 'draft' | 'ready' | 'archived';
export type ExportType = 'html' | 'pdf' | 'png' | 'csv';

export type Product = {
  id: string;
  externalId: string;
  articleNumber: string;
  barcode?: string;
  sizeCode?: string;
  sizeSequence?: number;
  price?: number;
  stock?: number;
  modelName: string;
  webModel?: string;
  color: string;
  colorCode?: string;
  shaftWidth: string;
  category: string;
  brand: string;
  quality?: string;
  season?: string;
  segment?: string;
  material?: string;
  heelHeight?: string;
  description: string;
  status: ProductStatus;
  groupId?: string;
  subgroupId?: string;
};

export type SizeRow = {
  id?: string;
  size: string;
  ankleCircumference?: number;
  ankleStretch?: number;
  calfCircumference?: number;
  calfStretch?: number;
  footLength?: number;
  shaftWidthValue?: number;
  calfWidth?: number;
  shaftHeight?: number;
  notes?: string;
};

export type ProductSubGroup = {
  id: string;
  groupId: string;
  title: string;
  shaftWidth: string;
  notes?: string;
  status: GroupStatus;
  colorNames: string[];
  productIds: string[];
  sizeRows: SizeRow[];
  products?: Product[];
};

export type ProductGroup = {
  id: string;
  modelName: string;
  slug: string;
  title: string;
  status: GroupStatus;
  drawingUrl?: string;
  drawingFileName?: string;
  subgroupIds: string[];
};

export type ProductGroupWithSubgroups = ProductGroup & {
  subgroups: ProductSubGroup[];
};

export type GeneratedAsset = {
  id: string;
  subgroupId: string;
  type: ExportType;
  fileUrl?: string;
  fileName: string;
  generatedAt: string;
  version: number;
};

export type ApiSettings = {
  name: string;
  baseUrl: string;
  apiKey: string;
  lastSyncAt?: string;
};

export type TemplateSettings = {
  headerText: string;
  footerText: string;
  logoUrl?: string;
  logoFileName?: string;
};

export type PngTextSettings = {
  eyebrow: string;
  noDrawingText: string;
  footerLine1: string;
  footerLine2: string;
};

export type PdfTextSettings = {
  title: string;
  intro: string;
  step1: string;
  step1ImageUrl?: string;
  step2: string;
  step2ImageUrl?: string;
  step3: string;
  step3ImageUrl?: string;
  step4: string;
  step4ImageUrl?: string;
  drawingAttachedText: string;
  noDrawingText: string;
};

export type UserRole = 'ADMIN' | 'EDITOR' | 'VIEWER';

export type User = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
};
