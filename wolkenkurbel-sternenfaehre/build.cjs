const fs = require("node:fs");
const js = require("esbuild").buildSync({
  entryPoints: ["src/scene.js"], bundle: true, write: false,
  nodePaths: process.env.NODE_PATH?.split(require("node:path").delimiter), minify: true, legalComments: "inline"
}).outputFiles[0].text;
const template = fs.readFileSync("src/template.html", "utf8");
fs.writeFileSync("index.html", template + js.replace(/<\/script/gi, "<\\/script") + "</script>");

