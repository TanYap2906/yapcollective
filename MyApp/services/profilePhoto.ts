import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

export async function cloudProfilePhoto(uri: string): Promise<string> {
  if (/^https:\/\//.test(uri)) return uri;
  if (uri.startsWith('data:image/jpeg;base64,') && uri.length <= 120000) return uri;
  const photo = await manipulateAsync(uri, [{ resize: { width: 160 } }], { base64: true, compress: 0.65, format: SaveFormat.JPEG });
  if (!photo.base64 || photo.base64.length > 119000) throw new Error('This picture is too large. Please choose a smaller image.');
  return `data:image/jpeg;base64,${photo.base64}`;
}
