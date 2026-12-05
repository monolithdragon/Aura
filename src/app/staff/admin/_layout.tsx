import { AdminNavigator } from '@/features/navigation/ui/AdminNavigator';

/**
 * Az admin dashboard (aura://staff/admin/…) saját navigációja. Hogy ki nyithatja meg (csak
 * az admin, 2FA után), azt a fő navigáció (AppNavigator) dönti el, az egész mappára egyszerre.
 */
export default function AdminLayout() {
  return <AdminNavigator />;
}
