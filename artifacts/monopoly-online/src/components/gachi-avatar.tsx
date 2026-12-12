import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { gachiLook, type GachiOutfit, type GachiPose } from "@/lib/gachi";

/** Original drawn gym characters: 10 poses × 10 outfits, all clothed. */

const INK = "#181922";
const SKINS = ["#F2C6A0", "#E0A77E", "#C68A5E", "#9A6440", "#6E4429"];
const SKIN_SHADE = ["#D9A57E", "#C48B62", "#A9714A", "#7E4F31", "#55331F"];
const HAIR = ["#22201F", "#5A3A22", "#A8702F", "#D8B25A", "#8A8E98"];
const BGS = [["#14293A", "#1F4C68"], ["#332044", "#5B3A7A"], ["#173B35", "#2A6B5E"], ["#483020", "#7A5232"], ["#26315B", "#3F55A0"], ["#4B2634", "#86405A"], ["#234A54", "#3B8090"], ["#3D3D26", "#6F6F3D"]];

type Pt = [number, number];
type Arm = { points: Pt[]; bulge?: Pt; hand?: "fist" | "open" | "thumb" | "point" | "none" };

/** Arms from the shoulders (17,34) and (47,34). Left is the viewer's left. */
const POSES: Record<GachiPose, { left: Arm; right: Arm; prop?: "dumbbell" | "barbell" }> = {
  double_biceps: {
    left: { points: [[17, 34], [8, 31], [9, 18]], bulge: [10, 29], hand: "fist" },
    right: { points: [[47, 34], [56, 31], [55, 18]], bulge: [54, 29], hand: "fist" },
  },
  thumbs_up: {
    left: { points: [[17, 34], [13, 48], [24, 47]], hand: "fist" },
    right: { points: [[47, 34], [55, 42], [54, 30]], bulge: [53, 40], hand: "thumb" },
  },
  arms_crossed: {
    left: { points: [[17, 34], [15, 46], [40, 46]], hand: "none" },
    right: { points: [[47, 34], [49, 49], [24, 49]], hand: "none" },
  },
  hands_on_hips: {
    left: { points: [[17, 34], [8, 45], [20, 53]], hand: "fist" },
    right: { points: [[47, 34], [56, 45], [44, 53]], hand: "fist" },
  },
  dumbbell: {
    left: { points: [[17, 34], [8, 45], [20, 53]], hand: "fist" },
    right: { points: [[47, 34], [55, 45], [51, 31]], bulge: [53, 40], hand: "fist" },
    prop: "dumbbell",
  },
  barbell: {
    left: { points: [[17, 34], [9, 22], [11, 8]], hand: "fist" },
    right: { points: [[47, 34], [55, 22], [53, 8]], hand: "fist" },
    prop: "barbell",
  },
  pointing: {
    left: { points: [[17, 34], [8, 45], [20, 53]], hand: "fist" },
    right: { points: [[47, 34], [55, 36], [61, 30]], hand: "point" },
  },
  waving: {
    left: { points: [[17, 34], [12, 47], [15, 58]], hand: "fist" },
    right: { points: [[47, 34], [56, 34], [57, 20]], hand: "open" },
  },
  one_biceps: {
    left: { points: [[17, 34], [8, 45], [20, 53]], hand: "fist" },
    right: { points: [[47, 34], [56, 31], [55, 18]], bulge: [54, 29], hand: "fist" },
  },
  salute: {
    left: { points: [[17, 34], [12, 47], [15, 58]], hand: "fist" },
    right: { points: [[47, 34], [49, 25], [41, 14]], hand: "open" },
  },
};

const LONG_SLEEVES = new Set<GachiOutfit>(["suit", "gi", "tracksuit", "plaid", "hoodie"]);

const TORSO = "M13 35 Q14 29 22 28 L42 28 Q50 29 51 35 L46 66 H18 Z";

