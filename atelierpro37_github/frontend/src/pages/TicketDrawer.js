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
  FileText, PenTool, Save, X, Plus, Trash2, Search, Euro, Clock, Receipt, 
  UserCircle, CreditCard, Link as LinkIcon, Printer
} from 'lucide-react';

const STATUSES = [
  { id: 'new', label: 'Nouvelle' },
  { id: 'in_progress', label: 'En cours' },
  { id: 'to_order', label: 'À commander' },
  { id: 'waiting_delivery', label: 'En attente' },
  { id: 'completed', label: 'Terminée' },
  { id: 'returned', label: 'Retournée' }
];

export default function TicketDrawer() {
  const navigate = useNavigate();
  const { ticketId } = useParams();
  const { api, user } = useAuth();
  const signatureRef = useRef(null);
  const isEditing = !!ticketId;

  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [openAccordions, setOpenAccordions] = useState(['services']);

  // Data lists
  const [clients, setClients] = useState([]);
  const [deviceModels, setDeviceModels] = useState([]);
  const [services, setServices] = useState([]);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [invoice, setInvoice] = useState(null);

  // Form state
  const [formData, setFormData] = useState({
    client_id: null,
    device_model_id: null,
    device_imei: '',
    device_code: '',
    device_code_type: 'numeric',
    status: 'new',
    payment_status: 'pending',
    assigned_agent_id: null,
    scheduled_start: null,
    scheduled_end: null,
    notes: '',
    service_lines: [],
    product_lines: [],
    total_ttc: 0,
    signature: null,
    accessories: ''
  });

  // Selected entities
  const [selectedClient, setSelectedClient] = useState(null);
  const [selectedDeviceModel, setSelectedDeviceModel] = useState(null);
  const [ticketRef, setTicketRef] = useState('');

  // Client search
  const [clientSearch, setClientSearch] = useState('');
  const [showClientSuggestions, setShowClientSuggestions] = useState(false);

  // Quick create client modal
  const [showClientModal, setShowClientModal] = useState(false);
  const [clientForm, setClientForm] = useState({ 
    full_name: '', 
    phone: '', 
    email: '',
    address: '',
    postal_code: '',
    city: '',
    country: 'France'
  });

  // Signature modal
  const [showSignatureModal, setShowSignatureModal] = useState(false);

  // Fetch initial data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [clientsRes, modelsRes, servicesRes, productsRes, usersRes] = await Promise.all([
          api.get('/clients'),
          api.get('/device-models'),
          api.get('/services'),
          api.get('/products'),
          api.get('/users')
        ]);
        setClients(clientsRes.data);
        setDeviceModels(modelsRes.data);
        setServices(servicesRes.data);
        setProducts(productsRes.data);
        setUsers(usersRes.data.filter(u => u.is_active));

        if (isEditing) {
          const ticketRes = await api.get(`/tickets/${ticketId}`);
          const ticket = ticketRes.data;
          setTicketRef(ticket.ref);
          setFormData({
            client_id: ticket.client_id,
            device_model_id: ticket.device_model_id,
            device_imei: ticket.device_imei || '',
            device_code: ticket.device_code || '',
            device_code_type: ticket.device_code_type || 'numeric',
            status: ticket.status,
            payment_status: ticket.payment_status || 'pending',
            assigned_agent_id: ticket.assigned_agent_id,
            scheduled_start: ticket.scheduled_start ? new Date(ticket.scheduled_start) : null,
            scheduled_end: ticket.scheduled_end ? new Date(ticket.scheduled_end) : null,
            notes: ticket.notes || '',
            service_lines: ticket.service_lines || [],
            product_lines: ticket.product_lines || [],
            total_ttc: ticket.total_ttc || 0,
            signature: ticket.signature,
            accessories: ticket.accessories || ''
          });
          setSelectedClient(ticket.client);
          setSelectedDeviceModel(ticket.device_model);

          // Load invoice
          try {
            const invoiceRes = await api.get(`/invoices/${ticketId}`);
            setInvoice(invoiceRes.data);
          } catch (e) {
            // No invoice yet
          }
        }
      } catch (error) {
        toast.error('Erreur lors du chargement');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [ticketId, isEditing]);

  // Calculate total
  const calculateTotal = useCallback(() => {
    let total = 0;

    // Services total
    formData.service_lines.forEach(line => {
      const service = services.find(s => s.service_id === line.service_id);
      const price = line.price_ttc ?? service?.price_ttc ?? 0;
      const discount = line.discount || 0;
      total += (price - discount) * (line.qty || 1);
    });

    // Products total
    formData.product_lines.forEach(line => {
      const product = products.find(p => p.product_id === line.product_id);
      const price = line.price_ttc ?? product?.price_ttc ?? 0;
      total += price * (line.qty || 1);
    });

    return total;
  }, [formData.service_lines, formData.product_lines, services, products]);

  useEffect(() => {
    const total = calculateTotal();
    setFormData(prev => ({ ...prev, total_ttc: total }));
  }, [calculateTotal]);

  // Calculate total duration
  const getTotalDuration = useCallback(() => {
    return formData.service_lines.reduce((total, line) => {
      const service = services.find(s => s.service_id === line.service_id);
      return total + (line.duration_minutes || service?.duration_minutes || 0) * (line.qty || 1);
    }, 0);
  }, [formData.service_lines, services]);

  // Client selection
  const filteredClients = clients.filter(c =>
    `${c.full_name} ${c.phone || ''} ${c.email || ''}`
      .toLowerCase()
      .includes(clientSearch.toLowerCase())
  );

  const selectClient = (client) => {
    setSelectedClient(client);
    setFormData(prev => ({ ...prev, client_id: client.client_id }));
    setClientSearch(client.full_name);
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
      setClientForm({ 
        full_name: '', 
        phone: '', 
        email: '',
        address: '',
        postal_code: '',
        city: '',
        country: 'France'
      });
      toast.success('Client créé');
    } catch (error) {
      toast.error('Erreur lors de la création');
    }
  };

  // Services management
  const addService = (serviceId) => {
    if (formData.service_lines.find(s => s.service_id === serviceId)) return;
    const service = services.find(s => s.service_id === serviceId);
    setFormData(prev => ({
      ...prev,
      service_lines: [...prev.service_lines, { 
        service_id: serviceId, 
        qty: 1,
        price_ttc: service?.price_ttc,
        discount: 0,
        duration_minutes: service?.duration_minutes
      }]
    }));
  };

  const removeService = (serviceId) => {
    setFormData(prev => ({
      ...prev,
      service_lines: prev.service_lines.filter(s => s.service_id !== serviceId)
    }));
  };

  const updateServiceLine = (serviceId, field, value) => {
    setFormData(prev => ({
      ...prev,
      service_lines: prev.service_lines.map(s =>
        s.service_id === serviceId ? { ...s, [field]: value } : s
      )
    }));
  };

  // Products management
  const addProduct = (productId) => {
    const existing = formData.product_lines.find(p => p.product_id === productId);
    if (existing) {
      setFormData(prev => ({
        ...prev,
        product_lines: prev.product_lines.map(p =>
          p.product_id === productId ? { ...p, qty: p.qty + 1 } : p
        )
      }));
    } else {
      const product = products.find(p => p.product_id === productId);
      setFormData(prev => ({
        ...prev,
        product_lines: [...prev.product_lines, { product_id: productId, qty: 1, price_ttc: product?.price_ttc }]
      }));
    }
  };

  const removeProduct = (productId) => {
    setFormData(prev => ({
      ...prev,
      product_lines: prev.product_lines.filter(p => p.product_id !== productId)
    }));
  };

  const updateProductQty = (productId, qty) => {
    setFormData(prev => ({
      ...prev,
      product_lines: prev.product_lines.map(p =>
        p.product_id === productId ? { ...p, qty: parseInt(qty) || 1 } : p
      )
    }));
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

    if (ticketId) {
      try {
        await api.post(`/tickets/${ticketId}/signature`, { signature: signatureData });
        toast.success('Signature enregistrée');
      } catch (error) {
        toast.error('Erreur');
      }
    }
    setShowSignatureModal(false);
  };

  // Generate invoice
  const handleGenerateInvoice = async () => {
    if (!ticketId) {
      toast.error('Enregistrez d\'abord le ticket');
      return;
    }
    try {
      const res = await api.post(`/invoices/${ticketId}`);
      setInvoice(res.data);
      toast.success('Facture générée');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Erreur');
    }
  };

  // Save ticket
  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        ...formData,
        scheduled_start: formData.scheduled_start?.toISOString() || null,
        scheduled_end: formData.scheduled_end?.toISOString() || null
      };

      if (isEditing) {
        await api.put(`/tickets/${ticketId}`, payload);
        toast.success('Ticket mis à jour');
      } else {
        const res = await api.post('/tickets', payload);
        toast.success('Ticket créé');
        navigate(`/tickets/${res.data.ticket_id}`);
      }
    } catch (error) {
      toast.error('Erreur lors de l\'enregistrement');
    } finally {
      setSaving(false);
    }
  };

  // Print ticket
  const handlePrint = () => {
    const statusLabel = STATUSES.find(s => s.id === formData.status)?.label || formData.status;
    const paymentLabel = formData.payment_status === 'paid' ? 'Payé' : 'En attente';
    
    // Build services list
    const servicesList = formData.service_lines.map(line => {
      const service = services.find(s => s.service_id === line.service_id);
      const price = line.price_ttc ?? service?.price_ttc ?? 0;
      const discount = line.discount || 0;
      const total = (price - discount) * (line.qty || 1);
      return `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #eee;">${service?.name || 'Service'}</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">${line.qty || 1}</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">${price.toFixed(2)}€</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">${discount > 0 ? `-${discount.toFixed(2)}€` : '-'}</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right; font-weight: 600;">${total.toFixed(2)}€</td>
        </tr>
      `;
    }).join('');

    // Build products list
    const productsList = formData.product_lines.map(line => {
      const product = products.find(p => p.product_id === line.product_id);
      const price = line.price_ttc ?? product?.price_ttc ?? 0;
      const total = price * (line.qty || 1);
      return `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #eee;">${product?.name || 'Produit'}</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">${line.qty || 1}</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">${price.toFixed(2)}€</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">-</td>
          <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right; font-weight: 600;">${total.toFixed(2)}€</td>
        </tr>
      `;
    }).join('');

    const printContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Ticket de réparation #${ticketRef}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
            padding: 20px;
            max-width: 800px;
            margin: 0 auto;
            color: #1D1D1F;
          }
          .header { 
            text-align: center; 
            border-bottom: 2px solid #007AFF; 
            padding-bottom: 20px; 
            margin-bottom: 20px; 
          }
          .logo { font-size: 24px; font-weight: 700; color: #007AFF; }
          .subtitle { color: #86868B; font-size: 12px; margin-top: 4px; }
          .ticket-number { 
            font-size: 28px; 
            font-weight: 700; 
            margin: 15px 0;
            color: #1D1D1F;
          }
          .date { color: #86868B; font-size: 14px; }
          .section { margin-bottom: 20px; }
          .section-title { 
            font-size: 12px; 
            text-transform: uppercase; 
            color: #86868B; 
            margin-bottom: 8px;
            font-weight: 600;
            letter-spacing: 0.5px;
          }
          .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; }
          .info-box { 
            background: #F5F5F7; 
            padding: 15px; 
            border-radius: 10px; 
          }
          .info-label { font-size: 11px; color: #86868B; margin-bottom: 4px; }
          .info-value { font-size: 14px; font-weight: 500; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          th { 
            background: #F5F5F7; 
            padding: 10px 8px; 
            text-align: left; 
            font-size: 11px; 
            text-transform: uppercase;
            color: #86868B;
          }
          th:nth-child(2), th:nth-child(3), th:nth-child(4), th:nth-child(5) { text-align: center; }
          th:last-child { text-align: right; }
          .total-row { 
            background: #007AFF; 
            color: white; 
          }
          .total-row td { 
            padding: 12px 8px; 
            font-weight: 700; 
            font-size: 16px;
          }
          .status-badge {
            display: inline-block;
            padding: 4px 12px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 600;
          }
          .status-paid { background: #34C759; color: white; }
          .status-pending { background: #FF9500; color: white; }
          .signature-section {
            margin-top: 40px;
            padding-top: 20px;
            border-top: 1px dashed #ccc;
          }
          .signature-box {
            border: 1px solid #ccc;
            height: 80px;
            margin-top: 10px;
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .signature-box img {
            max-height: 70px;
            max-width: 200px;
          }
          .footer { 
            margin-top: 30px; 
            text-align: center; 
            color: #86868B; 
            font-size: 11px;
            padding-top: 20px;
            border-top: 1px solid #eee;
          }
          @media print {
            body { padding: 0; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="logo">Atelierpro37</div>
          <div class="subtitle">Gestion d'atelier de réparation</div>
          <div class="ticket-number">TICKET #${ticketRef}</div>
          <div class="date">${format(new Date(), 'EEEE d MMMM yyyy à HH:mm', { locale: fr })}</div>
        </div>

        <div class="info-grid">
          <div class="section">
            <div class="section-title">👤 Client</div>
            <div class="info-box">
              <div class="info-value">${selectedClient?.full_name || 'Non renseigné'}</div>
              ${selectedClient?.phone ? `<div style="color: #86868B; font-size: 13px; margin-top: 4px;">📞 ${selectedClient.phone}</div>` : ''}
              ${selectedClient?.email ? `<div style="color: #86868B; font-size: 13px;">✉️ ${selectedClient.email}</div>` : ''}
              ${selectedClient?.address ? `<div style="color: #86868B; font-size: 13px; margin-top: 4px;">📍 ${selectedClient.address}</div>` : ''}
              ${selectedClient?.city ? `<div style="color: #86868B; font-size: 13px;">${selectedClient.postal_code || ''} ${selectedClient.city}</div>` : ''}
            </div>
          </div>

          <div class="section">
            <div class="section-title">📱 Appareil</div>
            <div class="info-box">
              <div class="info-value">${selectedDeviceModel ? `${selectedDeviceModel.brand} ${selectedDeviceModel.model_name}` : 'Non renseigné'}</div>
              ${formData.device_imei ? `<div style="color: #86868B; font-size: 13px; margin-top: 4px;">IMEI: ${formData.device_imei}</div>` : ''}
              ${formData.accessories ? `<div style="color: #86868B; font-size: 13px; margin-top: 4px;">Accessoires: ${formData.accessories}</div>` : ''}
            </div>
          </div>
        </div>

        <div class="info-grid" style="margin-top: 15px;">
          <div class="section">
            <div class="section-title">📋 Statut</div>
            <div class="info-box">
              <div class="info-value">${statusLabel}</div>
            </div>
          </div>
          <div class="section">
            <div class="section-title">💳 Paiement</div>
            <div class="info-box">
              <span class="status-badge ${formData.payment_status === 'paid' ? 'status-paid' : 'status-pending'}">${paymentLabel}</span>
            </div>
          </div>
        </div>

        ${(servicesList || productsList) ? `
        <div class="section" style="margin-top: 20px;">
          <div class="section-title">🔧 Détail de l'intervention</div>
          <table>
            <thead>
              <tr>
                <th>Désignation</th>
                <th>Qté</th>
                <th>Prix unit.</th>
                <th>Remise</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              ${servicesList}
              ${productsList}
              <tr class="total-row">
                <td colspan="4" style="text-align: right;">TOTAL TTC</td>
                <td style="text-align: right;">${formData.total_ttc.toFixed(2)}€</td>
              </tr>
            </tbody>
          </table>
        </div>
        ` : ''}

        ${formData.notes ? `
        <div class="section" style="margin-top: 20px;">
          <div class="section-title">📝 Notes</div>
          <div class="info-box">
            <div style="font-size: 13px; white-space: pre-wrap;">${formData.notes}</div>
          </div>
        </div>
        ` : ''}

        <div class="signature-section">
          <div class="info-grid">
            <div>
              <div class="section-title">Signature client</div>
              <div class="signature-box">
                ${formData.signature ? `<img src="${formData.signature}" alt="Signature" />` : '<span style="color: #86868B; font-size: 12px;">Signature</span>'}
              </div>
            </div>
            <div>
              <div class="section-title">Signature technicien</div>
              <div class="signature-box">
                <span style="color: #86868B; font-size: 12px;">Signature</span>
              </div>
            </div>
          </div>
        </div>

        <div class="footer">
          <p>Merci de votre confiance • Atelierpro37</p>
          <p style="margin-top: 5px;">Document généré le ${format(new Date(), 'dd/MM/yyyy à HH:mm', { locale: fr })}</p>
        </div>
      </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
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
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">
                    {isEditing ? 'VENTE' : 'Nouvelle vente'}
                  </h1>
                  {ticketRef && (
                    <span className="text-sm bg-[#007AFF]/10 text-[#007AFF] px-3 py-1 rounded-full font-semibold">
                      #{ticketRef}
                    </span>
                  )}
                </div>
                <p className="text-[#86868B] text-sm mt-1">
                  {isEditing ? 'Modifier les détails du ticket' : 'Créer une nouvelle intervention'}
                </p>
              </div>
            </div>

            {/* Status & Payment selectors */}
            <div className="flex items-center gap-4">
              <div>
                <Label className="text-xs text-[#86868B] mb-1 block">Statut</Label>
                <Select value={formData.status} onValueChange={(v) => setFormData(prev => ({ ...prev, status: v }))}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map(s => (
                      <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-[#86868B] mb-1 block">Paiement</Label>
                <Select value={formData.payment_status} onValueChange={(v) => setFormData(prev => ({ ...prev, payment_status: v }))}>
                  <SelectTrigger className={`w-36 ${formData.payment_status === 'paid' ? 'border-green-500' : 'border-orange-500'}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">En attente</SelectItem>
                    <SelectItem value="paid">Payé</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {isEditing && (
                <Button
                  data-testid="print-ticket-btn"
                  onClick={handlePrint}
                  variant="outline"
                  className="h-10 px-4 rounded-xl border-[#007AFF] text-[#007AFF] hover:bg-[#007AFF]/5"
                >
                  <Printer className="w-4 h-4 mr-2" />
                  Imprimer
                </Button>
              )}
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
            {/* Services Section - FIRST */}
            <AccordionItem value="services" className="card-default border-0">
              <AccordionTrigger className="hover:no-underline px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#FF9500]/10 rounded-xl flex items-center justify-center">
                    <Wrench className="w-5 h-5 text-[#FF9500]" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-[#1D1D1F]">Services</h3>
                    <p className="text-sm text-[#86868B]">
                      {formData.service_lines.length > 0
                        ? `${formData.service_lines.length} service(s) • ${getTotalDuration()} min`
                        : 'Ajouter des services'}
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6 pb-6">
                <div className="space-y-4">
                  {formData.service_lines.map(line => {
                    const service = services.find(s => s.service_id === line.service_id);
                    if (!service) return null;
                    return (
                      <div key={service.service_id} className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl">
                        <div className="flex-1">
                          <p className="font-medium text-[#1D1D1F]">{service.name}</p>
                          <p className="text-sm text-[#86868B]">{line.duration_minutes || service.duration_minutes} min</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <Input
                            type="number"
                            min="1"
                            value={line.qty}
                            onChange={(e) => updateServiceLine(service.service_id, 'qty', parseInt(e.target.value) || 1)}
                            className="w-16 h-9 text-center input-apple"
                          />
                          <div className="flex items-center gap-1">
                            <Euro className="w-4 h-4 text-[#86868B]" />
                            <Input
                              type="number"
                              step="0.01"
                              value={line.price_ttc ?? service.price_ttc}
                              onChange={(e) => updateServiceLine(service.service_id, 'price_ttc', parseFloat(e.target.value) || 0)}
                              className="w-24 h-9 text-right input-apple"
                            />
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="text-xs text-[#86868B]">-</span>
                            <Input
                              type="number"
                              step="0.01"
                              value={line.discount || 0}
                              onChange={(e) => updateServiceLine(service.service_id, 'discount', parseFloat(e.target.value) || 0)}
                              className="w-20 h-9 text-right input-apple"
                              placeholder="Remise"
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

                  <Select onValueChange={addService}>
                    <SelectTrigger className="h-12 bg-gray-50 border-transparent rounded-xl">
                      <SelectValue placeholder="+ Ajouter un service" />
                    </SelectTrigger>
                    <SelectContent>
                      {services
                        .filter(s => !formData.service_lines.find(fs => fs.service_id === s.service_id))
                        .map(service => (
                          <SelectItem key={service.service_id} value={service.service_id}>
                            <div className="flex items-center justify-between w-full">
                              <span>{service.name}</span>
                              <span className="text-[#007AFF] ml-4">{service.price_ttc?.toFixed(2)}€</span>
                            </div>
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              </AccordionContent>
            </AccordionItem>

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
                      {selectedClient ? selectedClient.full_name : 'Ajouter un client'}
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6 pb-6">
                <div className="space-y-4">
                  {selectedClient ? (
                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                      <div>
                        <p className="font-medium text-[#1D1D1F]">{selectedClient.full_name}</p>
                        <p className="text-sm text-[#86868B]">{selectedClient.phone || selectedClient.email || 'Pas de contact'}</p>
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
                                  setClientForm({ full_name: clientSearch, phone: '', email: '' });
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
                                    {client.full_name?.substring(0, 2).toUpperCase()}
                                  </span>
                                </div>
                                <div>
                                  <p className="font-medium text-[#1D1D1F]">{client.full_name}</p>
                                  <p className="text-xs text-[#86868B]">{client.phone || client.email}</p>
                                </div>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                      {/* Always visible "New client" button */}
                      <Button
                        data-testid="new-client-btn"
                        onClick={() => {
                          setClientForm({ full_name: clientSearch || '', phone: '', email: '' });
                          setShowClientModal(true);
                          setShowClientSuggestions(false);
                        }}
                        variant="outline"
                        className="w-full mt-3 h-11 rounded-xl border-dashed border-[#007AFF] text-[#007AFF] hover:bg-[#007AFF]/5"
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Nouveau client
                      </Button>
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
                      {selectedDeviceModel ? `${selectedDeviceModel.brand} ${selectedDeviceModel.model_name}` : 'Sélectionner un modèle'}
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6 pb-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Modèle d'appareil</Label>
                    <Select 
                      value={formData.device_model_id || ''} 
                      onValueChange={(v) => {
                        setFormData(prev => ({ ...prev, device_model_id: v }));
                        setSelectedDeviceModel(deviceModels.find(m => m.model_id === v));
                      }}
                    >
                      <SelectTrigger className="h-12 bg-gray-50 border-transparent rounded-xl">
                        <SelectValue placeholder="Sélectionner un modèle" />
                      </SelectTrigger>
                      <SelectContent>
                        {deviceModels.map(model => (
                          <SelectItem key={model.model_id} value={model.model_id}>
                            {model.brand} {model.model_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>IMEI</Label>
                      <Input
                        value={formData.device_imei}
                        onChange={(e) => setFormData(prev => ({ ...prev, device_imei: e.target.value.replace(/\D/g, '') }))}
                        placeholder="Numérique uniquement"
                        className="input-apple"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Type de code</Label>
                      <Select value={formData.device_code_type} onValueChange={(v) => setFormData(prev => ({ ...prev, device_code_type: v, device_code: '' }))}>
                        <SelectTrigger className="input-apple">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="numeric">Numérique</SelectItem>
                          <SelectItem value="alpha">Alphanumérique</SelectItem>
                          <SelectItem value="pattern">Schéma</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {formData.device_code_type === 'pattern' ? (
                    <div className="space-y-2">
                      <Label>Schéma de déverrouillage</Label>
                      <PatternLock
                        value={formData.device_code}
                        onChange={(pattern) => setFormData(prev => ({ ...prev, device_code: pattern }))}
                        minDots={3}
                      />
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Label>Code appareil</Label>
                      <Input
                        value={formData.device_code}
                        onChange={(e) => {
                          const val = formData.device_code_type === 'numeric'
                            ? e.target.value.replace(/\D/g, '')
                            : e.target.value;
                          setFormData(prev => ({ ...prev, device_code: val }));
                        }}
                        placeholder={formData.device_code_type === 'numeric' ? 'Ex: 123456' : 'Ex: Abc123'}
                        className="input-apple"
                      />
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Scheduling Section */}
            <AccordionItem value="scheduling" className="card-default border-0">
              <AccordionTrigger className="hover:no-underline px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#FF3B30]/10 rounded-xl flex items-center justify-center">
                    <CalendarIcon className="w-5 h-5 text-[#FF3B30]" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-[#1D1D1F]">Planification</h3>
                    <p className="text-sm text-[#86868B]">
                      {formData.scheduled_start
                        ? format(formData.scheduled_start, 'dd MMM yyyy', { locale: fr })
                        : 'Définir une date'}
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6 pb-6">
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Date de début</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-full justify-start text-left h-12 bg-gray-50 border-transparent rounded-xl">
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {formData.scheduled_start
                              ? format(formData.scheduled_start, 'PPP', { locale: fr })
                              : 'Sélectionner'}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                          <Calendar
                            mode="single"
                            selected={formData.scheduled_start}
                            onSelect={(date) => setFormData(prev => ({ ...prev, scheduled_start: date }))}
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
                            {formData.scheduled_end
                              ? format(formData.scheduled_end, 'PPP', { locale: fr })
                              : 'Sélectionner'}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                          <Calendar
                            mode="single"
                            selected={formData.scheduled_end}
                            onSelect={(date) => setFormData(prev => ({ ...prev, scheduled_end: date }))}
                            locale={fr}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                    <span className="text-sm text-[#86868B]">Durée estimée</span>
                    <span className="font-medium text-[#1D1D1F]">{getTotalDuration()} min</span>
                  </div>
                  <Button variant="outline" onClick={() => navigate('/agenda')} className="w-full">
                    <LinkIcon className="w-4 h-4 mr-2" />
                    Voir l'agenda
                  </Button>
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Products Section */}
            <AccordionItem value="products" className="card-default border-0">
              <AccordionTrigger className="hover:no-underline px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#5856D6]/10 rounded-xl flex items-center justify-center">
                    <Package className="w-5 h-5 text-[#5856D6]" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-[#1D1D1F]">Produits</h3>
                    <p className="text-sm text-[#86868B]">
                      {formData.product_lines.length > 0
                        ? `${formData.product_lines.length} produit(s)`
                        : 'Ajouter des produits'}
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6 pb-6">
                <div className="space-y-4">
                  {formData.product_lines.map(line => {
                    const product = products.find(p => p.product_id === line.product_id);
                    if (!product) return null;
                    return (
                      <div key={product.product_id} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                        <div className="flex-1">
                          <p className="font-medium text-[#1D1D1F]">{product.name}</p>
                          <p className="text-sm text-[#86868B]">{product.price_ttc?.toFixed(2)}€/unité</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <Input
                            type="number"
                            min="1"
                            value={line.qty}
                            onChange={(e) => updateProductQty(product.product_id, e.target.value)}
                            className="w-20 h-9 text-center input-apple"
                          />
                          <span className="font-medium text-[#007AFF] w-20 text-right">
                            {((line.price_ttc ?? product.price_ttc) * line.qty).toFixed(2)}€
                          </span>
                          <Button
                            variant="ghost"
                            onClick={() => removeProduct(product.product_id)}
                            className="text-[#FF3B30] h-9 w-9 p-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}

                  <Select onValueChange={addProduct}>
                    <SelectTrigger className="h-12 bg-gray-50 border-transparent rounded-xl">
                      <SelectValue placeholder="+ Ajouter un produit" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map(product => (
                        <SelectItem key={product.product_id} value={product.product_id}>
                          <div className="flex items-center justify-between w-full">
                            <span>{product.name}</span>
                            <span className="text-[#007AFF] ml-4">{product.price_ttc?.toFixed(2)}€</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Documents / Invoice Section */}
            <AccordionItem value="documents" className="card-default border-0">
              <AccordionTrigger className="hover:no-underline px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#AF52DE]/10 rounded-xl flex items-center justify-center">
                    <Receipt className="w-5 h-5 text-[#AF52DE]" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-[#1D1D1F]">Documents</h3>
                    <p className="text-sm text-[#86868B]">
                      {invoice ? `Facture ${invoice.invoice_number}` : 'Générer une facture'}
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6 pb-6">
                {invoice ? (
                  <div className="p-4 bg-gray-50 rounded-xl">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-[#1D1D1F]">{invoice.invoice_number}</p>
                        <p className="text-sm text-[#86868B]">
                          Créée le {format(new Date(invoice.created_at), 'dd/MM/yyyy', { locale: fr })}
                        </p>
                      </div>
                      <span className="text-xl font-semibold text-[#007AFF]">{invoice.total_ttc?.toFixed(2)}€</span>
                    </div>
                  </div>
                ) : (
                  <Button onClick={handleGenerateInvoice} disabled={!isEditing} className="w-full btn-primary">
                    <Receipt className="w-4 h-4 mr-2" />
                    Générer une facture
                  </Button>
                )}
              </AccordionContent>
            </AccordionItem>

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

            {/* Notes & Agent Section */}
            <AccordionItem value="notes" className="card-default border-0">
              <AccordionTrigger className="hover:no-underline px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center">
                    <FileText className="w-5 h-5 text-[#86868B]" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-[#1D1D1F]">Notes & Agent</h3>
                    <p className="text-sm text-[#86868B]">Notes internes et assignation</p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-6 pb-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Agent assigné</Label>
                    <Select 
                      value={formData.assigned_agent_id || 'none'} 
                      onValueChange={(v) => setFormData(prev => ({ ...prev, assigned_agent_id: v === 'none' ? null : v }))}
                    >
                      <SelectTrigger className="input-apple">
                        <SelectValue placeholder="Sélectionner un agent" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Non assigné</SelectItem>
                        {users.filter(u => u.user_id).map(u => (
                          <SelectItem key={u.user_id} value={u.user_id}>
                            {u.full_name || u.email || 'Agent'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Notes internes</Label>
                    <Textarea
                      value={formData.notes}
                      onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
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
              data-testid="save-ticket-btn"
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
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Création rapide client</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateClient}>
            <div className="space-y-4 py-4 max-h-[70vh] overflow-y-auto">
              <div className="space-y-2">
                <Label>Nom complet *</Label>
                <Input
                  data-testid="client-name-input"
                  value={clientForm.full_name}
                  onChange={(e) => setClientForm({ ...clientForm, full_name: e.target.value })}
                  required
                  placeholder="Ex: Jean Dupont"
                  className="input-apple"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Téléphone</Label>
                  <Input
                    data-testid="client-phone-input"
                    value={clientForm.phone}
                    onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })}
                    placeholder="Ex: 06 12 34 56 78"
                    className="input-apple"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input
                    data-testid="client-email-input"
                    type="email"
                    value={clientForm.email}
                    onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })}
                    placeholder="Ex: client@email.com"
                    className="input-apple"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Adresse</Label>
                <Input
                  data-testid="client-address-input"
                  value={clientForm.address}
                  onChange={(e) => setClientForm({ ...clientForm, address: e.target.value })}
                  placeholder="Ex: 12 rue de la Paix"
                  className="input-apple"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Code postal</Label>
                  <Input
                    data-testid="client-postal-input"
                    value={clientForm.postal_code}
                    onChange={(e) => setClientForm({ ...clientForm, postal_code: e.target.value })}
                    placeholder="Ex: 75001"
                    className="input-apple"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Ville</Label>
                  <Input
                    data-testid="client-city-input"
                    value={clientForm.city}
                    onChange={(e) => setClientForm({ ...clientForm, city: e.target.value })}
                    placeholder="Ex: Paris"
                    className="input-apple"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Pays</Label>
                <Input
                  data-testid="client-country-input"
                  value={clientForm.country}
                  onChange={(e) => setClientForm({ ...clientForm, country: e.target.value })}
                  placeholder="Ex: France"
                  className="input-apple"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowClientModal(false)}>
                Annuler
              </Button>
              <Button data-testid="create-client-submit-btn" type="submit" className="bg-[#007AFF] hover:bg-[#0062CC]">
                Créer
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
