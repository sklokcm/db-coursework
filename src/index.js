const { prisma } = require('./db/prisma');
const { OrderRepository } = require('./repositories/order_repository');
const { OrderService } = require('./services/order_service');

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