function outfitColors(outfit: GachiOutfit, n: number) {
  const pick = <T,>(xs: T[]) => xs[n % xs.length]!;
  switch (outfit) {
    case "tank": return { main: pick(["#E2414B", "#2F7FE0", "#F2B632", "#2FB37A", "#EDEDED"]), sleeve: "" };
    case "leather_vest": return { main: "#25262E", sleeve: "" };
    case "singlet": return { main: pick(["#2747B8", "#C2283A", "#1E8E62", "#7B3FC4"]), sleeve: "" };
    case "suit": return { main: pick(["#1E2740", "#2D2D33", "#3A2A4A"]), sleeve: pick(["#1E2740", "#2D2D33", "#3A2A4A"]) };
    case "suspenders": return { main: pick(["#B8352C", "#2C4A7A", "#3C3C44"]), sleeve: "" };
    case "gi": return { main: "#F3F1EA", sleeve: "#F3F1EA" };
    case "sailor": return { main: "#F5F7FB", sleeve: "" };
    case "tracksuit": return { main: pick(["#1F4FB8", "#B81F3A", "#1B7A4E", "#26262E"]), sleeve: pick(["#1F4FB8", "#B81F3A", "#1B7A4E", "#26262E"]) };
    case "plaid": return { main: pick(["#B8312F", "#2F6B3A", "#2D4E8A"]), sleeve: pick(["#B8312F", "#2F6B3A", "#2D4E8A"]) };
    case "hoodie": return { main: pick(["#7A7F8C", "#3B3F4C", "#B86A2F", "#5A3F86"]), sleeve: pick(["#7A7F8C", "#3B3F4C", "#B86A2F", "#5A3F86"]) };
  }
}

function Outfit({ outfit, main, skin, shade }: { outfit: GachiOutfit; main: string; skin: string; shade: string }) {
  const pecs = <path d="M22 38q5 4 10 0q5 4 10 0" fill="none" stroke={shade} strokeWidth="1.4" strokeLinecap="round" />;
  switch (outfit) {
    case "tank":
      return <g><path d={TORSO} fill={skin} stroke={INK} strokeWidth="2" /><path d="M21 29h4q7 9 14 0h4l3 37H18z" fill={main} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />{pecs}</g>;
    case "singlet":
      return <g><path d={TORSO} fill={skin} stroke={INK} strokeWidth="2" /><path d="M23 28h4l1 10q4 3 8 0l1-10h4l4 38H18z" fill={main} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" /><path d="M20 52h24" stroke="#fff" strokeWidth="2" opacity=".7" /></g>;
    case "leather_vest":
      return (
        <g>
          <path d={TORSO} fill="#33343D" stroke={INK} strokeWidth="2" />
          <path d="M13 35Q14 29 22 28l5 0 3 38H18z" fill="#4A3427" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M51 35Q50 29 42 28l-5 0-3 38h12z" fill="#4A3427" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <g fill="#D9DCE3">{[[21, 36], [22, 44], [23, 52], [43, 36], [42, 44], [41, 52]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1" />)}</g>
          <path d="M26 28l3 6M38 28l-3 6" stroke="#2A1D16" strokeWidth="1.5" />
        </g>
      );
    case "suit":
      return (
        <g>
          <path d={TORSO} fill={main} stroke={INK} strokeWidth="2" />
          <path d="M27 28l5 14 5-14z" fill="#F5F5F5" stroke={INK} strokeWidth="1" />
          <path d="M31 30h2l1.2 10-2.2 3-2.2-3z" fill="#C8202F" stroke={INK} strokeWidth=".8" />
          <path d="M27 28l3 14-6-6 2-2-3-3zM37 28l-3 14 6-6-2-2 3-3z" fill={main} stroke="#0D0F18" strokeWidth="1" strokeLinejoin="round" />
          <circle cx="32" cy="50" r="1" fill="#0D0F18" /><circle cx="32" cy="56" r="1" fill="#0D0F18" />
        </g>
      );
    case "suspenders":
      return <g><path d={TORSO} fill={main} stroke={INK} strokeWidth="2" /><path d="M24 29v37M40 29v37" stroke="#F2C230" strokeWidth="3.4" /><path d="M24 29v37M40 29v37" stroke="#C8C8C8" strokeWidth=".8" strokeDasharray="2 3" /><path d="M18 56h28" stroke="#E6E9EF" strokeWidth="2.2" opacity=".85" /></g>;
    case "gi":
      return <g><path d={TORSO} fill={main} stroke={INK} strokeWidth="2" /><path d="M24 28l12 22M40 28l-6 12" stroke="#C9C5B8" strokeWidth="2.4" /><rect x="18" y="54" width="28" height="4" fill="#1A1A1F" /><path d="M30 58l-2 6M34 58l2 6" stroke="#1A1A1F" strokeWidth="2.4" strokeLinecap="round" /></g>;
    case "sailor":
      return <g><path d={TORSO} fill={main} stroke={INK} strokeWidth="2" /><g stroke="#2950A8" strokeWidth="2">{[42, 48, 54, 60].map((y) => <path key={y} d={`M17 ${y}h30`} />)}</g><path d="M22 28h20l-4 9-6 5-6-5z" fill="#2950A8" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" /><path d="M29 40l3 4 3-4z" fill="#D8303A" /></g>;
    case "tracksuit":
      return <g><path d={TORSO} fill={main} stroke={INK} strokeWidth="2" /><path d="M32 30v36" stroke="#E8E8EE" strokeWidth="1.3" /><path d="M28 28q4 4 8 0" fill="none" stroke="#E8E8EE" strokeWidth="2" /><path d="M15 33l4 30M49 33l-4 30" stroke="#FFFFFF" strokeWidth="1.4" opacity=".9" /></g>;
    case "plaid":
      return (
        <g>
          <path d={TORSO} fill={main} stroke={INK} strokeWidth="2" />
          <g stroke="#1A1A1F" opacity=".35" strokeWidth="2">{[20, 26, 32, 38, 44].map((x) => <path key={x} d={`M${x} 28v38`} />)}{[34, 40, 46, 52, 58, 64].map((y) => <path key={y} d={`M14 ${y}h36`} />)}</g>
          <path d="M26 28l6 6 6-6" fill="none" stroke={INK} strokeWidth="1.5" />
          <path d="M28 33l4 4 4-4" fill={skin} />
        </g>
      );
    case "hoodie":
      return <g><path d="M20 30q12-8 24 0l-3 5H23z" fill={main} stroke={INK} strokeWidth="1.5" /><path d={TORSO} fill={main} stroke={INK} strokeWidth="2" /><path d="M29 31v9M35 31v9" stroke="#EDEDED" strokeWidth="1.2" strokeLinecap="round" /><path d="M23 52h18l-2 8H25z" fill="none" stroke="#0D0F18" strokeWidth="1.2" opacity=".5" /></g>;
  }
}

