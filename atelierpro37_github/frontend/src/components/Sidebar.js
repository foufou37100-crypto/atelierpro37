import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { 
  LayoutDashboard, 
  Users, 
  Calendar,
  MessageSquare,
  BookOpen,
  Settings as SettingsIcon,
  LogOut,
  Smartphone,
  Plus,
  ShoppingBag,
  Search,
  X,
  BarChart3
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const navItems = [
  { path: '/', label: 'Tableau de réparation', icon: LayoutDashboard },
  { path: '/statistics', label: 'Statistiques', icon: BarChart3 },
  { path: '/clients', label: 'Clients', icon: Users },
  { path: '/agenda', label: 'Agenda', icon: Calendar },
  { path: '/messages', label: 'Messages', icon: MessageSquare },
  { path: '/purchases', label: 'Achat de matériel', icon: ShoppingBag },
  { path: '/catalog', label: 'Catalogue', icon: BookOpen },
  { path: '/settings', label: 'Paramètres', icon: SettingsIcon },
];

export const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, api } = useAuth();
  
  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState({ tickets: [], clients: [] });
  const [showSearch, setShowSearch] = useState(false);
  const [searching, setSearching] = useState(false);

  // Search function
  useEffect(() => {
    if (searchQuery.length < 2) {
      setSearchResults({ tickets: [], clients: [] });
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const [ticketsRes, clientsRes] = await Promise.all([
          api.get('/tickets'),
          api.get(`/clients?search=${encodeURIComponent(searchQuery)}`)
        ]);
        
        // Filter tickets by ref or client name
        const filteredTickets = ticketsRes.data.filter(t => 
          t.ref?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          t.client?.full_name?.toLowerCase().includes(searchQuery.toLowerCase())
        ).slice(0, 5);
        
        setSearchResults({
          tickets: filteredTickets,
          clients: clientsRes.data.slice(0, 5)
        });
      } catch (error) {
        console.error('Search error:', error);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, api]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const closeSearch = () => {
    setShowSearch(false);
    setSearchQuery('');
    setSearchResults({ tickets: [], clients: [] });
  };

  return (
    <aside className="fixed left-0 top-0 bottom-0 w-64 sidebar-glass z-20">
      <div className="flex flex-col h-full">
        {/* Logo */}
        <div className="p-6 border-b border-gray-100/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#007AFF] rounded-xl flex items-center justify-center">
              <Smartphone className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-semibold text-[#1D1D1F] tracking-tight">Atelierpro37</h1>
              <p className="text-xs text-[#86868B]">Gestion d'atelier</p>
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="px-4 pt-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#86868B]" />
            <Input
              data-testid="global-search"
              placeholder="Rechercher..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSearch(true);
              }}
              onFocus={() => setShowSearch(true)}
              className="pl-9 pr-8 h-10 bg-gray-100/50 border-0 rounded-xl text-sm"
            />
            {searchQuery && (
              <button
                onClick={closeSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#86868B] hover:text-[#1D1D1F]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          
          {/* Search Results Dropdown */}
          {showSearch && searchQuery.length >= 2 && (
            <div className="absolute left-4 right-4 mt-2 bg-white rounded-xl shadow-lg border border-gray-100 max-h-80 overflow-y-auto z-50">
              {searching ? (
                <div className="p-4 text-center text-[#86868B]">
                  <div className="w-5 h-5 border-2 border-[#007AFF] border-t-transparent rounded-full animate-spin mx-auto"></div>
                </div>
              ) : (
                <>
                  {searchResults.tickets.length === 0 && searchResults.clients.length === 0 ? (
                    <div className="p-4 text-center text-[#86868B] text-sm">
                      Aucun résultat pour "{searchQuery}"
                    </div>
                  ) : (
                    <>
                      {searchResults.tickets.length > 0 && (
                        <div className="p-2">
                          <p className="text-xs font-medium text-[#86868B] px-2 py-1">TICKETS</p>
                          {searchResults.tickets.map(ticket => (
                            <button
                              key={ticket.ticket_id}
                              onClick={() => {
                                navigate(`/tickets/${ticket.ticket_id}`);
                                closeSearch();
                              }}
                              className="w-full p-2 text-left hover:bg-gray-50 rounded-lg"
                            >
                              <p className="font-medium text-[#1D1D1F]">#{ticket.ref}</p>
                              <p className="text-xs text-[#86868B]">{ticket.client?.full_name || 'Sans client'}</p>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.clients.length > 0 && (
                        <div className="p-2 border-t border-gray-100">
                          <p className="text-xs font-medium text-[#86868B] px-2 py-1">CLIENTS</p>
                          {searchResults.clients.map(client => (
                            <button
                              key={client.client_id}
                              onClick={() => {
                                navigate('/tickets/new');
                                closeSearch();
                              }}
                              className="w-full p-2 text-left hover:bg-gray-50 rounded-lg"
                            >
                              <p className="font-medium text-[#1D1D1F]">{client.full_name}</p>
                              <p className="text-xs text-[#86868B]">{client.phone || client.email}</p>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Create Sale Button */}
        <div className="p-4 pt-3">
          <Button
            data-testid="create-ticket-sidebar-btn"
            onClick={() => navigate('/tickets/new')}
            className="w-full bg-[#007AFF] hover:bg-[#0062CC] text-white rounded-xl h-11 font-medium"
          >
            <Plus className="w-5 h-5 mr-2" />
            Créer une vente
          </Button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4">
          <ul className="space-y-1">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path || 
                (item.path !== '/' && location.pathname.startsWith(item.path));
              const Icon = item.icon;
              
              return (
                <li key={item.path}>
                  <button
                    data-testid={`nav-${item.path.replace('/', '') || 'dashboard'}`}
                    onClick={() => navigate(item.path)}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left font-medium transition-colors",
                      isActive 
                        ? "bg-[#007AFF] text-white" 
                        : "text-[#1D1D1F] hover:bg-gray-100/50"
                    )}
                  >
                    <Icon className="w-5 h-5" />
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* User section */}
        <div className="p-4 border-t border-gray-100/50">
          <div className="flex items-center gap-3 px-4 py-3 mb-2">
            <div className="w-10 h-10 bg-[#E5E5EA] rounded-full flex items-center justify-center">
              {user?.picture ? (
                <img src={user.picture} alt={user.full_name} className="w-10 h-10 rounded-full" />
              ) : (
                <span className="text-sm font-medium text-[#1D1D1F]">
                  {getInitials(user?.full_name)}
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-[#1D1D1F] truncate">{user?.full_name || 'Utilisateur'}</p>
              <p className="text-xs text-[#86868B] truncate capitalize">{user?.role || 'agent'}</p>
            </div>
          </div>
          <button
            data-testid="logout-btn"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-[#FF3B30] hover:bg-red-50 font-medium transition-colors"
          >
            <LogOut className="w-5 h-5" />
            Déconnexion
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
