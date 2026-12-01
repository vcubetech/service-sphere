import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEMO_PASSWORD = 'Demo@12345';

const providers = [
  {
    name: 'Sharma & Associates',
    description: 'Chartered accountants for individual and business tax filing',
    city: 'Chennai',
    phone: '9000000001',
    email: 'contact@sharma-associates.example',
    rating: 4.6,
    services: [
      { name: 'ITR Filing - Salaried', category: 'Tax Filing', price: 999, durationMinutes: 60 },
      { name: 'ITR Filing - Business', category: 'Tax Filing', price: 2499, durationMinutes: 120 },
      { name: 'Tax Planning Consultation', category: 'Consultation', price: 1499, durationMinutes: 45 },
    ],
  },
  {
    name: 'QuickBooks Tax Hub',
    description: 'GST registration, returns and bookkeeping',
    city: 'Bengaluru',
    phone: '9000000002',
    email: 'hello@quicktaxhub.example',
    rating: 4.3,
    services: [
      { name: 'GST Registration', category: 'GST', price: 1999, durationMinutes: 90 },
      { name: 'Monthly GST Return Filing', category: 'GST', price: 799, durationMinutes: 60 },
      { name: 'Monthly Bookkeeping', category: 'Accounting', price: 3499, durationMinutes: 240 },
    ],
  },
];

async function main(): Promise<void> {
  for (const { services, ...provider } of providers) {
    const existing = await prisma.serviceProvider.findFirst({
      where: { name: provider.name },
    });
    if (existing) {
      continue;
    }
    await prisma.serviceProvider.create({
      data: { ...provider, services: { create: services } },
    });
  }

  await prisma.customer.upsert({
    where: { email: 'customer@demo.com' },
    update: {},
    create: {
      name: 'Demo Customer',
      email: 'customer@demo.com',
      phone: '9876543210',
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12),
      city: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '600001',
    },
  });

  console.log('Seed complete. Demo login: customer@demo.com /', DEMO_PASSWORD);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
