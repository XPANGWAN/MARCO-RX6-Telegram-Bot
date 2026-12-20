import { readFile } from "node:fs/promises";

const required = ["TELEGRAM_BOT_TOKEN", "GITHUB_TOKEN"];
for (const name of required) {
  if (!process.env[name]) throw new Error("Missing required environment variable: " + name);
}

const source = await readFile(new URL("../cloudflare/worker.js", import.meta.url), "utf8");
const moduleUrl = "data:text/javascript;base64," + Buffer.from(source, "utf8").toString("base64");
const runtime = await import(moduleUrl);
const env = {
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
  GITHUB_TOKEN: process.env.GITHUB_TOKEN,
  BLOGGER_FEED_URL: process.env.BLOGGER_FEED_URL || undefined,
};

const task = process.env.MARCO_TASK || "blogger_poll";
if (task === "validate") {
  if (typeof runtime.runTelegramUpdate !== "function" || typeof runtime.pollBloggerOnWorker !== "function") {
    throw new Error("The GitHub bot runtime exports are incomplete.");
  }
  process.stdout.write("MARCO RX6 GitHub runtime module loaded successfully.\\n");
} else if (task === "telegram_update") {
  let update;
  try {
    update = JSON.parse(process.env.TELEGRAM_UPDATE_JSON || "");
  } catch {
    throw new Error("The dispatched Telegram update is missing or invalid JSON.");
  }
  const callbackAnswered = process.env.TELEGRAM_CALLBACK_ANSWERED === "1";
  const result = await runtime.runTelegramUpdate(update, env, callbackAnswered);
  const payload = await result.json();
  if (!result.ok) throw new Error("Telegram update failed: " + JSON.stringify(payload));
  process.stdout.write(JSON.stringify({ task, result: payload }) + "\n");
} else if (task === "blogger_poll") {
  const result = await runtime.pollBloggerOnWorker(env);
  process.stdout.write(JSON.stringify({ task, result }) + "\n");
} else {
  throw new Error("Unsupported MARCO_TASK: " + task);
}
