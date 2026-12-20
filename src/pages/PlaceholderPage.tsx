import { useLocation } from 'react-router-dom';
import { Construction } from 'lucide-react';

export function PlaceholderPage() {
  const location = useLocation();
  const title = location.pathname.split('/').filter(Boolean).pop()?.replaceAll('-', ' ') || 'Page';
  return <div className="page-stack"><div className="page-title-row"><div><div className="eyebrow">LEAVEFLOW WORKSPACE</div><h1>{title.replace(/\b\w/g, (letter) => letter.toUpperCase())}</h1><p>This module is reserved for the next development phase.</p></div></div><section className="panel placeholder-panel"><div className="placeholder-icon"><Construction size={26} /></div><h2>Coming in the next phase</h2><p>The dashboard, authentication, leave application, and request approval foundation are included in this starter.</p></section></div>;
}
