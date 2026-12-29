import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const alt = 'Commande Pokebowl';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

async function loadGoogleFont(font: string, text: string) {
  const url = `https://fonts.googleapis.com/css2?family=${font}&text=${encodeURIComponent(text)}`;
  const css = await (await fetch(url)).text();
  const resource = css.match(/src: url\((.+)\) format\('(opentype|truetype)'\)/);

  if (resource) {
    const response = await fetch(resource[1]);
    if (response.status === 200) {
      return await response.arrayBuffer();
    }
  }

  throw new Error('Impossible de charger la police');
}

export default async function Image() {
  const text = 'Commande Pokebowl';
  const [logoBuffer, fontData] = await Promise.all([
    readFile(join(process.cwd(), 'app', 'icon.png')),
    loadGoogleFont('Fraunces:wght@700', text),
  ]);

  const logoSrc = `data:image/png;base64,${logoBuffer.toString('base64')}`;

  return new ImageResponse(
    (
      <div
        style={{
          background: '#a8682a',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '32px',
        }}
      >
        <img
          src={logoSrc}
          width={180}
          height={180}
          style={{ objectFit: 'contain' }}
        />
        <div
          style={{
            color: '#fffaf4',
            fontFamily: 'Fraunces',
            fontSize: 64,
            fontWeight: 700,
            letterSpacing: '-0.02em',
          }}
        >
          {text}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        {
          name: 'Fraunces',
          data: fontData,
          style: 'normal',
          weight: 700,
        },
      ],
    }
  );
}