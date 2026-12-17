import { apiUrl } from './api';
import { describeHttpFailure } from './httpDiagnostics';

const MAX_INPUT_BYTES = 10 * 1024 * 1024;
const MAX_EDGE = 1920;
export async function compressSnap(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image from your camera or gallery.');
  if (file.size > MAX_INPUT_BYTES) throw new Error('Choose an image smaller than 10 MB.');
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const element = new Image();
    element.onload = () => { URL.revokeObjectURL(url); resolve(element); };
    element.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This image could not be opened.')); };
    element.src = url;
  });
  if (image.naturalWidth * image.naturalHeight > 40_000_000) throw new Error('This image is too large to process on a phone.');
  const scale = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Image compression is unavailable in this browser.');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Image compression failed.')), 'image/jpeg', 0.82));
  return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg', lastModified: Date.now() });
}
export async function uploadSnap(file: File, caption: string, onProgress: (value: number) => void): Promise<any> {
  const csrfPath = '/api/v1/auth/csrf';
  let csrfResponse: Response;
  try { csrfResponse = await fetch(apiUrl(csrfPath), { credentials: 'include' }); }
  catch { throw new Error(`GET ${csrfPath} failed before an HTTP response. Check the connection and try again.`); }
  if (!csrfResponse.ok) {
    const body = await csrfResponse.text().catch(() => '');
    throw new Error(describeHttpFailure('GET', csrfPath, csrfResponse.status, body));
  }
  let csrf: string;
  try { csrf = (await csrfResponse.json()).token as string; }
  catch { throw new Error(`GET ${csrfPath} returned HTTP ${csrfResponse.status} with an invalid CSRF response.`); }
  if (!csrf) throw new Error(`GET ${csrfPath} returned HTTP ${csrfResponse.status} without a CSRF token.`);
  return new Promise((resolve, reject) => {
    const form = new FormData(); form.append('image', file); form.append('caption', caption);
    const uploadPath = '/api/v1/snaps/upload';
    const xhr = new XMLHttpRequest(); xhr.open('POST', apiUrl(uploadPath)); xhr.withCredentials = true; xhr.setRequestHeader('X-XSRF-TOKEN', csrf);
    xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress(Math.round(e.loaded / e.total * 100)); };
    xhr.onload = () => { if (xhr.status >= 200 && xhr.status < 300) { try { resolve(JSON.parse(xhr.responseText)); } catch { resolve({}); } } else { reject(new Error(describeHttpFailure('POST', uploadPath, xhr.status, xhr.responseText))); } };
    xhr.onerror = () => reject(new Error(`POST ${uploadPath} failed before an HTTP response. Check the connection and try again.`));
    xhr.send(form);
  });
}