function ArmShape({ arm, color, skin, isSkin }: { arm: Arm; color: string; skin: string; isSkin: boolean }) {
  const d = arm.points.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
  const end = arm.points[arm.points.length - 1]!;
  const prev = arm.points[arm.points.length - 2]!;
  const ang = Math.atan2(end[1] - prev[1], end[0] - prev[0]);
  const hand: ReactNode = (() => {
    switch (arm.hand) {
      case "none": return null;
      case "open": return <g><circle cx={end[0]} cy={end[1]} r="3.6" fill={skin} stroke={INK} strokeWidth="1.4" /><path d={`M${end[0] - 2.4} ${end[1] - 3}l-1-3M${end[0]} ${end[1] - 3.4}v-3.4M${end[0] + 2.4} ${end[1] - 3}l1-3`} stroke={INK} strokeWidth="3.2" strokeLinecap="round" /><path d={`M${end[0] - 2.4} ${end[1] - 3}l-1-3M${end[0]} ${end[1] - 3.4}v-3.4M${end[0] + 2.4} ${end[1] - 3}l1-3`} stroke={skin} strokeWidth="1.8" strokeLinecap="round" /></g>;
      case "thumb": return <g><path d={`M${end[0]} ${end[1]}v-6`} stroke={INK} strokeWidth="4" strokeLinecap="round" /><path d={`M${end[0]} ${end[1]}v-6`} stroke={skin} strokeWidth="2.4" strokeLinecap="round" /><circle cx={end[0]} cy={end[1] + 1} r="3.6" fill={skin} stroke={INK} strokeWidth="1.4" /></g>;
      case "point": {
        const fx = end[0] + Math.cos(ang) * 5, fy = end[1] + Math.sin(ang) * 5;
        return <g><path d={`M${end[0]} ${end[1]}L${fx} ${fy}`} stroke={INK} strokeWidth="3.6" strokeLinecap="round" /><path d={`M${end[0]} ${end[1]}L${fx} ${fy}`} stroke={skin} strokeWidth="2" strokeLinecap="round" /><circle cx={end[0]} cy={end[1]} r="3.4" fill={skin} stroke={INK} strokeWidth="1.4" /></g>;
      }
      default: return <circle cx={end[0]} cy={end[1]} r="3.6" fill={skin} stroke={INK} strokeWidth="1.4" />;
    }
  })();
  return (
    <g>
      {arm.bulge && isSkin && <circle cx={arm.bulge[0]} cy={arm.bulge[1]} r="5.4" fill={INK} />}
      <path d={d} fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={color} strokeWidth="6.4" strokeLinecap="round" strokeLinejoin="round" />
      {arm.bulge && isSkin && <circle cx={arm.bulge[0]} cy={arm.bulge[1]} r="4.1" fill={color} />}
      {hand}
    </g>
  );
}

