import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Truth or Dare', short_name: 'Truth or Dare', start_url: '/', display: 'standalone',
    background_color: '#0d0d0e', theme_color: '#0d0d0e', icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
