import cors from 'cors';
import express from 'express';
import nodemailer from 'nodemailer';
import { execFile } from 'node:child_process';
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { prisma } from './prisma.mjs';
import { parseProductXml } from './xmlImport.mjs';

const app = express();
const port = Number(process.env.API_PORT ?? 8787);
const authSecret = process.env.APP_SECRET ?? 'dev-only-local-secret-change-me';
const exportRoot = path.resolve('public/generated/exports');
const asapFontPath = path.resolve('public/fonts/ASAP-Regular.ttf');
const execFileAsync = promisify(execFile);
const defaultPngTexts = {
  eyebrow: 'JJ Footwear maattabel',
  noDrawingText: 'Geen tekening',
  footerLine1: 'De stretch-kolommen tonen de uiteindelijke omvang inclusief rek van het elastische materiaal.',
  footerLine2: 'Voorbeeld: meet de laars 30 cm en rekt deze 2 cm mee, dan staat er 32 cm in de tabel.',
};
const defaultPdfTexts = {
  title: 'JJ Footwear maattabel',
  intro: 'Gebruik deze flyer om de juiste schachtwijdte te bepalen.',
  step1: 'Meet de enkelomvang rondom het smalste punt.',
  step1ImageUrl: '',
  step2: 'Meet de kuitomvang op het breedste punt van de kuit.',
  step2ImageUrl: '',
  step3: 'Meet de schachthoogte vanaf de binnenzijde van de voet tot bovenkant schacht.',
  step3ImageUrl: '',
  step4: 'De stretchkolommen tonen de uiteindelijke comfortabele maat inclusief elastische rek.',
  step4ImageUrl: '',
  drawingAttachedText: 'Tekening gekoppeld',
  noDrawingText: 'Geen tekening gekoppeld.',
};

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || /^http:\/\/(127\.0\.0\.1|localhost):517\d$/.test(origin) || origin === process.env.WEB_ORIGIN) {
        callback(null, true);
        return;
      }

      callback(new Error(`Origin ${origin} is niet toegestaan.`));
    },
  }),
);
app.use(express.json({ limit: '25mb' }));
app.use(express.text({ type: ['application/xml', 'text/xml', 'text/plain'], limit: '5mb' }));
app.use('/generated', express.static(path.resolve('public/generated')));

app.post('/api/auth/login', async (request, response) => {
  const { identifier, email, password } = request.body ?? {};
  const loginValue = String(identifier ?? email ?? '').trim().toLowerCase();

  if (!loginValue || !password) {
    response.status(400).json({ error: 'Gebruikersnaam/e-mail en wachtwoord zijn verplicht.' });
    return;
  }

  const users = await prisma.user.findMany();
  const user = users.find((item) => item.email?.toLowerCase().trim() === loginValue || item.name.toLowerCase().trim() === loginValue);

  if (!user || !user.active || !verifyPassword(String(password), user.passwordHash)) {
    response.status(401).json({ error: 'Ongeldige login.' });
    return;
  }

  const publicUser = serializeUser(user);
  response.json({ token: signAuthToken(publicUser), user: publicUser });
});

app.use('/api', (request, response, next) => {
  if (request.path === '/health' || request.method === 'OPTIONS') {
    next();
    return;
  }

  const token = String(request.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
  const payload = verifyAuthToken(token);

  if (!payload) {
    response.status(401).json({ error: 'Niet ingelogd.' });
    return;
  }

  request.user = payload;
  next();
});

app.get('/api/health', async (_request, response) => {
  const productCount = await prisma.product.count();
  response.json({ ok: true, productCount });
});

app.get('/api/dashboard', async (_request, response) => {
  const [productCount, groupCount, subgroupCount, missingMeasurements, apiConfig] = await Promise.all([
    prisma.product.count(),
    prisma.productGroup.count(),
    prisma.productSubGroup.count(),
    prisma.productSubGroup.count({
      where: {
        sizeRows: {
          some: {
            OR: [
              { ankleCircumference: null },
              { ankleStretch: null },
              { calfCircumference: null },
              { calfStretch: null },
              { shaftHeight: null },
            ],
          },
        },
      },
    }),
    prisma.apiConfig.findFirst({ where: { active: true }, orderBy: { lastSyncAt: 'desc' } }),
  ]);

  response.json({
    productCount,
    groupCount,
    subgroupCount,
    missingMeasurements,
    lastImportLabel: apiConfig?.lastSyncAt?.toLocaleString('nl-NL') ?? '-',
  });
});

app.get('/api/products', async (request, response) => {
  const query = typeof request.query.query === 'string' ? request.query.query.trim() : '';
  const requestedLimit = Number(request.query.limit ?? 250);
  const take = Number.isFinite(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 1000) : 250;
  const where = query
    ? {
        OR: [
          { articleNumber: { contains: query } },
          { barcode: { contains: query } },
          { modelName: { contains: query } },
          { color: { contains: query } },
          { shaftWidth: { contains: query } },
          { sizeCode: { contains: query } },
        ],
      }
    : undefined;

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      take,
      orderBy: [{ modelName: 'asc' }, { articleNumber: 'asc' }, { sizeSequence: 'asc' }, { color: 'asc' }],
    }),
    prisma.product.count({ where }),
  ]);

  response.json({ products: products.map(serializeProduct), total, limit: take });
});

app.get('/api/groups', async (_request, response) => {
  const groups = await prisma.productGroup.findMany({
    include: {
      subgroups: {
        include: {
          products: true,
          sizeRows: { orderBy: { sortOrder: 'asc' } },
          generatedAssets: true,
        },
        orderBy: { title: 'asc' },
      },
    },
    orderBy: { title: 'asc' },
  });

  response.json({
    groups: groups.map((group) => ({
      ...group,
      subgroups: [...group.subgroups].sort((left, right) => compareShaftWidthGroups(left.shaftWidth, right.shaftWidth)),
    })),
  });
});

app.put('/api/groups/:id/drawing', async (request, response) => {
  const { id } = request.params;
  const { fileName, drawingUrl } = request.body ?? {};

  if (!fileName || !drawingUrl) {
    response.status(400).json({ error: 'Bestandsnaam en tekening zijn verplicht.' });
    return;
  }

  if (!String(drawingUrl).startsWith('data:image/')) {
    response.status(400).json({ error: 'Alleen afbeeldingen zijn toegestaan.' });
    return;
  }

  const group = await prisma.productGroup.update({
    where: { id },
    data: {
      drawingFileName: String(fileName),
      drawingUrl: String(drawingUrl),
    },
  });

  response.json({ group });
});

app.get('/api/users', async (_request, response) => {
  const users = await prisma.user.findMany({
    orderBy: { name: 'asc' },
  });

  response.json({ users: users.map(serializeUser) });
});

app.post('/api/users', async (request, response) => {
  const { name, email, password, role = 'ADMIN', active = true } = request.body ?? {};

  if (!name || !password) {
    response.status(400).json({ error: 'Gebruikersnaam en wachtwoord zijn verplicht.' });
    return;
  }

  const user = await prisma.user.create({
    data: {
      name,
      email: email ? String(email).toLowerCase().trim() : null,
      role: isValidRole(role) ? role : 'ADMIN',
      active: Boolean(active),
      passwordHash: hashPassword(String(password)),
    },
  });

  response.status(201).json({ user: serializeUser(user) });
});

app.put('/api/users/:id', async (request, response) => {
  const { id } = request.params;
  const { name, email, password, role, active } = request.body ?? {};

  if (role && !isValidRole(role)) {
    response.status(400).json({ error: 'Ongeldige rol.' });
    return;
  }

  const user = await prisma.user.update({
    where: { id },
    data: {
      ...(name != null ? { name } : {}),
      ...(email != null ? { email: email ? String(email).toLowerCase().trim() : null } : {}),
      ...(password ? { passwordHash: hashPassword(String(password)) } : {}),
      ...(role != null ? { role } : {}),
      ...(active != null ? { active: Boolean(active) } : {}),
    },
  });

  response.json({ user: serializeUser(user) });
});

