import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import Sidebar from '@/components/Sidebar';
import { Plus, User, Smartphone, Clock, Calendar, Euro, Hash, UserCircle, TrendingUp, Package, AlertTriangle, CheckCircle } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { fr } from 'date-fns/locale';

const STATUSES = [
  { id: 'new', label: 'Nouvelles', color: 'bg-green-500' },
  { id: 'in_progress', label: 'En cours', color: 'bg-blue-500' },
  { id: 'to_order', label: 'À commander', color: 'bg-red-500' },
  { id: 'waiting_delivery', label: 'En attente', color: 'bg-orange-500' },
  { id: 'completed', label: 'Terminées', color: 'bg-emerald-500' },
  { id: 'returned', label: 'Retournées', color: 'bg-purple-500' }
];

export default function Dashboard() {
  const navigate = useNavigate();
  const { api } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [services, setServices] = useState([]);
  const [stats, setStats] = useState(null);
  const [lowStockParts, setLowStockParts] = useState([]);

  const fetchData = async () => {
    try {
      const [ticketsRes, servicesRes, statsRes, partsRes] = await Promise.all([
        api.get('/tickets'),
        api.get('/services'),
        api.get('/stats').catch(() => ({ data: null })),
        api.get('/parts').catch(() => ({ data: [] }))
      ]);
      setTickets(ticketsRes.data);
      setServices(servicesRes.data);
      setStats(statsRes.data);
      // Filter low stock parts (qty <= 2)
      setLowStockParts(partsRes.data.filter(p => p.stock_qty <= 2));
    } catch (error) {
      toast.error('Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Calculate quick stats from tickets
  const quickStats = {
    totalTickets: tickets.length,
    completedToday: tickets.filter(t => t.status === 'completed').length,
    inProgress: tickets.filter(t => t.status === 'in_progress').length,
    totalRevenue: tickets.filter(t => t.payment_status === 'paid').reduce((sum, t) => sum + (t.total_ttc || 0), 0),
    pendingPayment: tickets.filter(t => t.payment_status === 'pending' && t.status === 'completed').length
  };

  const handleDragEnd = async (result) => {
    if (!result.destination) return;

    const { draggableId, destination } = result;
    const newStatus = destination.droppableId;

    // Optimistic update
    setTickets(prev => prev.map(ticket => 
      ticket.ticket_id === draggableId ? { ...ticket, status: newStatus } : ticket
    ));

    try {
      await api.put(`/tickets/${draggableId}`, { status: newStatus });
      toast.success('Statut mis à jour');
    } catch (error) {
      fetchData(); // Revert on error
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const getTicketsByStatus = (status) => {
    return tickets.filter(ticket => ticket.status === status);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'short'
    });
  };

  const getTimeAgo = (dateStr) => {
    if (!dateStr) return '';
    try {
      return formatDistanceToNow(new Date(dateStr), { addSuffix: true, locale: fr });
    } catch {
      return '';
    }
  };

  const getPrimaryService = (ticket) => {
    if (!ticket.service_lines || ticket.service_lines.length === 0) return null;
    const serviceId = ticket.service_lines[0].service_id;
    return services.find(s => s.service_id === serviceId);
  };

  const getTotalDuration = (ticket) => {
    if (!ticket.service_lines || ticket.service_lines.length === 0) return 0;
    return ticket.service_lines.reduce((total, line) => {
      const service = services.find(s => s.service_id === line.service_id);
      return total + (line.duration_minutes || service?.duration_minutes || 0);
    }, 0);
  };

  const getInitials = (name) => {
    if (!name) return '?';
    const parts = name.split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  return (
    <div className="flex min-h-screen bg-[#F5F5F7]">
      <Sidebar />
      
      <main className="flex-1 ml-64">
        {/* Header */}
        <header className="bg-white/80 backdrop-blur-xl border-b border-gray-100 sticky top-0 z-10">
          <div className="px-8 py-6 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">Tableau de réparation</h1>
              <p className="text-[#86868B] text-sm mt-1">{tickets.length} ticket(s)</p>
            </div>
            <Button
              data-testid="create-ticket-btn"
              onClick={() => navigate('/tickets/new')}
              className="bg-[#007AFF] hover:bg-[#0062CC] text-white rounded-full px-6 h-11 font-medium"
            >
              <Plus className="w-5 h-5 mr-2" />
              Nouvelle vente
            </Button>
          </div>
        </header>

        {/* KPI Cards */}
        <div className="px-6 py-4">
          <div className="grid grid-cols-5 gap-4">
            {/* Total Revenue */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
                  <Euro className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-xs text-[#86868B]">CA encaissé</p>
                  <p className="text-xl font-bold text-[#1D1D1F]">{quickStats.totalRevenue.toFixed(0)}€</p>
                </div>
              </div>
            </div>

            {/* Total Tickets */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                  <Hash className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-xs text-[#86868B]">Total tickets</p>
                  <p className="text-xl font-bold text-[#1D1D1F]">{quickStats.totalTickets}</p>
                </div>
              </div>
            </div>

            {/* In Progress */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center">
                  <Clock className="w-5 h-5 text-orange-600" />
                </div>
                <div>
                  <p className="text-xs text-[#86868B]">En cours</p>
                  <p className="text-xl font-bold text-[#1D1D1F]">{quickStats.inProgress}</p>
                </div>
              </div>
            </div>

            {/* Completed */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs text-[#86868B]">Terminées</p>
                  <p className="text-xl font-bold text-[#1D1D1F]">{quickStats.completedToday}</p>
                </div>
              </div>
            </div>

            {/* Low Stock Alert */}
            <div className={`rounded-2xl p-4 shadow-sm border ${lowStockParts.length > 0 ? 'bg-red-50 border-red-200' : 'bg-white border-gray-100'}`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${lowStockParts.length > 0 ? 'bg-red-100' : 'bg-gray-100'}`}>
                  <AlertTriangle className={`w-5 h-5 ${lowStockParts.length > 0 ? 'text-red-600' : 'text-gray-400'}`} />
                </div>
                <div>
                  <p className="text-xs text-[#86868B]">Stock bas</p>
                  <p className={`text-xl font-bold ${lowStockParts.length > 0 ? 'text-red-600' : 'text-[#1D1D1F]'}`}>
                    {lowStockParts.length} alerte{lowStockParts.length > 1 ? 's' : ''}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Low Stock Warning Banner */}
          {lowStockParts.length > 0 && (
            <div className="mt-4 bg-red-50 border border-red-200 rounded-xl p-3 flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0" />
              <p className="text-sm text-red-700">
                <strong>Stock bas :</strong> {lowStockParts.map(p => p.name).join(', ')}
              </p>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => navigate('/catalog/parts')}
                className="ml-auto text-red-600 border-red-300 hover:bg-red-100"
              >
                Voir le stock
              </Button>
            </div>
          )}
        </div>

        {/* Kanban Board */}
        <div className="p-6 pt-2 overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center h-96">
              <div className="w-10 h-10 border-4 border-[#007AFF] border-t-transparent rounded-full spinner"></div>
            </div>
          ) : (
            <DragDropContext onDragEnd={handleDragEnd}>
              <div className="flex gap-4" style={{ minHeight: 'calc(100vh - 180px)', minWidth: '1900px' }}>
                {STATUSES.map((status) => (
                  <div key={status.id} className="kanban-column flex-shrink-0 w-[300px]" data-testid={`kanban-column-${status.id}`}>
                    {/* Column Header */}
                    <div className="flex items-center gap-3 mb-4 px-1">
                      <div className={`w-3 h-3 rounded-full ${status.color}`}></div>
                      <h3 className="font-medium text-[#1D1D1F]">{status.label}</h3>
                      <span className="text-sm text-[#86868B] bg-white px-2 py-0.5 rounded-full">
                        {getTicketsByStatus(status.id).length}
                      </span>
                    </div>

                    {/* Droppable Area */}
                    <Droppable droppableId={status.id}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.droppableProps}
                          className={`flex-1 min-h-[200px] rounded-xl p-1 transition-colors ${
                            snapshot.isDraggingOver ? 'bg-[#007AFF]/5' : ''
                          }`}
                        >
                          {getTicketsByStatus(status.id).length === 0 ? (
                            <div className="empty-state py-12">
                              <p className="text-sm text-[#AEAEB2] mb-3">Rien à signaler</p>
                              <Button
                                variant="ghost"
                                onClick={() => navigate('/tickets/new')}
                                className="text-[#007AFF] text-sm"
                              >
                                <Plus className="w-4 h-4 mr-1" />
                                Créer une vente
                              </Button>
                            </div>
                          ) : (
                            getTicketsByStatus(status.id).map((ticket, index) => {
                              const primaryService = getPrimaryService(ticket);
                              const totalDuration = getTotalDuration(ticket);
                              
                              return (
                                <Draggable key={ticket.ticket_id} draggableId={ticket.ticket_id} index={index}>
                                  {(provided, snapshot) => (
                                    <div
                                      ref={provided.innerRef}
                                      {...provided.draggableProps}
                                      {...provided.dragHandleProps}
                                      data-testid={`ticket-card-${ticket.ticket_id}`}
                                      onClick={() => navigate(`/tickets/${ticket.ticket_id}`)}
                                      className={`kanban-card ${snapshot.isDragging ? 'dragging' : ''}`}
                                    >
                                      {/* Card Header */}
                                      <div className="flex items-start justify-between mb-3">
                                        <div className="flex items-center gap-2">
                                          <Hash className="w-4 h-4 text-[#86868B]" />
                                          <span className="font-semibold text-[#1D1D1F]">
                                            {ticket.ref}
                                          </span>
                                        </div>
                                        {/* Payment Badge */}
                                        <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                                          ticket.payment_status === 'paid' 
                                            ? 'bg-green-100 text-green-700' 
                                            : 'bg-orange-100 text-orange-700'
                                        }`}>
                                          {ticket.payment_status === 'paid' ? 'Payé' : 'En attente'}
                                        </span>
                                      </div>

                                      {/* Client */}
                                      {ticket.client && (
                                        <div className="flex items-center gap-2 mb-2">
                                          <User className="w-4 h-4 text-[#86868B]" />
                                          <span className="font-medium text-[#1D1D1F]">
                                            {ticket.client.full_name}
                                          </span>
                                        </div>
                                      )}

                                      {/* Device */}
                                      {ticket.device_model && (
                                        <div className="flex items-center gap-2 mb-2">
                                          <Smartphone className="w-4 h-4 text-[#86868B]" />
                                          <span className="text-sm text-[#1D1D1F]">
                                            {ticket.device_model.brand} {ticket.device_model.model_name}
                                          </span>
                                        </div>
                                      )}

                                      {/* Primary Service & Duration */}
                                      {primaryService && (
                                        <div className="flex items-center gap-2 mb-3">
                                          <Clock className="w-4 h-4 text-[#86868B]" />
                                          <span className="text-sm text-[#86868B]">
                                            {primaryService.name} • {totalDuration}min
                                          </span>
                                        </div>
                                      )}

                                      {/* Footer */}
                                      <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                                        <div className="flex items-center gap-2">
                                          {/* Time ago */}
                                          <span className="text-xs text-[#86868B]">
                                            {getTimeAgo(ticket.created_at)}
                                          </span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                          {/* Scheduled dates */}
                                          {ticket.scheduled_start && (
                                            <span className="text-xs bg-[#007AFF]/10 text-[#007AFF] px-2 py-1 rounded-full">
                                              {formatDate(ticket.scheduled_start)}
                                            </span>
                                          )}
                                          {/* Assigned agent */}
                                          {ticket.assigned_agent && (
                                            <div className="w-6 h-6 bg-[#5856D6] rounded-full flex items-center justify-center">
                                              <span className="text-xs text-white font-medium">
                                                {getInitials(ticket.assigned_agent.full_name)}
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      </div>

                                      {/* Total */}
                                      <div className="mt-3 pt-3 border-t border-gray-100 flex justify-end">
                                        <span className="text-lg font-semibold text-[#007AFF]">
                                          {ticket.total_ttc?.toFixed(2) || '0.00'}€
                                        </span>
                                      </div>
                                    </div>
                                  )}
                                </Draggable>
                              );
                            })
                          )}
                          {provided.placeholder}
                        </div>
                      )}
                    </Droppable>
                  </div>
                ))}
              </div>
            </DragDropContext>
          )}
        </div>
      </main>
    </div>
  );
}
