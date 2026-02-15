import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import Sidebar from '@/components/Sidebar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { toast } from 'sonner';
import SignatureCanvas from 'react-signature-canvas';
import PatternLock from '@/components/PatternLock';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  ArrowLeft, User, Smartphone, Wrench, Package, Calendar as CalendarIcon,
  FileText, PenTool, Save, X, Plus, Trash2, Search, Euro, Clock, Upload
} from 'lucide-react';

export default function SaleForm() {
  const navigate = useNavigate();
  const { saleId } = useParams();
  const { api } = useAuth();
  const signatureRef = useRef(null);
  const isEditing = !!saleId;

  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [openAccordions, setOpenAccordions] = useState(['client']);

  // Data lists
  const [clients, setClients] = useState([]);
  const [services, setServices] = useState([]);
  const [articles, setArticles] = useState([]);
  const [documents, setDocuments] = useState([]);

  // Form state
  const [formData, setFormData] = useState({
    client_id: null,
    device_id: null,
    status: 'new',
    services: [],
    articles: [],
    planned_start: null,
    planned_end: null,
    notes_internal: '',
    notes_invoice: '',
    signature: null,
    total_ttc: 0,
    accessories: ''
  });

  // Selected entities
  const [selectedClient, setSelectedClient] = useState(null);
  const [selectedDevice, setSelectedDevice] = useState(null);

  // Device form
  const [showDeviceModal, setShowDeviceModal] = useState(false);
  const [deviceForm, setDeviceForm] = useState({
    model: '',
    imei: '',
    sim_pin: '',
    code_type: 'numeric',
    code_value: '',
    pattern_min_dots: 3
  });

  // Client search
  const [clientSearch, setClientSearch] = useState('');
  const [showClientSuggestions, setShowClientSuggestions] = useState(false);

  // Quick create client modal
  const [showClientModal, setShowClientModal] = useState(false);
  const [clientForm, setClientForm] = useState({ first_name: '', last_name: '', phone: '', email: '' });

  // Signature modal
  const [showSignatureModal, setShowSignatureModal] = useState(false);

  // Fetch initial data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [clientsRes, servicesRes, articlesRes] = await Promise.all([
          api.get('/clients'),
          api.get('/services'),
          api.get('/articles')
        ]);
        setClients(clientsRes.data);
        setServices(servicesRes.data);
        setArticles(articlesRes.data);

        if (isEditing) {
          const saleRes = await api.get(`/sales/${saleId}`);
          const sale = saleRes.data;
          setFormData({
            client_id: sale.client_id,
            device_id: sale.device_id,
            status: sale.status,
            services: sale.services || [],
            articles: sale.articles || [],
            planned_start: sale.planned_start ? new Date(sale.planned_start) : null,
            planned_end: sale.planned_end ? new Date(sale.planned_end) : null,
            notes_internal: sale.notes_internal || '',
            notes_invoice: sale.notes_invoice || '',
            signature: sale.signature,
            total_ttc: sale.total_ttc || 0,
            accessories: sale.accessories || ''
          });
          setSelectedClient(sale.client);
          setSelectedDevice(sale.device);

          // Load documents
          const docsRes = await api.get(`/documents/${saleId}`);
          setDocuments(docsRes.data);
        }
      } catch (error) {
        toast.error('Erreur lors du chargement');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [saleId, isEditing]);

  // Calculate total
  const calculateTotal = useCallback(() => {
    let total = 0;

    // Services total
    formData.services.forEach(saleService => {
      const service = services.find(s => s.service_id === saleService.service_id);
      const price = saleService.custom_price ?? service?.base_price ?? 0;
      total += price;
    });

    // Articles total
    formData.articles.forEach(saleArticle => {
      const article = articles.find(a => a.article_id === saleArticle.article_id);
      const price = saleArticle.price ?? article?.price ?? 0;
      const qty = saleArticle.quantity || 1;
      total += price * qty;
    });

    return total;
  }, [formData.services, formData.articles, services, articles]);

  useEffect(() => {
    const total = calculateTotal();
    setFormData(prev => ({ ...prev, total_ttc: total }));
  }, [calculateTotal]);

  // Client selection
  const filteredClients = clients.filter(c =>
    `${c.first_name} ${c.last_name} ${c.phone || ''} ${c.email || ''}`
      .toLowerCase()
      .includes(clientSearch.toLowerCase())
  );

  const selectClient = (client) => {
    setSelectedClient(client);
    setFormData(prev => ({ ...prev, client_id: client.client_id }));
    setClientSearch(`${client.first_name} ${client.last_name}`);
    setShowClientSuggestions(false);
  };

  const clearClient = () => {
    setSelectedClient(null);
    setFormData(prev => ({ ...prev, client_id: null }));
    setClientSearch('');
  };

  // Quick create client
  const handleCreateClient = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/clients', clientForm);
      setClients(prev => [...prev, res.data]);
      selectClient(res.data);
      setShowClientModal(false);
      setClientForm({ first_name: '', last_name: '', phone: '', email: '' });
      toast.success('Client créé');
    } catch (error) {
      toast.error('Erreur lors de la création');
    }
  };

  // Device management
  const handleSaveDevice = async (e) => {
    e.preventDefault();
    try {
      const deviceData = {
        ...deviceForm,
        owner_id: formData.client_id
      };

      let device;
      if (selectedDevice) {
        const res = await api.put(`/devices/${selectedDevice.device_id}`, deviceData);
        device = res.data;
      } else {
        const res = await api.post('/devices', deviceData);
        device = res.data;
      }

      setSelectedDevice(device);
      setFormData(prev => ({ ...prev, device_id: device.device_id }));
      setShowDeviceModal(false);
      toast.success('Appareil enregistré');
    } catch (error) {
      toast.error('Erreur lors de l\'enregistrement');
    }
  };

  const openDeviceModal = () => {
    if (selectedDevice) {
      setDeviceForm({
        model: selectedDevice.model || '',
        imei: selectedDevice.imei || '',
        sim_pin: selectedDevice.sim_pin || '',
        code_type: selectedDevice.code_type || 'numeric',
        code_value: selectedDevice.code_value || '',
        pattern_min_dots: selectedDevice.pattern_min_dots || 3
      });
    } else {
      setDeviceForm({
        model: '',
        imei: '',
        sim_pin: '',
        code_type: 'numeric',
        code_value: '',
        pattern_min_dots: 3
      });
    }
    setShowDeviceModal(true);
  };

  // Services management
  const addService = (serviceId) => {
    if (formData.services.find(s => s.service_id === serviceId)) return;
    setFormData(prev => ({
      ...prev,
      services: [...prev.services, { service_id: serviceId, custom_price: null, duration: null }]
    }));
  };

  const removeService = (serviceId) => {
    setFormData(prev => ({
      ...prev,
      services: prev.services.filter(s => s.service_id !== serviceId)
    }));
  };

  const updateServicePrice = (serviceId, price) => {
    setFormData(prev => ({
      ...prev,
      services: prev.services.map(s =>
        s.service_id === serviceId ? { ...s, custom_price: price === '' ? null : parseFloat(price) } : s
      )
    }));
  };

  // Articles management
  const addArticle = (articleId) => {
    const existing = formData.articles.find(a => a.article_id === articleId);
    if (existing) {
      setFormData(prev => ({
        ...prev,
        articles: prev.articles.map(a =>
          a.article_id === articleId ? { ...a, quantity: a.quantity + 1 } : a
        )
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        articles: [...prev.articles, { article_id: articleId, quantity: 1, price: null }]
      }));
    }
  };

  const removeArticle = (articleId) => {
    setFormData(prev => ({
      ...prev,
      articles: prev.articles.filter(a => a.article_id !== articleId)
    }));
  };

  const updateArticleQty = (articleId, qty) => {
    setFormData(prev => ({
      ...prev,
      articles: prev.articles.map(a =>
        a.article_id === articleId ? { ...a, quantity: parseInt(qty) || 1 } : a
      )
    }));
  };

  // Document upload
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !saleId) return;

    const formDataUpload = new FormData();
    formDataUpload.append('file', file);

    try {
      const res = await api.post(`/documents/${saleId}`, formDataUpload, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setDocuments(prev => [...prev, res.data]);
      toast.success('Document ajouté');
    } catch (error) {
      toast.error('Erreur lors de l\'upload');
    }
  };

  const deleteDocument = async (docId) => {
    try {
      await api.delete(`/documents/${docId}`);
      setDocuments(prev => prev.filter(d => d.document_id !== docId));
      toast.success('Document supprimé');
    } catch (error) {
      toast.error('Erreur');
    }
  };

  // Signature
  const clearSignature = () => {
    signatureRef.current?.clear();
  };

  const saveSignature = async () => {
    if (signatureRef.current?.isEmpty()) {
      toast.error('Veuillez signer');
      return;
    }

    const signatureData = signatureRef.current.toDataURL();
    setFormData(prev => ({ ...prev, signature: signatureData }));

    if (saleId) {
      try {
        await api.post(`/signatures/${saleId}`, { signature: signatureData });
        toast.success('Signature enregistrée');
      } catch (error) {
        toast.error('Erreur');
      }
    }
    setShowSignatureModal(false);
  };

  // Save sale
  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        ...formData,
        planned_start: formData.planned_start?.toISOString() || null,
        planned_end: formData.planned_end?.toISOString() || null
      };

      if (isEditing) {
        await api.put(`/sales/${saleId}`, payload);
        toast.success('Vente mise à jour');
      } else {
        const res = await api.post('/sales', payload);
        toast.success('Vente créée');
        navigate(`/sales/${res.data.sale_id}`);
      }
    } catch (error) {
      toast.error('Erreur lors de l\'enregistrement');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-[#F5F5F7]">
        <Sidebar />
        <main className="flex-1 ml-64 flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-[#007AFF] border-t-transparent rounded-full spinner"></div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F5F5F7]">
      <Sidebar />

      <main className="flex-1 ml-64 pb-24">
        {/* Header */}
        <header className="bg-white/80 backdrop-blur-xl border-b border-gray-100 sticky top-0 z-10">
          <div className="px-8 py-6 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                onClick={() => navigate('/')}
                className="text-[#007AFF]"
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <div>
                <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">
                  {isEditing ? 'Modifier la vente' : 'Nouvelle vente'}
                </h1>
                <p className="text-[#86868B] text-sm mt-1">
                  {isEditing ? `Intervention #${saleId.split('_')[1]?.slice(0, 6)}` : 'Créez une nouvelle intervention'}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Form Content */}
        <div className="p-8 max-w-4xl mx-auto">
          <Accordion
            type="multiple"
            value={openAccordions}
            onValueChange={setOpenAccordions}
            className="space-y-4"
          >
            {/* Client Section */}
            <AccordionItem value="client" className="card-default border-0">
              <AccordionTrigger className="hover:no-underline px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#007AFF]/10 rounded-xl flex items-center justify-center">
                    <User className="w-5 h-5 text-[#007AFF]" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-[#1D1D1F]">Client</h3>
                    <p className="text-sm text-[#86868B]">
                      {selectedClient ? `${selectedClient.first_name} ${selectedClient.last_name}` : 'Ajouter un client'}
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6 pb-6">
                <div className="space-y-4">
                  {selectedClient ? (
                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                      <div>
                        <p className="font-medium text-[#1D1D1F]">
                          {selectedClient.first_name} {selectedClient.last_name}
                        </p>
                        <p className="text-sm text-[#86868B]">
                          {selectedClient.phone || selectedClient.email || 'Pas de contact'}
                        </p>
                      </div>
                      <Button variant="ghost" onClick={clearClient} className="text-[#FF3B30]">
                        <X className="w-5 h-5" />
                      </Button>
                    </div>
                  ) : (
                    <div className="relative">
                      <div className="search-input-container">
                        <Search className="w-5 h-5" />
                        <Input
                          data-testid="client-search-input"
                          placeholder="Rechercher un client..."
                          value={clientSearch}
                          onChange={(e) => {
                            setClientSearch(e.target.value);
                            setShowClientSuggestions(true);
                          }}
                          onFocus={() => setShowClientSuggestions(true)}
                          className="pl-12 h-12 bg-gray-50 border-transparent rounded-xl"
                        />
                      </div>
                      {showClientSuggestions && clientSearch && (
                        <div className="absolute z-10 w-full mt-2 bg-white rounded-xl shadow-lg border border-gray-100 max-h-60 overflow-auto">
                          {filteredClients.length === 0 ? (
                            <div className="p-4 text-center">
                              <p className="text-[#86868B] text-sm mb-3">Aucun client trouvé</p>
                              <Button
                                onClick={() => {
                                  setShowClientModal(true);
                                  setShowClientSuggestions(false);
                                }}
                                className="btn-primary text-sm"
                              >
                                <Plus className="w-4 h-4 mr-2" />
                                Créer "{clientSearch}"
                              </Button>
                            </div>
                          ) : (
                            filteredClients.slice(0, 5).map(client => (
                              <button
                                key={client.client_id}
                                onClick={() => selectClient(client)}
                                className="w-full p-3 text-left hover:bg-gray-50 flex items-center gap-3"
                              >
                                <div className="w-8 h-8 bg-[#E5E5EA] rounded-full flex items-center justify-center">
                                  <span className="text-xs font-medium">
                                    {client.first_name?.charAt(0)}{client.last_name?.charAt(0)}
                                  </span>
                                </div>
                                <div>
                                  <p className="font-medium text-[#1D1D1F]">
                                    {client.first_name} {client.last_name}
                                  </p>
                                  <p className="text-xs text-[#86868B]">{client.phone || client.email}</p>
                                </div>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Device Section */}
            <AccordionItem value="device" className="card-default border-0">
              <AccordionTrigger className="hover:no-underline px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#34C759]/10 rounded-xl flex items-center justify-center">
                    <Smartphone className="w-5 h-5 text-[#34C759]" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-[#1D1D1F]">Appareil</h3>
                    <p className="text-sm text-[#86868B]">
                      {selectedDevice ? selectedDevice.model : 'Ajouter un appareil'}
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6 pb-6">
                {selectedDevice ? (
                  <div className="space-y-4">
                    <div className="p-4 bg-gray-50 rounded-xl">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="font-medium text-[#1D1D1F]">{selectedDevice.model}</h4>
                        <Button variant="ghost" onClick={openDeviceModal} className="text-[#007AFF] text-sm">
                          Modifier
                        </Button>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        {selectedDevice.imei && (
                          <div>
                            <span className="text-[#86868B]">IMEI:</span>
                            <span className="ml-2 text-[#1D1D1F]">{selectedDevice.imei}</span>
                          </div>
                        )}
                        {selectedDevice.code_type && (
                          <div>
                            <span className="text-[#86868B]">Code:</span>
                            <span className="ml-2 text-[#1D1D1F]">
                              {selectedDevice.code_type === 'pattern' ? 'Schéma' : selectedDevice.code_value || '-'}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <Button onClick={openDeviceModal} className="btn-primary">
                    <Plus className="w-4 h-4 mr-2" />
                    Ajouter un appareil
                  </Button>
                )}
              </AccordionContent>
            </AccordionItem>

            {/* Services Section */}
            <AccordionItem value="services" className="card-default border-0">
              <AccordionTrigger className="hover:no-underline px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#FF9500]/10 rounded-xl flex items-center justify-center">
                    <Wrench className="w-5 h-5 text-[#FF9500]" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-[#1D1D1F]">Services</h3>
                    <p className="text-sm text-[#86868B]">
                      {formData.services.length > 0
                        ? `${formData.services.length} service(s) sélectionné(s)`
                        : 'Ajouter des services'}
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6 pb-6">
                <div className="space-y-4">
                  {/* Selected services */}
                  {formData.services.map(saleService => {
                    const service = services.find(s => s.service_id === saleService.service_id);
                    if (!service) return null;
                    return (
                      <div key={service.service_id} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                        <div className="flex-1">
                          <p className="font-medium text-[#1D1D1F]">{service.name}</p>
                          <div className="flex items-center gap-4 mt-1 text-sm text-[#86868B]">
                            <span className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {service.estimated_duration} min
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1">
                            <Euro className="w-4 h-4 text-[#86868B]" />
                            <Input
                              type="number"
                              step="0.01"
                              value={saleService.custom_price ?? service.base_price}
                              onChange={(e) => updateServicePrice(service.service_id, e.target.value)}
                              className="w-24 h-9 text-right input-apple"
                            />
                          </div>
                          <Button
                            variant="ghost"
                            onClick={() => removeService(service.service_id)}
                            className="text-[#FF3B30] h-9 w-9 p-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}

                  {/* Add service dropdown */}
                  <Select onValueChange={addService}>
                    <SelectTrigger className="h-12 bg-gray-50 border-transparent rounded-xl">
                      <SelectValue placeholder="+ Ajouter un service" />
                    </SelectTrigger>
                    <SelectContent>
                      {services
                        .filter(s => !formData.services.find(fs => fs.service_id === s.service_id))
                        .map(service => (
                          <SelectItem key={service.service_id} value={service.service_id}>
                            <div className="flex items-center justify-between w-full">
                              <span>{service.name}</span>
                              <span className="text-[#007AFF] ml-4">{service.base_price?.toFixed(2)}€</span>
                            </div>
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Articles Section */}
            <AccordionItem value="articles" className="card-default border-0">
              <AccordionTrigger className="hover:no-underline px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#5856D6]/10 rounded-xl flex items-center justify-center">
                    <Package className="w-5 h-5 text-[#5856D6]" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-[#1D1D1F]">Articles</h3>
                    <p className="text-sm text-[#86868B]">
                      {formData.articles.length > 0
                        ? `${formData.articles.length} article(s)`
                        : 'Ajouter des articles'}
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6 pb-6">
                <div className="space-y-4">
                  {formData.articles.map(saleArticle => {
                    const article = articles.find(a => a.article_id === saleArticle.article_id);
                    if (!article) return null;
                    return (
                      <div key={article.article_id} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                        <div className="flex-1">
                          <p className="font-medium text-[#1D1D1F]">{article.name}</p>
                          <p className="text-sm text-[#86868B]">{article.price?.toFixed(2)}€/unité</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <Input
                            type="number"
                            min="1"
                            value={saleArticle.quantity}
                            onChange={(e) => updateArticleQty(article.article_id, e.target.value)}
                            className="w-20 h-9 text-center input-apple"
                          />
                          <span className="font-medium text-[#007AFF] w-20 text-right">
                            {((saleArticle.price ?? article.price) * saleArticle.quantity).toFixed(2)}€
                          </span>
                          <Button
                            variant="ghost"
                            onClick={() => removeArticle(article.article_id)}
                            className="text-[#FF3B30] h-9 w-9 p-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}

                  <Select onValueChange={addArticle}>
                    <SelectTrigger className="h-12 bg-gray-50 border-transparent rounded-xl">
                      <SelectValue placeholder="+ Ajouter un article" />
                    </SelectTrigger>
                    <SelectContent>
                      {articles.map(article => (
                        <SelectItem key={article.article_id} value={article.article_id}>
                          <div className="flex items-center justify-between w-full">
                            <span>{article.name}</span>
                            <span className="text-[#007AFF] ml-4">{article.price?.toFixed(2)}€</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Planning Section */}
            <AccordionItem value="planning" className="card-default border-0">
              <AccordionTrigger className="hover:no-underline px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#FF3B30]/10 rounded-xl flex items-center justify-center">
                    <CalendarIcon className="w-5 h-5 text-[#FF3B30]" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-[#1D1D1F]">Planification</h3>
                    <p className="text-sm text-[#86868B]">
                      {formData.planned_start
                        ? format(formData.planned_start, 'dd MMM yyyy', { locale: fr })
                        : 'Définir une date'}
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6 pb-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Date de début</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className="w-full justify-start text-left h-12 bg-gray-50 border-transparent rounded-xl">
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {formData.planned_start
                            ? format(formData.planned_start, 'PPP', { locale: fr })
                            : 'Sélectionner'}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar
                          mode="single"
                          selected={formData.planned_start}
                          onSelect={(date) => setFormData(prev => ({ ...prev, planned_start: date }))}
                          locale={fr}
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div className="space-y-2">
                    <Label>Date de fin</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className="w-full justify-start text-left h-12 bg-gray-50 border-transparent rounded-xl">
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {formData.planned_end
                            ? format(formData.planned_end, 'PPP', { locale: fr })
                            : 'Sélectionner'}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar
                          mode="single"
                          selected={formData.planned_end}
                          onSelect={(date) => setFormData(prev => ({ ...prev, planned_end: date }))}
                          locale={fr}
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Documents Section */}
            {isEditing && (
              <AccordionItem value="documents" className="card-default border-0">
                <AccordionTrigger className="hover:no-underline px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#AF52DE]/10 rounded-xl flex items-center justify-center">
                      <FileText className="w-5 h-5 text-[#AF52DE]" />
                    </div>
                    <div className="text-left">
                      <h3 className="font-semibold text-[#1D1D1F]">Documents</h3>
                      <p className="text-sm text-[#86868B]">
                        {documents.length > 0 ? `${documents.length} document(s)` : 'Aucun document'}
                      </p>
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-6 pb-6">
                  <div className="space-y-4">
                    {documents.map(doc => (
                      <div key={doc.document_id} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                        <div className="flex items-center gap-3">
                          <FileText className="w-5 h-5 text-[#86868B]" />
                          <span className="text-[#1D1D1F]">{doc.file_name}</span>
                        </div>
                        <Button
                          variant="ghost"
                          onClick={() => deleteDocument(doc.document_id)}
                          className="text-[#FF3B30]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                    <label className="flex items-center justify-center p-6 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:border-[#007AFF] transition-colors">
                      <input type="file" className="hidden" onChange={handleFileUpload} />
                      <div className="text-center">
                        <Upload className="w-8 h-8 text-[#86868B] mx-auto mb-2" />
                        <p className="text-[#86868B]">Cliquez pour ajouter un document</p>
                      </div>
                    </label>
                  </div>
                </AccordionContent>
              </AccordionItem>
            )}

            {/* Signature Section */}
            <AccordionItem value="signature" className="card-default border-0">
              <AccordionTrigger className="hover:no-underline px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#00C7BE]/10 rounded-xl flex items-center justify-center">
                    <PenTool className="w-5 h-5 text-[#00C7BE]" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-[#1D1D1F]">Signature client</h3>
                    <p className="text-sm text-[#86868B]">
                      {formData.signature ? 'Signé' : 'Non signé'}
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6 pb-6">
                {formData.signature ? (
                  <div className="space-y-4">
                    <div className="p-4 bg-gray-50 rounded-xl">
                      <img src={formData.signature} alt="Signature" className="max-h-32 mx-auto" />
                    </div>
                    <Button
                      onClick={() => {
                        setFormData(prev => ({ ...prev, signature: null }));
                        setShowSignatureModal(true);
                      }}
                      variant="outline"
                      className="w-full"
                    >
                      Modifier la signature
                    </Button>
                  </div>
                ) : (
                  <Button onClick={() => setShowSignatureModal(true)} className="btn-primary">
                    <PenTool className="w-4 h-4 mr-2" />
                    Capturer la signature
                  </Button>
                )}
              </AccordionContent>
            </AccordionItem>

            {/* Notes Section */}
            <AccordionItem value="notes" className="card-default border-0">
              <AccordionTrigger className="hover:no-underline px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center">
                    <FileText className="w-5 h-5 text-[#86868B]" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-[#1D1D1F]">Notes & Accessoires</h3>
                    <p className="text-sm text-[#86868B]">Notes internes et accessoires déposés</p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6 pb-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Notes internes</Label>
                    <Textarea
                      value={formData.notes_internal}
                      onChange={(e) => setFormData(prev => ({ ...prev, notes_internal: e.target.value }))}
                      placeholder="Notes visibles uniquement par l'équipe..."
                      className="min-h-24 bg-gray-50 border-transparent rounded-xl"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Accessoires déposés</Label>
                    <Textarea
                      value={formData.accessories}
                      onChange={(e) => setFormData(prev => ({ ...prev, accessories: e.target.value }))}
                      placeholder="Ex: Câble USB, coque, chargeur..."
                      className="min-h-20 bg-gray-50 border-transparent rounded-xl"
                    />
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>

        {/* Footer */}
        <div className="fixed bottom-0 left-64 right-0 bg-white border-t border-gray-100 px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[#86868B]">Total TTC:</span>
            <span className="text-3xl font-semibold text-[#007AFF]">
              {formData.total_ttc.toFixed(2)}€
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" onClick={() => navigate('/')} className="rounded-full px-6">
              Fermer
            </Button>
            <Button
              data-testid="save-sale-btn"
              onClick={handleSave}
              disabled={saving}
              className="bg-[#007AFF] hover:bg-[#0062CC] text-white rounded-full px-8 h-11"
            >
              {saving ? (
                <span className="flex items-center gap-2">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full spinner"></div>
                  Enregistrement...
                </span>
              ) : (
                <>
                  <Save className="w-5 h-5 mr-2" />
                  Enregistrer
                </>
              )}
            </Button>
          </div>
        </div>
      </main>

      {/* Quick Create Client Modal */}
      <Dialog open={showClientModal} onOpenChange={setShowClientModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Création rapide client</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateClient}>
            <div className="grid grid-cols-2 gap-4 py-4">
              <div className="space-y-2">
                <Label>Prénom *</Label>
                <Input
                  value={clientForm.first_name}
                  onChange={(e) => setClientForm({ ...clientForm, first_name: e.target.value })}
                  required
                  className="input-apple"
                />
              </div>
              <div className="space-y-2">
                <Label>Nom *</Label>
                <Input
                  value={clientForm.last_name}
                  onChange={(e) => setClientForm({ ...clientForm, last_name: e.target.value })}
                  required
                  className="input-apple"
                />
              </div>
              <div className="space-y-2">
                <Label>Téléphone</Label>
                <Input
                  value={clientForm.phone}
                  onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })}
                  className="input-apple"
                />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={clientForm.email}
                  onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })}
                  className="input-apple"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowClientModal(false)}>
                Annuler
              </Button>
              <Button type="submit" className="bg-[#007AFF] hover:bg-[#0062CC]">
                Créer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Device Modal */}
      <Dialog open={showDeviceModal} onOpenChange={setShowDeviceModal}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Appareil</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveDevice}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Modèle *</Label>
                <Input
                  data-testid="device-model-input"
                  value={deviceForm.model}
                  onChange={(e) => setDeviceForm({ ...deviceForm, model: e.target.value })}
                  placeholder="Ex: iPhone 14 Pro Max"
                  required
                  className="input-apple"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>IMEI</Label>
                  <Input
                    value={deviceForm.imei}
                    onChange={(e) => setDeviceForm({ ...deviceForm, imei: e.target.value.replace(/\D/g, '') })}
                    placeholder="Numérique uniquement"
                    className="input-apple"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Code SIM (PIN)</Label>
                  <Input
                    value={deviceForm.sim_pin}
                    onChange={(e) => setDeviceForm({ ...deviceForm, sim_pin: e.target.value })}
                    placeholder="Ex: 1234"
                    className="input-apple"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Type de code appareil</Label>
                <Select
                  value={deviceForm.code_type}
                  onValueChange={(v) => setDeviceForm({ ...deviceForm, code_type: v, code_value: '' })}
                >
                  <SelectTrigger className="h-12 bg-gray-50 border-transparent rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="numeric">Numérique</SelectItem>
                    <SelectItem value="alpha">Alphanumérique</SelectItem>
                    <SelectItem value="pattern">Schéma (Pattern)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {deviceForm.code_type === 'pattern' ? (
                <div className="space-y-2">
                  <Label>Schéma de déverrouillage</Label>
                  <PatternLock
                    value={deviceForm.code_value}
                    onChange={(pattern) => setDeviceForm({ ...deviceForm, code_value: pattern })}
                    minDots={deviceForm.pattern_min_dots}
                  />
                  <div className="flex items-center gap-2 mt-2">
                    <Label className="text-sm">Points minimum:</Label>
                    <Input
                      type="number"
                      min="3"
                      max="9"
                      value={deviceForm.pattern_min_dots}
                      onChange={(e) => setDeviceForm({ ...deviceForm, pattern_min_dots: parseInt(e.target.value) || 3 })}
                      className="w-20 h-9 input-apple"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label>Code appareil</Label>
                  <Input
                    value={deviceForm.code_value}
                    onChange={(e) => {
                      const val = deviceForm.code_type === 'numeric'
                        ? e.target.value.replace(/\D/g, '')
                        : e.target.value;
                      setDeviceForm({ ...deviceForm, code_value: val });
                    }}
                    placeholder={deviceForm.code_type === 'numeric' ? 'Ex: 123456' : 'Ex: Abc123'}
                    className="input-apple"
                  />
                </div>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowDeviceModal(false)}>
                Annuler
              </Button>
              <Button type="submit" className="bg-[#007AFF] hover:bg-[#0062CC]">
                Enregistrer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Signature Modal */}
      <Dialog open={showSignatureModal} onOpenChange={setShowSignatureModal}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Signature client</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <div className="signature-container">
              <SignatureCanvas
                ref={signatureRef}
                canvasProps={{
                  className: 'signature-canvas w-full h-48'
                }}
                backgroundColor="white"
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={clearSignature}>
              Effacer
            </Button>
            <Button onClick={saveSignature} className="bg-[#007AFF] hover:bg-[#0062CC]">
              Valider
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