app.delete('/api/users/:id', async (request, response) => {
  const { id } = request.params;
  const user = await prisma.user.findUnique({ where: { id } });

  if (!user) {
    response.status(404).json({ error: 'Gebruiker niet gevonden.' });
    return;
  }

  if (user.role === 'ADMIN' && user.active) {
    const activeAdmins = await prisma.user.count({ where: { role: 'ADMIN', active: true } });

    if (activeAdmins <= 1) {
      response.status(400).json({ error: 'Laatste actieve admin kan niet verwijderd worden.' });
      return;
    }
  }

  await prisma.user.delete({ where: { id } });
  response.json({ ok: true });
});

app.get('/api/exports', async (_request, response) => {
  const assets = await prisma.generatedAsset.findMany({
    where: { deletedAt: null },
    include: {
      subgroup: {
        include: { group: true },
      },
    },
    orderBy: { generatedAt: 'desc' },
  });

  response.json({ assets: filterLatestAssets(assets).map(serializeAsset) });
});

app.post('/api/exports/all', async (request, response) => {
  const { subgroupId } = request.body ?? {};

  if (!subgroupId) {
    response.status(400).json({ error: 'subgroupId is verplicht.' });
    return;
  }

  const subgroup = await findExportSubgroup(String(subgroupId));

  if (!subgroup) {
    response.status(404).json({ error: 'Subgroep niet gevonden.' });
    return;
  }

  const exportTexts = await getExportTexts();
  const assets = [];

  for (const type of ['HTML', 'PDF', 'PNG', 'CSV']) {
    assets.push(await generateAssetForSubgroup(subgroup, type, exportTexts));
  }

  response.status(201).json({ assets: assets.map(serializeAsset) });
});

app.post('/api/exports/:type', async (request, response) => {
  const type = String(request.params.type ?? '').toUpperCase();
  const { subgroupId } = request.body ?? {};

  if (!['HTML', 'PDF', 'PNG', 'CSV'].includes(type)) {
    response.status(400).json({ error: 'Ongeldig exporttype.' });
    return;
  }

  if (!subgroupId) {
    response.status(400).json({ error: 'subgroupId is verplicht.' });
    return;
  }

  const subgroup = await findExportSubgroup(String(subgroupId));

  if (!subgroup) {
    response.status(404).json({ error: 'Subgroep niet gevonden.' });
    return;
  }

  const exportTexts = await getExportTexts();
  const asset = await generateAssetForSubgroup(subgroup, type, exportTexts);

  response.status(201).json({ asset: serializeAsset(asset) });
});

app.delete('/api/exports/:id', async (request, response) => {
  const asset = await prisma.generatedAsset.findUnique({ where: { id: request.params.id } });

  if (!asset) {
    response.status(404).json({ error: 'Export niet gevonden.' });
    return;
  }

  await prisma.generatedAsset.update({ where: { id: asset.id }, data: { deletedAt: new Date() } });
  await unlink(path.join(exportRoot, asset.fileName)).catch(() => {});
  response.json({ ok: true });
});

app.get('/api/settings/api', async (_request, response) => {
  const apiConfig = await prisma.apiConfig.findFirst({ where: { active: true }, orderBy: { createdAt: 'desc' } });
  response.json({ apiConfig });
});

app.put('/api/settings/api', async (request, response) => {
  const { name = 'JJ Footwear productfeed', baseUrl, apiKey, active = true } = request.body ?? {};

  if (!baseUrl || !apiKey) {
    response.status(400).json({ error: 'baseUrl en apiKey zijn verplicht.' });
    return;
  }

  await prisma.apiConfig.updateMany({ data: { active: false }, where: { active: true } });
  const apiConfig = await prisma.apiConfig.create({
    data: { name, baseUrl, apiKey, active },
  });

  response.status(201).json({ apiConfig });
});

app.post('/api/settings/api/test', async (request, response) => {
  const { baseUrl, apiKey } = request.body ?? {};

  if (!baseUrl || !apiKey) {
    response.status(400).json({ ok: false, error: 'baseUrl en apiKey zijn verplicht.' });
    return;
  }

  try {
    const url = new URL(baseUrl);
    response.json({ ok: true, host: url.host, message: 'Configuratie is syntactisch geldig.' });
  } catch {
    response.status(400).json({ ok: false, error: 'API URL is geen geldige URL.' });
  }
});

app.get('/api/settings/template', async (_request, response) => {
  const template = await prisma.templateSetting.findFirst({ orderBy: { updatedAt: 'desc' } });
  response.json({ template });
});

app.put('/api/settings/template', async (request, response) => {
  const { logoUrl, headerText, footerText, colors, typography } = request.body ?? {};
  const latest = await prisma.templateSetting.findFirst({ orderBy: { updatedAt: 'desc' } });
  const data = { logoUrl, headerText, footerText, colors, typography };
  const template = latest
    ? await prisma.templateSetting.update({ where: { id: latest.id }, data })
    : await prisma.templateSetting.create({ data });

  response.status(201).json({ template });
});

app.get('/api/settings/export-texts', async (_request, response) => {
  response.json(await getExportTexts());
});

app.put('/api/settings/export-texts/png', async (request, response) => {
  const pngTexts = normalizePngTexts(request.body);
  const template = await saveExportTexts({ pngTexts });
  response.json({ pngTexts: parseJsonSetting(template.pngTexts, defaultPngTexts) });
});

app.put('/api/settings/export-texts/pdf', async (request, response) => {
  const pdfTexts = normalizePdfTexts(request.body);
  const template = await saveExportTexts({ pdfTexts });
  response.json({ pdfTexts: parseJsonSetting(template.pdfTexts, defaultPdfTexts) });
});

app.post('/api/settings/smtp/test', async (request, response) => {
  const {
    host,
    port,
    secure = false,
    ignoreCertificateErrors = false,
    username,
    password,
    fromName = 'FootFellas',
    fromEmail,
    replyTo,
    testRecipient,
  } = request.body ?? {};

  if (!host || !port || !fromEmail || !testRecipient) {
    response.status(400).json({ ok: false, error: 'Host, poort, fromEmail en testRecipient zijn verplicht.' });
    return;
  }

  const transporter = createSmtpTransport({
    host,
    port,
    secure,
    ignoreCertificateErrors,
    username,
    password,
  });

  try {
    await transporter.verify();
    const result = await transporter.sendMail({
      from: `"${String(fromName).trim()}" <${String(fromEmail).trim()}>`,
      to: String(testRecipient).trim(),
      replyTo: replyTo ? String(replyTo).trim() : undefined,
      subject: 'FootFellas SMTP test',
      text: 'Dit is een testmail vanuit de FootFellas settings pagina.',
    });

    response.json({ ok: true, host: String(host).trim(), messageId: result.messageId, message: 'SMTP test verzonden.' });
  } catch (error) {
    response.status(400).json({
      ok: false,
      error: error instanceof Error ? error.message : 'SMTP test mislukt.',
    });
  }
});

app.post('/api/mail/send', async (request, response) => {
  const {
    smtp,
    to,
    cc,
    fromName = 'FootFellas',
    fromEmail,
    replyTo,
    subject,
    text = '',
    html = '',
    attachments = [],
  } = request.body ?? {};

  if (!smtp || !to || !fromEmail || !subject) {
    response.status(400).json({ ok: false, error: 'SMTP, to, fromEmail en subject zijn verplicht.' });
    return;
  }

  try {
    const transporter = createSmtpTransport(smtp);
    const result = await transporter.sendMail({
      from: `"${String(fromName).trim()}" <${String(fromEmail).trim()}>`,
      to: String(to).trim(),
      cc: cc ? String(cc).trim() : undefined,
      replyTo: replyTo ? String(replyTo).trim() : undefined,
      subject: String(subject).trim(),
      text: String(text),
      html: String(html),
    attachments: Array.isArray(attachments)
      ? attachments.map((attachment) => ({
            filename: String(attachment.filename ?? 'datasheet.pdf'),
            content: Buffer.from(String(attachment.contentBase64 ?? ''), 'base64'),
            contentType: String(attachment.contentType ?? 'application/pdf'),
            ...(attachment.cid ? { cid: String(attachment.cid), contentDisposition: 'inline' } : {}),
          }))
        : [],
    });

    response.json({
      ok: true,
      messageId: result.messageId,
      accepted: result.accepted,
      rejected: result.rejected,
      message: 'Mail verzonden.',
    });
  } catch (error) {
    response.status(400).json({
      ok: false,
      error: error instanceof Error ? error.message : 'Mail verzenden mislukt.',
    });
  }
});

