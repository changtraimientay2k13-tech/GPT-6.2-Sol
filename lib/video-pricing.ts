export const MIN_VIDEO_PRICE_VND=10000;
export const VIDEO_PRICE_VND:Record<string,number>={"muse video":10000,"doubao seedream 5":10000,"kling 2.6":10000,"veo 3.1 lite":11725,"vidu q3 turbo":14000,"seedance 2.0 mini":17675,"minimax h3":18725,"kling 3.0":19775,"veo 3.1 fast":23450,"kling 3.0 turbo":26250,"seedance 2.0 fast":28350,"grok imagine video 1.5":32725,"kling 4":32725,"seedance 2.0":35350,"wan 3.0 video":46725,"seedance 2.5":54075,"wan 3.0 video prime":65450,"veo 3.1":93450};
export const normalizeVideoModel=(v:string)=>v.toLowerCase().replace(/([a-z])([0-9])/g,"$1 $2").replace(/([0-9])([a-z])/g,"$1 $2").replace(/[^a-z0-9]+/g," ").trim();
export function priceForVideoModel(id:string):number|null{const n=normalizeVideoModel(id);const m=Object.entries(VIDEO_PRICE_VND).sort((a,b)=>b[0].length-a[0].length).find(([k])=>n===normalizeVideoModel(k)||n.includes(normalizeVideoModel(k)));return m?Math.max(MIN_VIDEO_PRICE_VND,m[1]):null;}
export function videoTokenCost(vnd:number):number{return Math.ceil(Math.max(MIN_VIDEO_PRICE_VND,vnd)/250);}
export function retryTokenCost(n:number):number|null{return [0,5,7,9][n-1]??null;}
