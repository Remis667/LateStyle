import { useEffect, useState } from "react";

export function useQuery(value: string) {
  const [query, setQuery] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(value), 200);
    return () => clearTimeout(timer);
  }, [value]);
  return value.trim() ? query.trim() : "";
}

// Find the lowest edit distance to any substring, tracing only matching letters.
export function matchName(name: string, query: string) {
  const text = name.toLowerCase();
  const hits = new Set<number>();
  let cost = 0;
  for (const token of query.toLowerCase().split(/\s+/).filter(Boolean)) {
    const exact = text.indexOf(token);
    if (exact >= 0) {
      for (let i = 0; i < token.length; i++) hits.add(exact + i);
      continue;
    }
    if (token.length < 3) return null;
    const d = Array.from({ length: token.length + 1 }, () =>
      Array(text.length + 1).fill(0),
    );
    for (let i = 1; i <= token.length; i++) {
      d[i][0] = i;
      for (let j = 1; j <= text.length; j++) {
        d[i][j] = Math.min(
          d[i - 1][j] + 1,
          d[i][j - 1] + 1,
          d[i - 1][j - 1] + Number(token[i - 1] !== text[j - 1]),
        );
        if (
          i > 1 &&
          j > 1 &&
          token[i - 2] === text[j - 1] &&
          token[i - 1] === text[j - 2]
        )
          d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
    let i = token.length;
    const best = Math.min(...d[i]);
    if (best > (i >= 7 ? 2 : 1)) return null;
    cost += best;
    let j = d[i].lastIndexOf(best);
    while (i && j) {
      if (token[i - 1] === text[j - 1]) {
        hits.add(--j);
        i--;
      } else if (
        i > 1 &&
        j > 1 &&
        token[i - 2] === text[j - 1] &&
        token[i - 1] === text[j - 2] &&
        d[i][j] === d[i - 2][j - 2] + 1
      ) {
        hits.add(j - 1);
        hits.add(j - 2);
        i -= 2;
        j -= 2;
      } else if (d[i][j] === d[i - 1][j] + 1) i--;
      else if (d[i][j] === d[i][j - 1] + 1) j--;
      else {
        i--;
        j--;
      }
    }
  }
  return { hits, cost };
}
export function Highlight({ name, query }: { name: string; query: string }) {
  const hits = matchName(name, query)?.hits;
  return (
    <>
      {name
        .split("")
        .map((c, i) => (hits?.has(i) ? <mark key={i}>{c}</mark> : c))}
    </>
  );
}
export function SearchSkeleton() {
  return (
    <div className="matchSkeleton" role="status" aria-busy="true">
      {[0, 1, 2].map((n) => (
        <div key={n} />
      ))}
    </div>
  );
}
