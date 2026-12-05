import { UserRound } from "lucide-react";
// Original, bundled vector portraits. No external image requests.
const portraits = [
  {
    id: "male-1",
    bg: "#DCE7FA",
    skin: "#E8B28B",
    hair: "#382A28",
    shirt: "#496BB4",
    style: 0,
  },
  {
    id: "male-2",
    bg: "#DCEDE5",
    skin: "#A96947",
    hair: "#25242B",
    shirt: "#347B65",
    style: 1,
  },
  {
    id: "male-3",
    bg: "#F4E4D2",
    skin: "#F3C6A5",
    hair: "#875231",
    shirt: "#B36C40",
    style: 2,
  },
  {
    id: "male-4",
    bg: "#E6DFF8",
    skin: "#C88D69",
    hair: "#29252E",
    shirt: "#7561AC",
    style: 3,
  },
  {
    id: "male-5",
    bg: "#DDECF2",
    skin: "#875038",
    hair: "#211D22",
    shirt: "#39798D",
    style: 4,
  },
  {
    id: "female-1",
    bg: "#F6DFE7",
    skin: "#F1BD9C",
    hair: "#54312D",
    shirt: "#B65F82",
    style: 5,
  },
  {
    id: "female-2",
    bg: "#E6DFF8",
    skin: "#A96947",
    hair: "#27212A",
    shirt: "#7961AE",
    style: 6,
  },
  {
    id: "female-3",
    bg: "#F4E6CF",
    skin: "#F3C6A5",
    hair: "#B77A36",
    shirt: "#B17C37",
    style: 7,
  },
  {
    id: "female-4",
    bg: "#DCEDE5",
    skin: "#C88D69",
    hair: "#30252C",
    shirt: "#428674",
    style: 8,
  },
  {
    id: "female-5",
    bg: "#DCE7FA",
    skin: "#875038",
    hair: "#201D24",
    shirt: "#526DB5",
    style: 9,
  },
] as const;
export const avatarGroups = [
  { label: "Male avatars", ids: portraits.slice(0, 5).map((p) => p.id) },
  { label: "Female avatars", ids: portraits.slice(5).map((p) => p.id) },
];
const hairPaths = [
  "M19 30V24Q20 9 34 9Q50 9 47 30L42 23Q32 25 24 19L23 30Z",
  "M18 29V21Q17 15 23 15Q21 7 29 11Q34 3 39 10Q47 7 48 15Q54 17 48 29L43 22H23Z",
  "M18 30Q15 14 26 11Q39 5 49 19L47 31L42 23Q27 26 24 18L22 29Z",
  "M19 30V19Q25 7 42 10Q49 12 49 23L46 30L42 20L22 24Z",
  "M19 30V24Q19 12 32 12Q46 12 47 24V30L43 25H23Z",
  "M17 30Q14 8 33 8Q51 8 50 32L44 27Q31 21 26 17Q23 29 17 30Z",
  "M17 29Q12 15 24 11Q32 3 44 10Q55 14 49 31L44 23Q31 24 24 18L22 29Z",
  "M18 29Q16 9 33 9Q50 9 49 30L43 23Q32 22 27 15L22 30Z",
  "M18 30Q16 11 32 10Q48 10 49 30L44 24L32 18L23 25Z",
  "M18 30Q12 15 24 10Q32 4 42 9Q54 14 49 30L43 23Q32 26 23 20L22 30Z",
];
export function ProfileAvatar({
  id,
  className = "size-8",
}: {
  id?: string | null;
  className?: string;
}) {
  const p = portraits.find((v) => v.id === id);
  if (!p)
    return (
      <span
        aria-hidden="true"
        className={`${className} inline-flex shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground`}
      >
        <UserRound className="size-1/2" />
      </span>
    );
  const female = p.style >= 5;
  return (
    <svg
      aria-hidden="true"
      className={`${className} shrink-0 rounded-full`}
      viewBox="0 0 64 64"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="64" height="64" fill={p.bg} />
      {female && (
        <path
          d={
            p.style === 8
              ? "M18 29Q16 13 32 12Q50 12 49 33L50 47H14Z"
              : "M17 28Q14 9 32 8Q52 8 51 30L54 52H11Z"
          }
          fill={p.hair}
        />
      )}{" "}
      {p.style === 8 && <circle cx="33" cy="9" r="8" fill={p.hair} />}
      <path d="M5 64Q7 48 25 46H39Q57 48 59 64Z" fill={p.shirt} />
      <path d="M27 40H37V48Q32 54 27 48Z" fill={p.skin} />
      <ellipse cx="19" cy="33" rx="3" ry="5" fill={p.skin} />
      <ellipse cx="45" cy="33" rx="3" ry="5" fill={p.skin} />
      <rect x="20" y="15" width="24" height="31" rx="12" fill={p.skin} />
      <path d={hairPaths[p.style]} fill={p.hair} />
      <g fill="#29242A">
        <circle cx="27" cy="31" r="1.3" />
        <circle cx="37" cy="31" r="1.3" />
      </g>
      <path
        d="M29 39Q32 41 35 39"
        fill="none"
        stroke="#653E38"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      {(p.style === 3 || p.style === 7) && (
        <g fill="none" stroke="#45434C" strokeWidth="1.1">
          <rect x="22" y="27" width="9" height="7" rx="2" />
          <rect x="33" y="27" width="9" height="7" rx="2" />
          <path d="M31 30H33" />
        </g>
      )}
      {p.style === 2 && (
        <path
          d="M24 38Q32 49 40 38L38 43Q32 49 26 43Z"
          fill={p.hair}
          opacity=".65"
        />
      )}
      {female && (
        <g fill="#F5D68A">
          <circle cx="19" cy="38" r="1.7" />
          <circle cx="45" cy="38" r="1.7" />
        </g>
      )}
    </svg>
  );
}
