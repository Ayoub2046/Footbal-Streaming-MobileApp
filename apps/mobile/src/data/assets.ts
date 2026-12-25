/**
 * Local visual assets generated for SomStream (copyright-free artwork)
 * and safe public sample video stream URLs for Phase 1 UI testing.
 */
export const APP_IMAGES = {
  welcomeStadium: require('../../assets/images/welcome-stadium.jpg'),
  heroChampions: require('../../assets/images/hero-champions.jpg'),
  sportsArena: require('../../assets/images/sports-arena.jpg'),
  avatarDefault: require('../../assets/images/avatar-default.jpg'),
  posterHorizon: require('../../assets/images/poster-horizon.jpg'),
  posterDesert: require('../../assets/images/poster-desert.jpg'),
  posterCyber: require('../../assets/images/poster-cyber.jpg'),
  posterAbyssal: require('../../assets/images/poster-abyssal.jpg'),
  posterMogadishu: require('../../assets/images/poster-mogadishu.jpg'),
} as const;

// Public open-source Creative Commons / Google sample test streams only.
// Never hardcode real broadcast TV URLs or unauthorized copyrighted streams.
export const SAFE_SAMPLE_STREAMS = {
  bigBuckBunny:
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
  forBiggerBlazes:
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
  forBiggerEscapes:
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
  forBiggerJoy:
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4',
  sintelTrailer:
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
  elephantsDream:
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
} as const;