function Head({ look }: { look: ReturnType<typeof gachiLook> }) {
  const skin = SKINS[look.skin]!;
  const hair = HAIR[look.hairColor]!;
  const hairShape = [
    <path key="short" d="M23.5 16q0-10 8.5-10t8.5 10q-3-5-8.5-5t-8.5 5z" fill={hair} />,
    <path key="flat" d="M24 15V7.5q0-1.5 1.5-1.5h13q1.5 0 1.5 1.5V15q-3-4-8-4t-8 4z" fill={hair} />,
    <path key="bald" d="M27 11q3-2 6-1" fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity=".55" />,
    <g key="mohawk"><path d="M29.5 3h5l-.5 10h-4z" fill={hair} /><path d="M24 15q2-5 8-5t8 5" fill="none" stroke={hair} strokeWidth="1.2" opacity=".5" /></g>,
    <path key="slick" d="M23.5 15q1-10 10-9.5 7 .5 7 9-5-5.5-17 .5z" fill={hair} />,
  ][look.hair];
  const headwear = [
    null,
    null,
    <g key="cap"><path d="M22.5 12.5q-.5-7 9.5-7.5t9.5 7.5z" fill="#1B1B21" stroke={INK} strokeWidth="1.2" /><path d="M21 12.5h22v2.4H21z" fill="#101015" /><circle cx="32" cy="9.4" r="1.6" fill="#D9C27A" /></g>,
    <g key="band"><rect x="23.4" y="11.2" width="17.2" height="3.2" rx="1" fill="#E8414E" /><path d="M24 12.8h16" stroke="#fff" strokeWidth=".7" opacity=".7" /></g>,
    <g key="bandana"><path d="M23.2 14q0-9 8.8-9t8.8 9z" fill="#2B5DC8" stroke={INK} strokeWidth="1" /><g fill="#fff" opacity=".8"><circle cx="28" cy="10" r=".7" /><circle cx="33" cy="8" r=".7" /><circle cx="37" cy="11" r=".7" /></g><path d="M40.4 12l4 2-1 3z" fill="#2B5DC8" stroke={INK} strokeWidth=".8" /></g>,
    <g key="sailor"><path d="M24.5 11h15l-1.5-4.5h-12z" fill="#FAFAFC" stroke={INK} strokeWidth="1" /><path d="M23.5 10.5h17v2.2h-17z" fill="#2950A8" /></g>,
    <g key="hardhat"><path d="M23 13.5q0-9.5 9-9.5t9 9.5z" fill="#F2C230" stroke={INK} strokeWidth="1.2" /><path d="M21 13h22v2.2H21z" fill="#E0A91A" stroke={INK} strokeWidth=".8" /><path d="M32 4.5v8" stroke="#E0A91A" strokeWidth="1.6" /></g>,
  ][look.headwear];
  const beard = [
    null,
    <path key="stubble" d="M24.3 20q.7 8.5 7.7 8.5t7.7-8.5q-2 4-7.7 4.2-5.7-.2-7.7-4.2z" fill={hair} opacity=".35" />,
    <path key="moustache" d="M27.6 22.6q4.4-2.6 8.8 0-1.2 1.8-4.4 1-3.2.8-4.4-1z" fill={hair} />,
    <path key="full" d="M24 19.5q.5 9.5 8 9.5t8-9.5q-1.5 5.5-4 5.5-1.5-2-4-2t-4 2q-2.5 0-4-5.5z" fill={hair} />,
  ][look.beard];
  const mouth = [
    <path key="grin" d="M29 24q3 2.6 6 0" fill="none" stroke="#6E2D2D" strokeWidth="1.4" strokeLinecap="round" />,
    <path key="smirk" d="M29 24.4q3 1 6-1.2" fill="none" stroke="#6E2D2D" strokeWidth="1.4" strokeLinecap="round" />,
    <ellipse key="open" cx="32" cy="24.4" rx="1.8" ry="1.5" fill="#6E2D2D" />,
  ][look.mouth];
  return (
    <g>
      <rect x="28.5" y="23" width="7" height="7" fill={SKIN_SHADE[look.skin]} />
      <circle cx="23.6" cy="19" r="2" fill={skin} stroke={INK} strokeWidth="1.2" />
      <circle cx="40.4" cy="19" r="2" fill={skin} stroke={INK} strokeWidth="1.2" />
      <ellipse cx="32" cy="18.5" rx="8.2" ry="9.3" fill={skin} stroke={INK} strokeWidth="1.6" />
      {(look.headwear < 2 || look.headwear === 3) && hairShape}
      {beard}
      {look.glasses ? (
        <g><path d="M25.6 16.2h12.8l-.4 3q-.4 2-2.6 2h-1.4q-1.6 0-2-2-.4 2-2 2h-1.4q-2.2 0-2.6-2z" fill="#121318" /><path d="M27 17l2 0" stroke="#6FA8FF" strokeWidth=".8" /></g>
      ) : (
        <g><path d="M26.8 15.4l3.4-.6M37.2 15.4l-3.4-.6" stroke={INK} strokeWidth="1.5" strokeLinecap="round" /><circle cx="28.8" cy="18.2" r="1.25" fill={INK} /><circle cx="35.2" cy="18.2" r="1.25" fill={INK} /></g>
      )}
      <path d="M32 19.5l-.8 2.4h1.6" fill="none" stroke={SKIN_SHADE[look.skin]} strokeWidth="1" strokeLinecap="round" />
      {mouth}
      {headwear}
    </g>
  );
}

