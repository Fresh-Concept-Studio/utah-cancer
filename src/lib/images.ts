import {existsSync} from 'node:fs';
import {join} from 'node:path';

/** Images added in the site editor: new uploads in the repository, and older ones on the Sanity CDN. */
export function isUploadedImage(src?: string): boolean {
  return Boolean(src && (src.startsWith('/images/uploads/') || src.startsWith('https://cdn.sanity.io/')));
}

const inPublic = (src: string) => existsSync(join(process.cwd(), 'public', src.split('?')[0]));

/** Keep uploaded Sanity images on the CDN; only original repository images have named variants. */
export function imageVariant(src: string, width: number, height?: number): string {
  if (!src) return '';
  if (/^https:\/\/cdn\.sanity\.io\/images\//.test(src)) {
    const image = new URL(src);
    image.searchParams.set('w', String(width));
    if (height) { image.searchParams.set('h', String(height)); image.searchParams.set('fit', 'crop'); }
    image.searchParams.set('auto', 'format');
    return image.toString();
  }
  // Editor uploads are resized once, when they are uploaded; they have no named variants.
  if (/^https?:\/\//.test(src) || isUploadedImage(src)) return src;
  const variant = src.replace(/\.(?:jpe?g|png|webp)(?=\?|$)/i, `-${width}.webp`);
  // Someone can choose an original photo that was never resized for this spot; use it as it is.
  return !inPublic(variant) && inPublic(src) ? src : variant;
}

/** Carry Studio crop and focal-point choices into every rendered image size. */
export function uploadedImageUrl(image: any): string | undefined {
  const src=image?.asset?.url || image?.url;
  if (!src) return undefined;
  const dimensions=src.match(/-(\d+)x(\d+)\.[a-z]+(?:\?|$)/i);
  if (!dimensions || (!image.crop && !image.hotspot)) return src;
  const url=new URL(src);
  const width=Number(dimensions[1]), height=Number(dimensions[2]);
  const crop=image.crop || {left:0,right:0,top:0,bottom:0};
  const left=Math.round((crop.left || 0)*width), top=Math.round((crop.top || 0)*height);
  const croppedWidth=Math.max(1,width-left-Math.round((crop.right || 0)*width));
  const croppedHeight=Math.max(1,height-top-Math.round((crop.bottom || 0)*height));
  if (left || top || croppedWidth!==width || croppedHeight!==height) url.searchParams.set('rect',`${left},${top},${croppedWidth},${croppedHeight}`);
  if (image.hotspot) {
    const clamp=(n:number)=>Math.max(0,Math.min(1,n));
    url.searchParams.set('crop','focalpoint');
    url.searchParams.set('fp-x',String(clamp((image.hotspot.x*width-left)/croppedWidth)));
    url.searchParams.set('fp-y',String(clamp((image.hotspot.y*height-top)/croppedHeight)));
  }
  return url.toString();
}
