import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminNavbar from '../components/AdminNavbar';
import AdminOverview from './admin/AdminOverview';
import AdminOrders from './admin/AdminOrders';
import AdminProducts from './admin/AdminProducts';
import './AdminPage.css';

const TABS = ['overview', 'orders', 'products'];
const TAB_LABELS = { overview: 'Dashboard', orders: 'Orders', products: 'Products' };

export default function AdminPage() {
  // ?tab=orders / ?tab=products (used by the admin app's home-screen shortcuts)
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState(() => (TABS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'overview'));

  return (
    <div className="admin-page">
      <AdminNavbar tab={tab} onTabChange={setTab} />

      <div className="admin-page-body">
        <h1 className={`serif admin-page-title ${tab === 'overview' ? 'admin-sr-only' : ''}`}>{TAB_LABELS[tab]}</h1>

        {TABS.map((id) => (
          <div
            key={id}
            id={`admin-tabpanel-${id}`}
            role="tabpanel"
            aria-labelledby={`admin-tab-${id}`}
            hidden={tab !== id}
            className="admin-tab-panel"
          >
            {id === 'overview' && tab === 'overview' && <AdminOverview onNavigate={setTab} />}
            {id === 'orders' && tab === 'orders' && <AdminOrders />}
            {id === 'products' && tab === 'products' && <AdminProducts />}
          </div>
        ))}
      </div>
    </div>
  );
}