async function getExportTexts() {
  const [template, pngTemplate, pdfTemplate] = await Promise.all([
    prisma.templateSetting.findFirst({ orderBy: { updatedAt: 'desc' } }),
    prisma.templateSetting.findFirst({ where: { pngTexts: { not: null } }, orderBy: { updatedAt: 'desc' } }),
    prisma.templateSetting.findFirst({ where: { pdfTexts: { not: null } }, orderBy: { updatedAt: 'desc' } }),
  ]);

  return {
    logoUrl: template?.logoUrl ?? '',
    pngTexts: parseJsonSetting(pngTemplate?.pngTexts, defaultPngTexts),
    pdfTexts: parseJsonSetting(pdfTemplate?.pdfTexts, defaultPdfTexts),
  };
}

async function saveExportTexts({ pngTexts, pdfTexts }) {
  const latest = await prisma.templateSetting.findFirst({ orderBy: { updatedAt: 'desc' } });
  const data = {
    ...(pngTexts ? { pngTexts: JSON.stringify(pngTexts) } : {}),
    ...(pdfTexts ? { pdfTexts: JSON.stringify(pdfTexts) } : {}),
  };

  if (latest) {
    return prisma.templateSetting.update({ where: { id: latest.id }, data });
  }

  return prisma.templateSetting.create({ data });
}

function createSmtpTransport(smtp = {}) {
  const {
    host,
    port,
    secure = false,
    ignoreCertificateErrors = false,
    username,
    password,
  } = smtp;

  return nodemailer.createTransport({
    host: String(host ?? '').trim(),
    port: Number(port),
    secure: Boolean(secure),
    family: 4,
    tls: {
      rejectUnauthorized: !ignoreCertificateErrors,
    },
    auth: username ? { user: String(username), pass: String(password ?? '') } : undefined,
  });
}

function parseJsonSetting(value, fallback) {
  if (!value) {
    return fallback;
  }

  try {
    return { ...fallback, ...JSON.parse(value) };
  } catch {
    return fallback;
  }
}

function normalizePngTexts(input = {}) {
  return {
    eyebrow: normalizeText(input.eyebrow, defaultPngTexts.eyebrow),
    noDrawingText: normalizeText(input.noDrawingText, defaultPngTexts.noDrawingText),
    footerLine1: normalizeText(input.footerLine1, defaultPngTexts.footerLine1),
    footerLine2: normalizeText(input.footerLine2, defaultPngTexts.footerLine2),
  };
}

function normalizePdfTexts(input = {}) {
  return {
    title: normalizeText(input.title, defaultPdfTexts.title),
    intro: normalizeText(input.intro, defaultPdfTexts.intro),
    step1: normalizeText(input.step1, defaultPdfTexts.step1),
    step1ImageUrl: normalizeImageDataUrl(input.step1ImageUrl),
    step2: normalizeText(input.step2, defaultPdfTexts.step2),
    step2ImageUrl: normalizeImageDataUrl(input.step2ImageUrl),
    step3: normalizeText(input.step3, defaultPdfTexts.step3),
    step3ImageUrl: normalizeImageDataUrl(input.step3ImageUrl),
    step4: normalizeText(input.step4, defaultPdfTexts.step4),
    step4ImageUrl: normalizeImageDataUrl(input.step4ImageUrl),
    drawingAttachedText: normalizeText(input.drawingAttachedText, defaultPdfTexts.drawingAttachedText),
    noDrawingText: normalizeText(input.noDrawingText, defaultPdfTexts.noDrawingText),
  };
}

function normalizeText(value, fallback) {
  const text = typeof value === 'string' ? value.trim() : '';
  return text || fallback;
}

function normalizeImageDataUrl(value) {
  return typeof value === 'string' && /^data:image\/(jpeg|jpg|png);base64,/i.test(value) ? value : '';
}

app.post('/api/import/xml/preview', async (request, response) => {
  const xml = typeof request.body === 'string' ? request.body : request.body?.xml;

  if (!xml) {
    response.status(400).json({ error: 'XML body is verplicht.' });
    return;
  }

  response.json(parseProductXml(xml));
});

app.post('/api/import/feed/preview', async (_request, response) => {
  const xml = await fetchConfiguredFeed();
  response.json(parseProductXml(xml));
});

app.post('/api/import/feed', async (_request, response) => {
  const xml = await fetchConfiguredFeed();
  const result = await importXmlIntoDatabase(xml);
  await prisma.apiConfig.updateMany({
    where: { active: true },
    data: { lastSyncAt: new Date() },
  });
  response.status(201).json(result);
});

app.post('/api/import/xml', async (request, response) => {
  const xml = typeof request.body === 'string' ? request.body : request.body?.xml;

  if (!xml) {
    response.status(400).json({ error: 'XML body is verplicht.' });
    return;
  }

  const result = await importXmlIntoDatabase(xml);

  response.status(201).json(result);
});

async function importXmlIntoDatabase(xml) {
  const result = parseProductXml(xml);
  let created = 0;
  let updated = 0;

  for (const product of result.products) {
    const existing = await prisma.product.findFirst({
      where: {
        OR: [{ externalId: product.externalId }, ...(product.barcode ? [{ barcode: product.barcode }] : [])],
      },
    });

    if (existing) {
      await prisma.product.update({ where: { id: existing.id }, data: product });
      updated += 1;
    } else {
      await prisma.product.create({ data: product });
      created += 1;
    }
  }

  await prisma.importLog.create({
    data: {
      status: result.warnings.length > 0 ? 'PARTIAL' : 'SUCCESS',
      message: result.warnings.join('\n') || null,
      productsSeen: result.products.length,
      productsCreated: created,
      productsUpdated: updated,
      finishedAt: new Date(),
    },
  });

  return { ...result, created, updated };
}

app.post('/api/groups/auto-build', async (_request, response) => {
  const products = await prisma.product.findMany({
    orderBy: [{ modelName: 'asc' }, { shaftWidth: 'asc' }, { color: 'asc' }],
  });

  let groupsCreated = 0;
  let subgroupsCreated = 0;
  let subgroupsRemoved = 0;
  let productsLinked = 0;
  const defaultSizes = ['36', '37', '38', '39', '40', '41', '42', '43', '44'];

  for (const product of products) {
    const modelName = product.modelName?.trim();
    const shaftWidth = getProductShaftWidthGroup(product) || 'Onbekend';

    if (!modelName) {
      continue;
    }

    const slug = slugify(modelName);
    const existingGroup = await prisma.productGroup.findUnique({ where: { slug } });
    const group =
      existingGroup ??
      (await prisma.productGroup.create({
        data: {
          modelName,
          slug,
          title: modelName,
          status: 'DRAFT',
        },
      }));

    if (!existingGroup) {
      groupsCreated += 1;
    }

    const existingSubgroup = await prisma.productSubGroup.findUnique({
      where: { groupId_shaftWidth: { groupId: group.id, shaftWidth } },
    });
    const subgroup =
      existingSubgroup ??
      (await prisma.productSubGroup.create({
        data: {
          groupId: group.id,
          shaftWidth,
          title: shaftWidth,
        },
      }));

    if (!existingSubgroup) {
      subgroupsCreated += 1;
      for (const [index, size] of defaultSizes.entries()) {
        await prisma.sizeMatrix.create({
          data: {
            subgroupId: subgroup.id,
            size,
            sortOrder: index,
          },
        });
      }
    }

    if (product.groupId !== group.id || product.subgroupId !== subgroup.id || product.shaftWidth !== shaftWidth) {
      await prisma.product.update({
        where: { id: product.id },
        data: { groupId: group.id, subgroupId: subgroup.id, shaftWidth },
      });
      productsLinked += 1;
    }
  }

  const staleSubgroups = await prisma.productSubGroup.findMany({
    where: {
      products: { none: {} },
      sizeRows: {
        every: {
          footLength: null,
          shaftWidthValue: null,
          calfWidth: null,
          ankleCircumference: null,
          ankleStretch: null,
          calfCircumference: null,
          calfStretch: null,
          shaftHeight: null,
          notes: null,
        },
      },
    },
    select: { id: true },
  });

  if (staleSubgroups.length > 0) {
    const removed = await prisma.productSubGroup.deleteMany({
      where: { id: { in: staleSubgroups.map((subgroup) => subgroup.id) } },
    });
    subgroupsRemoved = removed.count;
  }

  response.json({ groupsCreated, subgroupsCreated, subgroupsRemoved, productsLinked });
});

