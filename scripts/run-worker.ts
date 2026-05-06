import { runWorker } from "../src/lib/jobs/worker";

(async () => {
  try {
    console.log("🚀 Starting worker...");
    await runWorker();
    console.log("✅ Worker finished.");
  } catch (err) {
    console.error("❌ Worker error:", err);
  }
})();