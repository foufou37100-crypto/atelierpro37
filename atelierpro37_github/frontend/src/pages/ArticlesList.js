import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import Sidebar from '@/components/Sidebar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Plus, Search, Edit2, Trash2, Package, Euro, AlertCircle } from 'lucide-react';

export default function ArticlesList() {
  const { api } = useAuth();
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingArticle, setEditingArticle] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    price: '',
    stock: ''
  });

  const fetchArticles = async () => {
    try {
      const response = await api.get('/articles', { params: { search } });
      setArticles(response.data);
    } catch (error) {
      toast.error('Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchArticles();
  }, [search]);

  const resetForm = () => {
    setFormData({ name: '', price: '', stock: '' });
    setEditingArticle(null);
  };

  const openCreateModal = () => {
    resetForm();
    setShowModal(true);
  };

  const openEditModal = (article) => {
    setEditingArticle(article);
    setFormData({
      name: article.name || '',
      price: article.price?.toString() || '',
      stock: article.stock?.toString() || '0'
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const data = {
      name: formData.name,
      price: parseFloat(formData.price) || 0,
      stock: parseInt(formData.stock) || 0
    };

    try {
      if (editingArticle) {
        await api.put(`/articles/${editingArticle.article_id}`, data);
        toast.success('Article modifié');
      } else {
        await api.post('/articles', data);
        toast.success('Article créé');
      }
      setShowModal(false);
      fetchArticles();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Erreur');
    }
  };

  const handleDelete = async (articleId) => {
    if (!window.confirm('Supprimer cet article ?')) return;
    try {
      await api.delete(`/articles/${articleId}`);
      toast.success('Article supprimé');
      fetchArticles();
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
              <h1 className="text-2xl font-semibold text-[#1D1D1F] tracking-tight">Articles</h1>
              <p className="text-[#86868B] text-sm mt-1">{articles.length} article(s)</p>
            </div>
            <Button
              data-testid="create-article-btn"
              onClick={openCreateModal}
              className="bg-[#007AFF] hover:bg-[#0062CC] text-white rounded-full px-6 h-11 font-medium"
            >
              <Plus className="w-5 h-5 mr-2" />
              Nouvel article
            </Button>
          </div>
        </header>

        <div className="p-8">
          {/* Search */}
          <div className="mb-6 search-input-container">
            <Search className="w-5 h-5" />
            <Input
              data-testid="search-articles-input"
              placeholder="Rechercher un article..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-12 h-12 bg-white border-gray-200 rounded-xl max-w-md"
            />
          </div>

          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="w-10 h-10 border-4 border-[#007AFF] border-t-transparent rounded-full spinner"></div>
            </div>
          ) : articles.length === 0 ? (
            <div className="card-default text-center py-12">
              <Package className="w-12 h-12 text-[#AEAEB2] mx-auto mb-4" />
              <p className="text-[#86868B] mb-4">Aucun article trouvé</p>
              <Button onClick={openCreateModal} className="btn-primary">
                <Plus className="w-4 h-4 mr-2" />
                Créer un article
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {articles.map((article) => (
                <div key={article.article_id} className="card-interactive">
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-10 h-10 bg-[#34C759]/10 rounded-xl flex items-center justify-center">
                      <Package className="w-5 h-5 text-[#34C759]" />
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditModal(article)}
                        className="text-[#007AFF] h-8 w-8 p-0"
                      >
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(article.article_id)}
                        className="text-[#FF3B30] h-8 w-8 p-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  <h3 className="font-semibold text-[#1D1D1F] mb-3 line-clamp-2">{article.name}</h3>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 font-semibold text-[#007AFF]">
                      <Euro className="w-4 h-4" />
                      {article.price?.toFixed(2)}
                    </div>
                    <div className={`flex items-center gap-1 text-sm ${
                      article.stock <= 0 ? 'text-[#FF3B30]' : 
                      article.stock < 5 ? 'text-[#FF9500]' : 'text-[#34C759]'
                    }`}>
                      {article.stock <= 0 && <AlertCircle className="w-4 h-4" />}
                      Stock: {article.stock}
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
              {editingArticle ? 'Modifier l\'article' : 'Nouvel article'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Nom de l'article *</Label>
                <Input
                  data-testid="article-name-input"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ex: Coque iPhone 15"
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
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    placeholder="0.00"
                    required
                    className="input-apple"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Stock</Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                    placeholder="0"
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
                {editingArticle ? 'Modifier' : 'Créer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
