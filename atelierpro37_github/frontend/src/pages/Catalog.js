import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import Sidebar from '@/components/Sidebar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { Plus, Edit2, Trash2, Smartphone, Wrench, Package, Search, Euro, Clock, AlertCircle, Box } from 'lucide-react';

export default function Catalog() {
  const { tab } = useParams();
  const navigate = useNavigate();
  const { api } = useAuth();
  const [activeTab, setActiveTab] = useState(tab || 'models');
  
  // Data
  const [models, setModels] = useState([]);
  const [services, setServices] = useState([]);
  const [parts, setParts] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modals
  const [showModelModal, setShowModelModal] = useState(false);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [showPartModal, setShowPartModal] = useState(false);
  const [showProductModal, setShowProductModal] = useState(false);
  
  const [editingItem, setEditingItem] = useState(null);

  // Forms
  const [modelForm, setModelForm] = useState({ brand: '', model_name: '', category: 'smartphone' });
  const [serviceForm, setServiceForm] = useState({ name: '', price_ttc: '', duration_minutes: '', compatible_models: [] });
  const [partForm, setPartForm] = useState({ name: '', supplier: '', cost_ht: '', stock_qty: '0', is_on_order: false, compatible_models: [] });
  const [productForm, setProductForm] = useState({ name: '', price_ttc: '' });

  const fetchData = async () => {
    try {
      const [modelsRes, servicesRes, partsRes, productsRes] = await Promise.all([
        api.get('/device-models'),
        api.get('/services'),
        api.get('/parts'),
        api.get('/products')
      ]);
      setModels(modelsRes.data);
      setServices(servicesRes.data);
      setParts(partsRes.data);
      setProducts(productsRes.data);
    } catch (error) {
      toast.error('Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (tab) setActiveTab(tab);
  }, [tab]);

  // ===== MODELS =====
  const handleSaveModel = async (e) => {
    e.preventDefault();
    try {
      if (editingItem) {
        await api.put(`/device-models/${editingItem.model_id}`, modelForm);
        toast.success('Modèle modifié');
      } else {
        await api.post('/device-models', modelForm);
        toast.success('Modèle créé');
      }
      setShowModelModal(false);
      setEditingItem(null);
      setModelForm({ brand: '', model_name: '', category: 'smartphone' });
      fetchData();
    } catch (error) {
      toast.error('Erreur');
    }
  };

  const handleDeleteModel = async (modelId) => {
    if (!window.confirm('Supprimer ce modèle ?')) return;
    try {
      await api.delete(`/device-models/${modelId}`);
      toast.success('Modèle supprimé');
      fetchData();
    } catch (error) {
      toast.error('Erreur');
    }
  };

  // ===== SERVICES =====
  const handleSaveService = async (e) => {
    e.preventDefault();
    const data = {
      name: serviceForm.name,
      price_ttc: parseFloat(serviceForm.price_ttc) || 0,
      duration_minutes: parseInt(serviceForm.duration_minutes) || 0,
      compatible_models: serviceForm.compatible_models
    };
    try {
      if (editingItem) {
        await api.put(`/services/${editingItem.service_id}`, data);
        toast.success('Service modifié');
      } else {
        await api.post('/services', data);
        toast.success('Service créé');
      }
      setShowServiceModal(false);
      setEditingItem(null);
      setServiceForm({ name: '', price_ttc: '', duration_minutes: '', compatible_models: [] });
      fetchData();
    } catch (error) {
      toast.error('Erreur');
    }
  };

  const handleDeleteService = async (serviceId) => {
    if (!window.confirm('Supprimer ce service ?')) return;
    try {
      await api.delete(`/services/${serviceId}`);
      toast.success('Service supprimé');
      fetchData();
    } catch (error) {
      toast.error('Erreur');
    }
  };

  // ===== PARTS =====
  const handleSavePart = async (e) => {
    e.preventDefault();
    const data = {
      name: partForm.name,
      supplier: partForm.supplier,
      cost_ht: parseFloat(partForm.cost_ht) || 0,
      stock_qty: parseInt(partForm.stock_qty) || 0,
      is_on_order: partForm.is_on_order,
      compatible_models: partForm.compatible_models
    };
    try {
      if (editingItem) {
        await api.put(`/parts/${editingItem.part_id}`, data);
        toast.success('Pièce modifiée');
      } else {
        await api.post('/parts', data);
        toast.success('Pièce créée');
      }
      setShowPartModal(false);
      setEditingItem(null);
      setPartForm({ name: '', supplier: '', cost_ht: '', stock_qty: '0', is_on_order: false, compatible_models: [] });
      fetchData();
    } catch (error) {
      toast.error('Erreur');
    }
  };

  const handleDeletePart = async (partId) => {
    if (!window.confirm('Supprimer cette pièce ?')) return;
    try {
      await api.delete(`/parts/${partId}`);
      toast.success('Pièce supprimée');
      fetchData();
    } catch (error) {
      toast.error('Erreur');
    }
  };

  // ===== PRODUCTS =====
  const handleSaveProduct = async (e) => {
    e.preventDefault();
    const data = {
      name: productForm.name,
      price_ttc: parseFloat(productForm.price_ttc) || 0
    };
    try {
      if (editingItem) {
        await api.put(`/products/${editingItem.product_id}`, data);
        toast.success('Produit modifié');
      } else {
        await api.post('/products', data);
        toast.success('Produit créé');
      }
      setShowProductModal(false);
      setEditingItem(null);
      setProductForm({ name: '', price_ttc: '' });
      fetchData();
    } catch (error) {
      toast.error('Erreur');
    }
  };

  const handleDeleteProduct = async (productId) => {
    if (!window.confirm('Supprimer ce produit ?')) return;
    try {
      await api.delete(`/products/${productId}`);
      toast.success('Produit supprimé');
      fetchData();
    } catch (error) {
      toast.error('Erreur');
    }
  };

  const filteredModels = models.filter(m => 
    `${m.brand} ${m.model_name}`.toLowerCase().includes(search.toLowerCase())
  );

  const filteredServices = services.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase())
  );

  const filteredParts = parts.filter(p => 
    `${p.name} ${p.supplier || ''}`.toLowerCase().includes(search.toLowerCase())
  );

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex min-h-screen bg-[#F5F5F7]">
      <Sidebar />
      
      <main className="flex-1 ml-64">
        <header className="bg-white/80 backdrop-blur-xl border-b border-gray-100 sticky top-0 z-10">
          <div className="px-8 py-6">
            <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">Catalogue</h1>
            <p className="text-[#86868B] text-sm mt-1">Gérez vos modèles, services, pièces et produits</p>
          </div>
        </header>

        <div className="p-8">
          <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); navigate(`/catalog/${v}`); }} className="space-y-6">
            <div className="flex items-center justify-between">
              <TabsList className="bg-white rounded-xl p-1">
                <TabsTrigger value="models" className="rounded-lg">
                  <Smartphone className="w-4 h-4 mr-2" />
                  Modèles
                </TabsTrigger>
                <TabsTrigger value="services" className="rounded-lg">
                  <Wrench className="w-4 h-4 mr-2" />
                  Services
                </TabsTrigger>
                <TabsTrigger value="parts" className="rounded-lg">
                  <Box className="w-4 h-4 mr-2" />
                  Pièces
                </TabsTrigger>
                <TabsTrigger value="products" className="rounded-lg">
                  <Package className="w-4 h-4 mr-2" />
                  Produits
                </TabsTrigger>
              </TabsList>

              <div className="search-input-container w-64">
                <Search className="w-5 h-5" />
                <Input
                  placeholder="Rechercher..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-12 h-10 bg-white border-gray-200 rounded-xl"
                />
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center h-64">
                <div className="w-10 h-10 border-4 border-[#007AFF] border-t-transparent rounded-full spinner"></div>
              </div>
            ) : (
              <>
                {/* MODELS TAB */}
                <TabsContent value="models">
                  <div className="flex justify-end mb-4">
                    <Button onClick={() => { setEditingItem(null); setModelForm({ brand: '', model_name: '', category: 'smartphone' }); setShowModelModal(true); }} className="bg-[#007AFF] hover:bg-[#0062CC] text-white rounded-full">
                      <Plus className="w-4 h-4 mr-2" />
                      Nouveau modèle
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredModels.map(model => (
                      <div key={model.model_id} className="card-interactive">
                        <div className="flex items-start justify-between mb-3">
                          <div className="w-10 h-10 bg-[#007AFF]/10 rounded-xl flex items-center justify-center">
                            <Smartphone className="w-5 h-5 text-[#007AFF]" />
                          </div>
                          <div className="flex gap-1">
                            <Button variant="ghost" size="sm" onClick={() => { setEditingItem(model); setModelForm({ brand: model.brand, model_name: model.model_name, category: model.category }); setShowModelModal(true); }} className="text-[#007AFF] h-8 w-8 p-0">
                              <Edit2 className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => handleDeleteModel(model.model_id)} className="text-[#FF3B30] h-8 w-8 p-0">
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                        <h3 className="font-semibold text-[#1D1D1F]">{model.brand}</h3>
                        <p className="text-sm text-[#86868B]">{model.model_name}</p>
                        <span className="inline-block mt-2 text-xs bg-gray-100 text-[#86868B] px-2 py-1 rounded-full capitalize">{model.category}</span>
                      </div>
                    ))}
                  </div>
                </TabsContent>

                {/* SERVICES TAB */}
                <TabsContent value="services">
                  <div className="flex justify-end mb-4">
                    <Button onClick={() => { setEditingItem(null); setServiceForm({ name: '', price_ttc: '', duration_minutes: '', compatible_models: [] }); setShowServiceModal(true); }} className="bg-[#007AFF] hover:bg-[#0062CC] text-white rounded-full">
                      <Plus className="w-4 h-4 mr-2" />
                      Nouveau service
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredServices.map(service => (
                      <div key={service.service_id} className="card-interactive">
                        <div className="flex items-start justify-between mb-3">
                          <div className="w-10 h-10 bg-[#FF9500]/10 rounded-xl flex items-center justify-center">
                            <Wrench className="w-5 h-5 text-[#FF9500]" />
                          </div>
                          <div className="flex gap-1">
                            <Button variant="ghost" size="sm" onClick={() => { setEditingItem(service); setServiceForm({ name: service.name, price_ttc: service.price_ttc?.toString() || '', duration_minutes: service.duration_minutes?.toString() || '', compatible_models: service.compatible_models || [] }); setShowServiceModal(true); }} className="text-[#007AFF] h-8 w-8 p-0">
                              <Edit2 className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => handleDeleteService(service.service_id)} className="text-[#FF3B30] h-8 w-8 p-0">
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                        <h3 className="font-semibold text-[#1D1D1F] mb-2">{service.name}</h3>
                        <div className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-1 text-[#86868B]">
                            <Clock className="w-4 h-4" />
                            {service.duration_minutes} min
                          </div>
                          <div className="flex items-center gap-1 font-semibold text-[#007AFF]">
                            <Euro className="w-4 h-4" />
                            {service.price_ttc?.toFixed(2)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </TabsContent>

                {/* PARTS TAB */}
                <TabsContent value="parts">
                  <div className="flex justify-end mb-4">
                    <Button onClick={() => { setEditingItem(null); setPartForm({ name: '', supplier: '', cost_ht: '', stock_qty: '0', is_on_order: false, compatible_models: [] }); setShowPartModal(true); }} className="bg-[#007AFF] hover:bg-[#0062CC] text-white rounded-full">
                      <Plus className="w-4 h-4 mr-2" />
                      Nouvelle pièce
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {filteredParts.map(part => (
                      <div key={part.part_id} className="card-interactive">
                        <div className="flex items-start justify-between mb-3">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${part.stock_qty <= 0 ? 'bg-red-100' : 'bg-[#34C759]/10'}`}>
                            <Box className={`w-5 h-5 ${part.stock_qty <= 0 ? 'text-red-500' : 'text-[#34C759]'}`} />
                          </div>
                          <div className="flex gap-1">
                            <Button variant="ghost" size="sm" onClick={() => { setEditingItem(part); setPartForm({ name: part.name, supplier: part.supplier || '', cost_ht: part.cost_ht?.toString() || '', stock_qty: part.stock_qty?.toString() || '0', is_on_order: part.is_on_order || false, compatible_models: part.compatible_models || [] }); setShowPartModal(true); }} className="text-[#007AFF] h-8 w-8 p-0">
                              <Edit2 className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => handleDeletePart(part.part_id)} className="text-[#FF3B30] h-8 w-8 p-0">
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                        <h3 className="font-semibold text-[#1D1D1F] mb-1 line-clamp-2">{part.name}</h3>
                        {part.supplier && <p className="text-xs text-[#86868B] mb-2">{part.supplier}</p>}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1 font-medium text-[#1D1D1F]">
                            <Euro className="w-4 h-4 text-[#86868B]" />
                            {part.cost_ht?.toFixed(2)} HT
                          </div>
                          <div className={`flex items-center gap-1 text-sm ${part.stock_qty <= 0 ? 'text-[#FF3B30]' : part.stock_qty < 5 ? 'text-[#FF9500]' : 'text-[#34C759]'}`}>
                            {part.stock_qty <= 0 && <AlertCircle className="w-4 h-4" />}
                            Stock: {part.stock_qty}
                          </div>
                        </div>
                        {part.is_on_order && (
                          <span className="inline-block mt-2 text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded-full">
                            En commande
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </TabsContent>

                {/* PRODUCTS TAB */}
                <TabsContent value="products">
                  <div className="flex justify-end mb-4">
                    <Button onClick={() => { setEditingItem(null); setProductForm({ name: '', price_ttc: '' }); setShowProductModal(true); }} className="bg-[#007AFF] hover:bg-[#0062CC] text-white rounded-full">
                      <Plus className="w-4 h-4 mr-2" />
                      Nouveau produit
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {filteredProducts.map(product => (
                      <div key={product.product_id} className="card-interactive">
                        <div className="flex items-start justify-between mb-3">
                          <div className="w-10 h-10 bg-[#5856D6]/10 rounded-xl flex items-center justify-center">
                            <Package className="w-5 h-5 text-[#5856D6]" />
                          </div>
                          <div className="flex gap-1">
                            <Button variant="ghost" size="sm" onClick={() => { setEditingItem(product); setProductForm({ name: product.name, price_ttc: product.price_ttc?.toString() || '' }); setShowProductModal(true); }} className="text-[#007AFF] h-8 w-8 p-0">
                              <Edit2 className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => handleDeleteProduct(product.product_id)} className="text-[#FF3B30] h-8 w-8 p-0">
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                        <h3 className="font-semibold text-[#1D1D1F] mb-2 line-clamp-2">{product.name}</h3>
                        <div className="flex items-center gap-1 font-semibold text-[#007AFF]">
                          <Euro className="w-4 h-4" />
                          {product.price_ttc?.toFixed(2)} TTC
                        </div>
                      </div>
                    ))}
                  </div>
                </TabsContent>
              </>
            )}
          </Tabs>
        </div>
      </main>

      {/* Model Modal */}
      <Dialog open={showModelModal} onOpenChange={setShowModelModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingItem ? 'Modifier le modèle' : 'Nouveau modèle'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveModel}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Marque *</Label>
                <Input value={modelForm.brand} onChange={(e) => setModelForm({ ...modelForm, brand: e.target.value })} placeholder="Apple, Samsung, Xiaomi..." required className="input-apple" />
              </div>
              <div className="space-y-2">
                <Label>Nom du modèle *</Label>
                <Input value={modelForm.model_name} onChange={(e) => setModelForm({ ...modelForm, model_name: e.target.value })} placeholder="iPhone 14 Pro, Galaxy S23..." required className="input-apple" />
              </div>
              <div className="space-y-2">
                <Label>Catégorie</Label>
                <select value={modelForm.category} onChange={(e) => setModelForm({ ...modelForm, category: e.target.value })} className="w-full h-12 px-4 bg-gray-50 border-transparent rounded-xl">
                  <option value="smartphone">Smartphone</option>
                  <option value="tablet">Tablette</option>
                  <option value="laptop">Ordinateur portable</option>
                  <option value="other">Autre</option>
                </select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowModelModal(false)}>Annuler</Button>
              <Button type="submit" className="bg-[#007AFF] hover:bg-[#0062CC]">{editingItem ? 'Modifier' : 'Créer'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Service Modal */}
      <Dialog open={showServiceModal} onOpenChange={setShowServiceModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingItem ? 'Modifier le service' : 'Nouveau service'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveService}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Nom du service *</Label>
                <Input value={serviceForm.name} onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })} placeholder="Remplacement écran..." required className="input-apple" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Prix TTC (€) *</Label>
                  <Input type="number" step="0.01" min="0" value={serviceForm.price_ttc} onChange={(e) => setServiceForm({ ...serviceForm, price_ttc: e.target.value })} required className="input-apple" />
                </div>
                <div className="space-y-2">
                  <Label>Durée (min) *</Label>
                  <Input type="number" min="0" value={serviceForm.duration_minutes} onChange={(e) => setServiceForm({ ...serviceForm, duration_minutes: e.target.value })} required className="input-apple" />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowServiceModal(false)}>Annuler</Button>
              <Button type="submit" className="bg-[#007AFF] hover:bg-[#0062CC]">{editingItem ? 'Modifier' : 'Créer'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Part Modal */}
      <Dialog open={showPartModal} onOpenChange={setShowPartModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingItem ? 'Modifier la pièce' : 'Nouvelle pièce'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSavePart}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Nom de la pièce *</Label>
                <Input value={partForm.name} onChange={(e) => setPartForm({ ...partForm, name: e.target.value })} placeholder="Écran LCD iPhone 14..." required className="input-apple" />
              </div>
              <div className="space-y-2">
                <Label>Fournisseur</Label>
                <Input value={partForm.supplier} onChange={(e) => setPartForm({ ...partForm, supplier: e.target.value })} placeholder="Nom du fournisseur..." className="input-apple" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Coût HT (€) *</Label>
                  <Input type="number" step="0.01" min="0" value={partForm.cost_ht} onChange={(e) => setPartForm({ ...partForm, cost_ht: e.target.value })} required className="input-apple" />
                </div>
                <div className="space-y-2">
                  <Label>Stock *</Label>
                  <Input type="number" min="0" value={partForm.stock_qty} onChange={(e) => setPartForm({ ...partForm, stock_qty: e.target.value })} required className="input-apple" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" id="is_on_order" checked={partForm.is_on_order} onChange={(e) => setPartForm({ ...partForm, is_on_order: e.target.checked })} className="w-4 h-4 rounded border-gray-300 text-[#007AFF]" />
                <Label htmlFor="is_on_order">En commande</Label>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowPartModal(false)}>Annuler</Button>
              <Button type="submit" className="bg-[#007AFF] hover:bg-[#0062CC]">{editingItem ? 'Modifier' : 'Créer'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Product Modal */}
      <Dialog open={showProductModal} onOpenChange={setShowProductModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingItem ? 'Modifier le produit' : 'Nouveau produit'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveProduct}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Nom du produit *</Label>
                <Input value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} placeholder="Coque, câble, chargeur..." required className="input-apple" />
              </div>
              <div className="space-y-2">
                <Label>Prix TTC (€) *</Label>
                <Input type="number" step="0.01" min="0" value={productForm.price_ttc} onChange={(e) => setProductForm({ ...productForm, price_ttc: e.target.value })} required className="input-apple" />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowProductModal(false)}>Annuler</Button>
              <Button type="submit" className="bg-[#007AFF] hover:bg-[#0062CC]">{editingItem ? 'Modifier' : 'Créer'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
