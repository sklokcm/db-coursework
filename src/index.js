const { prisma } = require('./db/prisma');

async function main() {
  const gamesCount = await prisma.app.count();
  console.log(`Game Store app started successfully. Games in DB: ${gamesCount}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });