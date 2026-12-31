// flags/flags-content.js
// Hands the flag file to serverless.yml as a JSON string (AppConfig expects text).
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

module.exports = () => ({
  content: JSON.stringify(JSON.parse(readFileSync(join(__dirname, "feature-flags.json"), "utf8"))),
});
