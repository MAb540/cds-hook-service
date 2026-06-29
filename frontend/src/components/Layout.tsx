import type { ReactNode } from 'react';
import { NavbarMinimal } from './Sidebar';

interface ILayout {
  children: ReactNode;
}

export function Layout(props: ILayout) {
  const { children } = props;

  return (
    <div style={{ display: 'flex', height: '100vh' }}>
      <NavbarMinimal />
      <main style={{ flex: 1, overflow: 'auto', padding: '1rem' }}>
        {children}
      </main>
    </div>
  );
}
