import type { Product } from '../domain/catalog';

export type XmlImportResult = {
  products: Product[];
  warnings: string[];
};

const productNodeNames = ['product', 'article', 'artikel', 'item'];

const fieldAliases = {
  externalId: ['externalId', 'external_id', 'id', 'productId', 'product_id'],
  articleNumber: ['articleNumber', 'article_number', 'artikelnummer', 'sku', 'artnr', 'itemcode'],
  barcode: ['barcode', 'ean'],
  sizeCode: ['sizecode', 'maat', 'size'],
  sizeSequence: ['sizesequence'],
  price: ['price', 'prijs'],
  stock: ['stock', 'voorraad'],
  modelName: ['webmodel', 'modelName', 'model_name', 'modelnaam', 'model', 'itemsubgroupdescr', 'name', 'naam'],
  webModel: ['webmodel'],
  color: ['colordescr', 'color', 'kleur', 'colour'],
  colorCode: ['colorcode'],
  shaftWidth: ['width', 'shaftWidth', 'shaft_width', 'schachtwijdte', 'kuitwijdte', 'wijdte'],
  category: ['b2ccategory', 'category', 'categorie', 'productgroep'],
  brand: ['brand', 'merk'],
  quality: ['qualitydescr'],
  season: ['seasondescr'],
  segment: ['segmentdescr'],
  material: ['material'],
  heelHeight: ['heelheight'],
  description: ['itemdescr', 'itemshortdescr', 'description', 'omschrijving', 'beschrijving'],
};

export function parseProductXml(xml: string): XmlImportResult {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  const parserError = document.querySelector('parsererror');

  if (parserError) {
    return {
      products: [],
      warnings: ['XML kon niet worden gelezen. Controleer de structuur van de feed.'],
    };
  }

  const nodes = findProductNodes(document);
  const warnings: string[] = [];

  const products = nodes.map((node, index) => {
    const articleNumber = readField(node, fieldAliases.articleNumber) ?? `import-${index + 1}`;
    const modelName = readField(node, fieldAliases.modelName);

    if (!modelName) {
      warnings.push(`Product ${articleNumber} mist modelnaam.`);
    }

    return {
      id: `import-preview-${index + 1}`,
      externalId: readField(node, fieldAliases.externalId) ?? articleNumber,
      articleNumber,
      barcode: readField(node, fieldAliases.barcode),
      sizeCode: readField(node, fieldAliases.sizeCode),
      sizeSequence: toNumber(readField(node, fieldAliases.sizeSequence)),
      price: toNumber(readField(node, fieldAliases.price)),
      stock: toNumber(readField(node, fieldAliases.stock)),
      modelName: modelName ?? 'Onbekend model',
      webModel: readField(node, fieldAliases.webModel) ?? modelName,
      color: readField(node, fieldAliases.color) ?? '-',
      colorCode: readField(node, fieldAliases.colorCode),
      shaftWidth: readField(node, fieldAliases.shaftWidth) ?? '-',
      category: readField(node, fieldAliases.category) ?? '-',
      brand: readField(node, fieldAliases.brand) ?? 'JJ Footwear',
      quality: readField(node, fieldAliases.quality),
      season: readField(node, fieldAliases.season),
      segment: readField(node, fieldAliases.segment),
      material: readField(node, fieldAliases.material),
      heelHeight: readField(node, fieldAliases.heelHeight),
      description: readField(node, fieldAliases.description) ?? '',
      status: modelName ? 'unlinked' : 'needs_review',
    } satisfies Product;
  });

  if (products.length === 0) {
    warnings.push('Geen productnodes gevonden. Verwachte namen zijn product, article, artikel of item.');
  }

  return { products, warnings };
}

function toNumber(value?: string) {
  if (!value) {
    return undefined;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function findProductNodes(document: Document) {
  const allElements = Array.from(document.getElementsByTagName('*'));
  return allElements.filter((element) => productNodeNames.includes(element.tagName.toLowerCase()));
}

function readField(node: Element, aliases: string[]) {
  const children = Array.from(node.children);
  const field = aliases
    .map((alias) => children.find((child) => child.tagName.toLowerCase() === alias.toLowerCase()))
    .find((child) => child != null);
  const value = field?.textContent?.trim();

  return value ? value : undefined;
}
