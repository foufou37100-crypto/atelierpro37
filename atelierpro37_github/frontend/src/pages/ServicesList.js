import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import Sidebar from '@/components/Sidebar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Plus, Edit2, Trash2, Wrench, Clock, Euro } from 'lucide-react';

export default function ServicesList() {
  const { api } = useAuth();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    base_price: '',
    estimated_duration: ''
  });

  const fetchServices = async () => {
    try {
      const response = await api.get('/services');
      setServices(response.data);
    } catch (error) {
      toast.error('Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServices();
  }, []);

  const resetForm = () => {
    setFormData({ name: '', base_price: '', estimated_duration: '' });
    setEditingService(null);
  };

  const openCreateModal = () => {
    resetForm();
    setShowModal(true);
  };

  const openEditModal = (service) => {
    setEditingService(service);
    setFormData({
      name: service.name || '',
      base_price: service.base_price?.toString() || '',
      estimated_duration: service.estimated_duration?.toString() || ''
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const data = {
      name: formData.name,
      base_price: parseFloat(formData.base_price) || 0,
      estimated_duration: parseInt(formData.estimated_duration) || 0
    };

    try {
      if (editingService) {
        await api.put(`/services/${editingService.service_id}`, data);
        toast.success('Service modifié');
      } else {
        await api.post('/services', data);
        toast.success('Service créé');
      }
      setShowModal(false);
      fetchServices();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Erreur');
    }
  };

  const handleDelete = async (serviceId) => {
    if (!window.confirm('Supprimer ce service ?')) return;
    try {
      await api.delete(`/services/${serviceId}`);
      toast.success('Service supprimé');
      fetchServices();
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  const formatDuration = (minutes) => {
    if (!minutes) return '-';
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}min` : `${hours}h`;
  };

  return (
    <div className="flex min-h-screen bg-[#F5F5F7]">
      <Sidebar />
      
      <main className="flex-1 ml-64">
        <header className="bg-white/80 backdrop-blur-xl border-b border-gray-100 sticky top-0 z-10">
          <div className="px-8 py-6 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">Services</h1>
              <p className="text-[#86868B] text-sm mt-1">{services.length} service(s)</p>
            </div>
            <Button
              data-testid="create-service-btn"
              onClick={openCreateModal}
              className="bg-[#007AFF] hover:bg-[#0062CC] text-white rounded-full px-6 h-11 font-medium"
            >
              <Plus className="w-5 h-5 mr-2" />
              Nouveau service
            </Button>
          </div>
        </header>

        <div className="p-8">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="w-10 h-10 border-4 border-[#007AFF] border-t-transparent rounded-full spinner"></div>
            </div>
          ) : services.length === 0 ? (
            <div className="card-default text-center py-12">
              <Wrench className="w-12 h-12 text-[#AEAEB2] mx-auto mb-4" />
              <p className="text-[#86868B] mb-4">Aucun service trouvé</p>
              <Button onClick={openCreateModal} className="btn-primary">
                <Plus className="w-4 h-4 mr-2" />
                Créer un service
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {services.map((service) => (
                <div key={service.service_id} className="card-interactive">
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-10 h-10 bg-[#007AFF]/10 rounded-xl flex items-center justify-center">
                      <Wrench className="w-5 h-5 text-[#007AFF]" />
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditModal(service)}
                        className="text-[#007AFF] h-8 w-8 p-0"
                      >
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(service.service_id)}
                        className="text-[#FF3B30] h-8 w-8 p-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  <h3 className="font-semibold text-[#1D1D1F] mb-3">{service.name}</h3>
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2 text-[#86868B]">
                      <Clock className="w-4 h-4" />
                      {formatDuration(service.estimated_duration)}
                    </div>
                    <div className="flex items-center gap-1 font-semibold text-[#007AFF]">
                      <Euro className="w-4 h-4" />
                      {service.base_price?.toFixed(2)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingService ? 'Modifier le service' : 'Nouveau service'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Nom du service *</Label>
                <Input
                  data-testid="service-name-input"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ex: Remplacement écran iPhone"
                  required
                  className="input-apple"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Prix (€) *</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.base_price}
                    onChange={(e) => setFormData({ ...formData, base_price: e.target.value })}
                    placeholder="0.00"
                    required
                    className="input-apple"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Durée (min) *</Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.estimated_duration}
                    onChange={(e) => setFormData({ ...formData, estimated_duration: e.target.value })}
                    placeholder="60"
                    required
                    className="input-apple"
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowModal(false)}>
                Annuler
              </Button>
              <Button type="submit" className="bg-[#007AFF] hover:bg-[#0062CC]">
                {editingService ? 'Modifier' : 'Créer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
