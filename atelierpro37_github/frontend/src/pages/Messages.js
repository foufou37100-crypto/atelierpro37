import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import Sidebar from '@/components/Sidebar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Send, Bot, User, MessageSquare } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

export default function Messages() {
  const { api, user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const fetchTickets = async () => {
    try {
      const response = await api.get('/tickets');
      setTickets(response.data);
      if (response.data.length > 0 && !selectedTicketId) {
        setSelectedTicketId(response.data[0].ticket_id);
      }
    } catch (error) {
      toast.error('Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };

  const fetchMessages = async (ticketId) => {
    if (!ticketId) return;
    try {
      const response = await api.get(`/messages/${ticketId}`);
      setMessages(response.data);
    } catch (error) {
      console.error('Error fetching messages:', error);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  useEffect(() => {
    if (selectedTicketId) {
      fetchMessages(selectedTicketId);
    }
  }, [selectedTicketId]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedTicketId) return;

    setSending(true);
    try {
      await api.post('/messages', {
        ticket_id: selectedTicketId,
        content: newMessage,
        is_auto: false
      });
      setNewMessage('');
      fetchMessages(selectedTicketId);
      toast.success('Message envoyé');
    } catch (error) {
      toast.error('Erreur lors de l\'envoi');
    } finally {
      setSending(false);
    }
  };

  const selectedTicket = tickets.find(t => t.ticket_id === selectedTicketId);

  return (
    <div className="flex min-h-screen bg-[#F5F5F7]">
      <Sidebar />
      
      <main className="flex-1 ml-64 flex flex-col">
        <header className="bg-white/80 backdrop-blur-xl border-b border-gray-100 sticky top-0 z-10">
          <div className="px-8 py-6">
            <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">Messages</h1>
            <p className="text-[#86868B] text-sm mt-1">Communication avec les clients</p>
          </div>
        </header>

        <div className="flex-1 flex">
          {/* Ticket Selector */}
          <div className="w-80 bg-white border-r border-gray-100 p-4">
            <Select value={selectedTicketId || ''} onValueChange={setSelectedTicketId}>
              <SelectTrigger className="w-full mb-4">
                <SelectValue placeholder="Sélectionner un ticket" />
              </SelectTrigger>
              <SelectContent>
                {tickets.map(ticket => (
                  <SelectItem key={ticket.ticket_id} value={ticket.ticket_id}>
                    #{ticket.ref} - {ticket.client?.full_name || 'Sans client'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Ticket List */}
            <div className="space-y-2">
              {tickets.slice(0, 10).map(ticket => (
                <button
                  key={ticket.ticket_id}
                  onClick={() => setSelectedTicketId(ticket.ticket_id)}
                  className={`w-full p-3 rounded-xl text-left transition-colors ${
                    selectedTicketId === ticket.ticket_id 
                      ? 'bg-[#007AFF] text-white' 
                      : 'bg-gray-50 hover:bg-gray-100'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold">#{ticket.ref}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      selectedTicketId === ticket.ticket_id 
                        ? 'bg-white/20' 
                        : 'bg-[#007AFF]/10 text-[#007AFF]'
                    }`}>
                      {ticket.status}
                    </span>
                  </div>
                  <p className={`text-sm truncate ${
                    selectedTicketId === ticket.ticket_id ? 'text-white/80' : 'text-[#86868B]'
                  }`}>
                    {ticket.client?.full_name || 'Sans client'}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 flex flex-col">
            {selectedTicket ? (
              <>
                {/* Ticket Info Header */}
                <div className="p-4 bg-white border-b border-gray-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#007AFF]/10 rounded-full flex items-center justify-center">
                      <MessageSquare className="w-5 h-5 text-[#007AFF]" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-[#1D1D1F]">Ticket #{selectedTicket.ref}</h3>
                      <p className="text-sm text-[#86868B]">
                        {selectedTicket.client?.full_name} • {selectedTicket.device_model?.brand} {selectedTicket.device_model?.model_name}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Messages List */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  {messages.length === 0 ? (
                    <div className="text-center py-12 text-[#86868B]">
                      <MessageSquare className="w-12 h-12 mx-auto mb-4 text-[#AEAEB2]" />
                      <p>Aucun message pour ce ticket</p>
                    </div>
                  ) : (
                    messages.map(message => (
                      <div
                        key={message.message_id}
                        className={`flex gap-3 ${message.is_auto ? '' : 'flex-row-reverse'}`}
                      >
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                          message.is_auto ? 'bg-[#FF9500]/10' : 'bg-[#007AFF]/10'
                        }`}>
                          {message.is_auto ? (
                            <Bot className="w-4 h-4 text-[#FF9500]" />
                          ) : (
                            <User className="w-4 h-4 text-[#007AFF]" />
                          )}
                        </div>
                        <div className={`max-w-[70%] p-4 rounded-2xl ${
                          message.is_auto 
                            ? 'bg-[#FF9500]/10 rounded-tl-none' 
                            : 'bg-[#007AFF] text-white rounded-tr-none'
                        }`}>
                          <p className={message.is_auto ? 'text-[#1D1D1F]' : 'text-white'}>
                            {message.content}
                          </p>
                          <p className={`text-xs mt-2 ${
                            message.is_auto ? 'text-[#86868B]' : 'text-white/70'
                          }`}>
                            {message.author_name || 'Système'} • {format(new Date(message.sent_at), 'dd/MM HH:mm', { locale: fr })}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Message Input */}
                <form onSubmit={handleSendMessage} className="p-4 bg-white border-t border-gray-100">
                  <div className="flex gap-3">
                    <Textarea
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      placeholder="Écrire un message..."
                      className="flex-1 min-h-[60px] max-h-[120px] resize-none"
                    />
                    <Button
                      type="submit"
                      disabled={!newMessage.trim() || sending}
                      className="bg-[#007AFF] hover:bg-[#0062CC] text-white rounded-xl h-auto px-6"
                    >
                      <Send className="w-5 h-5" />
                    </Button>
                  </div>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-[#86868B]">
                <div className="text-center">
                  <MessageSquare className="w-16 h-16 mx-auto mb-4 text-[#AEAEB2]" />
                  <p>Sélectionnez un ticket pour voir les messages</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
