import type { NearestPharmacy } from '../../api/types';

type Destination = Pick<NearestPharmacy, 'phone' | 'latitude' | 'longitude'>
  & Partial<Pick<NearestPharmacy, 'name' | 'address'>>;
export type ExternalAction = 'call' | 'navigate' | 'whatsapp' | 'share';
export type ActionState = {
  pending: ExternalAction | null;
  error: { message: string; value: string | null; offerShare?: boolean } | null;
};

/** Only dialable digits and an optional leading +; never USSD, extensions or URI parameters. */
export function buildCallUrl(phone: string | null | undefined): string | null {
  const number = phone?.trim().replace(/[\s().-]/g, '');
  return number && /^\+?\d+$/.test(number) ? `tel:${number}` : null;
}

export function buildNavigationUrl(latitude: number, longitude: number): string | null {
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90
    || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return null;
  // Google Maps expects latitude,longitude; URLSearchParams encodes the comma.
  const query = new URLSearchParams({ api: '1', destination: `${latitude},${longitude}` });
  return `https://www.google.com/maps/dir/?${query.toString()}`;
}

async function nativeOpenUrl(url: string): Promise<void> {
  const { Linking } = await import('react-native');
  // openURL, not a direct-call API. No CALL_PHONE permission is requested.
  // Do not preflight canOpenURL: platform query restrictions can give false negatives.
  await Linking.openURL(url);
}

export function buildShareText(destination: Destination): string | null {
  const url = buildNavigationUrl(destination.latitude, destination.longitude);
  if (!url || !destination.name?.trim()) return null;
  return [destination.name.trim(), destination.address?.trim(), `Itinéraire Google Maps : ${url}`]
    .filter(Boolean).join('\n');
}

async function nativeShare(message: string): Promise<void> {
  const { Share } = await import('react-native');
  await Share.share({ message });
}

export const ROUTE_ATTRIBUTION = {
  osm: 'https://www.openstreetmap.org/copyright',
  osrm: 'https://project-osrm.org/',
  fix: 'https://www.openstreetmap.org/fixthemap',
} as const;

export async function openAttribution(kind: keyof typeof ROUTE_ATTRIBUTION, openUrl = nativeOpenUrl): Promise<boolean> {
  try { await openUrl(ROUTE_ATTRIBUTION[kind]); return true; }
  catch { return false; }
}

/** Per-result state. Injectable opener keeps tests independent of the device. */
export function createExternalActions(destination: Destination, openUrl = nativeOpenUrl, share = nativeShare) {
  const phone = destination.phone?.trim() || null;
  const callUrl = buildCallUrl(phone);
  const navigationUrl = buildNavigationUrl(destination.latitude, destination.longitude);
  const shareText = buildShareText(destination);
  let state: ActionState = { pending: null, error: null };
  let attempt = 0;
  const listeners = new Set<() => void>();
  function publish(next: ActionState) {
    state = next;
    listeners.forEach(listener => listener());
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    async run(action: ExternalAction): Promise<boolean> {
      if (state.pending || (action === 'call' && !phone)) return false;
      const token = ++attempt;
      const sharing = action === 'whatsapp' || action === 'share';
      const url = action === 'call' ? callUrl : navigationUrl;
      publish({ pending: action, error: null });
      try {
        if (sharing) {
          if (!shareText) throw new Error('Invalid share target');
          if (action === 'whatsapp') await openUrl(`whatsapp://send?text=${encodeURIComponent(shareText)}`);
          else await share(shareText);
        } else {
          if (!url) throw new Error('Invalid action target');
          await openUrl(url);
        }
        return token === attempt;
      } catch {
        if (token === attempt) {
          publish({ pending: action, error: sharing ? {
            message: !shareText ? 'Impossible de préparer le partage de cette pharmacie.'
              : action === 'whatsapp' ? 'Impossible d’ouvrir WhatsApp. Vous pouvez utiliser le partage système.'
                : 'Le partage système n’a pas pu s’ouvrir. Vous pouvez réessayer.',
            value: null,
            offerShare: Boolean(shareText),
          } : {
            message: action === 'call'
              ? 'Impossible d’ouvrir le composeur. Vous pouvez sélectionner et copier ce numéro.'
              : navigationUrl
                ? 'Impossible d’ouvrir Google Maps ou le navigateur. Vous pouvez sélectionner et copier ce lien.'
                : 'Les coordonnées de cette pharmacie ne permettent pas d’ouvrir un itinéraire.',
            value: action === 'call' ? phone : navigationUrl,
          } });
        }
        return false;
      } finally {
        if (token === attempt) publish({ ...state, pending: null });
      }
    },
    releasePending() {
      // Release on return even if native opening is unresolved. A new run changes
      // the token; only then are old completions ignored. Otherwise keep useful errors.
      if (state.pending) publish({ ...state, pending: null });
    },
  };
}
