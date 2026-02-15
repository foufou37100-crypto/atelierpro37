import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import Sidebar from '@/components/Sidebar';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { format, subDays, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isWithinInterval } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  TrendingUp, Euro, Users, Wrench, Package, Clock, CheckCircle,
  Calendar, BarChart3, PieChart, ArrowUp, ArrowDown, Minus
} from 'lucide-react';

export default function Statistics() {
  const { api } = useAuth();
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('month'); // week, month, year
  const [tickets, setTickets] = useState([]);
  const [clients, setClients] = useState([]);
  const [services, setServices] = useState([]);
  const [purchases, setPurchases] = useState([]);

  const fetchData = async () => {
    try {
      const [ticketsRes, clientsRes, servicesRes, purchasesRes] = await Promise.all([
        api.get('/tickets'),
        api.get('/clients'),
        api.get('/services'),
        api.get('/purchases').catch(() => ({ data: [] }))
      ]);
      setTickets(ticketsRes.data);
      setClients(clientsRes.data);
      setServices(servicesRes.data);
      setPurchases(purchasesRes.data);
    } catch (error) {
      toast.error('Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Calculate date range based on period
  const getDateRange = () => {
    const now = new Date();
    switch (period) {
      case 'week':
        return { start: startOfWeek(now, { locale: fr }), end: endOfWeek(now, { locale: fr }) };
      case 'month':
        return { start: startOfMonth(now), end: endOfMonth(now) };
      case 'year':
        return { start: new Date(now.getFullYear(), 0, 1), end: new Date(now.getFullYear(), 11, 31) };
      default:
        return { start: startOfMonth(now), end: endOfMonth(now) };
    }
  };

  const dateRange = getDateRange();

  // Filter tickets by period
  const filteredTickets = tickets.filter(t => {
    if (!t.created_at) return false;
    const ticketDate = new Date(t.created_at);
    return isWithinInterval(ticketDate, dateRange);
  });

  // Calculate statistics
  const stats = {
    // Revenue
    totalRevenue: filteredTickets
      .filter(t => t.payment_status === 'paid')
      .reduce((sum, t) => sum + (t.total_ttc || 0), 0),
    pendingRevenue: filteredTickets
      .filter(t => t.payment_status === 'pending')
      .reduce((sum, t) => sum + (t.total_ttc || 0), 0),
    
    // Tickets
    totalTickets: filteredTickets.length,
    completedTickets: filteredTickets.filter(t => t.status === 'completed').length,
    inProgressTickets: filteredTickets.filter(t => t.status === 'in_progress').length,
    newTickets: filteredTickets.filter(t => t.status === 'new').length,
    
    // Clients
    newClients: clients.filter(c => {
      if (!c.created_at) return false;
      return isWithinInterval(new Date(c.created_at), dateRange);
    }).length,
    totalClients: clients.length,
    
    // Purchases (expenses)
    totalExpenses: purchases
      .filter(p => {
        if (!p.created_at) return false;
        return isWithinInterval(new Date(p.created_at), dateRange);
      })
      .reduce((sum, p) => sum + (p.amount || 0), 0),
    
    // Conversion rate
    conversionRate: filteredTickets.length > 0 
      ? Math.round((filteredTickets.filter(t => t.payment_status === 'paid').length / filteredTickets.length) * 100)
      : 0,
    
    // Average ticket value
    avgTicketValue: filteredTickets.length > 0
      ? filteredTickets.reduce((sum, t) => sum + (t.total_ttc || 0), 0) / filteredTickets.length
      : 0
  };

  // Status distribution for pie chart
  const statusDistribution = [
    { status: 'Nouvelles', count: filteredTickets.filter(t => t.status === 'new').length, color: '#34C759' },
    { status: 'En cours', count: filteredTickets.filter(t => t.status === 'in_progress').length, color: '#007AFF' },
    { status: 'À commander', count: filteredTickets.filter(t => t.status === 'to_order').length, color: '#FF3B30' },
    { status: 'En attente', count: filteredTickets.filter(t => t.status === 'waiting_delivery').length, color: '#FF9500' },
    { status: 'Terminées', count: filteredTickets.filter(t => t.status === 'completed').length, color: '#30D158' },
    { status: 'Retournées', count: filteredTickets.filter(t => t.status === 'returned').length, color: '#AF52DE' },
  ].filter(s => s.count > 0);

  // Top services
  const serviceStats = {};
  filteredTickets.forEach(ticket => {
    (ticket.service_lines || []).forEach(line => {
      const serviceId = line.service_id;
      if (!serviceStats[serviceId]) {
        const service = services.find(s => s.service_id === serviceId);
        serviceStats[serviceId] = { name: service?.name || 'Service', count: 0, revenue: 0 };
      }
      serviceStats[serviceId].count += line.qty || 1;
      serviceStats[serviceId].revenue += (line.price_ttc || 0) * (line.qty || 1);
    });
  });
  const topServices = Object.values(serviceStats)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  // Top clients
  const clientStats = {};
  filteredTickets.forEach(ticket => {
    const clientId = ticket.client_id;
    if (!clientId) return;
    if (!clientStats[clientId]) {
      const client = clients.find(c => c.client_id === clientId);
      clientStats[clientId] = { name: client?.full_name || 'Client', count: 0, revenue: 0 };
    }
    clientStats[clientId].count += 1;
    if (ticket.payment_status === 'paid') {
      clientStats[clientId].revenue += ticket.total_ttc || 0;
    }
  });
  const topClients = Object.values(clientStats)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  // Daily revenue chart data (last 7 or 30 days based on period)
  const daysToShow = period === 'week' ? 7 : period === 'month' ? 30 : 12;
  const chartDays = period === 'year' 
    ? Array.from({ length: 12 }, (_, i) => ({ month: i, label: format(new Date(2024, i, 1), 'MMM', { locale: fr }) }))
    : eachDayOfInterval({ 
        start: subDays(new Date(), daysToShow - 1), 
        end: new Date() 
      }).map(d => ({ date: d, label: format(d, period === 'week' ? 'EEE' : 'dd', { locale: fr }) }));

  const dailyRevenue = chartDays.map(day => {
    let dayTickets;
    if (period === 'year') {
      dayTickets = tickets.filter(t => {
        if (!t.created_at) return false;
        const ticketDate = new Date(t.created_at);
        return ticketDate.getMonth() === day.month && ticketDate.getFullYear() === new Date().getFullYear();
      });
    } else {
      dayTickets = tickets.filter(t => {
        if (!t.created_at) return false;
        const ticketDate = new Date(t.created_at);
        return format(ticketDate, 'yyyy-MM-dd') === format(day.date, 'yyyy-MM-dd');
      });
    }
    const revenue = dayTickets
      .filter(t => t.payment_status === 'paid')
      .reduce((sum, t) => sum + (t.total_ttc || 0), 0);
    return { ...day, revenue };
  });

  const maxRevenue = Math.max(...dailyRevenue.map(d => d.revenue), 1);

  // Profit calculation
  const profit = stats.totalRevenue - stats.totalExpenses;

  return (
    <div className="flex min-h-screen bg-[#F5F5F7]">
      <Sidebar />

      <main className="flex-1 ml-64">
        {/* Header */}
        <header className="bg-white/80 backdrop-blur-xl border-b border-gray-100 sticky top-0 z-10">
          <div className="px-8 py-6 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">Statistiques</h1>
              <p className="text-[#86868B] text-sm mt-1">Vue d'ensemble de votre activité</p>
            </div>
            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger className="w-40 bg-white rounded-xl">
                <Calendar className="w-4 h-4 mr-2 text-[#86868B]" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="week">Cette semaine</SelectItem>
                <SelectItem value="month">Ce mois</SelectItem>
                <SelectItem value="year">Cette année</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </header>

        {loading ? (
          <div className="flex items-center justify-center h-96">
            <div className="w-10 h-10 border-4 border-[#007AFF] border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : (
          <div className="p-8 space-y-6">
            {/* Main KPIs */}
            <div className="grid grid-cols-4 gap-4">
              {/* Revenue */}
              <div className="card-default p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                    <Euro className="w-6 h-6 text-green-600" />
                  </div>
                  <span className="flex items-center text-green-600 text-sm font-medium">
                    <ArrowUp className="w-4 h-4 mr-1" />
                    {stats.conversionRate}%
                  </span>
                </div>
                <p className="text-3xl font-bold text-[#1D1D1F]">{stats.totalRevenue.toFixed(0)}€</p>
                <p className="text-[#86868B] text-sm mt-1">Chiffre d'affaires encaissé</p>
                <p className="text-orange-500 text-xs mt-2">{stats.pendingRevenue.toFixed(0)}€ en attente</p>
              </div>

              {/* Tickets */}
              <div className="card-default p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                    <Wrench className="w-6 h-6 text-blue-600" />
                  </div>
                </div>
                <p className="text-3xl font-bold text-[#1D1D1F]">{stats.totalTickets}</p>
                <p className="text-[#86868B] text-sm mt-1">Réparations</p>
                <p className="text-green-500 text-xs mt-2">{stats.completedTickets} terminées</p>
              </div>

              {/* Average Ticket */}
              <div className="card-default p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
                    <BarChart3 className="w-6 h-6 text-purple-600" />
                  </div>
                </div>
                <p className="text-3xl font-bold text-[#1D1D1F]">{stats.avgTicketValue.toFixed(0)}€</p>
                <p className="text-[#86868B] text-sm mt-1">Panier moyen</p>
              </div>

              {/* Profit */}
              <div className="card-default p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${profit >= 0 ? 'bg-emerald-100' : 'bg-red-100'}`}>
                    <TrendingUp className={`w-6 h-6 ${profit >= 0 ? 'text-emerald-600' : 'text-red-600'}`} />
                  </div>
                  {profit >= 0 ? (
                    <span className="flex items-center text-emerald-600 text-sm font-medium">
                      <ArrowUp className="w-4 h-4 mr-1" />
                    </span>
                  ) : (
                    <span className="flex items-center text-red-600 text-sm font-medium">
                      <ArrowDown className="w-4 h-4 mr-1" />
                    </span>
                  )}
                </div>
                <p className={`text-3xl font-bold ${profit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                  {profit >= 0 ? '+' : ''}{profit.toFixed(0)}€
                </p>
                <p className="text-[#86868B] text-sm mt-1">Bénéfice net</p>
                <p className="text-red-500 text-xs mt-2">{stats.totalExpenses.toFixed(0)}€ de dépenses</p>
              </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-3 gap-6">
              {/* Revenue Chart */}
              <div className="col-span-2 card-default p-6">
                <h3 className="font-semibold text-[#1D1D1F] mb-6">Évolution du CA</h3>
                <div className="flex items-end gap-2 h-48">
                  {dailyRevenue.map((day, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center">
                      <div 
                        className="w-full bg-[#007AFF] rounded-t-lg transition-all hover:bg-[#0062CC]"
                        style={{ height: `${(day.revenue / maxRevenue) * 100}%`, minHeight: day.revenue > 0 ? '4px' : '0' }}
                        title={`${day.revenue.toFixed(0)}€`}
                      ></div>
                      <span className="text-xs text-[#86868B] mt-2">{day.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Status Distribution */}
              <div className="card-default p-6">
                <h3 className="font-semibold text-[#1D1D1F] mb-6">Répartition par statut</h3>
                {statusDistribution.length === 0 ? (
                  <p className="text-[#86868B] text-center py-8">Aucune donnée</p>
                ) : (
                  <div className="space-y-3">
                    {statusDistribution.map((item, i) => (
                      <div key={i}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm text-[#1D1D1F]">{item.status}</span>
                          <span className="text-sm font-medium text-[#1D1D1F]">{item.count}</span>
                        </div>
                        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div 
                            className="h-full rounded-full transition-all"
                            style={{ 
                              width: `${(item.count / stats.totalTickets) * 100}%`,
                              backgroundColor: item.color
                            }}
                          ></div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Row */}
            <div className="grid grid-cols-2 gap-6">
              {/* Top Services */}
              <div className="card-default p-6">
                <h3 className="font-semibold text-[#1D1D1F] mb-4">Top Services</h3>
                {topServices.length === 0 ? (
                  <p className="text-[#86868B] text-center py-8">Aucun service cette période</p>
                ) : (
                  <div className="space-y-3">
                    {topServices.map((service, i) => (
                      <div key={i} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-[#007AFF]/10 rounded-lg flex items-center justify-center">
                            <span className="text-sm font-bold text-[#007AFF]">{i + 1}</span>
                          </div>
                          <div>
                            <p className="font-medium text-[#1D1D1F]">{service.name}</p>
                            <p className="text-xs text-[#86868B]">{service.count} réalisation(s)</p>
                          </div>
                        </div>
                        <p className="font-semibold text-[#34C759]">{service.revenue.toFixed(0)}€</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Top Clients */}
              <div className="card-default p-6">
                <h3 className="font-semibold text-[#1D1D1F] mb-4">Meilleurs Clients</h3>
                {topClients.length === 0 ? (
                  <p className="text-[#86868B] text-center py-8">Aucun client cette période</p>
                ) : (
                  <div className="space-y-3">
                    {topClients.map((client, i) => (
                      <div key={i} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-[#FF9500]/10 rounded-lg flex items-center justify-center">
                            <span className="text-sm font-bold text-[#FF9500]">{i + 1}</span>
                          </div>
                          <div>
                            <p className="font-medium text-[#1D1D1F]">{client.name}</p>
                            <p className="text-xs text-[#86868B]">{client.count} réparation(s)</p>
                          </div>
                        </div>
                        <p className="font-semibold text-[#34C759]">{client.revenue.toFixed(0)}€</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Additional Stats */}
            <div className="grid grid-cols-4 gap-4">
              <div className="card-default p-5 text-center">
                <Users className="w-8 h-8 text-[#007AFF] mx-auto mb-2" />
                <p className="text-2xl font-bold text-[#1D1D1F]">{stats.newClients}</p>
                <p className="text-sm text-[#86868B]">Nouveaux clients</p>
              </div>
              <div className="card-default p-5 text-center">
                <Clock className="w-8 h-8 text-[#FF9500] mx-auto mb-2" />
                <p className="text-2xl font-bold text-[#1D1D1F]">{stats.inProgressTickets}</p>
                <p className="text-sm text-[#86868B]">En cours</p>
              </div>
              <div className="card-default p-5 text-center">
                <CheckCircle className="w-8 h-8 text-[#34C759] mx-auto mb-2" />
                <p className="text-2xl font-bold text-[#1D1D1F]">{stats.completedTickets}</p>
                <p className="text-sm text-[#86868B]">Terminées</p>
              </div>
              <div className="card-default p-5 text-center">
                <Package className="w-8 h-8 text-[#AF52DE] mx-auto mb-2" />
                <p className="text-2xl font-bold text-[#1D1D1F]">{stats.totalClients}</p>
                <p className="text-sm text-[#86868B]">Total clients</p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
