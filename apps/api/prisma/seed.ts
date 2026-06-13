import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.upsert({
    where: { email: 'dev@qaforge.local' },
    update: {},
    create: {
      email: 'dev@qaforge.local',
      passwordHash: 'dev-mode-no-password',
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

  console.log('Seed complete:', { userId: user.id, projectId: project.id });
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
