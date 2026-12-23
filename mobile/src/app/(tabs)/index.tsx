import { PhoneHome } from '@/ui/PhoneHome';
import { WebOverview } from '@/ui/WebOverview';
import { useWideWeb } from '@/ui/WebSidebar';

/**
 * Home: the Flutter app's Home on phones and narrow browsers (PhoneHome), and
 * the desktop Overview on the wide web, which has the sidebar layout.
 */
export default function HomeScreen() {
  const wide = useWideWeb();
  return wide ? <WebOverview /> : <PhoneHome />;
}
