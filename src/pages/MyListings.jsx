import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Plus, Edit, Trash2, Eye, Package, Loader2, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { getMyListings, deleteListing, updateListing, uploadImages } from '../services/listings';
import { toMediaUrl } from '../services/api';
import Modal from '../components/common/Modal';
import ImageUploader from '../components/common/ImageUploader';

const categoryOptions = [
  ['agricultural-produce', 'agriculturalProduce'], ['plants-nursery', 'plantsNursery'],
  ['machinery', 'machinery'], ['services', 'services'], ['agri-inputs', 'agriInputs'],
  ['materials', 'materials'], ['transportation', 'transportation'], ['storage', 'storage'],
];

const MyListings = () => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('active');
  const [myListings, setMyListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingListing, setEditingListing] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [editImages, setEditImages] = useState([]);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const loadListings = async () => {
    setLoading(true);
    try {
      const { data } = await getMyListings();
      setMyListings((data.data || []).map((listing) => ({ ...listing, id: listing._id, qty: listing.quantity })));
      setError('');
    } catch (e) { setError(e.response?.data?.message || t('listing.loadMineError', 'Could not load your listings.')); }
    finally { setLoading(false); }
  };
  useEffect(() => { loadListings(); }, []);

  const tabs = [
    { id: 'all', label: t('common.all', 'All') },
    { id: 'active', label: t('listing.status.active', 'Active') },
    { id: 'draft', label: t('listing.status.draft', 'Drafts') },
    { id: 'sold', label: t('listing.status.sold', 'Sold') },
  ];

  const handleDelete = async (listing) => {
    if (!window.confirm(t('listing.confirmDelete', 'Delete “{{title}}”?', { title: listing.title }))) return;
    setDeletingId(listing.id);
    try {
      await deleteListing(listing.id);
      setMyListings((current) => current.filter((item) => item.id !== listing.id));
      toast.success(t('listing.deleted', 'Listing deleted'));
    } catch (e) { toast.error(e.response?.data?.message || t('listing.deleteError', 'Could not delete listing')); }
    finally { setDeletingId(null); }
  };
  const handleEdit = (listing) => {
    setEditingListing(listing);
    setEditForm({
      title: listing.title || '',
      description: listing.description || '',
      category: listing.category || 'agricultural-produce',
      subCategory: listing.subCategory || '',
      transactionType: listing.transactionType || 'sell',
      price: String(listing.price ?? ''),
      priceUnit: listing.priceUnit || listing.unit || 'KG',
      unit: listing.category === 'machinery' ? 'Piece' : listing.unit || 'KG',
      quantity: String(listing.category === 'machinery' ? 1 : listing.quantity ?? ''),
      brand: listing.brand || '',
      model: listing.model || '',
      condition: listing.condition || 'used',
      negotiable: listing.negotiable ?? true,
      variety: listing.variety || '',
      harvestDate: listing.harvestDate || '',
      grade: listing.grade || 'A',
      organic: Boolean(listing.organic),
      location: {
        state: listing.location?.state || '',
        district: listing.location?.district || '',
        taluka: listing.location?.taluka || '',
        village: listing.location?.village || '',
      },
    });
    setEditImages((listing.images || []).map((url, index) => ({ id: `saved-${index}`, url, preview: toMediaUrl(url) })));
  };

  const closeEditor = () => {
    if (savingEdit) return;
    setEditingListing(null);
    setEditForm(null);
    setEditImages([]);
  };

  const handleEditChange = (event) => {
    const { name, value, type, checked } = event.target;
    if (name.startsWith('location.')) {
      const field = name.slice('location.'.length);
      setEditForm((current) => ({ ...current, location: { ...current.location, [field]: value } }));
      return;
    }
    setEditForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };

  const saveEdit = async (event) => {
    event.preventDefault();
    const price = Number(editForm.price);
    const isMachine = editForm.category === 'machinery' && ['sell', 'rent'].includes(editForm.transactionType);
    const quantity = isMachine ? 1 : Number(editForm.quantity);
    if (!editForm.title.trim() || !Number.isFinite(price) || price <= 0 || !Number.isFinite(quantity) || quantity <= 0) {
      toast.error(t('listing.editValidation', 'Enter a title, a price greater than zero, and a quantity greater than zero.'));
      return;
    }
    setSavingEdit(true);
    let savedSuccessfully = false;
    try {
      const newFiles = editImages.filter((image) => image.file);
      let uploadedUrls = [];
      if (newFiles.length) {
        const data = new FormData();
        newFiles.forEach((image) => data.append('images', image.file));
        const uploadResult = await uploadImages(data);
        uploadedUrls = uploadResult.data.data.urls || [];
      }
      const keptUrls = editImages.filter((image) => !image.file).map((image) => image.url).filter(Boolean);
      const updated = await updateListing(editingListing.id, {
        ...editForm,
        title: editForm.title.trim(),
        price,
        quantity,
        unit: isMachine ? 'Piece' : editForm.unit,
        priceUnit: isMachine ? (editForm.transactionType === 'rent' ? editForm.priceUnit : 'Piece') : editForm.unit,
        images: [...keptUrls, ...uploadedUrls],
        location: Object.fromEntries(Object.entries(editForm.location).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value)),
      });
      const savedListing = updated.data.data;
      setMyListings((current) => current.map((item) => item.id === editingListing.id ? { ...savedListing, id: savedListing._id, qty: savedListing.quantity } : item));
      toast.success(t('listing.updated', 'Listing updated'));
      savedSuccessfully = true;
    } catch (e) { toast.error(e.response?.data?.message || t('listing.updateError', 'Could not update listing')); }
    finally { setSavingEdit(false); }
    if (savedSuccessfully) {
      setEditingListing(null);
      setEditForm(null);
      setEditImages([]);
    }
  };

  const filteredListings = activeTab === 'all' ? myListings : myListings.filter(l => l.status === activeTab);

  return (
    <div className="min-h-screen bg-earth-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <h1 className="text-3xl font-bold text-gray-900">{t('nav.myListings', 'My Listings')}</h1>
          <Link to="/create-listing" className="flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-xl font-bold shadow-sm transition-colors">
            <Plus size={20} /> {t('listing.createListing', 'Create New Listing')}
          </Link>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-6 scrollbar-hide">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-6 py-2.5 rounded-full font-bold whitespace-nowrap transition-colors ${
                activeTab === tab.id ? 'bg-gray-900 text-white shadow-md' : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Listings List */}
        {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}
        {loading ? <div className="rounded-3xl bg-white p-12 text-center">{t('listing.loadingMine', 'Loading your listings…')}</div> : filteredListings.length === 0 ? (
           <div className="bg-white rounded-3xl p-12 text-center shadow-sm border border-gray-100">
             <Package size={64} className="mx-auto text-gray-300 mb-4" />
             <h3 className="text-xl font-bold text-gray-900 mb-2">{t('common.noListingsFound', 'No listings found')}</h3>
             <p className="text-gray-500 mb-6">{t('listing.noMine', 'You don’t have any listings.')}</p>
           </div>
        ) : (
          <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-gray-600 text-sm uppercase tracking-wider">
                    <th className="p-4 font-bold">{t('listing.product', 'Product')}</th>
                    <th className="p-4 font-bold">{t('listing.priceAndQuantity', 'Price & quantity')}</th>
                    <th className="p-4 font-bold">{t('admin.performance', 'Performance')}</th>
                    <th className="p-4 font-bold">{t('common.status', 'Status')}</th>
                    <th className="p-4 font-bold text-right">{t('common.actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredListings.map(listing => (
                    <tr key={listing.id} className="hover:bg-earth-50 transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-4">
                          <div className="w-16 h-16 bg-earth-100 rounded-xl overflow-hidden flex items-center justify-center text-2xl flex-shrink-0">{listing.images?.[0] ? <img src={toMediaUrl(listing.images[0])} alt="" className="w-full h-full object-cover" /> : '🌾'}</div>
                          <div className="font-bold text-gray-900 text-lg">{listing.title}</div>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-accent-600 text-lg">₹{listing.price} / {listing.priceUnit || listing.unit}</div>
                        {listing.category === 'machinery' ? <div className="text-sm text-gray-500 font-medium">{[listing.brand, listing.model].filter(Boolean).join(' ') || t('listing.oneMachine', 'One machine')}{listing.condition ? ` · ${t(`listing.condition${listing.condition[0].toUpperCase()}${listing.condition.slice(1)}`, listing.condition)}` : ''}</div> : <div className="text-sm text-gray-500 font-medium">{t('common.quantityShort', 'Qty')}: {listing.qty} {t(`units.${listing.unit?.toLowerCase()}`, listing.unit)}</div>}
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col gap-1 text-sm font-medium">
                          <span className="text-primary-600 bg-primary-50 px-2 py-0.5 rounded-md inline-block w-max">{listing.offersCount || 0} {t('common.offers', 'Offers')}</span>
                          <span className="text-gray-500 flex items-center gap-1"><Eye size={14}/> {listing.views} {t('listing.views', 'Views')}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className={`px-3 py-1 rounded-full text-sm font-bold uppercase ${
                          listing.status === 'active' ? 'bg-green-100 text-green-700' :
                          listing.status === 'sold' ? 'bg-gray-100 text-gray-600' :
                          'bg-yellow-100 text-yellow-700'
                        }`}>
                          {t(`listing.status.${listing.status}`, listing.status)}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => handleEdit(listing)} title={t('common.edit', 'Edit')} aria-label={t('common.edit', 'Edit')} className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"><Edit size={20} /></button>
                          <Link to={`/listing/${listing.id}`} title={t('common.view', 'View')} aria-label={t('common.view', 'View')} className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"><Eye size={20} /></Link>
                          <button onClick={() => handleDelete(listing)} disabled={deletingId === listing.id} title={t('common.delete', 'Delete')} aria-label={t('common.delete', 'Delete')} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"><Trash2 size={20} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <Modal isOpen={Boolean(editingListing)} onClose={closeEditor} title={t('listing.editListing', 'Edit Listing')} size="xl">
        {editForm && (
          <form onSubmit={saveEdit} className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-sm font-semibold text-gray-700">{t('listing.title', 'Listing title')}</span>
                <input name="title" value={editForm.title} onChange={handleEditChange} required maxLength={150} className="w-full rounded-xl border border-gray-300 px-3 py-2.5" />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-sm font-semibold text-gray-700">{t('listing.description', 'Description')}</span>
                <textarea name="description" value={editForm.description} onChange={handleEditChange} rows={4} maxLength={3000} className="w-full rounded-xl border border-gray-300 px-3 py-2.5" />
              </label>
              {editForm.category === 'machinery' && ['sell', 'rent'].includes(editForm.transactionType) && <>
                <label className="block"><span className="mb-1 block text-sm font-semibold text-gray-700">{t('listing.brand', 'Brand')}</span><input name="brand" value={editForm.brand} onChange={handleEditChange} maxLength={100} className="w-full rounded-xl border border-gray-300 px-3 py-2.5" /></label>
                <label className="block"><span className="mb-1 block text-sm font-semibold text-gray-700">{t('listing.model', 'Model')}</span><input name="model" value={editForm.model} onChange={handleEditChange} maxLength={100} className="w-full rounded-xl border border-gray-300 px-3 py-2.5" /></label>
                <label className="block"><span className="mb-1 block text-sm font-semibold text-gray-700">{t('listing.condition', 'Condition')}</span><select name="condition" value={editForm.condition} onChange={handleEditChange} className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5">{['new', 'used', 'refurbished'].map((condition) => <option key={condition} value={condition}>{t(`listing.condition${condition[0].toUpperCase()}${condition.slice(1)}`, condition)}</option>)}</select></label>
              </>}
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-gray-700">{t('listing.category', 'Category')}</span>
                <select name="category" value={editForm.category} onChange={handleEditChange} className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5">
                  {categoryOptions.map(([value, translationKey]) => <option key={value} value={value}>{t(`categories.${translationKey}`, value)}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-gray-700">{t('listing.subCategory', 'Sub-Category')}</span>
                <input name="subCategory" value={editForm.subCategory} onChange={handleEditChange} className="w-full rounded-xl border border-gray-300 px-3 py-2.5" />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-gray-700">{t('listing.transactionType', 'Transaction Type')}</span>
                <select name="transactionType" value={editForm.transactionType} onChange={handleEditChange} className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5">
                  {['sell', 'buy', 'rent'].map((type) => <option key={type} value={type}>{t(`listing.${type}`, type)}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-gray-700">{t('listing.pricePerUnit', 'Price per unit')}</span>
                <input name="price" type="number" min="0.01" step="any" value={editForm.price} onChange={handleEditChange} required className="w-full rounded-xl border border-gray-300 px-3 py-2.5" />
              </label>
              {editForm.category === 'machinery' && editForm.transactionType === 'rent' ? <label className="block"><span className="mb-1 block text-sm font-semibold text-gray-700">{t('listing.rentalPeriod', 'Rental rate period')}</span><select name="priceUnit" value={editForm.priceUnit} onChange={handleEditChange} className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5">{['Day', 'Hour'].map((unit) => <option key={unit} value={unit}>{t(`units.${unit.toLowerCase()}`, unit)}</option>)}</select></label> : editForm.category === 'machinery' ? <div className="rounded-xl bg-gray-50 px-3 py-2.5 text-sm text-gray-600">{t('listing.oneMachine', 'One machine')}</div> : <>
                <label className="block"><span className="mb-1 block text-sm font-semibold text-gray-700">{t('listing.availableQuantity', 'Available quantity')}</span><input name="quantity" type="number" min="0.01" step="any" value={editForm.quantity} onChange={handleEditChange} required className="w-full rounded-xl border border-gray-300 px-3 py-2.5" /></label>
                <label className="block"><span className="mb-1 block text-sm font-semibold text-gray-700">{t('listing.unit', 'Unit')}</span><select name="unit" value={editForm.unit} onChange={handleEditChange} className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5">{['KG', 'Quintal', 'Ton', 'Piece', 'Day', 'Acre', 'Hour'].map((unit) => <option key={unit} value={unit}>{t(`units.${unit.toLowerCase()}`, unit)}</option>)}</select></label>
              </>}
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-gray-700">{t('listing.variety', 'Variety')}</span>
                <input name="variety" value={editForm.variety} onChange={handleEditChange} className="w-full rounded-xl border border-gray-300 px-3 py-2.5" />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-gray-700">{t('listing.harvestDate', 'Harvest Date')}</span>
                <input name="harvestDate" value={editForm.harvestDate} onChange={handleEditChange} className="w-full rounded-xl border border-gray-300 px-3 py-2.5" />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-gray-700">{t('listing.grade', 'Grade')}</span>
                <select name="grade" value={editForm.grade} onChange={handleEditChange} className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5">
                  {['A', 'B', 'C'].map((grade) => <option key={grade} value={grade}>{t(`listing.grade${grade}`, `Grade ${grade}`)}</option>)}
                </select>
              </label>
              <div className="sm:col-span-2 grid sm:grid-cols-2 gap-3">
                {['state', 'district', 'taluka', 'village'].map((field) => (
                  <label key={field} className="block">
                    <span className="mb-1 block text-sm font-semibold text-gray-700">{t(`location.${field}`, field)}</span>
                    <input name={`location.${field}`} value={editForm.location[field]} onChange={handleEditChange} className="w-full rounded-xl border border-gray-300 px-3 py-2.5" />
                  </label>
                ))}
              </div>
              <div className="sm:col-span-2 flex flex-wrap gap-5">
                <label className="flex items-center gap-2"><input type="checkbox" name="negotiable" checked={editForm.negotiable} onChange={handleEditChange} />{t('listing.negotiable', 'Negotiable')}</label>
                <label className="flex items-center gap-2"><input type="checkbox" name="organic" checked={editForm.organic} onChange={handleEditChange} />{t('listing.organic', 'Organic')}</label>
              </div>
              <div className="sm:col-span-2">
                <ImageUploader images={editImages} onChange={setEditImages} maxImages={5} label={t('listing.images', 'Images')} />
              </div>
            </div>
            <div className="flex justify-end gap-3 border-t pt-4">
              <button type="button" onClick={closeEditor} disabled={savingEdit} className="rounded-xl border border-gray-300 px-4 py-2.5 font-semibold text-gray-700 disabled:opacity-50">{t('common.cancel', 'Cancel')}</button>
              <button type="submit" disabled={savingEdit} className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 font-semibold text-white disabled:opacity-60">
                {savingEdit ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                {savingEdit ? t('common.saving', 'Saving…') : t('common.save', 'Save')}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default MyListings;