app.put('/api/size-rows/:id', async (request, response) => {
  const { id } = request.params;
  const {
    ankleCircumference,
    ankleStretch,
    calfCircumference,
    calfStretch,
    footLength,
    shaftWidthValue,
    calfWidth,
    shaftHeight,
    notes,
  } = request.body ?? {};

  const sizeRow = await prisma.sizeMatrix.update({
    where: { id },
    data: {
      ankleCircumference: toNullableNumber(ankleCircumference),
      ankleStretch: toNullableNumber(ankleStretch),
      calfCircumference: toNullableNumber(calfCircumference),
      calfStretch: toNullableNumber(calfStretch),
      footLength: toNullableNumber(footLength),
      shaftWidthValue: toNullableNumber(shaftWidthValue),
      calfWidth: toNullableNumber(calfWidth),
      shaftHeight: toNullableNumber(shaftHeight),
      notes: notes ? String(notes) : null,
    },
  });

  response.json({ sizeRow });
});

app.use((error, _request, response, _next) => {
  console.error(error);
  response.status(error.statusCode ?? 500).json({ error: error.message || 'Interne serverfout.' });
});

const server = app.listen(port, '127.0.0.1', () => {
  console.log(`API ready at http://127.0.0.1:${port}`);
});

process.on('SIGINT', async () => {
  await prisma.$disconnect();
  server.close(() => process.exit(0));
});

function serializeProduct(product) {
  return {
    ...product,
    status: product.subgroupId ? 'linked' : product.groupId ? 'needs_review' : 'unlinked',
  };
}

function serializeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email ?? '',
    role: user.role,
    active: user.active,
  };
}

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 32).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

function verifyPassword(password, passwordHash) {
  if (passwordHash === 'dev-only') {
    return password === 'admin';
  }

  const [algorithm, salt, storedHash] = String(passwordHash).split(':');

  if (algorithm !== 'scrypt' || !salt || !storedHash) {
    return false;
  }

  const candidate = Buffer.from(scryptSync(password, salt, 32).toString('hex'), 'hex');
  const stored = Buffer.from(storedHash, 'hex');
  return candidate.length === stored.length && timingSafeEqual(candidate, stored);
}

function signAuthToken(user) {
  const payload = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 12,
  };
  const body = base64UrlEncode(JSON.stringify(payload));
  const signature = createHmac('sha256', authSecret).update(body).digest('base64url');
  return `${body}.${signature}`;
}

function verifyAuthToken(token) {
  const [body, signature] = String(token).split('.');

  if (!body || !signature) {
    return null;
  }

  const expected = createHmac('sha256', authSecret).update(body).digest('base64url');

  if (!safeStringEqual(signature, expected)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return payload.exp > Math.floor(Date.now() / 1000) ? payload : null;
  } catch {
    return null;
  }
}

function base64UrlEncode(value) {
  return Buffer.from(value).toString('base64url');
}

