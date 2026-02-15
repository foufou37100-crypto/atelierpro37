import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import Sidebar from '@/components/Sidebar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Plus, Search, Edit2, Trash2, User, Mail, Phone, MapPin } from 'lucide-react';

export default function ClientsList() {
  const { api } = useAuth();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    company: '',
    address: '',
    zip_code: '',
    city: '',
    notes: ''
  });

  const fetchClients = async () => {
    try {
      const response = await api.get('/clients', { params: { search } });
      setClients(response.data);
    } catch (error) {
      toast.error('Erreur lors du chargement des clients');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClients();
  }, [search]);

  const resetForm = () => {
    setFormData({
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      company: '',
      address: '',
      zip_code: '',
      city: '',
      notes: ''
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
      first_name: client.first_name || '',
      last_name: client.last_name || '',
      email: client.email || '',
      phone: client.phone || '',
      company: client.company || '',
      address: client.address || '',
      zip_code: client.zip_code || '',
      city: client.city || '',
      notes: client.notes || ''
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingClient) {
        await api.put(`/clients/${editingClient.client_id}`, formData);
        toast.success('Client modifié');
      } else {
        await api.post('/clients', formData);
        toast.success('Client créé');
      }
      setShowModal(false);
      fetchClients();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Erreur');
    }
  };

  const handleDelete = async (clientId) => {
    if (!window.confirm('Supprimer ce client ?')) return;
    try {
      await api.delete(`/clients/${clientId}`);
      toast.success('Client supprimé');
      fetchClients();
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F5F5F7]">
      <Sidebar />
      
      <main className="flex-1 ml-64">
        <header className="bg-white/80 backdrop-blur-xl border-b border-gray-100 sticky top-0 z-10">
          <div className="px-8 py-6 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">Clients</h1>
              <p className="text-[#86868B] text-sm mt-1">{clients.length} client(s)</p>
            </div>
            <Button
              data-testid="create-client-btn"
              onClick={openCreateModal}
              className="bg-[#007AFF] hover:bg-[#0062CC] text-white rounded-full px-6 h-11 font-medium"
            >
              <Plus className="w-5 h-5 mr-2" />
              Nouveau client
            </Button>
          </div>
        </header>

        <div className="p-8">
          {/* Search */}
          <div className="mb-6 search-input-container">
            <Search className="w-5 h-5" />
            <Input
              data-testid="search-clients-input"
              placeholder="Rechercher un client..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-12 h-12 bg-white border-gray-200 rounded-xl max-w-md"
            />
          </div>

          {/* Table */}
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="w-10 h-10 border-4 border-[#007AFF] border-t-transparent rounded-full spinner"></div>
            </div>
          ) : clients.length === 0 ? (
            <div className="card-default text-center py-12">
              <User className="w-12 h-12 text-[#AEAEB2] mx-auto mb-4" />
              <p className="text-[#86868B] mb-4">Aucun client trouvé</p>
              <Button onClick={openCreateModal} className="btn-primary">
                <Plus className="w-4 h-4 mr-2" />
                Créer un client
              </Button>
            </div>
          ) : (
            <div className="card-default overflow-hidden p-0">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nom</th>
                    <th>Contact</th>
                    <th>Adresse</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {clients.map((client) => (
                    <tr key={client.client_id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-[#E5E5EA] rounded-full flex items-center justify-center">
                            <span className="font-medium text-[#1D1D1F]">
                              {client.first_name?.charAt(0)}{client.last_name?.charAt(0)}
                            </span>
                          </div>
                          <div>
                            <p className="font-medium text-[#1D1D1F]">
                              {client.first_name} {client.last_name}
                            </p>
                            {client.company && (
                              <p className="text-sm text-[#86868B]">{client.company}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="space-y-1">
                          {client.email && (
                            <div className="flex items-center gap-2 text-sm">
                              <Mail className="w-4 h-4 text-[#86868B]" />
                              {client.email}
                            </div>
                          )}
                          {client.phone && (
                            <div className="flex items-center gap-2 text-sm">
                              <Phone className="w-4 h-4 text-[#86868B]" />
                              {client.phone}
                            </div>
                          )}
                        </div>
                      </td>
                      <td>
                        {client.city && (
                          <div className="flex items-center gap-2 text-sm text-[#86868B]">
                            <MapPin className="w-4 h-4" />
                            {client.zip_code} {client.city}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditModal(client)}
                            className="text-[#007AFF]"
                          >
                            <Edit2 className="w-4 h-4" />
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
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* Create/Edit Modal */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingClient ? 'Modifier le client' : 'Nouveau client'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-2 gap-4 py-4">
              <div className="space-y-2">
                <Label>Prénom *</Label>
                <Input
                  data-testid="client-firstname-input"
                  value={formData.first_name}
                  onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                  required
                  className="input-apple"
                />
              </div>
              <div className="space-y-2">
                <Label>Nom *</Label>
                <Input
                  data-testid="client-lastname-input"
                  value={formData.last_name}
                  onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                  required
                  className="input-apple"
                />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="input-apple"
                />
              </div>
              <div className="space-y-2">
                <Label>Téléphone</Label>
                <Input
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="input-apple"
                />
              </div>
              <div className="space-y-2 col-span-2">
                <Label>Entreprise</Label>
                <Input
                  value={formData.company}
                  onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                  className="input-apple"
                />
              </div>
              <div className="space-y-2 col-span-2">
                <Label>Adresse</Label>
                <Input
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="input-apple"
                />
              </div>
              <div className="space-y-2">
                <Label>Code postal</Label>
                <Input
                  value={formData.zip_code}
                  onChange={(e) => setFormData({ ...formData, zip_code: e.target.value })}
                  className="input-apple"
                />
              </div>
              <div className="space-y-2">
                <Label>Ville</Label>
                <Input
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  className="input-apple"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowModal(false)}>
                Annuler
              </Button>
              <Button type="submit" className="bg-[#007AFF] hover:bg-[#0062CC]">
                {editingClient ? 'Modifier' : 'Créer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
