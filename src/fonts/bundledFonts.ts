import poppinsLicense from './poppins/OFL.txt?url';
import poppinsUrl from './poppins/Poppins-Regular.ttf?url';

export interface BundledFont {
  id: string;
  name: string;
  url: string;
  licenseUrl: string;
}

export const poppins: BundledFont = {
  id: 'poppins',
  name: 'Poppins',
  url: poppinsUrl,
  licenseUrl: poppinsLicense,
};
