/**
 * Feature route modules. Each file in this folder (except index.js) exports
 * `function register(app, ctx)` and adds its own routes. ctx carries shared server helpers:
 *   store, anthropic (traced Claude client or null), CLAUDE_MODEL, userId(req), markUserDataChanged(uid),
 *   getDb() (Mongo, only when ctx.useMongo()), useMongo(), AI_ROUTES (push regexes for demo AI limits),
 *   formatAnthropicError(err), extractAssistantText(content)
 * Files are loaded in alphabetical order.
 */
const fs = require("node:fs")
const path = require("node:path")

function register(app, ctx) {
  for (const file of fs.readdirSync(__dirname).sort()) {
    if (file === "index.js" || !file.endsWith(".js")) continue
    const mod = require(path.join(__dirname, file))
    if (typeof mod.register === "function") mod.register(app, ctx)
  }
}

module.exports = { register }
