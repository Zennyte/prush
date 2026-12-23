/** Owner's texts may mark one word with *stars*: it glows. */
export const Em = ({ s }: { s: string }) => <>{s.split(/\*([^*]+)\*/).map((x, i) => (i % 2 ? <em key={i}>{x}</em> : x))}</>;
