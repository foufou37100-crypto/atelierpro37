import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import Sidebar from '@/components/Sidebar';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { ChevronLeft, ChevronRight, Clock, User } from 'lucide-react';
import { format, startOfWeek, addDays, addWeeks, subWeeks, isSameDay, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';

export default function Agenda() {
  const navigate = useNavigate();
  const { api } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentWeek, setCurrentWeek] = useState(new Date());

  const fetchTickets = async () => {
    try {
      const response = await api.get('/tickets');
      // Filter tickets with scheduled dates
      setTickets(response.data.filter(t => t.scheduled_start));
    } catch (error) {
      toast.error('Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  const weekStart = startOfWeek(currentWeek, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const getTicketsForDay = (day) => {
    return tickets.filter(ticket => {
      if (!ticket.scheduled_start) return false;
      const ticketDate = typeof ticket.scheduled_start === 'string' 
        ? parseISO(ticket.scheduled_start) 
        : ticket.scheduled_start;
      return isSameDay(ticketDate, day);
    });
  };

  const handlePrevWeek = () => setCurrentWeek(subWeeks(currentWeek, 1));
  const handleNextWeek = () => setCurrentWeek(addWeeks(currentWeek, 1));
  const handleToday = () => setCurrentWeek(new Date());

  const handleTicketDrop = async (ticketId, newDate) => {
    try {
      await api.put(`/tickets/${ticketId}`, {
        scheduled_start: newDate.toISOString()
      });
      fetchTickets();
      toast.success('Rendez-vous déplacé');
    } catch (error) {
      toast.error('Erreur lors du déplacement');
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F5F5F7]">
      <Sidebar />
      
      <main className="flex-1 ml-64">
        <header className="bg-white/80 backdrop-blur-xl border-b border-gray-100 sticky top-0 z-10">
          <div className="px-8 py-6 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">Agenda</h1>
              <p className="text-[#86868B] text-sm mt-1">
                Semaine du {format(weekStart, 'd MMMM yyyy', { locale: fr })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={handlePrevWeek} className="rounded-full w-10 h-10 p-0">
                <ChevronLeft className="w-5 h-5" />
              </Button>
              <Button variant="outline" onClick={handleToday} className="rounded-full px-4">
                Aujourd'hui
              </Button>
              <Button variant="outline" onClick={handleNextWeek} className="rounded-full w-10 h-10 p-0">
                <ChevronRight className="w-5 h-5" />
              </Button>
            </div>
          </div>
        </header>

        <div className="p-6">
          {loading ? (
            <div className="flex items-center justify-center h-96">
              <div className="w-10 h-10 border-4 border-[#007AFF] border-t-transparent rounded-full spinner"></div>
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-4">
              {weekDays.map((day, index) => {
                const dayTickets = getTicketsForDay(day);
                const isToday = isSameDay(day, new Date());
                
                return (
                  <div key={index} className="min-h-[500px]">
                    {/* Day Header */}
                    <div className={`text-center p-3 rounded-t-xl ${isToday ? 'bg-[#007AFF] text-white' : 'bg-white'}`}>
                      <p className={`text-sm font-medium ${isToday ? 'text-white/80' : 'text-[#86868B]'}`}>
                        {format(day, 'EEEE', { locale: fr })}
                      </p>
                      <p className={`text-2xl font-semibold ${isToday ? 'text-white' : 'text-[#1D1D1F]'}`}>
                        {format(day, 'd')}
                      </p>
                    </div>
                    
                    {/* Day Content */}
                    <div className="bg-white rounded-b-xl p-2 min-h-[400px] border border-gray-100">
                      {dayTickets.length === 0 ? (
                        <div className="text-center py-8 text-[#AEAEB2] text-sm">
                          Aucun RDV
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {dayTickets.map(ticket => (
                            <div
                              key={ticket.ticket_id}
                              onClick={() => navigate(`/tickets/${ticket.ticket_id}`)}
                              className="p-3 bg-[#007AFF]/10 rounded-lg cursor-pointer hover:bg-[#007AFF]/20 transition-colors"
                            >
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-xs font-semibold text-[#007AFF]">
                                  #{ticket.ref}
                                </span>
                              </div>
                              {ticket.client && (
                                <div className="flex items-center gap-1 text-sm text-[#1D1D1F]">
                                  <User className="w-3 h-3" />
                                  {ticket.client.full_name}
                                </div>
                              )}
                              {ticket.device_model && (
                                <p className="text-xs text-[#86868B] mt-1">
                                  {ticket.device_model.brand} {ticket.device_model.model_name}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
