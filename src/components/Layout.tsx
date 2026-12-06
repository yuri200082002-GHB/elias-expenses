import { ReactNode, useState } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import { LogOut, Users, LayoutDashboard, ListChecks, UserPlus, Menu, X, ChevronDown } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

const NAV_ITEMS = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/transactions', label: 'Transactions', icon: ListChecks },
  { path: '/recipients', label: 'Recipients', icon: UserPlus },
] as const;

export function Layout() {
  const { user, profile, signOut } = useAuth();
  const location = useLocation();
  const isMobile = useIsMobile();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAdmin = profile?.role === 'admin' && profile?.approval_status === 'approved';
  const isApproved = profile?.approval_status === 'approved';

  if (!isApproved) {
    return <Outlet />;
  }

  return (
    <div className="min-h-screen bg-navy-950 text-navy-50">
      {/* Mobile Bottom Navigation */}
      {isMobile && (
        <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-navy-700 bg-navy-900/95 backdrop-blur-sm">
          <div className="grid grid-cols-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'flex flex-col items-center justify-center py-3 px-2 gap-1',
                    isActive ? 'text-blue-400' : 'text-navy-400'
                  )}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  <span className="text-xs font-medium">{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      )}

      {/* Desktop Sidebar */}
      {!isMobile && (
        <div className="flex h-screen">
          <aside className="w-64 flex flex-col border-r border-navy-700 bg-navy-900">
            <div className="p-4 border-b border-navy-700">
              <h1 className="text-xl font-bold text-blue-400">Elias Expenses</h1>
            </div>
            <nav className="flex-1 p-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    className={cn(
                      'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-blue-500/20 text-blue-400'
                        : 'text-navy-300 hover:bg-navy-800 hover:text-navy-50'
                    )}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    {item.label}
                  </NavLink>
                );
              })}
              {isAdmin && (
                <NavLink
                  to="/admin/users"
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                    location.pathname === '/admin/users'
                      ? 'bg-blue-500/20 text-blue-400'
                      : 'text-navy-300 hover:bg-navy-800 hover:text-navy-50'
                  )}
                >
                  <Users className="h-5 w-5" aria-hidden="true" />
                  User Management
                </NavLink>
              )}
            </nav>
            <div className="p-4 border-t border-navy-700">
              <AccountMenu />
            </div>
          </aside>
          <main className="flex-1 overflow-auto pb-20">
            <Outlet />
          </main>
        </div>
      )}

      {/* Mobile Main Content */}
      {isMobile && (
        <main className="pb-20">
          <header className="sticky top-0 z-40 border-b border-navy-700 bg-navy-900/95 backdrop-blur-sm">
            <div className="flex items-center justify-between p-4">
              <h1 className="text-lg font-bold text-blue-400">Elias Expenses</h1>
              <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" className="text-navy-50">
                    <Menu className="h-6 w-6" aria-hidden="true" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-64 bg-navy-900 border-navy-700">
                  <SheetHeader className="text-left pb-2">
                    <SheetTitle className="text-lg font-bold text-blue-400">Navigation</SheetTitle>
                    <SheetDescription className="text-xs text-navy-400">
                      Access ledger, transactions, and settings
                    </SheetDescription>
                  </SheetHeader>
                  <nav className="space-y-1 mt-4">
                    {NAV_ITEMS.map((item) => {
                      const Icon = item.icon;
                      const isActive = location.pathname === item.path;
                      return (
                        <NavLink
                          key={item.path}
                          to={item.path}
                          onClick={() => setMobileMenuOpen(false)}
                          className={cn(
                            'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium',
                            isActive ? 'bg-blue-500/20 text-blue-400' : 'text-navy-300 hover:bg-navy-800'
                          )}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                          {item.label}
                        </NavLink>
                      );
                    })}
                    {isAdmin && (
                      <NavLink
                        to="/admin/users"
                        onClick={() => setMobileMenuOpen(false)}
                        className={cn(
                          'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium',
                          location.pathname === '/admin/users'
                            ? 'bg-blue-500/20 text-blue-400'
                            : 'text-navy-300 hover:bg-navy-800'
                        )}
                      >
                        <Users className="h-5 w-5" aria-hidden="true" />
                        User Management
                      </NavLink>
                    )}
                  </nav>
                  <div className="mt-4 border-t border-navy-700 pt-4">
                    <AccountMenu />
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </header>
          <Outlet />
        </main>
      )}
    </div>
  );
}

function AccountMenu() {
  const { user, profile, signOut } = useAuth();
  const initials = profile?.full_name
    ?.split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || user?.email?.[0]?.toUpperCase() || 'U';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="w-full justify-start gap-3 text-left hover:bg-navy-800">
          <Avatar className="h-8 w-8">
            <AvatarImage src={user?.user_metadata?.avatar_url} alt={profile?.full_name || user?.email || ''} />
            <AvatarFallback className="bg-blue-500/20 text-blue-400">{initials}</AvatarFallback>
          </Avatar>
          <div className="text-left">
            <p className="text-sm font-medium text-navy-50 truncate">{profile?.full_name || user?.email}</p>
            <p className="text-xs text-navy-400 capitalize">{profile?.role || 'viewer'}</p>
          </div>
          <ChevronDown className="ml-auto h-4 w-4 text-navy-400" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="bg-navy-900 border-navy-700">
        <DropdownMenuItem onClick={signOut} className="text-red-400 hover:bg-navy-800 focus:bg-navy-800">
          <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
          Sign Out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}