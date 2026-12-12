import "dotenv/config";

async function main() {
  if (process.env.SEED_DEMO_DATA !== "true") {
    throw new Error("Demo seeding is opt-in. Set SEED_DEMO_DATA=true to confirm this database may receive demo records.");
  }
  const [{ pool }, { seedDemoData }] = await Promise.all([
    import("@/db"),
    import("@/db/seed"),
  ]);
  try {
    await seedDemoData();
    console.info("Demo data seed completed.");
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error("Demo seed failed:", error);
  process.exitCode = 1;
});
