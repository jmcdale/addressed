import arimoLicense from './arimo/OFL.txt?url';
import arimoUrl from './arimo/Arimo-Regular.ttf?url';
import caveatLicense from './caveat/OFL.txt?url';
import caveatUrl from './caveat/Caveat-Regular.ttf?url';
import dancingScriptLicense from './dancing-script/OFL.txt?url';
import dancingScriptUrl from './dancing-script/DancingScript-Regular.ttf?url';
import ebGaramondLicense from './eb-garamond/OFL.txt?url';
import ebGaramondUrl from './eb-garamond/EBGaramond-Regular.ttf?url';
import greatVibesLicense from './great-vibes/OFL.txt?url';
import greatVibesUrl from './great-vibes/GreatVibes-Regular.ttf?url';
import montserratLicense from './montserrat/OFL.txt?url';
import montserratUrl from './montserrat/Montserrat-Regular.ttf?url';
import playfairDisplayLicense from './playfair-display/OFL.txt?url';
import playfairDisplayUrl from './playfair-display/PlayfairDisplay-Regular.ttf?url';
import poppinsLicense from './poppins/OFL.txt?url';
import poppinsUrl from './poppins/Poppins-Regular.ttf?url';

export interface BundledFont {
  /** Remembered on the user's device, so it must stay the same between releases. */
  id: string;
  name: string;
  kind: 'Sans serif' | 'Serif' | 'Script';
  /** The file is only downloaded once the font is used. */
  url: string;
  licenseUrl: string;
}

/**
 * Static files at regular weight, exactly as their designers published them: the license of some
 * doesn't allow changed versions, such as subsets or WOFF2, under the same name.
 */
export const bundledFonts: BundledFont[] = [
  {
    id: 'poppins',
    name: 'Poppins',
    kind: 'Sans serif',
    url: poppinsUrl,
    licenseUrl: poppinsLicense,
  },
  {
    id: 'montserrat',
    name: 'Montserrat',
    kind: 'Sans serif',
    url: montserratUrl,
    licenseUrl: montserratLicense,
  },
  {
    id: 'arimo',
    name: 'Arimo',
    kind: 'Sans serif',
    url: arimoUrl,
    licenseUrl: arimoLicense,
  },
  {
    id: 'eb-garamond',
    name: 'EB Garamond',
    kind: 'Serif',
    url: ebGaramondUrl,
    licenseUrl: ebGaramondLicense,
  },
  {
    id: 'playfair-display',
    name: 'Playfair Display',
    kind: 'Serif',
    url: playfairDisplayUrl,
    licenseUrl: playfairDisplayLicense,
  },
  {
    id: 'great-vibes',
    name: 'Great Vibes',
    kind: 'Script',
    url: greatVibesUrl,
    licenseUrl: greatVibesLicense,
  },
  {
    id: 'dancing-script',
    name: 'Dancing Script',
    kind: 'Script',
    url: dancingScriptUrl,
    licenseUrl: dancingScriptLicense,
  },
  {
    id: 'caveat',
    name: 'Caveat',
    kind: 'Script',
    url: caveatUrl,
    licenseUrl: caveatLicense,
  },
];
