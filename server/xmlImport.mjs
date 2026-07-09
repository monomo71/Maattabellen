import { XMLParser } from 'fast-xml-parser';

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
  productLine: ['productlinedescr', 'productlinecode'],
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

export function parseProductXml(xml) {
  const parser = new XMLParser({
    ignoreAttributes: false,
    trimValues: true,
    parseTagValue: false,
  });

  const parsed = parser.parse(xml);
  const nodes = findProductNodes(parsed);
  const warnings = [];

  const products = nodes.map((node, index) => {
    const articleNumber = readField(node, fieldAliases.articleNumber) ?? `import-${index + 1}`;
    const modelName = readField(node, fieldAliases.modelName);
    const category = readField(node, fieldAliases.category);

    if (!modelName) {
      warnings.push(`Product ${articleNumber} mist modelnaam.`);
    }

    return {
      externalId: readField(node, fieldAliases.externalId) ?? articleNumber,
      articleNumber,
      barcode: readField(node, fieldAliases.barcode) ?? null,
      sizeCode: readField(node, fieldAliases.sizeCode) ?? null,
      sizeSequence: toNullableInt(readField(node, fieldAliases.sizeSequence)),
      price: toNullableNumber(readField(node, fieldAliases.price)),
      stock: toNullableInt(readField(node, fieldAliases.stock)),
      modelName: modelName ?? 'Onbekend model',
      webModel: readField(node, fieldAliases.webModel) ?? modelName ?? null,
      color: readField(node, fieldAliases.color) ?? null,
      colorCode: readField(node, fieldAliases.colorCode) ?? null,
      shaftWidth: readShaftWidthGroup(node, category) ?? null,
      category: category ?? null,
      brand: readField(node, fieldAliases.brand) ?? 'JJ Footwear',
      quality: readField(node, fieldAliases.quality) ?? null,
      season: readField(node, fieldAliases.season) ?? null,
      segment: readField(node, fieldAliases.segment) ?? null,
      material: readField(node, fieldAliases.material) ?? null,
      heelHeight: readField(node, fieldAliases.heelHeight) ?? null,
      description: readField(node, fieldAliases.description) ?? null,
      rawXmlData: JSON.stringify(node),
    };
  });

  if (products.length === 0) {
    warnings.push('Geen productnodes gevonden. Verwachte namen zijn product, article, artikel of item.');
  }

  return { products, warnings };
}

function toNullableInt(value) {
  if (value == null || value === '') {
    return null;
  }

  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) ? number : null;
}

function toNullableNumber(value) {
  if (value == null || value === '') {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function findProductNodes(value) {
  if (Array.isArray(value)) {
    return value.flatMap(findProductNodes);
  }

  if (!value || typeof value !== 'object') {
    return [];
  }

  return Object.entries(value).flatMap(([key, child]) => {
    if (productNodeNames.includes(key.toLowerCase())) {
      return Array.isArray(child) ? child : [child];
    }

    return findProductNodes(child);
  });
}

function readField(node, aliases) {
  const fields = new Map(Object.entries(node).map(([key, value]) => [key.toLowerCase(), value]));
  const alias = aliases.map((value) => value.toLowerCase()).find((key) => fields.has(key));
  const value = alias ? fields.get(alias) : undefined;

  if (value == null || typeof value === 'object') {
    return undefined;
  }

  const text = String(value).trim();
  return text || undefined;
}

function readShaftWidthGroup(node, category) {
  if (isBootCategory(category)) {
    return readField(node, fieldAliases.productLine) ?? readField(node, fieldAliases.shaftWidth);
  }

  return readField(node, fieldAliases.shaftWidth);
}

function isBootCategory(category) {
  return category?.trim().toLowerCase() === 'laarzen';
}
