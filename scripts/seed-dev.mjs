import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const groupId = 'group-bora-xl';
const subgroupXlId = 'subgroup-bora-xl-xl';
const subgroupXxlId = 'subgroup-bora-xl-xxl';

const sizes = ['36', '37', '38', '39', '40', '41', '42', '43', '44'];

await prisma.productGroup.upsert({
  where: { slug: 'bora-xl' },
  update: { title: 'Bora XL', modelName: 'Bora XL', status: 'READY' },
  create: {
    id: groupId,
    title: 'Bora XL',
    modelName: 'Bora XL',
    slug: 'bora-xl',
    status: 'READY',
  },
});

await prisma.productSubGroup.upsert({
  where: { groupId_shaftWidth: { groupId, shaftWidth: 'XL schacht' } },
  update: { title: 'XL schacht' },
  create: {
    id: subgroupXlId,
    groupId,
    title: 'XL schacht',
    shaftWidth: 'XL schacht',
  },
});

await prisma.productSubGroup.upsert({
  where: { groupId_shaftWidth: { groupId, shaftWidth: 'XXL schacht' } },
  update: { title: 'XXL schacht' },
  create: {
    id: subgroupXxlId,
    groupId,
    title: 'XXL schacht',
    shaftWidth: 'XXL schacht',
  },
});

await prisma.product.upsert({
  where: { articleNumber: 'BORA-XL-ZW-36' },
  update: { groupId, subgroupId: subgroupXlId },
  create: {
    externalId: '10001',
    articleNumber: 'BORA-XL-ZW-36',
    modelName: 'Bora XL',
    color: 'Zwart',
    shaftWidth: 'XL schacht',
    category: 'Laarzen',
    brand: 'JJ Footwear',
    description: 'Leren laars met extra brede schacht.',
    groupId,
    subgroupId: subgroupXlId,
  },
});

await prisma.product.upsert({
  where: { articleNumber: 'BORA-XL-BR-37' },
  update: { groupId, subgroupId: subgroupXlId },
  create: {
    externalId: '10002',
    articleNumber: 'BORA-XL-BR-37',
    modelName: 'Bora XL',
    color: 'Bruin',
    shaftWidth: 'XL schacht',
    category: 'Laarzen',
    brand: 'JJ Footwear',
    description: 'Bruine uitvoering binnen dezelfde maattabel.',
    groupId,
    subgroupId: subgroupXlId,
  },
});

for (const [index, size] of sizes.entries()) {
  await prisma.sizeMatrix.upsert({
    where: { subgroupId_size: { subgroupId: subgroupXlId, size } },
    update: {},
    create: {
      subgroupId: subgroupXlId,
      size,
      ankleCircumference: 29.4 + index * 0.7,
      ankleStretch: 2.1 + index * 0.1,
      calfCircumference: 41.5 + index * 0.7,
      calfStretch: 3.2 + index * 0.1,
      shaftHeight: 39.2 + index * 0.6,
      sortOrder: index,
    },
  });

  await prisma.sizeMatrix.upsert({
    where: { subgroupId_size: { subgroupId: subgroupXxlId, size } },
    update: {},
    create: {
      subgroupId: subgroupXxlId,
      size,
      sortOrder: index,
    },
  });
}

await prisma.templateSetting.create({
  data: {
    headerText: 'JJ Footwear maattabel',
    footerText: 'Meetgegevens zijn indicatief en gebaseerd op interne productmetingen.',
  },
});

await prisma.user.upsert({
  where: { email: 'admin@jjfootwear.com' },
  update: {},
  create: {
    name: 'Admin',
    email: 'admin@jjfootwear.com',
    passwordHash: 'dev-only',
    role: 'ADMIN',
  },
});

await prisma.$disconnect();
console.log('Dev database is gevuld.');