function safeStringEqual(left, right) {
  const leftBuffer = Buffer.from(String(left));
  const rightBuffer = Buffer.from(String(right));
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function serializeAsset(asset) {
  return {
    id: asset.id,
    subgroupId: asset.subgroupId,
    type: String(asset.type).toLowerCase(),
    fileUrl: asset.fileUrl,
    fileName: asset.fileName ?? path.basename(asset.fileUrl),
    generatedAt: asset.generatedAt,
    version: asset.version,
    subgroupTitle: asset.subgroup?.title ?? 'Onbekend',
    groupTitle: asset.subgroup?.group?.title ?? 'Onbekend',
  };
}

function filterLatestAssets(assets) {
  const latestByKey = new Map();

  for (const asset of assets) {
    const key = `${asset.subgroupId}:${asset.type}`;
    const current = latestByKey.get(key);

    if (!current || asset.version > current.version || asset.generatedAt > current.generatedAt) {
      latestByKey.set(key, asset);
    }
  }

  return Array.from(latestByKey.values()).sort((left, right) => right.generatedAt.getTime() - left.generatedAt.getTime());
}

async function findExportSubgroup(subgroupId) {
  return prisma.productSubGroup.findUnique({
    where: { id: subgroupId },
    include: {
      group: true,
      products: { orderBy: [{ articleNumber: 'asc' }, { color: 'asc' }, { sizeSequence: 'asc' }] },
      sizeRows: { orderBy: { sortOrder: 'asc' } },
    },
  });
}

async function generateAssetForSubgroup(subgroup, type, exportTexts) {
  await mkdir(exportRoot, { recursive: true });

  const extension = type.toLowerCase();
  const fileName = buildExportFileName(subgroup, extension);
  const absolutePath = path.join(exportRoot, fileName);
  const latestVersion = await prisma.generatedAsset.aggregate({
    where: { subgroupId: subgroup.id, type },
    _max: { version: true },
  });
  const version = (latestVersion._max.version ?? 0) + 1;

  if (type === 'HTML') {
    await writeFile(absolutePath, renderHtmlExport(subgroup), 'utf8');
  } else if (type === 'PDF') {
    await writeFile(absolutePath, await renderPdfExport(subgroup, exportTexts.pdfTexts, exportTexts.logoUrl));
  } else if (type === 'CSV') {
    await writeFile(absolutePath, renderCsvExport(subgroup), 'utf8');
  } else {
    await writePngExport(absolutePath, subgroup, exportTexts.pngTexts);
  }

  await prisma.generatedAsset.updateMany({
    where: {
      subgroupId: subgroup.id,
      type,
      deletedAt: null,
    },
    data: { deletedAt: new Date() },
  });

  return prisma.generatedAsset.create({
    data: {
      subgroupId: subgroup.id,
      type,
      fileUrl: `/generated/exports/${fileName}`,
      fileName,
      version,
    },
    include: {
      subgroup: {
        include: { group: true },
      },
    },
  });
}

function buildExportFileName(subgroup, extension) {
  const articleNumber = subgroup.products[0]?.articleNumber ?? 'zonder-artikel';
  const parts = [articleNumber, subgroup.group.title, subgroup.shaftWidth, 'maattabel'];
  return `${parts.map(slugifyExportPart).filter(Boolean).join('__')}.${extension}`;
}

function slugifyExportPart(value) {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function renderHtmlExport(subgroup) {
  const drawing = subgroup.group.drawingUrl
    ? `<img class="jj-size-chart__drawing" src="${escapeHtml(subgroup.group.drawingUrl)}" alt="Tekening ${escapeHtml(subgroup.group.title)}">`
    : '';

  return `<!doctype html>
<html lang="nl">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(subgroup.group.title)} ${escapeHtml(subgroup.shaftWidth)} maattabel</title>
  <style>
    .jj-size-chart{font-family:Arial,sans-serif;color:#1f2937;max-width:920px}
    .jj-size-chart__head{display:flex;gap:20px;align-items:flex-start;margin-bottom:16px}
    .jj-size-chart__drawing{width:140px;max-height:160px;object-fit:contain;border:1px solid #e5e7eb;border-radius:8px}
    .jj-size-chart h3{margin:0 0 6px;font-size:20px}
    .jj-size-chart p{margin:0;color:#64748b;font-size:14px}
    .jj-size-chart table{width:100%;border-collapse:collapse;font-size:13px}
    .jj-size-chart th{background:#f8fafc;text-align:left;color:#475569;font-size:12px;text-transform:uppercase}
    .jj-size-chart th,.jj-size-chart td{border:1px solid #e5e7eb;padding:9px}
  </style>
</head>
<body>
  <section class="jj-size-chart">
    <div class="jj-size-chart__head">
      ${drawing}
      <div>
        <h3>${escapeHtml(subgroup.group.title)} - ${escapeHtml(subgroup.shaftWidth)}</h3>
        <p>Artikel: ${escapeHtml(subgroup.products[0]?.articleNumber ?? '-')} | Kleuren: ${escapeHtml(uniqueValues(subgroup.products.map((product) => product.color)).join(', ') || '-')}</p>
      </div>
    </div>
    ${renderMeasurementTable(subgroup)}
  </section>
</body>
</html>`;
}

function renderMeasurementTable(subgroup) {
  return `<table>
    <thead>
      <tr>
        <th>Maat</th>
        <th>Enkel omvang (cm)</th>
        <th>Extra stretch enkel (cm)</th>
        <th>Kuit omvang (cm)</th>
        <th>Extra stretch kuit (cm)</th>
        <th>Schachthoogte (cm)</th>
      </tr>
    </thead>
    <tbody>
      ${subgroup.sizeRows
        .map(
          (row) => `<tr>
        <td>${escapeHtml(row.size)}</td>
        <td>${formatMeasurement(row.ankleCircumference)}</td>
        <td>${formatMeasurement(row.ankleStretch)}</td>
        <td>${formatMeasurement(row.calfCircumference)}</td>
        <td>${formatMeasurement(row.calfStretch)}</td>
        <td>${formatMeasurement(row.shaftHeight)}</td>
      </tr>`,
        )
        .join('\n')}
    </tbody>
  </table>`;
}

function renderCsvExport(subgroup) {
  const headers = [
    'Artikelnummer',
    'Productnaam',
    'Schachtwijdte',
    'Maat',
    'Enkel omvang (cm)',
    'Enkel stretch (cm)',
    'Kuit omvang (cm)',
    'Kuit stretch (cm)',
    'Schachthoogte (cm)',
  ];
  const articleNumber = subgroup.products[0]?.articleNumber ?? '';
  const rows = subgroup.sizeRows.map((row) => [
    articleNumber,
    subgroup.group.title,
    subgroup.shaftWidth,
    row.size,
    formatMeasurement(row.ankleCircumference),
    formatMeasurement(row.ankleStretch),
    formatMeasurement(row.calfCircumference),
    formatMeasurement(row.calfStretch),
    formatMeasurement(row.shaftHeight),
  ]);

  return [headers, ...rows].map((row) => row.map(formatCsvCell).join(';')).join('\n');
}

function formatCsvCell(value) {
  const text = String(value ?? '');
  return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

async function renderPdfExport(subgroup, pdfTexts = defaultPdfTexts, logoUrl = '') {
  try {
    return await renderVisualPdfExport(subgroup, pdfTexts, logoUrl);
  } catch {
    return renderTextPdfExport(subgroup, pdfTexts);
  }
}

async function renderVisualPdfExport(subgroup, pdfTexts = defaultPdfTexts, logoUrl = '') {
  const tempId = randomUUID();
  const svgPath = path.join('/tmp', `cmr-pdf-${tempId}.svg`);
  const jpgPath = path.join('/tmp', `cmr-pdf-${tempId}.jpg`);

  try {
    await writeFile(svgPath, await renderPdfSvgExport(subgroup, pdfTexts, logoUrl), 'utf8');
    await execFileAsync('/usr/bin/sips', ['-s', 'format', 'jpeg', svgPath, '--out', jpgPath]);
    const jpg = await readFile(jpgPath);
    const dimensions = getJpegDimensions(jpg);

    if (!dimensions) {
      throw new Error('PDF render image has no valid dimensions.');
    }

    return createSingleImagePdf(jpg, dimensions);
  } finally {
    await unlink(svgPath).catch(() => {});
    await unlink(jpgPath).catch(() => {});
  }
}

async function renderPdfSvgExport(subgroup, pdfTexts = defaultPdfTexts, logoUrl = '') {
  const asapFont = await readFile(asapFontPath);
  const asapFontBase64 = asapFont.toString('base64');
  const fontFace = `@font-face{font-family:'Asap';src:url(data:font/ttf;base64,${asapFontBase64}) format('truetype');font-weight:400;font-style:normal;}
      @font-face{font-family:'Asap';src:url(data:font/ttf;base64,${asapFontBase64}) format('truetype');font-weight:700;font-style:normal;}`;
  const title = subgroup.group.title;
  const stepTexts = [pdfTexts.step1, pdfTexts.step2, pdfTexts.step3, pdfTexts.step4];
  const stepImages = [pdfTexts.step1ImageUrl, pdfTexts.step2ImageUrl, pdfTexts.step3ImageUrl, pdfTexts.step4ImageUrl];
  const drawing = subgroup.group.drawingUrl
    ? `<image href="${escapeHtml(subgroup.group.drawingUrl)}" x="535" y="150" width="190" height="190" preserveAspectRatio="xMidYMid meet"/>`
    : `<rect x="535" y="150" width="190" height="190" rx="24" fill="#ffffff" stroke="#e7e2dd"/>
       <text x="630" y="250" text-anchor="middle" class="small muted">Geen tekening</text>`;
  const logo = logoUrl
    ? `<image href="${escapeHtml(logoUrl)}" x="56" y="38" width="190" height="58" preserveAspectRatio="xMinYMid meet"/>`
    : `<text x="56" y="78" class="logo"><tspan fill="#111111">JJ</tspan><tspan fill="#d12d6b"> Footwear</tspan></text>`;
  const tableRows = subgroup.sizeRows.slice(0, 9);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="794" height="1123" viewBox="0 0 794 1123">
  <defs>
    <style>
      ${fontFace}
      text{font-family:'Asap',Arial,sans-serif;fill:#111111}
      .logo{font-size:34px;letter-spacing:.6px;font-weight:700}
      .slogan{font-size:32px;font-weight:400;fill:#111111}
      .kicker{font-size:15px;letter-spacing:2.4px;text-transform:uppercase;fill:#d12d6b}
      .title{font-size:44px;font-weight:700;fill:#111111}
      .intro{font-size:15px;fill:#2c2c2c}
      .richBold{font-weight:700;stroke:#111111;stroke-width:.24px;paint-order:stroke}
      .small{font-size:12px}
      .muted{fill:#747474}
      .stepTitle{font-size:15px;font-weight:700;fill:#d12d6b}
      .stepText{font-size:12px;fill:#111111}
      .tableHead{font-size:11px;font-weight:700;letter-spacing:.7px;text-transform:uppercase;fill:#ffffff}
      .tableCell{font-size:14px;fill:#111111}
    </style>
  </defs>
  <rect width="794" height="1123" fill="#f7f5f2"/>
  <rect x="32" y="28" width="730" height="1067" rx="34" fill="#ffffff"/>
  ${logo}
  <text x="704" y="76" text-anchor="end" class="slogan">it fits.</text>

  <text x="56" y="162" class="kicker">JJ Footwear Maattabel</text>
  <text x="56" y="214" class="title">${escapeHtml(title)}</text>
  ${renderSvgWrappedText(pdfTexts.intro, 56, 244, 390, 15, 5, 'intro')}
  <rect x="56" y="332" width="86" height="4" rx="2" fill="#d12d6b"/>
  ${drawing}

  <rect x="56" y="374" width="682" height="264" rx="26" fill="#fbfaf8" stroke="#eee9e3"/>
  ${stepTexts
    .map((stepText, index) => renderPdfStepColumn(index, stepText, stepImages[index]))
    .join('')}

  <rect x="56" y="674" width="682" height="46" rx="18" fill="#d12d6b"/>
  ${['Maat', 'Enkel', 'Enkel stretch', 'Kuit', 'Kuit stretch', 'Hoogte']
    .map((header, index) => `<text x="${[82, 164, 268, 386, 504, 638][index]}" y="703" class="tableHead" fill="#ffffff">${escapeHtml(header)}</text>`)
    .join('')}
  ${tableRows
    .map((row, index) => {
      const y = 746 + index * 34;
      const fill = index % 2 === 0 ? '#ffffff' : '#f8f6f3';
      const values = [
        row.size,
        formatMeasurement(row.ankleCircumference),
        formatMeasurement(row.ankleStretch),
        formatMeasurement(row.calfCircumference),
        formatMeasurement(row.calfStretch),
        formatMeasurement(row.shaftHeight),
      ];
      return `<rect x="56" y="${y - 23}" width="682" height="34" fill="${fill}" stroke="#eee9e3"/>
        ${values.map((value, valueIndex) => `<text x="${[82, 164, 268, 386, 504, 638][valueIndex]}" y="${y}" class="tableCell">${escapeHtml(value)}</text>`).join('')}`;
    })
    .join('')}

  <text x="56" y="1060" class="small muted">De stretch-kolommen tonen de uiteindelijke omvang inclusief rek van het elastische materiaal.</text>
  <text x="738" y="1060" text-anchor="end" class="small" fill="#d12d6b">jjfootwear.com</text>
</svg>`;
}

function renderPdfStepColumn(index, stepText, imageUrl) {
  const x = 80 + index * 164;
  const image = imageUrl
    ? `<image href="${escapeHtml(imageUrl)}" x="${x}" y="400" width="118" height="78" preserveAspectRatio="xMidYMid meet"/>`
    : `<rect x="${x}" y="400" width="118" height="78" rx="18" fill="#ffffff" stroke="#eee9e3"/>
       <text x="${x + 59}" y="446" text-anchor="middle" class="small muted">Stap ${index + 1}</text>`;

  return `${image}
    <text x="${x}" y="508" class="stepTitle">Stap ${index + 1}</text>
    ${renderSvgWrappedText(stepText, x, 530, 128, 12, 6, 'stepText')}`;
}

function renderSvgWrappedText(text, x, y, maxWidth, fontSize, maxLines, className) {
  const lines = wrapRichText(text, maxWidth, fontSize, maxLines);

  return lines
    .map((line, index) => {
      const tspans = line
        .map(
          (segment, segmentIndex) =>
            `<tspan${segment.bold ? ' class="richBold" font-weight="700"' : ''}>${segmentIndex > 0 ? ' ' : ''}${escapeHtml(segment.text)}</tspan>`,
        )
        .join('');
      return `<text x="${x}" y="${y + index * (fontSize + 5)}" class="${className}">${tspans}</text>`;
    })
    .join('');
}

function wrapRichText(input, maxWidth, fontSize, maxLines) {
  const averageCharWidth = fontSize * 0.54;
  const maxChars = Math.max(12, Math.floor(maxWidth / averageCharWidth));
  const lines = [];
  let current = [];
  let currentLength = 0;

  for (const segment of htmlToRichSegments(input)) {
    if (segment.break) {
      if (current.length > 0) {
        lines.push(current);
        current = [];
        currentLength = 0;
      }
      continue;
    }

    const words = segment.text.split(/\s+/).filter(Boolean);

    for (const word of words) {
      const nextLength = currentLength === 0 ? word.length : currentLength + 1 + word.length;

      if (nextLength > maxChars && current.length > 0) {
        lines.push(current);
        current = [];
        currentLength = 0;
      }

      current.push({ text: word, bold: segment.bold });
      currentLength = currentLength === 0 ? word.length : currentLength + 1 + word.length;

      if (lines.length >= maxLines) {
        return lines;
      }
    }

    if (lines.length >= maxLines) {
      break;
    }
  }

  if (current.length > 0 && lines.length < maxLines) {
    lines.push(current);
  }

  return lines;
}

function htmlToRichSegments(input) {
  const normalized = String(input ?? '')
    .replace(/<\/?br\s*\/?>/gi, '\n')
    .replace(/<p\b[^>]*>/gi, '')
    .replace(/<\/p>/gi, '\n');
  const parts = normalized.split(/(<\/?(?:b|strong)\b[^>]*>)/gi);
  const segments = [];
  let bold = false;

  for (const part of parts) {
    const lower = part.toLowerCase();

    if (/^<(?:b|strong)\b/i.test(lower)) {
      bold = true;
      continue;
    }

    if (/^<\/(?:b|strong)>/i.test(lower)) {
      bold = false;
      continue;
    }

    const cleaned = decodeHtmlEntities(part.replace(/<[^>]+>/g, ''));

    if (!cleaned) {
      continue;
    }

    const split = cleaned.split('\n');
    split.forEach((textPart, index) => {
      const text = textPart.trim();

      if (text) {
        segments.push({ text, bold });
      }

      if (index < split.length - 1) {
        segments.push({ break: true });
      }
    });
  }

  return segments;
}

function htmlToPlainText(input) {
  return htmlToRichSegments(input)
    .map((segment) => (segment.break ? '\n' : segment.text))
    .join(' ')
    .replace(/\s+\n\s+/g, '\n')
    .trim();
}

function decodeHtmlEntities(value) {
  return String(value)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'");
}

async function renderTextPdfExport(subgroup, pdfTexts = defaultPdfTexts) {
  const stepImages = await preparePdfStepImages(pdfTexts);
  const content = [];
  const addText = (text, x, y, size = 10, lineHeight = 12) => {
    const lines = htmlToPlainText(text).split(/\r?\n/);
    lines.forEach((line, index) => {
      content.push(`BT /F1 ${size} Tf ${x} ${y - index * lineHeight} Td (${escapePdfText(line)}) Tj ET`);
    });
    return y - (lines.length - 1) * lineHeight;
  };

  addText(pdfTexts.title, 50, 800, 16);
  addText(`${subgroup.group.title} - ${subgroup.shaftWidth}`, 50, 780, 12);
  addText(`Artikel: ${subgroup.products[0]?.articleNumber ?? '-'}`, 50, 764, 10);
  let y = 736;
  y = addText('Hoe meet je de laars?', 50, y, 12) - 18;
  y = addText(pdfTexts.intro, 50, y, 9, 11) - 16;

  [pdfTexts.step1, pdfTexts.step2, pdfTexts.step3, pdfTexts.step4].forEach((step, index) => {
    y = addText(`${index + 1}. ${step}`, 50, y, 9, 11) - 7;
  });

  let tableStartY = y - 20;

  if (stepImages.length > 0) {
    const imageBaseY = Math.min(535, y - 95);
    stepImages.forEach((image, index) => {
      const maxWidth = 110;
      const maxHeight = 74;
      const scale = Math.min(maxWidth / image.width, maxHeight / image.height);
      const width = Math.round(image.width * scale);
      const height = Math.round(image.height * scale);
      const x = 50 + index * 132 + Math.round((maxWidth - width) / 2);
      const imageY = imageBaseY + Math.round((maxHeight - height) / 2);
      content.push(`q ${width} 0 0 ${height} ${x} ${imageY} cm /Im${index + 1} Do Q`);
      addText(`Stap ${image.step}`, 50 + index * 132, imageBaseY - 15, 8);
    });
    tableStartY = imageBaseY - 45;
  }

  addText('Maat | Enkel | Enkel stretch | Kuit | Kuit stretch | Hoogte', 50, tableStartY, 9);
  subgroup.sizeRows.slice(0, 12).forEach((row, index) => {
    addText(
      `${row.size} | ${formatMeasurement(row.ankleCircumference)} | ${formatMeasurement(row.ankleStretch)} | ${formatMeasurement(row.calfCircumference)} | ${formatMeasurement(row.calfStretch)} | ${formatMeasurement(row.shaftHeight)}`,
      50,
      tableStartY - 16 - index * 14,
      8,
    );
  });

  addText(
    subgroup.group.drawingFileName ? `${pdfTexts.drawingAttachedText}: ${subgroup.group.drawingFileName}` : pdfTexts.noDrawingText,
    50,
    88,
    9,
  );

  return createPdfDocument(content.join('\n'), stepImages);
}

async function writePngExport(absolutePath, subgroup, pngTexts = defaultPngTexts) {
  const svgPath = `${absolutePath}.svg`;

  try {
    await writeFile(svgPath, await renderPngSvgExport(subgroup, pngTexts), 'utf8');
    await execFileAsync('/usr/bin/sips', ['-s', 'format', 'png', svgPath, '--out', absolutePath]);
  } catch {
    await writeFile(absolutePath, renderPngExport(subgroup));
  } finally {
    await unlink(svgPath).catch(() => {});
  }
}

async function renderPngSvgExport(subgroup, pngTexts = defaultPngTexts) {
  const asapFont = await readFile(asapFontPath);
  const fontFace = `@font-face{font-family:'Asap';src:url(data:font/ttf;base64,${asapFont.toString('base64')}) format('truetype');font-weight:400;font-style:normal;}`;
  const rows = subgroup.sizeRows.slice(0, 9);
  const drawing = subgroup.group.drawingUrl
    ? `<image href="${escapeHtml(subgroup.group.drawingUrl)}" x="620" y="176" width="245" height="285" preserveAspectRatio="xMidYMid meet"/>`
    : `<rect x="620" y="176" width="245" height="285" rx="28" fill="#f5f6f7" stroke="#dfe3e7" stroke-width="2"/>
       <text x="742" y="318" text-anchor="middle" class="muted small">${escapeHtml(pngTexts.noDrawingText)}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="940" height="1250" viewBox="0 0 940 1250">
  <defs>
    <style>
      ${fontFace}
      text{font-family:'Asap',Arial,sans-serif;fill:#1f2933}
      .eyebrow{font-size:22px;letter-spacing:3px;text-transform:uppercase;fill:#68717a}
      .title{font-size:54px;font-weight:400}
      .header{font-size:18px;letter-spacing:.8px;text-transform:uppercase;fill:#26313c}
      .cell{font-size:24px}
      .small{font-size:20px}
      .muted{fill:#718292}
    </style>
  </defs>
  <rect width="940" height="1250" rx="0" fill="#f7f8f9"/>
  <rect x="0" y="0" width="940" height="155" fill="#eeeeee"/>
  <text x="58" y="62" class="eyebrow">${escapeHtml(pngTexts.eyebrow)}</text>
  <text x="58" y="121" class="title">${escapeHtml(`${subgroup.group.title} ${subgroup.shaftWidth}`)}</text>

  ${drawing}

  <rect x="58" y="520" width="824" height="60" rx="18" fill="#e6e6e6"/>
  <text x="88" y="558" class="header">Maat</text>
  <text x="208" y="558" class="header">Enkel</text>
  <text x="342" y="546" class="header">Enkel</text>
  <text x="342" y="568" class="header">stretch</text>
  <text x="484" y="558" class="header">Kuit</text>
  <text x="620" y="546" class="header">Kuit</text>
  <text x="620" y="568" class="header">stretch</text>
  <text x="760" y="558" class="header">Hoogte</text>
  ${rows
    .map((row, index) => {
      const y = 622 + index * 58;
      const fill = index % 2 === 0 ? '#ffffff' : '#f1f2f3';
      const values = [
        row.size,
        formatMeasurement(row.ankleCircumference),
        formatMeasurement(row.ankleStretch),
        formatMeasurement(row.calfCircumference),
        formatMeasurement(row.calfStretch),
        formatMeasurement(row.shaftHeight),
      ];
      return `<rect x="58" y="${y - 38}" width="824" height="58" fill="${fill}" stroke="#e4e9ee" stroke-width="1"/>
        ${values.map((value, valueIndex) => `<text x="${[88, 208, 342, 484, 620, 760][valueIndex]}" y="${y}" class="cell">${escapeHtml(value)}</text>`).join('')}`;
    })
    .join('')}

  <rect x="58" y="1122" width="824" height="84" rx="22" fill="#eeeeee"/>
  <text x="88" y="1158" class="small muted">${escapeHtml(pngTexts.footerLine1)}</text>
  <text x="88" y="1188" class="small muted">${escapeHtml(pngTexts.footerLine2)}</text>
</svg>`;
}

function renderPngExport(subgroup) {
  const canvas = createPngCanvas(1200, 900);
  fillRect(canvas, 0, 0, 1200, 900, [255, 255, 255, 255]);
  fillRect(canvas, 0, 0, 1200, 120, [243, 246, 241, 255]);
  drawText(canvas, 'JJ FOOTWEAR MAATTABEL', 44, 34, 4, [30, 41, 59, 255]);
  drawText(canvas, `${subgroup.group.title} ${subgroup.shaftWidth}`, 44, 86, 3, [71, 85, 105, 255]);
  drawText(canvas, `ARTIKEL ${subgroup.products[0]?.articleNumber ?? '-'}`, 760, 86, 3, [71, 85, 105, 255]);

  const headers = ['MAAT', 'ENKEL', 'STR ENK', 'KUIT', 'STR KUIT', 'HOOGTE'];
  const columnX = [60, 210, 390, 600, 780, 1010];
  fillRect(canvas, 40, 170, 1120, 52, [15, 23, 42, 255]);
  headers.forEach((header, index) => drawText(canvas, header, columnX[index], 188, 2, [255, 255, 255, 255]));

  subgroup.sizeRows.slice(0, 9).forEach((row, index) => {
    const y = 235 + index * 58;
    fillRect(canvas, 40, y, 1120, 1, [226, 232, 240, 255]);
    const values = [
      row.size,
      formatMeasurement(row.ankleCircumference),
      formatMeasurement(row.ankleStretch),
      formatMeasurement(row.calfCircumference),
      formatMeasurement(row.calfStretch),
      formatMeasurement(row.shaftHeight),
    ];
    values.forEach((value, valueIndex) => drawText(canvas, String(value).toUpperCase(), columnX[valueIndex], y + 19, 2, [30, 41, 59, 255]));
  });

  drawText(canvas, 'PRODUCTIMAGE BASIS VOOR DE PRODUCTPAGINA', 44, 830, 2, [100, 116, 139, 255]);

  return encodePng(canvas);
}

async function preparePdfStepImages(pdfTexts) {
  const imageEntries = [
    { step: 1, dataUrl: pdfTexts.step1ImageUrl },
    { step: 2, dataUrl: pdfTexts.step2ImageUrl },
    { step: 3, dataUrl: pdfTexts.step3ImageUrl },
    { step: 4, dataUrl: pdfTexts.step4ImageUrl },
  ];
  const images = [];

  for (const entry of imageEntries) {
    const image = await dataUrlToJpegImage(entry.dataUrl);

    if (image) {
      images.push({ ...image, step: entry.step });
    }
  }

  return images;
}

async function dataUrlToJpegImage(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    return null;
  }

  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);

  if (!match) {
    return null;
  }

  const mimeType = match[1].toLowerCase();
  const sourceBuffer = Buffer.from(match[2], 'base64');
  let jpegBuffer = sourceBuffer;
  const tempId = randomUUID();
  const sourcePath = path.join('/tmp', `cmr-pdf-step-${tempId}.${mimeType.includes('png') ? 'png' : 'jpg'}`);
  const jpegPath = path.join('/tmp', `cmr-pdf-step-${tempId}.jpg`);

  try {
    if (!mimeType.includes('jpeg') && !mimeType.includes('jpg')) {
      await writeFile(sourcePath, sourceBuffer);
      await execFileAsync('/usr/bin/sips', ['-s', 'format', 'jpeg', sourcePath, '--out', jpegPath]);
      jpegBuffer = await readFile(jpegPath);
    }

    const dimensions = getJpegDimensions(jpegBuffer);

    if (!dimensions) {
      return null;
    }

    return {
      data: jpegBuffer,
      width: dimensions.width,
      height: dimensions.height,
    };
  } catch {
    return null;
  } finally {
    await unlink(sourcePath).catch(() => {});
    await unlink(jpegPath).catch(() => {});
  }
}

function getJpegDimensions(buffer) {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
    return null;
  }

  let offset = 2;

  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    const marker = buffer[offset + 1];
    const length = buffer.readUInt16BE(offset + 2);

    if (marker >= 0xc0 && marker <= 0xc3) {
      return {
        height: buffer.readUInt16BE(offset + 5),
        width: buffer.readUInt16BE(offset + 7),
      };
    }

    offset += 2 + length;
  }

  return null;
}

function createPdfDocument(content, images = []) {
  const imageResources = images.length > 0 ? `/XObject << ${images.map((_, index) => `/Im${index + 1} ${6 + index} 0 R`).join(' ')} >>` : '';
  const imageObjects = images.map((image) =>
    Buffer.concat([
      Buffer.from(
        `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.data.length} >>\nstream\n`,
      ),
      image.data,
      Buffer.from('\nendstream'),
    ]),
  );
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> ${imageResources} >> /Contents 5 0 R >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
    ...imageObjects,
  ];
  const chunks = [Buffer.from('%PDF-1.4\n')];
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(bufferLength(chunks));
    chunks.push(Buffer.from(`${index + 1} 0 obj\n`));
    chunks.push(Buffer.isBuffer(object) ? object : Buffer.from(object));
    chunks.push(Buffer.from('\nendobj\n'));
  });
  const xrefOffset = bufferLength(chunks);
  chunks.push(Buffer.from(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`));
  offsets.slice(1).forEach((offset) => chunks.push(Buffer.from(`${String(offset).padStart(10, '0')} 00000 n \n`)));
  chunks.push(Buffer.from(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`));
  return Buffer.concat(chunks);
}

function createSingleImagePdf(imageBuffer, dimensions) {
  const pageWidth = 595;
  const pageHeight = 842;
  const content = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Im1 Do Q`;
  const imageObject = Buffer.concat([
    Buffer.from(
      `<< /Type /XObject /Subtype /Image /Width ${dimensions.width} /Height ${dimensions.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imageBuffer.length} >>\nstream\n`,
    ),
    imageBuffer,
    Buffer.from('\nendstream'),
  ]);
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>',
    imageObject,
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
  ];
  const chunks = [Buffer.from('%PDF-1.4\n')];
  const offsets = [0];

  objects.forEach((object, index) => {
    offsets.push(bufferLength(chunks));
    chunks.push(Buffer.from(`${index + 1} 0 obj\n`));
    chunks.push(Buffer.isBuffer(object) ? object : Buffer.from(object));
    chunks.push(Buffer.from('\nendobj\n'));
  });

  const xrefOffset = bufferLength(chunks);
  chunks.push(Buffer.from(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`));
  offsets.slice(1).forEach((offset) => chunks.push(Buffer.from(`${String(offset).padStart(10, '0')} 00000 n \n`)));
  chunks.push(Buffer.from(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`));

  return Buffer.concat(chunks);
}

function bufferLength(chunks) {
  return chunks.reduce((total, chunk) => total + chunk.length, 0);
}

function createPngCanvas(width, height) {
  return { width, height, data: Buffer.alloc(width * height * 4) };
}

function fillRect(canvas, x, y, width, height, color) {
  for (let py = y; py < y + height; py += 1) {
    for (let px = x; px < x + width; px += 1) {
      if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) continue;
      const index = (py * canvas.width + px) * 4;
      canvas.data[index] = color[0];
      canvas.data[index + 1] = color[1];
      canvas.data[index + 2] = color[2];
      canvas.data[index + 3] = color[3];
    }
  }
}

function drawText(canvas, text, x, y, scale, color) {
  let cursor = x;
  for (const char of String(text).toUpperCase()) {
    const glyph = font5x7[char] ?? font5x7[' '];
    glyph.forEach((row, rowIndex) => {
      [...row].forEach((pixel, columnIndex) => {
        if (pixel === '1') {
          fillRect(canvas, cursor + columnIndex * scale, y + rowIndex * scale, scale, scale, color);
        }
      });
    });
    cursor += 6 * scale;
  }
}

function encodePng(canvas) {
  const raw = Buffer.alloc((canvas.width * 4 + 1) * canvas.height);
  for (let y = 0; y < canvas.height; y += 1) {
    const rawOffset = y * (canvas.width * 4 + 1);
    raw[rawOffset] = 0;
    canvas.data.copy(raw, rawOffset + 1, y * canvas.width * 4, (y + 1) * canvas.width * 4);
  }

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', Buffer.concat([uint32(canvas.width), uint32(canvas.height), Buffer.from([8, 6, 0, 0, 0])])),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type);
  return Buffer.concat([uint32(data.length), typeBuffer, data, uint32(crc32(Buffer.concat([typeBuffer, data])))]); 
}

function uint32(value) {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32BE(value >>> 0);
  return buffer;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function formatMeasurement(value) {
  return value == null ? '-' : Number(value).toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function uniqueValues(values) {
  return Array.from(new Set(values.filter(Boolean)));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function escapePdfText(value) {
  return String(value).replaceAll('\\', '\\\\').replaceAll('(', '\\(').replaceAll(')', '\\)');
}

const font5x7 = {
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '/': ['00001', '00010', '00100', '01000', '10000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '10000', '11110', '00001', '00001', '11110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10011', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00001', '00001', '00001', '00001', '10001', '10001', '01110'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
};

function getProductShaftWidthGroup(product) {
  const raw = parseRawProductData(product.rawXmlData);
  const productLine = readRawField(raw, ['productlinedescr', 'productlinecode']) ?? extractShaftWidthFromDescription(product.description);
  const width = readRawField(raw, ['width', 'shaftwidth', 'shaft_width', 'schachtwijdte', 'kuitwijdte', 'wijdte']);
  const shaftWidth = isBootCategory(product.category) ? productLine ?? width ?? product.shaftWidth : width ?? product.shaftWidth;

  return shaftWidth?.trim() || null;
}

function parseRawProductData(rawXmlData) {
  if (!rawXmlData) {
    return null;
  }

  try {
    return JSON.parse(rawXmlData);
  } catch {
    return null;
  }
}

function readRawField(raw, keys) {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const fields = new Map(Object.entries(raw).map(([key, value]) => [key.toLowerCase(), value]));
  const key = keys.map((value) => value.toLowerCase()).find((candidate) => fields.has(candidate));
  const value = key ? fields.get(key) : null;

  if (value == null || typeof value === 'object') {
    return null;
  }

  const text = String(value).trim();
  return text || null;
}

function extractShaftWidthFromDescription(description) {
  const match = description?.match(/\b(XS-S|M\/L|XXXL|XXL|XL)\b/i);
  return match?.[1]?.toUpperCase() ?? null;
}

function isBootCategory(category) {
  return category?.trim().toLowerCase() === 'laarzen';
}

function compareShaftWidthGroups(left, right) {
  const order = ['XS-S', 'XS/S', 'XS', 'S', 'M', 'M/L', 'L', 'XL', 'XXL', 'XXXL'];
  const leftIndex = order.indexOf(String(left).toUpperCase());
  const rightIndex = order.indexOf(String(right).toUpperCase());

  if (leftIndex !== -1 || rightIndex !== -1) {
    return (leftIndex === -1 ? Number.MAX_SAFE_INTEGER : leftIndex) - (rightIndex === -1 ? Number.MAX_SAFE_INTEGER : rightIndex);
  }

  return String(left).localeCompare(String(right), 'nl-NL', { numeric: true });
}

async function fetchConfiguredFeed() {
  const apiConfig = await prisma.apiConfig.findFirst({ where: { active: true }, orderBy: { createdAt: 'desc' } });

  if (!apiConfig) {
    const error = new Error('Geen actieve API configuratie gevonden.');
    error.statusCode = 400;
    throw error;
  }

  const url = buildFeedUrl(apiConfig.baseUrl, apiConfig.apiKey);
  const response = await fetch(url);

  if (!response.ok) {
    const error = new Error(`Feed request mislukt met status ${response.status}.`);
    error.statusCode = 502;
    throw error;
  }

  return response.text();
}

function buildFeedUrl(baseUrl, apiKey) {
  const url = new URL(baseUrl);

  if (!url.searchParams.has('key')) {
    url.searchParams.set('key', apiKey);
  }

  if (!url.searchParams.has('type')) {
    url.searchParams.set('type', 'items');
  }

  return url.toString();
}

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isValidRole(role) {
  return ['ADMIN', 'EDITOR', 'VIEWER'].includes(role);
}

function toNullableNumber(value) {
  if (value === '' || value == null) {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}
