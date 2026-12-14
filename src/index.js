const { prisma } = require('./db/prisma');
const { getTopGamesByCategory } = require('./repositories/top_games_repository');

async function main() {
  const gamesCount = await prisma.app.count();
  console.log(`Game Store app started successfully. Games in DB: ${gamesCount}`);

  const topGames = await getTopGamesByCategory({ topN: 1 });
  console.log('Топ ігор за категоріями:');
  console.table(topGames);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });