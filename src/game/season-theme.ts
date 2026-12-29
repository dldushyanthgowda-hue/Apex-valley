export const SEASON_THEMES = [
  {name:"Pine Valley", sky:"#a7e5cc", light:"#e3f5ac", land:"#6daf73", hill:"#438d69", far:"#78b99a", road:"#f4d48a", accent:"#1b7950", effect:"fireflies", landmark:"forest"},
  {name:"Red Canyon", sky:"#ffc5a3", light:"#ffe4ae", land:"#d88a5c", hill:"#a95740", far:"#e5a17a", road:"#fce0a0", accent:"#a54128", effect:"dust", landmark:"canyon"},
  {name:"Lake District", sky:"#a0dff4", light:"#e1f7e9", land:"#70bdb1", hill:"#418d9b", far:"#82bbd4", road:"#f4d88f", accent:"#196f89", effect:"ripples", landmark:"lake"},
  {name:"Highlands", sky:"#c4d9ec", light:"#e6f5d4", land:"#88b77b", hill:"#547c70", far:"#8eafbf", road:"#f8d99b", accent:"#387451", effect:"leaves", landmark:"mountain"},
  {name:"Coastal Road", sky:"#92ddee", light:"#fff0bc", land:"#dfc78b", hill:"#85b59c", far:"#75b8cc", road:"#fff0bc", accent:"#167c83", effect:"waves", landmark:"coast"},
  {name:"Dust Basin", sky:"#f5ce91", light:"#fff1b0", land:"#cf9a60", hill:"#a57748", far:"#d5a777", road:"#ffe0a1", accent:"#915727", effect:"dust", landmark:"desert"},
  {name:"Summit Range", sky:"#b5d9ed", light:"#f4faff", land:"#a7c4cf", hill:"#668ba7", far:"#87abc4", road:"#f5e0ac", accent:"#386b95", effect:"snow", landmark:"snow"},
  {name:"Wind Farm", sky:"#b5e5e2", light:"#edf5ba", land:"#91bd79", hill:"#5a9571", far:"#86bcb3", road:"#f6d991", accent:"#39764e", effect:"wind", landmark:"turbine"},
  {name:"Twilight Pass", sky:"#8576be", light:"#e6a9c9", land:"#746aa4", hill:"#514d88", far:"#7164a2", road:"#f7cf8c", accent:"#6945a0", effect:"stars", landmark:"night"},
  {name:"Apex Ridge", sky:"#87b9df", light:"#f7e9a4", land:"#79a787", hill:"#497d75", far:"#709bb5", road:"#ffe092", accent:"#367b70", effect:"sparks", landmark:"peak"},
] as const;
function shiftColor(hex: string, amount: number) {
  const n=parseInt(hex.slice(1),16), rgb=[(n>>16)&255,(n>>8)&255,n&255];
  // Rotate the palette gently while keeping its lightness and contrast.
  const [r,g,b]=rgb, max=Math.max(...rgb), min=Math.min(...rgb), d=max-min;
  if(!d) return hex;
  let h=max===r ? ((g-b)/d)%6 : max===g ? (b-r)/d+2 : (r-g)/d+4;
  h=(h+amount/60+6)%6;
  const x=d*(1-Math.abs(h%2-1)), m=min;
  const parts=h<1?[d,x,0]:h<2?[x,d,0]:h<3?[0,d,x]:h<4?[0,x,d]:h<5?[x,0,d]:[d,0,x];
  return "#"+parts.map(v=>Math.round(v+m).toString(16).padStart(2,"0")).join("");
}
export function seasonTheme(season: number) {
  const base=SEASON_THEMES[Math.min(9,Math.max(0,Math.floor((season-1)/10)))];
  const shift=[0,22,-18,38,-32,55,-42,75,-55,95][(season-1)%10];
  const effects=["fireflies","leaves","sparks","wind","stars","dust","ripples","snow","waves","fireflies"] as const;
  return {...base, effect: (season-1)%10===0 ? base.effect : effects[(season-1)%10], sky:shiftColor(base.sky,shift), light:shiftColor(base.light,shift),
    land:shiftColor(base.land,shift), hill:shiftColor(base.hill,shift), far:shiftColor(base.far,shift),
    road:shiftColor(base.road,shift), accent:shiftColor(base.accent,shift)};
}
