import { useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { CustomerPortal } from './components/CustomerPortal';
import { CustomerRegisterPage } from './components/CustomerRegisterPage';
import { OfflineIndicator, ToastStack } from './components/PWAControls';
import { ShopPartnerDashboard } from './components/ShopPartnerDashboard';
import { StaffDashboard } from './components/StaffDashboard';
import { AuthRoleTab, UnifiedAuthModal } from './components/UnifiedAuthModal';
import { useAndroidNativeBridge } from './hooks/useAndroidNativeBridge';
import { QuickCareProvider, useQuickCareStore } from './store/useQuickCareStore';

type AppView = 'portal' | 'register' | 'admin' | 'staff' | 'shop';

function resolveViewFromPath(): AppView {
  if (typeof window === 'undefined') return 'portal';
  const p = window.location.pathname;
  if (p.startsWith('/register')) return 'register';
  if (p.startsWith('/admin')) return 'admin';
  if (p.startsWith('/staff')) return 'staff';
  if (p.startsWith('/shop')) return 'shop';
  return 'portal';
}

function pathForView(view: AppView): string {
  if (view === 'register') return '/register';
  if (view === 'admin') return '/admin';
  if (view === 'staff') return '/staff';
  if (view === 'shop') return '/shop';
  return '/';
}

function AppShell() {
  const { pushToast } = useQuickCareStore();
  const [view, setView] = useState<AppView>(() => resolveViewFromPath());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialRole, setAuthInitialRole] = useState<AuthRoleTab>('customer');
  const [openCustomerDashTrigger, setOpenCustomerDashTrigger] = useState(0);

  useEffect(() => {
    const onPopState = () => setView(resolveViewFromPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = (next: AppView) => {
    const targetPath = pathForView(next);
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setView(next);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  useAndroidNativeBridge({
    currentView: view,
    isAuthModalOpen: authModalOpen,
    onCloseAuthModal: () => setAuthModalOpen(false),
    onNavigateToPortal: () => navigateTo('portal'),
    onNotifyExitPrompt: () =>
      pushToast('Press back again to exit', 'बाहर निकलने के लिए दोबारा बैक दबाएं', 'slate'),
  });

  const openUnifiedAuth = (role: AuthRoleTab = 'customer') => {
    setAuthInitialRole(role);
    setAuthModalOpen(true);
  };

  return (
    <>
      {view === 'register' ? (
        <CustomerRegisterPage
          onBackToPortal={() => navigateTo('portal')}
          onOpenLogin={() => openUnifiedAuth('customer')}
          onRegistered={() => {
            navigateTo('portal');
            setOpenCustomerDashTrigger((c) => c + 1);
          }}
        />
      ) : view === 'admin' ? (
        <AdminDashboard onBackToPortal={() => navigateTo('portal')} />
      ) : view === 'staff' ? (
        <StaffDashboard
          onBackToPortal={() => navigateTo('portal')}
          onOpenAuth={() => openUnifiedAuth('staff')}
        />
      ) : view === 'shop' ? (
        <ShopPartnerDashboard
          onBackToPortal={() => navigateTo('portal')}
          onOpenAuth={() => openUnifiedAuth('shop')}
        />
      ) : (
        <CustomerPortal
          onOpenAdmin={() => navigateTo('admin')}
          onOpenStaffDashboard={() => navigateTo('staff')}
          onOpenShopDashboard={() => navigateTo('shop')}
          onOpenCustomerRegister={() => navigateTo('register')}
          onOpenUnifiedAuth={openUnifiedAuth}
          openCustomerDashTrigger={openCustomerDashTrigger}
        />
      )}

      <UnifiedAuthModal
        key={`${authModalOpen}-${authInitialRole}`}
        isOpen={authModalOpen}
        initialRole={authInitialRole}
        onClose={() => setAuthModalOpen(false)}
        onOpenCustomerRegister={() => {
          setAuthModalOpen(false);
          navigateTo('register');
        }}
        onCustomerLoggedIn={() => {
          setAuthModalOpen(false);
          navigateTo('portal');
          setOpenCustomerDashTrigger((c) => c + 1);
        }}
        onStaffLoggedIn={() => {
          setAuthModalOpen(false);
          navigateTo('staff');
        }}
        onShopLoggedIn={() => {
          setAuthModalOpen(false);
          navigateTo('shop');
        }}
        onAdminLoggedIn={() => {
          setAuthModalOpen(false);
          navigateTo('admin');
        }}
      />

      <OfflineIndicator />
      <ToastStack />
    </>
  );
}

export default function App() {
  return (
    <QuickCareProvider>
      <AppShell />
    </QuickCareProvider>
  );
}
