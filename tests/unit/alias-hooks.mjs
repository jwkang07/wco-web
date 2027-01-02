/**
 * node --test 용 경로 별칭 — tsconfig 의 "@/*" → 저장소 루트 (Next 빌드와 같은 해석).
 * package.json 의 test:unit 이 --import 로 먼저 불러온다.
 */
import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const isFile = (p) => existsSync(p) && statSync(p).isFile();

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const base = resolve(process.cwd(), specifier.slice(2));
      const hit = [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`, base].find(isFile);
      if (hit) return nextResolve(pathToFileURL(hit).href, context);
    }
    return nextResolve(specifier, context);
  },
});
