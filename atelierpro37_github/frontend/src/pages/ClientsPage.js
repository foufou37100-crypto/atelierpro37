import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import Sidebar from '@/components/Sidebar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  Plus, Search, User, Phone, Mail, MapPin, Pencil, Trash2, 
  History, Euro, Calendar, ChevronRight, FileText
} from 'lucide-react';

export default function Clients() {
  const navigate = useNavigate();
  const { api } = useAuth();
  const [clients, setClients] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
  const [editingClient, setEditingClient] = useState(null);

  const [formData, setFormData] = useState({
    full_name: '',
    phone: '',
    email: '',
    address: '',
    postal_code: '',
    city: '',
    country: 'France'
  });

  const fetchData = async () => {
    try {
      const [clientsRes, ticketsRes] = await Promise.all([
        api.get('/clients'),
        api.get('/tickets')
      ]);
      setClients(clientsRes.data);
      setTickets(ticketsRes.data);
    } catch (error) {
      toast.error('Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const resetForm = () => {
    setFormData({
      full_name: '',
      phone: '',
      email: '',
      address: '',
      postal_code: '',
      city: '',
      country: 'France'
    });
    setEditingClient(null);
  };

  const openCreateModal = () => {
    resetForm();
    setShowModal(true);
  };

  const openEditModal = (client) => {
    setEditingClient(client);
    setFormData({
      full_name: client.full_name || '',
      phone: client.phone || '',
      email: client.email || '',
      address: client.address || '',
      postal_code: client.postal_code || '',
      city: client.city || '',
      country: client.country || 'France'
    });
    setShowModal(true);
  };

  const openHistoryModal = (client) => {
    setSelectedClient(client);
    setShowHistoryModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.full_name) {
      toast.error('Le nom est obligatoire');
      return;
    }

    try {
      if (editingClient) {
        await api.put(`/clients/${editingClient.client_id}`, formData);
        toast.success('Client mis à jour');
      } else {
        await api.post('/clients', formData);
        toast.success('Client créé');
      }
      setShowModal(false);
      resetForm();
      fetchData();
    } catch (error) {
      toast.error('Erreur lors de l\'enregistrement');
    }
  };

  const handleDelete = async (clientId) => {
    if (!confirm('Supprimer ce client ?')) return;
    
    try {
      await api.delete(`/clients/${clientId}`);
      toast.success('Client supprimé');
      fetchData();
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  const getClientTickets = (clientId) => {
    return tickets.filter(t => t.client_id === clientId);
  };

  const getClientStats = (clientId) => {
    const clientTickets = getClientTickets(clientId);
    const totalSpent = clientTickets
      .filter(t => t.payment_status === 'paid')
      .reduce((sum, t) => sum + (t.total_ttc || 0), 0);
    return {
      totalTickets: clientTickets.length,
      totalSpent
    };
  };

  const filteredClients = clients.filter(c => 
    c.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    c.phone?.includes(search) ||
    c.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex min-h-screen bg-[#F5F5F7]">
      <Sidebar />

      <main className="flex-1 ml-64">
        {/* Header */}
        <header className="bg-white/80 backdrop-blur-xl border-b border-gray-100 sticky top-0 z-10">
          <div className="px-8 py-6 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">Clients</h1>
              <p className="text-[#86868B] text-sm mt-1">{clients.length} client(s) enregistré(s)</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#86868B]" />
                <Input
                  placeholder="Rechercher un client..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 w-64 bg-gray-100/50 border-0 rounded-xl"
                />
              </div>
              <Button
                onClick={openCreateModal}
                className="bg-[#007AFF] hover:bg-[#0062CC] text-white rounded-full px-6 h-11"
              >
                <Plus className="w-5 h-5 mr-2" />
                Nouveau client
              </Button>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="p-8">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="w-10 h-10 border-4 border-[#007AFF] border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : filteredClients.length === 0 ? (
            <div className="text-center py-16">
              <User className="w-16 h-16 text-[#86868B] mx-auto mb-4" />
              <h3 className="text-lg font-medium text-[#1D1D1F] mb-2">
                {search ? 'Aucun résultat' : 'Aucun client'}
              </h3>
              <p className="text-[#86868B] mb-6">
                {search ? `Aucun client trouvé pour "${search}"` : 'Commencez par ajouter votre premier client'}
              </p>
              {!search && (
                <Button onClick={openCreateModal} className="bg-[#007AFF] hover:bg-[#0062CC] text-white">
                  <Plus className="w-4 h-4 mr-2" />
                  Nouveau client
                </Button>
              )}
            </div>
          ) : (
            <div className="grid gap-4">
              {filteredClients.map(client => {
                const stats = getClientStats(client.client_id);
                return (
                  <div key={client.client_id} className="card-default p-5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-14 h-14 bg-[#007AFF]/10 rounded-xl flex items-center justify-center">
                          <span className="text-lg font-bold text-[#007AFF]">
                            {client.full_name?.substring(0, 2).toUpperCase() || 'CL'}
                          </span>
                        </div>
                        <div>
                          <h3 className="font-semibold text-[#1D1D1F] text-lg">{client.full_name}</h3>
                          <div className="flex items-center gap-4 mt-1 text-sm text-[#86868B]">
                            {client.phone && (
                              <span className="flex items-center gap-1">
                                <Phone className="w-3 h-3" />
                                {client.phone}
                              </span>
                            )}
                            {client.email && (
                              <span className="flex items-center gap-1">
                                <Mail className="w-3 h-3" />
                                {client.email}
                              </span>
                            )}
                            {client.city && (
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                {client.city}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-6">
                        {/* Stats */}
                        <div className="flex items-center gap-6 pr-6 border-r border-gray-200">
                          <div className="text-center">
                            <p className="text-2xl font-bold text-[#1D1D1F]">{stats.totalTickets}</p>
                            <p className="text-xs text-[#86868B]">Réparations</p>
                          </div>
                          <div className="text-center">
                            <p className="text-2xl font-bold text-[#34C759]">{stats.totalSpent.toFixed(0)}€</p>
                            <p className="text-xs text-[#86868B]">Total dépensé</p>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openHistoryModal(client)}
                            className="text-[#007AFF]"
                            title="Historique"
                          >
                            <History className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditModal(client)}
                            className="text-[#FF9500]"
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(client.client_id)}
                            className="text-[#FF3B30]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Create/Edit Modal */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingClient ? 'Modifier le client' : 'Nouveau client'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4 max-h-[70vh] overflow-y-auto">
              <div className="space-y-2">
                <Label>Nom complet *</Label>
                <Input
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  required
                  placeholder="Ex: Jean Dupont"
                  className="input-apple"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Téléphone</Label>
                  <Input
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="06 12 34 56 78"
                    className="input-apple"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="client@email.com"
                    className="input-apple"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Adresse</Label>
                <Input
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="12 rue de la Paix"
                  className="input-apple"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Code postal</Label>
                  <Input
                    value={formData.postal_code}
                    onChange={(e) => setFormData({ ...formData, postal_code: e.target.value })}
                    placeholder="75001"
                    className="input-apple"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Ville</Label>
                  <Input
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="Paris"
                    className="input-apple"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Pays</Label>
                <Input
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  placeholder="France"
                  className="input-apple"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowModal(false)}>
                Annuler
              </Button>
              <Button type="submit" className="bg-[#007AFF] hover:bg-[#0062CC]">
                {editingClient ? 'Mettre à jour' : 'Créer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* History Modal */}
      <Dialog open={showHistoryModal} onOpenChange={setShowHistoryModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Historique - {selectedClient?.full_name}</DialogTitle>
          </DialogHeader>
          <div className="py-4 max-h-[60vh] overflow-y-auto">
            {selectedClient && getClientTickets(selectedClient.client_id).length === 0 ? (
              <div className="text-center py-8 text-[#86868B]">
                <FileText className="w-12 h-12 mx-auto mb-3 text-[#AEAEB2]" />
                <p>Aucune réparation pour ce client</p>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedClient && getClientTickets(selectedClient.client_id).map(ticket => (
                  <div
                    key={ticket.ticket_id}
                    className="p-4 bg-gray-50 rounded-xl hover:bg-gray-100 cursor-pointer transition-colors"
                    onClick={() => {
                      navigate(`/tickets/${ticket.ticket_id}`);
                      setShowHistoryModal(false);
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-3">
                          <span className="font-semibold text-[#007AFF]">#{ticket.ref}</span>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            ticket.status === 'completed' ? 'bg-green-100 text-green-700' :
                            ticket.status === 'in_progress' ? 'bg-blue-100 text-blue-700' :
                            'bg-gray-100 text-gray-700'
                          }`}>
                            {ticket.status}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            ticket.payment_status === 'paid' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'
                          }`}>
                            {ticket.payment_status === 'paid' ? 'Payé' : 'En attente'}
                          </span>
                        </div>
                        <p className="text-sm text-[#86868B] mt-1">
                          {ticket.device_model ? `${ticket.device_model.brand} ${ticket.device_model.model_name}` : 'Appareil non spécifié'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-[#1D1D1F]">{ticket.total_ttc?.toFixed(2)}€</p>
                        <p className="text-xs text-[#86868B]">
                          {ticket.created_at && format(new Date(ticket.created_at), 'dd MMM yyyy', { locale: fr })}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              onClick={() => {
                navigate('/tickets/new');
                setShowHistoryModal(false);
              }}
              className="bg-[#007AFF] hover:bg-[#0062CC]"
            >
              <Plus className="w-4 h-4 mr-2" />
              Nouvelle réparation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
