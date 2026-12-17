const { prisma } = require('./db/prisma');
const { createServer } = require('./api/server');

const PORT = Number(process.env.PORT) || 3000;

const server = createServer();

server.listen(PORT, '0.0.0.0', async () => {
  console.log(`Game Store API запущено на порту ${PORT}`);
  try {
    const gamesCount = await prisma.app.count();
    console.log(`Підключення до БД ок. Ігор у базі: ${gamesCount}`);
  } catch (e) {
    console.error('Не вдалося підключитись до БД:', e.message);
  }
});

async function shutdown(signal) {
  console.log(`${signal}: завершення роботи...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
