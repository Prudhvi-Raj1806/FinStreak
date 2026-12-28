import type { ImageSourcePropType } from 'react-native';

/**
 * Bank and wallet logos from the Flutter app (BankAssets and bank_model.dart),
 * bundled under assets/apk/images. Used for the badge on a transaction row.
 */
const LOGOS = {
  axis: require('../../assets/apk/images/banks/AxisBank.jpg'),
  canara: require('../../assets/apk/images/banks/CanaraBank.jpg'),
  hdfc: require('../../assets/apk/images/banks/HdfcBank.png'),
  icici: require('../../assets/apk/images/banks/IciciBank.png'),
  idbi: require('../../assets/apk/images/banks/IdbiBank.png'),
  iob: require('../../assets/apk/images/banks/IobBank.png'),
  kotak: require('../../assets/apk/images/banks/KotakBank.png'),
  paytm: require('../../assets/apk/images/banks/PaytmBank.png'),
  pnb: require('../../assets/apk/images/banks/PngBank.png'),
  sbi: require('../../assets/apk/images/banks/SbiBank.png'),
  yes: require('../../assets/apk/images/banks/YesBank.png'),
  gpay: require('../../assets/apk/images/wallets/GPay.jpg'),
  phonepe: require('../../assets/apk/images/wallets/PhonePe.jpg'),
};

/**
 * The logo for an account name, or null when none matches. Matches the same
 * words as the Flutter app: a bank short code or full name, or a wallet name.
 */
export function bankLogoFor(accountName: string | null | undefined): ImageSourcePropType | null {
  if (!accountName) return null;
  const name = accountName.trim().toLowerCase();
  if (name === '') return null;
  if (name.includes('hdfc')) return LOGOS.hdfc;
  if (name.includes('icici')) return LOGOS.icici;
  if (name.includes('axis')) return LOGOS.axis;
  if (name.includes('state bank') || name.includes('sbi')) return LOGOS.sbi;
  if (name.includes('kotak')) return LOGOS.kotak;
  if (name.includes('canara')) return LOGOS.canara;
  if (name.includes('idbi')) return LOGOS.idbi;
  if (name.includes('overseas') || name.includes('iob')) return LOGOS.iob;
  if (name.includes('paytm')) return LOGOS.paytm;
  if (name.includes('yes')) return LOGOS.yes;
  if (name.includes('punjab') || name.includes('pnb')) return LOGOS.pnb;
  if (name.includes('gpay') || name.includes('google pay')) return LOGOS.gpay;
  if (name.includes('phonepe')) return LOGOS.phonepe;
  return null;
}
