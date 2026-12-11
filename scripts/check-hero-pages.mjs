/** Compare published DB heroes vs live page hero image URLs */
const sections = [
  { key: "home", path: "/" },
  { key: "about", path: "/about/director-greeting" },
  { key: "activities", path: "/activities/history" },
  { key: "musicians", path: "/musicians" },
  { key: "employment", path: "/employment/intro" },
  { key: "contact", path: "/contact" },
];

async function heroBg(base, path) {
  const res = await fetch(`${base}${path}`, {
    headers: { "cache-control": "no-cache" },
    redirect: "follow",
  });
  const html = await res.text();
  // Hero는 next/image(fill) — data-nimg="fill" img의 src에서 원본 url 추출
  const img = html.match(/<img[^>]*data-nimg="fill"[^>]*>/i)?.[0];
  const src = img?.match(/\ssrc="([^"]+)"/i)?.[1]?.replace(/&amp;/g, "&");
  if (!src) return "(none)";
  const original = src.startsWith("/_next/image")
    ? new URL(src, base).searchParams.get("url")
    : src;
  return original ?? src;
}

const base = process.argv[2] || "http://localhost:3000";
for (const s of sections) {
  const bg = await heroBg(base, s.path);
  console.log(`${s.key.padEnd(12)} ${s.path.padEnd(28)} → ${bg}`);
}
