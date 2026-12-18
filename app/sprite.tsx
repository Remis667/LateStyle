const cuts = [
  "M14 31Q5 9 24 8L21 4Q52 0 51 24L48 35 43 17Q32 26 19 22Z",
  "M7 61Q4 41 12 18Q16 4 32 5Q53 2 55 30L61 60 43 52 45 29Q32 24 25 14Q25 24 18 30L21 55Z",
  "M10 24Q10 10 22 11Q25 2 34 7Q46 2 49 13Q57 14 51 30L46 34 44 21 37 24 29 20 23 24 18 22 16 33Z",
  "M12 61 10 26Q14 2 34 5Q53 5 54 23L57 58 45 52 45 25 41 17 39 26 19 24 20 56Z",
  "M13 34 11 22Q10 4 31 6Q53 6 52 30L47 32 44 18 21 18 16 33Z",
  "M5 54Q3 43 11 35Q5 25 13 21Q10 8 25 8Q37 0 46 10Q58 12 54 27Q63 36 57 43L60 56 44 53 46 26 35 16 18 29 20 55Z",
];
export function Sprite({ id }: { id: number }) {
  const variant = id % 4;
  const skull = variant === 0 || variant === 2;
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="sprite">
      <rect
        width="64"
        height="64"
        fill={["#a3a3a3", "#555", "#bdbdbd", "#303030"][variant]}
      />
      <g
        transform={
          Math.floor(id / 4) % 2 ? "translate(64 0) scale(-1 1)" : undefined
        }
      >
        <path
          d="M0 64V57L18 48 24 47 26 43H39L42 47 52 49 64 56V64Z"
          fill="#121212"
        />
        <path d="M25 42 38 41 40 50 32 58 22 51Z" fill="#aaa" />
        <path
          d="M16 21 25 12 45 15 51 25 48 37 44 43 36 50 29 49 20 43 16 34 12 31 12 27Z"
          fill="#f3f3f3"
        />
        <path
          d="M16 25 23 26 19 34 25 44 34 48 26 47 19 41 14 32ZM39 22 49 24 47 37 42 43 37 45 40 36 35 32Z"
          fill="#929292"
        />
        <path d={cuts[id % cuts.length]} fill="#101010" />
        <path
          d="m13 18 6-9 13-4 9 1-13 2-9 5Zm27-11 8 3 4 7-6-4Z"
          fill="#999"
        />
        <path
          d="m17 26 6-2 7 3-3 3-6-1Zm18 1 9-3 5 2-5 3-7 1Zm-5 3-2 6 5 1-2-2 1-5Zm-5 12 7-2 6 2-7 2Z"
          fill="#171717"
        />
        {skull && (
          <>
            <path
              d="m33 23 7-3 10 4 1 6-4 6-9-1-4-4Zm-1 9 4 6-2 3-3-3-2 2-1-3Zm15 3 3-2-3 10-6 7 1-7-5-3 7-1Z"
              fill="#111"
            />
            <path
              d="m33 42 1 4m3-5 1 5m3-5 1 3"
              stroke="#262626"
              strokeWidth="1.1"
            />
          </>
        )}
        {variant === 1 && (
          <path
            d="m16 49 13 8 18-8 9 4 5 11h-7l-6-7-17 6-18-8-6 9H1l5-10Z"
            fill="#919191"
            stroke="#161616"
            strokeWidth="1.2"
          />
        )}
        {variant === 3 && (
          <path d="m23 47 9 7 9-7 5 5-9 8-4-4-3 8-4-8-4 3-5-7Z" fill="#eee" />
        )}
        <path
          d="M18 33l4 4m-2-5 5 5m-2-5 3 3m-3 6 6 4m-4-5 4 3"
          fill="none"
          stroke="#555"
          strokeWidth=".65"
          strokeDasharray="1 .9"
        />
      </g>
    </svg>
  );
}
