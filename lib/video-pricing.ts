export const MIN_VIDEO_PRICE_VND=5000;
export const VIDEO_PRICE_VND:Record<string,number>={"muse video":7000,"doubao seedream 5":7000,"kling 2.6":7000,"veo 3.1 lite":8200,"vidu q3 turbo":9800,"seedance 2.0 mini":12400,"minimax h3":13100,"kling 3.0":13850,"veo 3.1 fast":16400,"kling 3.0 turbo":18350,"seedance 2.0 fast":19850,"grok imagine video 1.5":22900,"kling 4":22900,"seedance 2.0":24750,"wan 3.0 video":32700,"seedance 2.5":37850,"wan 3.0 video prime":45800,"veo 3.1":65400};
export const normalizeVideoModel=(v:string)=>v.toLowerCase().replace(/([a-z])([0-9])/g,"$1 $2").replace(/([0-9])([a-z])/g,"$1 $2").replace(/[^a-z0-9]+/g," ").trim();
export function priceForVideoModel(id:string):number|null{const n=normalizeVideoModel(id);const m=Object.entries(VIDEO_PRICE_VND).sort((a,b)=>b[0].length-a[0].length).find(([k])=>n===normalizeVideoModel(k)||n.includes(normalizeVideoModel(k)));return m?Math.max(MIN_VIDEO_PRICE_VND,m[1]):null;}
export function videoTokenCost(vnd:number):number{return Math.ceil(Math.max(MIN_VIDEO_PRICE_VND,vnd)/250);}
export function retryTokenCost(n:number):number|null{return [0,5,7,9][n-1]??null;}
