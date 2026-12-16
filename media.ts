import type { Timestamp } from 'firebase/firestore';

export const BRAND_ASSETS = {
  emblem: '/src/assets/images/peoplehub_brand_emblem_1797457687314.jpg',
  heroCover: '/src/assets/images/hero_community_cover_1797457686573.jpg',
  headphones: '/src/assets/images/marketplace_headphones_1797457686478.jpg',
  camera: '/src/assets/images/marketplace_camera_1797457687029.jpg',
  videoStudio: '/src/assets/images/video_creator_studio_1797457688702.jpg',
  groupDesign: '/src/assets/images/group_design_banner_1797457687959.jpg',
} as const;

/**
 * Generates a Firestore-safe, reverse-chronological ID so bounded queries
 * return newest items first without needing composite indexes.
 */
export function generateOrderedId(prefix = 'id'): string {
  const reverseTs = String(9999999999999 - Date.now()).padStart(13, '0');
  const rand = Math.random().toString(36).slice(2, 8).replace(/[^a-zA-Z0-9]/g, 'x');
  return `${reverseTs}_${prefix}_${rand}`;
}

export function getPairId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

export function formatRelativeTime(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  const date = ts.toDate();
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatExactDate(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Pending';
  return ts.toDate().toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Compresses an uploaded image File into a compact JPEG data URL guaranteed
 * to stay under maxCharLength for Firestore validation.
 */
export async function compressImageFile(
  file: File,
  maxWidth = 960,
  maxCharLength = 135000,
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Unable to read the selected image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Invalid image format.'));
    image.src = dataUrl;
  });

  const canvas = document.createElement('canvas');
  let width = img.width;
  let height = img.height;
  if (width > maxWidth) {
    height = Math.round((height * maxWidth) / width);
    width = maxWidth;
  }

  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable.');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  let quality = 0.82;
  let result = canvas.toDataURL('image/jpeg', quality);
  while (result.length > maxCharLength && quality > 0.25) {
    quality -= 0.12;
    result = canvas.toDataURL('image/jpeg', quality);
  }

  if (result.length > maxCharLength) {
    // Downscale further if needed
    canvas.width = Math.max(120, Math.round(canvas.width * 0.65));
    canvas.height = Math.max(120, Math.round(canvas.height * 0.65));
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    result = canvas.toDataURL('image/jpeg', 0.65);
  }

  if (result.length > maxCharLength) {
    throw new Error('Image is still too large after compression. Please pick a smaller image.');
  }

  return result;
}

export function sanitizeHandle(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '')
    .slice(0, 32);
  return cleaned.length >= 2 ? cleaned : `member${Math.floor(100 + Math.random() * 900)}`;
}

export function parseEmbedVideoUrl(url: string): { kind: 'youtube' | 'vimeo' | 'direct'; src: string } {
  const trimmed = url.trim();
  const ytMatch = trimmed.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{6,15})/);
  if (ytMatch) {
    return { kind: 'youtube', src: `https://www.youtube.com/embed/${ytMatch[1]}` };
  }
  const vimeoMatch = trimmed.match(/vimeo\.com\/(\d{5,12})/);
  if (vimeoMatch) {
    return { kind: 'vimeo', src: `https://player.vimeo.com/video/${vimeoMatch[1]}` };
  }
  return { kind: 'direct', src: trimmed };
}
