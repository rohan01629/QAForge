import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('DevPass123!', 12);

  const user = await prisma.user.upsert({
    where: { email: 'dev@qaforge.local' },
    update: { passwordHash },
    create: {
      email: 'dev@qaforge.local',
      passwordHash,
      firstName: 'Dev',
      lastName: 'User',
    },
  });

  const project = await prisma.project.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      name: 'Demo Project',
      description: 'Default project for KaneAI testing',
      ownerId: user.id,
      members: { create: { userId: user.id } },
    },
  });

  console.log('Seed complete:', {
    userId: user.id,
    email: user.email,
    password: 'DevPass123!',
    projectId: project.id,
  });
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
