import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const dist = path.join(root, "dist");
const POST_DIR = /^(\d{4}-\d{2}-\d{2})-.+/;

function pick(html, regex) {
  const m = html.match(regex);
  return m ? m[1].trim() : "";
}

async function readPost(slug) {
  const html = await readFile(path.join(root, "posts", slug, "index.html"), "utf-8");
  const folderDate = slug.match(POST_DIR)[1];
  return {
    slug,
    title: pick(html, /<title>([\s\S]*?)<\/title>/) || slug,
    description: pick(html, /<meta\s+name="description"\s+content="([^"]*)"/),
    date: pick(html, /<time[^>]*datetime="([^"]+)"/) || folderDate,
  };
}

function readerItem(p) {
  const desc = p.description ? `\n <p>${p.description}</p>` : "";
  return `<li>\n <a href="posts/${p.slug}/">${p.title}</a>\n  <time datetime="${p.date}">${p.date}</time>${desc}\n</li>`;
}

const slugs = (await readdir(path.join(root, "posts"), { withFileTypes: true }))
  .filter((d) => d.isDirectory() && POST_DIR.test(d.name))
  .map((d) => d.name);
const posts = await Promise.all(slugs.map(readPost));
posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.slug.localeCompare(a.slug)));

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(path.join(root, "posts"), path.join(dist, "posts"), { recursive: true });
await cp(path.join(root, "assets"), path.join(dist, "assets"), { recursive: true });

const template = await readFile(path.join(root, "index.html"), "utf-8");
if (!template.includes("<!--POSTS-->")) {
  throw new Error("index.html missing <!--POSTS--> placeholder");
}
await writeFile(path.join(dist, "index.html"), template.replace("<!--POSTS-->", posts.map(readerItem).join("\n")));

console.log(`built ${posts.length} post(s) -> ${path.relative(root, dist)}/`);
for (const p of posts) console.log(` ${p.date}   ${p.slug}`);
