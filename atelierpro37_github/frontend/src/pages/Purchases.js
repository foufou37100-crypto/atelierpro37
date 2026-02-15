import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import Sidebar from '@/components/Sidebar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  Plus, ShoppingBag, Euro, Calendar as CalendarIcon, Store, CreditCard,
  Upload, FileText, User, Trash2, Eye, Pencil, X, Image, File, Printer
} from 'lucide-react';

const PAYMENT_METHODS = [
  { id: 'cash', label: 'Espèces' },
  { id: 'card', label: 'Carte bancaire' },
  { id: 'transfer', label: 'Virement' },
  { id: 'check', label: 'Chèque' },
  { id: 'other', label: 'Autre' }
];

export default function Purchases() {
  const { api } = useAuth();
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [uploadingReceipt, setUploadingReceipt] = useState(null);
  const [uploadingId, setUploadingId] = useState(null);
  const receiptInputRef = useRef(null);
  const idInputRef = useRef(null);

  const [formData, setFormData] = useState({
    designation: '',
    supplier: '',
    amount: '',
    purchase_date: null,
    payment_method: 'cash',
    notes: ''
  });

  const fetchPurchases = async () => {
    try {
      const res = await api.get('/purchases');
      setPurchases(res.data);
    } catch (error) {
      toast.error('Erreur lors du chargement des achats');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPurchases();
  }, []);

  const resetForm = () => {
    setFormData({
      designation: '',
      supplier: '',
      amount: '',
      purchase_date: null,
      payment_method: 'cash',
      notes: ''
    });
    setEditingPurchase(null);
  };

  const openCreateModal = () => {
    resetForm();
    setShowModal(true);
  };

  const openEditModal = (purchase) => {
    setEditingPurchase(purchase);
    setFormData({
      designation: purchase.designation || '',
      supplier: purchase.supplier || '',
      amount: purchase.amount?.toString() || '',
      purchase_date: purchase.purchase_date ? new Date(purchase.purchase_date) : null,
      payment_method: purchase.payment_method || 'cash',
      notes: purchase.notes || ''
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.designation || !formData.amount) {
      toast.error('Veuillez remplir la désignation et le montant');
      return;
    }

    const payload = {
      ...formData,
      amount: parseFloat(formData.amount) || 0,
      purchase_date: formData.purchase_date?.toISOString() || null
    };

    try {
      if (editingPurchase) {
        await api.put(`/purchases/${editingPurchase.purchase_id}`, payload);
        toast.success('Achat mis à jour');
      } else {
        await api.post('/purchases', payload);
        toast.success('Achat créé');
      }
      setShowModal(false);
      resetForm();
      fetchPurchases();
    } catch (error) {
      toast.error('Erreur lors de l\'enregistrement');
    }
  };

  const handleDelete = async (purchaseId) => {
    if (!confirm('Supprimer cet achat ?')) return;
    
    try {
      await api.delete(`/purchases/${purchaseId}`);
      toast.success('Achat supprimé');
      fetchPurchases();
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  const handleFileUpload = async (purchaseId, file, type) => {
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      if (type === 'receipt') {
        setUploadingReceipt(purchaseId);
        await api.post(`/purchases/${purchaseId}/receipt-photo`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        toast.success('Justificatif uploadé');
      } else {
        setUploadingId(purchaseId);
        await api.post(`/purchases/${purchaseId}/id-photo`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        toast.success('Pièce d\'identité uploadée');
      }
      fetchPurchases();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Erreur lors de l\'upload');
    } finally {
      setUploadingReceipt(null);
      setUploadingId(null);
    }
  };

  const getPaymentMethodLabel = (method) => {
    return PAYMENT_METHODS.find(m => m.id === method)?.label || method;
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return format(new Date(dateStr), 'dd MMM yyyy', { locale: fr });
  };

  // Générer facture d'achat
  const handlePrintInvoice = (purchase) => {
    const invoiceNumber = `FA-${purchase.purchase_id.slice(-8).toUpperCase()}`;
    const paymentMethodLabel = getPaymentMethodLabel(purchase.payment_method);
    
    const printContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Facture d'achat ${invoiceNumber}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
            padding: 40px;
            max-width: 800px;
            margin: 0 auto;
            color: #1D1D1F;
          }
          .header { 
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            border-bottom: 2px solid #007AFF; 
            padding-bottom: 20px; 
            margin-bottom: 30px; 
          }
          .logo { font-size: 28px; font-weight: 700; color: #007AFF; }
          .subtitle { color: #86868B; font-size: 12px; margin-top: 4px; }
          .invoice-info { text-align: right; }
          .invoice-number { 
            font-size: 24px; 
            font-weight: 700; 
            color: #1D1D1F;
          }
          .invoice-date { color: #86868B; font-size: 14px; margin-top: 5px; }
          .badge {
            display: inline-block;
            padding: 6px 16px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 600;
            background: #FF9500;
            color: white;
            margin-top: 10px;
          }
          .section { margin-bottom: 25px; }
          .section-title { 
            font-size: 11px; 
            text-transform: uppercase; 
            color: #86868B; 
            margin-bottom: 10px;
            font-weight: 600;
            letter-spacing: 0.5px;
          }
          .info-box { 
            background: #F5F5F7; 
            padding: 20px; 
            border-radius: 12px; 
          }
          .info-row {
            display: flex;
            justify-content: space-between;
            padding: 8px 0;
            border-bottom: 1px solid #E5E5E5;
          }
          .info-row:last-child { border-bottom: none; }
          .info-label { color: #86868B; font-size: 14px; }
          .info-value { font-weight: 500; font-size: 14px; }
          .total-box {
            background: #007AFF;
            color: white;
            padding: 20px;
            border-radius: 12px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-top: 20px;
          }
          .total-label { font-size: 16px; }
          .total-amount { font-size: 28px; font-weight: 700; }
          .notes-box {
            background: #FFF9E6;
            border-left: 4px solid #FF9500;
            padding: 15px;
            border-radius: 0 12px 12px 0;
            margin-top: 20px;
          }
          .footer { 
            margin-top: 40px; 
            text-align: center; 
            color: #86868B; 
            font-size: 11px;
            padding-top: 20px;
            border-top: 1px solid #eee;
          }
          .signature-section {
            margin-top: 40px;
            display: flex;
            justify-content: space-between;
          }
          .signature-box {
            width: 45%;
          }
          .signature-line {
            border-bottom: 1px solid #ccc;
            height: 60px;
            margin-top: 10px;
          }
          @media print {
            body { padding: 20px; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="logo">Atelierpro37</div>
            <div class="subtitle">Gestion d'atelier de réparation</div>
          </div>
          <div class="invoice-info">
            <div class="invoice-number">${invoiceNumber}</div>
            <div class="invoice-date">Date: ${format(new Date(), 'dd MMMM yyyy', { locale: fr })}</div>
            <div class="badge">FACTURE D'ACHAT</div>
          </div>
        </div>

        <div class="section">
          <div class="section-title">📦 Désignation du matériel</div>
          <div class="info-box">
            <h2 style="font-size: 20px; margin-bottom: 10px;">${purchase.designation}</h2>
            ${purchase.supplier ? `<p style="color: #86868B;"><strong>Fournisseur:</strong> ${purchase.supplier}</p>` : ''}
          </div>
        </div>

        <div class="section">
          <div class="section-title">📋 Détails de l'achat</div>
          <div class="info-box">
            <div class="info-row">
              <span class="info-label">Date d'achat</span>
              <span class="info-value">${purchase.purchase_date ? format(new Date(purchase.purchase_date), 'dd MMMM yyyy', { locale: fr }) : 'Non spécifiée'}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Mode de paiement</span>
              <span class="info-value">${paymentMethodLabel}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Référence achat</span>
              <span class="info-value">${purchase.purchase_id}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Date d'enregistrement</span>
              <span class="info-value">${format(new Date(purchase.created_at), 'dd MMMM yyyy à HH:mm', { locale: fr })}</span>
            </div>
          </div>
        </div>

        <div class="total-box">
          <span class="total-label">MONTANT TOTAL</span>
          <span class="total-amount">${purchase.amount?.toFixed(2)} €</span>
        </div>

        ${purchase.notes ? `
        <div class="notes-box">
          <div class="section-title" style="margin-bottom: 8px;">📝 Notes</div>
          <p style="font-size: 14px; white-space: pre-wrap;">${purchase.notes}</p>
        </div>
        ` : ''}

        <div class="section" style="margin-top: 30px;">
          <div class="section-title">📎 Pièces jointes</div>
          <div class="info-box">
            <div class="info-row">
              <span class="info-label">Justificatif d'achat</span>
              <span class="info-value">${purchase.receipt_photo_url ? '✅ Joint' : '❌ Non joint'}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Pièce d'identité</span>
              <span class="info-value">${purchase.id_photo_url ? '✅ Joint' : '❌ Non joint'}</span>
            </div>
          </div>
        </div>

        <div class="signature-section">
          <div class="signature-box">
            <div class="section-title">Signature acheteur</div>
            <div class="signature-line"></div>
          </div>
          <div class="signature-box">
            <div class="section-title">Cachet de l'entreprise</div>
            <div class="signature-line"></div>
          </div>
        </div>

        <div class="footer">
          <p>Facture générée le ${format(new Date(), 'dd/MM/yyyy à HH:mm', { locale: fr })}</p>
          <p style="margin-top: 5px;">Atelierpro37 - Gestion d'atelier de réparation</p>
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

  return (
    <div className="flex min-h-screen bg-[#F5F5F7]">
      <Sidebar />

      <main className="flex-1 ml-64">
        {/* Header */}
        <header className="bg-white/80 backdrop-blur-xl border-b border-gray-100 sticky top-0 z-10">
          <div className="px-8 py-6 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">Achat de matériel</h1>
              <p className="text-[#86868B] text-sm mt-1">{purchases.length} achat(s) enregistré(s)</p>
            </div>
            <Button
              data-testid="create-purchase-btn"
              onClick={openCreateModal}
              className="bg-[#007AFF] hover:bg-[#0062CC] text-white rounded-full px-6 h-11 font-medium"
            >
              <Plus className="w-5 h-5 mr-2" />
              Nouvel achat
            </Button>
          </div>
        </header>

        {/* Content */}
        <div className="p-8">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="w-10 h-10 border-4 border-[#007AFF] border-t-transparent rounded-full spinner"></div>
            </div>
          ) : purchases.length === 0 ? (
            <div className="text-center py-16">
              <ShoppingBag className="w-16 h-16 text-[#86868B] mx-auto mb-4" />
              <h3 className="text-lg font-medium text-[#1D1D1F] mb-2">Aucun achat enregistré</h3>
              <p className="text-[#86868B] mb-6">Commencez par ajouter votre premier achat de matériel</p>
              <Button onClick={openCreateModal} className="bg-[#007AFF] hover:bg-[#0062CC] text-white">
                <Plus className="w-4 h-4 mr-2" />
                Nouvel achat
              </Button>
            </div>
          ) : (
            <div className="grid gap-4">
              {purchases.map(purchase => (
                <div key={purchase.purchase_id} className="card-default p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 bg-[#FF9500]/10 rounded-xl flex items-center justify-center">
                          <ShoppingBag className="w-5 h-5 text-[#FF9500]" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-[#1D1D1F]">{purchase.designation}</h3>
                          {purchase.supplier && (
                            <p className="text-sm text-[#86868B] flex items-center gap-1">
                              <Store className="w-3 h-3" />
                              {purchase.supplier}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-4 mt-4">
                        <div>
                          <p className="text-xs text-[#86868B]">Montant</p>
                          <p className="font-semibold text-[#007AFF] flex items-center gap-1">
                            <Euro className="w-4 h-4" />
                            {purchase.amount?.toFixed(2)}€
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-[#86868B]">Date d'achat</p>
                          <p className="font-medium text-[#1D1D1F] flex items-center gap-1">
                            <CalendarIcon className="w-4 h-4 text-[#86868B]" />
                            {formatDate(purchase.purchase_date)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-[#86868B]">Mode de paiement</p>
                          <p className="font-medium text-[#1D1D1F] flex items-center gap-1">
                            <CreditCard className="w-4 h-4 text-[#86868B]" />
                            {getPaymentMethodLabel(purchase.payment_method)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-[#86868B]">Créé le</p>
                          <p className="font-medium text-[#1D1D1F]">
                            {formatDate(purchase.created_at)}
                          </p>
                        </div>
                      </div>

                      {purchase.notes && (
                        <p className="mt-3 text-sm text-[#86868B] bg-gray-50 p-3 rounded-lg">
                          {purchase.notes}
                        </p>
                      )}

                      {/* Photos section */}
                      <div className="flex gap-4 mt-4">
                        {/* Receipt photo */}
                        <div className="flex-1">
                          <p className="text-xs text-[#86868B] mb-2">Justificatif d'achat</p>
                          {purchase.receipt_photo_url ? (
                            <a
                              href={`${process.env.REACT_APP_BACKEND_URL}${purchase.receipt_photo_url}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-2 p-2 bg-green-50 text-green-700 rounded-lg text-sm hover:bg-green-100"
                            >
                              <FileText className="w-4 h-4" />
                              Voir le justificatif
                            </a>
                          ) : (
                            <div>
                              <input
                                type="file"
                                ref={receiptInputRef}
                                className="hidden"
                                accept=".jpg,.jpeg,.png,.pdf"
                                onChange={(e) => handleFileUpload(purchase.purchase_id, e.target.files[0], 'receipt')}
                              />
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => receiptInputRef.current?.click()}
                                disabled={uploadingReceipt === purchase.purchase_id}
                                className="text-[#86868B]"
                              >
                                {uploadingReceipt === purchase.purchase_id ? (
                                  <span className="flex items-center gap-2">
                                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                                    Upload...
                                  </span>
                                ) : (
                                  <>
                                    <Upload className="w-4 h-4 mr-2" />
                                    Ajouter
                                  </>
                                )}
                              </Button>
                            </div>
                          )}
                        </div>

                        {/* ID photo */}
                        <div className="flex-1">
                          <p className="text-xs text-[#86868B] mb-2">Pièce d'identité</p>
                          {purchase.id_photo_url ? (
                            <a
                              href={`${process.env.REACT_APP_BACKEND_URL}${purchase.id_photo_url}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-2 p-2 bg-blue-50 text-blue-700 rounded-lg text-sm hover:bg-blue-100"
                            >
                              <User className="w-4 h-4" />
                              Voir la pièce d'identité
                            </a>
                          ) : (
                            <div>
                              <input
                                type="file"
                                ref={idInputRef}
                                className="hidden"
                                accept=".jpg,.jpeg,.png,.pdf"
                                onChange={(e) => handleFileUpload(purchase.purchase_id, e.target.files[0], 'id')}
                              />
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => idInputRef.current?.click()}
                                disabled={uploadingId === purchase.purchase_id}
                                className="text-[#86868B]"
                              >
                                {uploadingId === purchase.purchase_id ? (
                                  <span className="flex items-center gap-2">
                                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                                    Upload...
                                  </span>
                                ) : (
                                  <>
                                    <Upload className="w-4 h-4 mr-2" />
                                    Ajouter
                                  </>
                                )}
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 ml-4">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handlePrintInvoice(purchase)}
                        className="text-[#34C759]"
                        title="Générer facture"
                      >
                        <Printer className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditModal(purchase)}
                        className="text-[#007AFF]"
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(purchase.purchase_id)}
                        className="text-[#FF3B30]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Create/Edit Modal */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingPurchase ? 'Modifier l\'achat' : 'Nouvel achat de matériel'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Désignation du matériel *</Label>
                <Input
                  data-testid="purchase-designation-input"
                  value={formData.designation}
                  onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                  placeholder="Ex: Écran iPhone 14 Pro"
                  required
                  className="input-apple"
                />
              </div>

              <div className="space-y-2">
                <Label>Fournisseur</Label>
                <Input
                  data-testid="purchase-supplier-input"
                  value={formData.supplier}
                  onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
                  placeholder="Ex: MobileShop SARL"
                  className="input-apple"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Montant (€) *</Label>
                  <Input
                    data-testid="purchase-amount-input"
                    type="number"
                    step="0.01"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    placeholder="0.00"
                    required
                    className="input-apple"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Mode de paiement</Label>
                  <Select
                    value={formData.payment_method}
                    onValueChange={(v) => setFormData({ ...formData, payment_method: v })}
                  >
                    <SelectTrigger className="input-apple">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_METHODS.map(method => (
                        <SelectItem key={method.id} value={method.id}>
                          {method.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Date d'achat</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left h-11 bg-gray-50 border-transparent rounded-xl"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {formData.purchase_date
                        ? format(formData.purchase_date, 'PPP', { locale: fr })
                        : 'Sélectionner une date'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={formData.purchase_date}
                      onSelect={(date) => setFormData({ ...formData, purchase_date: date })}
                      locale={fr}
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Notes supplémentaires..."
                  className="min-h-20 bg-gray-50 border-transparent rounded-xl"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowModal(false)}>
                Annuler
              </Button>
              <Button type="submit" className="bg-[#007AFF] hover:bg-[#0062CC]">
                {editingPurchase ? 'Mettre à jour' : 'Créer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
