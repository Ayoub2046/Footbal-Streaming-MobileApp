// SomStream Self-Hosted Expo Updates v1 Manifest Server (Supabase Edge Function)
// Deploy with: supabase functions deploy ota-manifest --no-verify-jwt
// Reads published Android/iOS OTA manifest JSON from public bucket `somstream-media/ota/`.

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? 'https://lrwtahissaolbizahafj.supabase.co';
const BUCKET = 'somstream-media';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  const platform = (req.headers.get('expo-platform') ?? 'android').toLowerCase();
  const runtimeVersion = req.headers.get('expo-runtime-version') ?? '1.0.0';
  const currentUpdateId = req.headers.get('expo-current-update-id');

  const manifestFile = platform === 'ios' ? 'latest-ios.json' : 'latest-android.json';
  const storageUrl = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/ota/${manifestFile}?t=${Date.now()}`;

  try {
    const res = await fetch(storageUrl);
    if (!res.ok) {
      // No OTA update published yet -> HTTP 204 tells expo-updates to stay on embedded bundle
      return new Response(null, {
        status: 204,
        headers: {
          'expo-protocol-version': '1',
          'expo-sfv-version': '0',
          'cache-control': 'private, max-age=0',
        },
      });
    }

    const manifest = await res.json();

    // Only serve updates matching the installed APK's native runtimeVersion
    if (!manifest?.id || manifest.runtimeVersion !== runtimeVersion) {
      return new Response(null, {
        status: 204,
        headers: {
          'expo-protocol-version': '1',
          'expo-sfv-version': '0',
          'cache-control': 'private, max-age=0',
        },
      });
    }

    // Client already runs this exact OTA update
    if (currentUpdateId && currentUpdateId === manifest.id) {
      return new Response(null, {
        status: 204,
        headers: {
          'expo-protocol-version': '1',
          'expo-sfv-version': '0',
          'cache-control': 'private, max-age=0',
        },
      });
    }

    return new Response(JSON.stringify(manifest), {
      status: 200,
      headers: {
        'content-type': 'application/json',
        'expo-protocol-version': '1',
        'expo-sfv-version': '0',
        'expo-manifest-filters': '',
        'expo-server-defined-headers': '',
        'cache-control': 'private, max-age=0',
      },
    });
  } catch {
    return new Response(null, {
      status: 204,
      headers: {
        'expo-protocol-version': '1',
        'expo-sfv-version': '0',
        'cache-control': 'private, max-age=0',
      },
    });
  }
});
