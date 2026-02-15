import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import Sidebar from '@/components/Sidebar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { Plus, Users, Upload, Download, UserPlus, Shield, UserX, Building, FileSpreadsheet } from 'lucide-react';

export default function Settings() {
  const { api, user } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showUserModal, setShowUserModal] = useState(false);
  const [userForm, setUserForm] = useState({
    full_name: '',
    email: '',
    password: '',
    role: 'agent'
  });

  // Company settings
  const [companySettings, setCompanySettings] = useState({
    company_name: 'Atelierpro37',
    address: '',
    phone: '',
    email: '',
    siret: '',
    tva_number: ''
  });

  const isSuperAgent = user?.role === 'superagent';

  const fetchUsers = async () => {
    try {
      const response = await api.get('/users');
      setUsers(response.data);
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users', userForm);
      toast.success('Utilisateur créé');
      setShowUserModal(false);
      setUserForm({ full_name: '', email: '', password: '', role: 'agent' });
      fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Erreur lors de la création');
    }
  };

  const handleToggleActive = async (userId, isActive) => {
    try {
      await api.put(`/users/${userId}?is_active=${!isActive}`);
      toast.success(isActive ? 'Utilisateur désactivé' : 'Utilisateur activé');
      fetchUsers();
    } catch (error) {
      toast.error('Erreur');
    }
  };

  const handleChangeRole = async (userId, newRole) => {
    try {
      await api.put(`/users/${userId}?role=${newRole}`);
      toast.success('Rôle modifié');
      fetchUsers();
    } catch (error) {
      toast.error('Erreur');
    }
  };

  const handleImportClients = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await api.post('/import/clients', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      toast.success(response.data.message);
    } catch (error) {
      toast.error('Erreur lors de l\'import');
    }
  };

  const handleExportTickets = async () => {
    try {
      const response = await api.get('/export/tickets');
      const blob = new Blob([JSON.stringify(response.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'tickets_export.json';
      a.click();
      toast.success('Export réussi');
    } catch (error) {
      toast.error('Erreur lors de l\'export');
    }
  };

  const handleExportClients = async () => {
    try {
      const response = await api.get('/export/clients');
      const blob = new Blob([JSON.stringify(response.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'clients_export.json';
      a.click();
      toast.success('Export réussi');
    } catch (error) {
      toast.error('Erreur lors de l\'export');
    }
  };

  // Export to CSV
  const handleExportTicketsCSV = async () => {
    try {
      const response = await api.get('/tickets');
      const tickets = response.data;
      
      // Create CSV content
      const headers = ['Référence', 'Client', 'Appareil', 'Statut', 'Paiement', 'Total TTC', 'Date création'];
      const rows = tickets.map(t => [
        t.ref || '',
        t.client?.full_name || '',
        t.device_model ? `${t.device_model.brand} ${t.device_model.model_name}` : '',
        t.status || '',
        t.payment_status || '',
        t.total_ttc?.toFixed(2) || '0',
        t.created_at ? new Date(t.created_at).toLocaleDateString('fr-FR') : ''
      ]);
      
      const csvContent = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(';')).join('\n');
      const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tickets_export_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      toast.success('Export CSV réussi');
    } catch (error) {
      toast.error('Erreur lors de l\'export');
    }
  };

  const handleExportClientsCSV = async () => {
    try {
      const response = await api.get('/clients');
      const clients = response.data;
      
      const headers = ['Nom', 'Téléphone', 'Email', 'Adresse', 'Code postal', 'Ville'];
      const rows = clients.map(c => [
        c.full_name || '',
        c.phone || '',
        c.email || '',
        c.address || '',
        c.postal_code || '',
        c.city || ''
      ]);
      
      const csvContent = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(';')).join('\n');
      const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `clients_export_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      toast.success('Export CSV réussi');
    } catch (error) {
      toast.error('Erreur lors de l\'export');
    }
  };

  const handleExportStockCSV = async () => {
    try {
      const response = await api.get('/parts');
      const parts = response.data;
      
      const headers = ['Nom', 'Fournisseur', 'Coût HT', 'Stock', 'En commande'];
      const rows = parts.map(p => [
        p.name || '',
        p.supplier || '',
        p.cost_ht?.toFixed(2) || '0',
        p.stock_qty || '0',
        p.is_on_order ? 'Oui' : 'Non'
      ]);
      
      const csvContent = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(';')).join('\n');
      const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `stock_export_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      toast.success('Export CSV réussi');
    } catch (error) {
      toast.error('Erreur lors de l\'export');
    }
  };

  const handleSaveCompanySettings = () => {
    localStorage.setItem('companySettings', JSON.stringify(companySettings));
    toast.success('Paramètres entreprise sauvegardés');
  };

  // Load company settings on mount
  useEffect(() => {
    const saved = localStorage.getItem('companySettings');
    if (saved) {
      setCompanySettings(JSON.parse(saved));
    }
  }, []);

  return (
    <div className="flex min-h-screen bg-[#F5F5F7]">
      <Sidebar />
      
      <main className="flex-1 ml-64">
        <header className="bg-white/80 backdrop-blur-xl border-b border-gray-100 sticky top-0 z-10">
          <div className="px-8 py-6">
            <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">Paramètres</h1>
            <p className="text-[#86868B] text-sm mt-1">Gestion des utilisateurs et données</p>
          </div>
        </header>

        <div className="p-8">
          <Tabs defaultValue="users" className="space-y-6">
            <TabsList className="bg-white rounded-xl p-1">
              <TabsTrigger value="users" className="rounded-lg">
                <Users className="w-4 h-4 mr-2" />
                Agents
              </TabsTrigger>
              <TabsTrigger value="company" className="rounded-lg">
                <Building className="w-4 h-4 mr-2" />
                Entreprise
              </TabsTrigger>
              <TabsTrigger value="import-export" className="rounded-lg">
                <FileSpreadsheet className="w-4 h-4 mr-2" />
                Import / Export
              </TabsTrigger>
            </TabsList>

            {/* Users Tab */}
            <TabsContent value="users">
              <div className="card-default">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-lg font-semibold text-[#1D1D1F]">Gestion des agents</h2>
                  {isSuperAgent && (
                    <Button
                      onClick={() => setShowUserModal(true)}
                      className="bg-[#007AFF] hover:bg-[#0062CC] text-white rounded-full"
                    >
                      <UserPlus className="w-4 h-4 mr-2" />
                      Inviter un agent
                    </Button>
                  )}
                </div>

                {loading ? (
                  <div className="flex justify-center py-12">
                    <div className="w-8 h-8 border-4 border-[#007AFF] border-t-transparent rounded-full spinner"></div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {users.map(u => (
                      <div key={u.user_id} className={`flex items-center justify-between p-4 rounded-xl ${
                        u.is_active ? 'bg-gray-50' : 'bg-red-50'
                      }`}>
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-[#007AFF]/10 rounded-full flex items-center justify-center">
                            <span className="font-semibold text-[#007AFF]">
                              {u.full_name?.substring(0, 2).toUpperCase() || 'U'}
                            </span>
                          </div>
                          <div>
                            <p className="font-medium text-[#1D1D1F]">{u.full_name}</p>
                            <p className="text-sm text-[#86868B]">{u.email}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                            u.role === 'superagent' 
                              ? 'bg-purple-100 text-purple-700' 
                              : 'bg-blue-100 text-blue-700'
                          }`}>
                            {u.role === 'superagent' ? 'SuperAgent' : 'Agent'}
                          </span>
                          {isSuperAgent && u.user_id !== user.user_id && (
                            <>
                              <Select
                                value={u.role}
                                onValueChange={(v) => handleChangeRole(u.user_id, v)}
                              >
                                <SelectTrigger className="w-32">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="agent">Agent</SelectItem>
                                  <SelectItem value="superagent">SuperAgent</SelectItem>
                                </SelectContent>
                              </Select>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleToggleActive(u.user_id, u.is_active)}
                                className={u.is_active ? 'text-red-500' : 'text-green-500'}
                              >
                                {u.is_active ? <UserX className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>

            {/* Company Tab */}
            <TabsContent value="company">
              <div className="card-default">
                <h2 className="text-lg font-semibold text-[#1D1D1F] mb-6">Informations de l'entreprise</h2>
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label>Nom de l'entreprise</Label>
                    <Input
                      value={companySettings.company_name}
                      onChange={(e) => setCompanySettings({ ...companySettings, company_name: e.target.value })}
                      className="input-apple"
                      placeholder="Atelierpro37"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Téléphone</Label>
                    <Input
                      value={companySettings.phone}
                      onChange={(e) => setCompanySettings({ ...companySettings, phone: e.target.value })}
                      className="input-apple"
                      placeholder="01 23 45 67 89"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input
                      type="email"
                      value={companySettings.email}
                      onChange={(e) => setCompanySettings({ ...companySettings, email: e.target.value })}
                      className="input-apple"
                      placeholder="contact@atelierpro37.fr"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>SIRET</Label>
                    <Input
                      value={companySettings.siret}
                      onChange={(e) => setCompanySettings({ ...companySettings, siret: e.target.value })}
                      className="input-apple"
                      placeholder="123 456 789 00012"
                    />
                  </div>
                  <div className="col-span-2 space-y-2">
                    <Label>Adresse</Label>
                    <Textarea
                      value={companySettings.address}
                      onChange={(e) => setCompanySettings({ ...companySettings, address: e.target.value })}
                      className="input-apple min-h-20"
                      placeholder="12 rue de la Réparation, 37000 Tours"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>N° TVA intracommunautaire</Label>
                    <Input
                      value={companySettings.tva_number}
                      onChange={(e) => setCompanySettings({ ...companySettings, tva_number: e.target.value })}
                      className="input-apple"
                      placeholder="FR 12 345678901"
                    />
                  </div>
                </div>
                <div className="mt-6 pt-6 border-t border-gray-100">
                  <Button 
                    onClick={handleSaveCompanySettings}
                    className="bg-[#007AFF] hover:bg-[#0062CC] text-white"
                  >
                    Sauvegarder les paramètres
                  </Button>
                  <p className="text-xs text-[#86868B] mt-2">Ces informations apparaîtront sur vos factures et tickets imprimés</p>
                </div>
              </div>
            </TabsContent>

            {/* Import/Export Tab */}
            <TabsContent value="import-export">
              <div className="grid grid-cols-2 gap-6">
                {/* Import */}
                <div className="card-default">
                  <h2 className="text-lg font-semibold text-[#1D1D1F] mb-4">Importer des données</h2>
                  <div className="space-y-4">
                    <div>
                      <Label className="mb-2 block">Importer des clients (CSV)</Label>
                      <label className="flex items-center justify-center p-8 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:border-[#007AFF] transition-colors">
                        <input
                          type="file"
                          accept=".csv"
                          className="hidden"
                          onChange={handleImportClients}
                          disabled={!isSuperAgent}
                        />
                        <div className="text-center">
                          <Upload className="w-8 h-8 text-[#86868B] mx-auto mb-2" />
                          <p className="text-[#86868B]">Cliquez pour sélectionner un fichier CSV</p>
                          <p className="text-xs text-[#AEAEB2] mt-1">Colonnes: full_name, phone, email</p>
                        </div>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Export */}
                <div className="card-default">
                  <h2 className="text-lg font-semibold text-[#1D1D1F] mb-4">Exporter des données (CSV)</h2>
                  <div className="space-y-3">
                    <Button
                      onClick={handleExportTicketsCSV}
                      disabled={!isSuperAgent}
                      className="w-full justify-start bg-gray-50 text-[#1D1D1F] hover:bg-gray-100 rounded-xl h-14"
                    >
                      <FileSpreadsheet className="w-5 h-5 mr-3 text-[#007AFF]" />
                      <div className="text-left">
                        <p className="font-medium">Exporter les tickets</p>
                        <p className="text-xs text-[#86868B]">Format CSV (Excel compatible)</p>
                      </div>
                    </Button>
                    <Button
                      onClick={handleExportClientsCSV}
                      disabled={!isSuperAgent}
                      className="w-full justify-start bg-gray-50 text-[#1D1D1F] hover:bg-gray-100 rounded-xl h-14"
                    >
                      <FileSpreadsheet className="w-5 h-5 mr-3 text-[#34C759]" />
                      <div className="text-left">
                        <p className="font-medium">Exporter les clients</p>
                        <p className="text-xs text-[#86868B]">Format CSV (Excel compatible)</p>
                      </div>
                    </Button>
                    <Button
                      onClick={handleExportStockCSV}
                      disabled={!isSuperAgent}
                      className="w-full justify-start bg-gray-50 text-[#1D1D1F] hover:bg-gray-100 rounded-xl h-14"
                    >
                      <FileSpreadsheet className="w-5 h-5 mr-3 text-[#FF9500]" />
                      <div className="text-left">
                        <p className="font-medium">Exporter le stock</p>
                        <p className="text-xs text-[#86868B]">Format CSV (Excel compatible)</p>
                      </div>
                    </Button>
                  </div>
                  {!isSuperAgent && (
                    <p className="text-sm text-[#FF3B30] mt-4">
                      Seuls les SuperAgents peuvent exporter des données
                    </p>
                  )}
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </main>

      {/* Create User Modal */}
      <Dialog open={showUserModal} onOpenChange={setShowUserModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Inviter un agent</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateUser}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Nom complet *</Label>
                <Input
                  value={userForm.full_name}
                  onChange={(e) => setUserForm({ ...userForm, full_name: e.target.value })}
                  required
                  className="input-apple"
                />
              </div>
              <div className="space-y-2">
                <Label>Email *</Label>
                <Input
                  type="email"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  required
                  className="input-apple"
                />
              </div>
              <div className="space-y-2">
                <Label>Mot de passe *</Label>
                <Input
                  type="password"
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  required
                  className="input-apple"
                />
              </div>
              <div className="space-y-2">
                <Label>Rôle</Label>
                <Select value={userForm.role} onValueChange={(v) => setUserForm({ ...userForm, role: v })}>
                  <SelectTrigger className="input-apple">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="agent">Agent</SelectItem>
                    <SelectItem value="superagent">SuperAgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowUserModal(false)}>
                Annuler
              </Button>
              <Button type="submit" className="bg-[#007AFF] hover:bg-[#0062CC]">
                Créer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
