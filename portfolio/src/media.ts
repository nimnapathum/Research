/**
 * Media URLs. A value in the JSON can be:
 *   - a full URL (https://...) or a site path (/images/me.jpg): used as is
 *   - a Cloudinary public ID (portfolio/portrait): built into a Cloudinary delivery URL
 *
 * Only the cloud name is needed in the browser. Set it in .env.local:
 *   VITE_CLOUDINARY_CLOUD_NAME=your-cloud
 * Never put the API key or secret in a VITE_ variable: Vite ships those to every visitor.
 */

const CLOUD = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined;

const isDirect = (src: string) => /^(https?:)?\/\//.test(src) || src.startsWith('/') || src.startsWith('data:');

export function imageUrl(src: string | undefined, width = 1200, extra = ''): string | undefined {
  if (!src) return undefined;
  if (isDirect(src)) return src;
  if (!CLOUD) return undefined;
  const t = ['f_auto', 'q_auto', `w_${width}`, 'c_limit', extra].filter(Boolean).join(',');
  return `https://res.cloudinary.com/${CLOUD}/image/upload/${t}/${src}`;
}

export function videoUrl(src: string | undefined, width = 1280): string | undefined {
  if (!src) return undefined;
  if (isDirect(src)) return src;
  if (!CLOUD) return undefined;
  return `https://res.cloudinary.com/${CLOUD}/video/upload/f_auto,q_auto,w_${width},c_limit/${src}`;
}

export function videoPoster(src: string | undefined, width = 1280): string | undefined {
  if (!src || isDirect(src) || !CLOUD) return undefined;
  return `https://res.cloudinary.com/${CLOUD}/video/upload/so_1,f_auto,q_auto,w_${width}/${src}.jpg`;
}

/** srcset for responsive Cloudinary images; undefined for direct URLs. */
export function imageSrcSet(src: string | undefined, widths = [480, 800, 1200, 1800]): string | undefined {
  if (!src || isDirect(src) || !CLOUD) return undefined;
  return widths.map((w) => `${imageUrl(src, w)} ${w}w`).join(', ');
}