export function GachiAvatar({ index, className }: { index: number; className?: string }) {
  const clip = useId();
  const look = gachiLook(index);
  const pose = POSES[look.pose];
  const skin = SKINS[look.skin]!;
  const colors = outfitColors(look.outfit, index);
  const long = LONG_SLEEVES.has(look.outfit);
  const armColor = long ? colors.sleeve : skin;
  const [bgDark, bgLight] = BGS[look.background]!;
  return (
    <svg viewBox="0 0 64 64" className={cn("block h-full w-full", className)} role="img" aria-label={`${look.outfit} ${look.pose}`}>
      <defs><clipPath id={clip}><circle cx="32" cy="32" r="31" /></clipPath></defs>
      <g clipPath={`url(#${clip})`}>
        <rect width="64" height="64" fill={bgDark} />
        <circle cx="32" cy="26" r="22" fill={bgLight} opacity=".55" />
        <g stroke="#fff" opacity=".12" strokeWidth="1.2">{[8, 56].map((x) => <path key={x} d={`M${x} 4v56`} />)}</g>
        {pose.prop === "barbell" && (
          <g><path d="M0 7h64" stroke="#C9CCD6" strokeWidth="2" /><rect x="1" y="1" width="4" height="12" rx="1" fill="#2A2B33" stroke={INK} /><rect x="59" y="1" width="4" height="12" rx="1" fill="#2A2B33" stroke={INK} /></g>
        )}
        <Outfit outfit={look.outfit} main={colors.main} skin={skin} shade={SKIN_SHADE[look.skin]!} />
        <ArmShape arm={pose.left} color={armColor} skin={skin} isSkin={!long} />
        <ArmShape arm={pose.right} color={armColor} skin={skin} isSkin={!long} />
        {pose.prop === "dumbbell" && (
          <g transform="translate(51 28)"><path d="M-6 0h12" stroke="#C9CCD6" strokeWidth="1.8" /><rect x="-8.5" y="-3.5" width="3.4" height="7" rx="1" fill="#2A2B33" stroke={INK} strokeWidth=".8" /><rect x="5.1" y="-3.5" width="3.4" height="7" rx="1" fill="#2A2B33" stroke={INK} strokeWidth=".8" /></g>
        )}
        <Head look={look} />
      </g>
      <circle cx="32" cy="32" r="31" fill="none" stroke="#000" strokeOpacity=".25" strokeWidth="1" />
    </svg>
  );
}
