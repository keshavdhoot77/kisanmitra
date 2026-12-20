import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MapPin, Shield, Star, Share2, AlertTriangle, Package, MessageCircle, X } from 'lucide-react';
import toast from 'react-hot-toast';
import PriceReferenceWidget from '../components/dashboard/PriceReferenceWidget';
import { useAuth } from '../contexts/AuthContext';
import { getListing } from '../services/listings';
import { createOffer, getOffersForListing, getMyOffers, acceptOffer, rejectOffer, counterOffer, acceptCounterOffer } from '../services/offers';
import { sendMessage } from '../services/chat';
import { toMediaUrl } from '../services/api';

const ListingDetail = () => {
  const { id } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const [listing, setListing] = useState(null);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [offerQuantity, setOfferQuantity] = useState('');
  const [offerPrice, setOfferPrice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [counteringOffer, setCounteringOffer] = useState(null);
  const [counterPrice, setCounterPrice] = useState('');
  const [counterQuantity, setCounterQuantity] = useState('');
  const [counterMessage, setCounterMessage] = useState('');
  const [counterSubmitting, setCounterSubmitting] = useState(false);
  const isOwner = Boolean(listing && user && String(listing.seller?._id || listing.seller) === String(user._id));
  const isMachine = listing?.category === 'machinery';
  const priceUnit = listing?.priceUnit || listing?.unit;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await getListing(id);
      setListing(data.data);
      setOfferPrice(String(data.data.price));
      setOfferQuantity(data.data.category === 'machinery' ? '1' : '');
    } catch (error) { toast.error(error.response?.data?.message || t('listing.loadError', 'Could not load listing.')); }
    finally { setLoading(false); }
  }, [id, t]);

  const loadOffers = useCallback(async () => {
    if (!listing || !isAuthenticated) return;
    try {
      if (isOwner) { const { data } = await getOffersForListing(id); setOffers(data.data || []); }
      else { const { data } = await getMyOffers(); setOffers((data.data || []).filter((offer) => String(offer.listing?._id || offer.listing) === String(id))); }
    }
    catch (error) { toast.error(error.response?.data?.message || t('offers.loadError', 'Could not load offers.')); }
  }, [id, listing, isOwner, isAuthenticated, t]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadOffers(); }, [loadOffers]);

  const submitOffer = async (event) => {
    event.preventDefault();
    if (!isAuthenticated) return navigate('/login');
    setSubmitting(true);
    try {
      await createOffer({ listing: id, price: Number(offerPrice), quantity: isMachine ? 1 : Number(offerQuantity), unit: listing.unit });
      toast.success(t('offers.sent', 'Your offer was sent to the seller.'));
      setOfferQuantity(isMachine ? '1' : '');
    } catch (error) { toast.error(error.response?.data?.message || t('offers.submitError', 'Could not submit offer.')); }
    finally { setSubmitting(false); }
  };

  const contactSeller = async () => {
    if (!isAuthenticated) return navigate('/login');
    try {
      const { data } = await sendMessage({ recipientId: listing.seller._id, listingId: listing._id, text: `Hello, I’m interested in your listing: ${listing.title}` });
      // The API returns a populated Message; its `conversation` field is the
      // conversation ID. Falling back to the message ID opens an invalid chat.
      const conversationId = data.data?.conversation?._id || data.data?.conversation || data.data?.conversationId;
      if (conversationId) navigate(`/chat/${conversationId}`);
      else navigate('/chat');
    } catch (error) { toast.error(error.response?.data?.message || t('chat.start_error', 'Could not start a conversation.')); }
  };

  const runOfferAction = async (action, offer) => {
    try {
      if (action === 'accept') await acceptOffer(offer._id);
      if (action === 'reject') await rejectOffer(offer._id);
      toast.success(action === 'accept' ? t('offers.acceptedOrderCreated', 'Offer accepted and order created.') : t(`offers.action.${action}`, `Offer ${action}ed.`));
      await loadOffers();
      if (action === 'accept') await load();
    } catch (error) { toast.error(error.response?.data?.message || t(`offers.actionError.${action}`, `Could not ${action} offer.`)); }
  };

  const openCounterForm = (offer) => {
    setCounteringOffer(offer);
    setCounterPrice(String(offer.counterOffer?.price ?? offer.price));
    setCounterQuantity(String(isMachine ? 1 : offer.counterOffer?.quantity ?? offer.quantity));
    setCounterMessage('');
  };

  const submitCounterOffer = async (event) => {
    event.preventDefault();
    const price = Number(counterPrice);
    const quantity = isMachine ? 1 : Number(counterQuantity);
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(quantity) || quantity <= 0 || quantity > listing.quantity) {
      toast.error(t('offers.counterValidation', 'Enter a valid price and an available quantity.'));
      return;
    }
    setCounterSubmitting(true);
    try {
      await counterOffer(counteringOffer._id, { price, quantity, message: counterMessage.trim() });
      toast.success(t('offers.counterSent', 'Counteroffer sent.'));
      setCounteringOffer(null);
      await loadOffers();
    } catch (error) {
      toast.error(error.response?.data?.message || t('offers.counterError', 'Could not send the counteroffer.'));
    } finally { setCounterSubmitting(false); }
  };

  if (loading) return <div className="min-h-[50vh] grid place-items-center text-primary-700">{t('listing.loading', 'Loading listing…')}</div>;
  if (!listing) return <div className="min-h-[50vh] grid place-items-center">{t('listing.notFound', 'Listing not found.')}</div>;
  const seller = listing.seller || {};
  const location = listing.location || {};
  const locationText = [location.village, location.taluka, location.district, location.state].filter(Boolean).join(', ') || 'Location not provided';

  return (
    <div className="min-h-screen bg-earth-50 py-8"><div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="flex justify-between items-center mb-6"><p className="text-sm text-gray-500"><Link to="/marketplace">{t('nav.marketplace', 'Marketplace')}</Link> / {t(`categories.${listing.category}`, listing.category)} / <span className="text-gray-900">{listing.title}</span></p><button onClick={() => navigator.share?.({ title: listing.title, url: window.location.href })} className="flex items-center gap-2 px-4 py-2 bg-white rounded-xl border"><Share2 size={18} /> {t('common.share', 'Share')}</button></div>
      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white p-4 rounded-3xl border"><div className="aspect-video bg-earth-100 rounded-2xl overflow-hidden flex items-center justify-center">{listing.images?.[0] ? <img src={toMediaUrl(listing.images[0])} alt={listing.title} className="w-full h-full object-cover" /> : <span className="text-6xl">🌾</span>}</div></div>
          <section className="bg-white p-6 sm:p-8 rounded-3xl border">
            <div className="flex gap-2 mb-3"><span className="px-3 py-1 bg-primary-100 text-primary-700 rounded-lg text-sm font-bold uppercase">{t(`listing.${listing.transactionType}`, listing.transactionType)}</span>{listing.organic && <span className="px-3 py-1 bg-green-100 text-green-700 rounded-lg text-sm font-bold">{t('listing.organic', 'Organic')}</span>}</div>
            <h1 className="text-3xl font-bold mb-5">{listing.title}</h1>
            <div className="flex flex-wrap items-end gap-5 mb-6 pb-6 border-b"><div><div className="text-4xl font-black text-accent-600">₹{listing.price}</div><div className="text-gray-500">{t('common.per', 'per')} {t(`units.${priceUnit?.toLowerCase()}`, priceUnit)}</div></div>{!isMachine && <div className="bg-earth-50 px-4 py-2 rounded-xl"><div className="text-sm text-gray-500">{t('listing.availableQuantity', 'Available quantity')}</div><div className="text-xl font-bold">{listing.quantity} {t(`units.${listing.unit?.toLowerCase()}`, listing.unit)}</div></div>}{isMachine && <div className="bg-earth-50 px-4 py-2 rounded-xl"><div className="text-sm text-gray-500">{t('listing.oneMachine', 'One machine')}</div><div className="text-xl font-bold">{[listing.brand, listing.model].filter(Boolean).join(' ') || listing.title}</div></div>}</div>
            <div className="flex gap-2 text-gray-600 mb-6"><MapPin className="text-primary-600" />{locationText}</div>
            <h2 className="text-xl font-bold mb-2">{t('listing.description', 'Description')}</h2><p className="text-gray-700 whitespace-pre-line">{listing.description || t('listing.noDescription', 'No description provided.')}</p>
            <div className="grid sm:grid-cols-2 gap-4 mt-6">{(isMachine ? [[t('listing.brand', 'Brand'), listing.brand], [t('listing.model', 'Model'), listing.model], [t('listing.condition', 'Condition'), listing.condition && t(`listing.condition${listing.condition[0].toUpperCase()}${listing.condition.slice(1)}`, listing.condition)]] : [[t('listing.variety', 'Variety'), listing.variety], [t('listing.harvestDate', 'Harvest date'), listing.harvestDate], [t('listing.grade', 'Grade'), listing.grade]]).concat([[t('listing.views', 'Views'), listing.views]]).filter(([, value]) => value !== undefined && value !== '').map(([label, value]) => <div key={label} className="bg-earth-50 p-4 rounded-xl"><div className="text-sm text-gray-500">{label}</div><div className="font-semibold">{value}</div></div>)}</div>
          </section>
          {isAuthenticated && offers.length > 0 && <section className="bg-white p-6 rounded-3xl border"><h2 className="text-xl font-bold mb-4">{isOwner ? t('offers.received_count', 'Offers Received ({{count}})', { count: offers.length }) : t('offers.yourOffers', 'Your offers on this listing')}</h2><div className="space-y-3">{offers.map((offer) => {
            const lastCounteredBy = offer.counterOffer?.counteredBy || 'seller';
            const sellerCanRespond = isOwner && (offer.status === 'pending' || (offer.status === 'countered' && lastCounteredBy === 'buyer'));
            const buyerCanRespond = !isOwner && offer.status === 'countered' && lastCounteredBy === 'seller';
            const counterAvailable = sellerCanRespond || buyerCanRespond;
            return <div key={offer._id} className="flex flex-wrap items-center justify-between gap-3 border rounded-xl p-4"><div><div className="font-semibold">{isOwner ? offer.buyer?.name || t('offers.buyer', 'Buyer') : t('offers.yourOffer', 'Your offer')} · ₹{offer.price}/{t(`units.${priceUnit?.toLowerCase()}`, priceUnit)} · {isMachine ? t('listing.oneMachine', 'One machine') : `${offer.quantity} ${t(`units.${offer.unit?.toLowerCase()}`, offer.unit)}`}</div><div className="text-sm text-gray-500">{t(`offers.${offer.status}`, offer.status)}{offer.counterOffer?.price ? ` · ${t('offers.counter', 'Latest counter')} ₹${offer.counterOffer.price} ${t('common.for', 'for')} ${isMachine ? t('listing.oneMachine', 'one machine') : `${offer.counterOffer.quantity} ${t(`units.${offer.unit?.toLowerCase()}`, offer.unit)}`} · ${t(`offers.${lastCounteredBy}`, lastCounteredBy)}` : ''}{offer.counterOffer?.message ? ` · “${offer.counterOffer.message}”` : ''}</div></div>{counterAvailable && <div className="flex flex-wrap gap-2">{(sellerCanRespond || buyerCanRespond) && <button onClick={() => sellerCanRespond ? runOfferAction('accept', offer) : acceptCounterOffer(offer._id).then(() => { toast.success(t('offers.counterAccepted', 'Counter accepted; order created.')); loadOffers(); load(); }).catch((error) => toast.error(error.response?.data?.message || t('offers.acceptCounterError', 'Could not accept counter offer.')))} className="px-3 py-2 rounded-lg bg-green-600 text-white">{t('offers.acceptCounter', 'Accept')}</button>}<button onClick={() => openCounterForm(offer)} className="px-3 py-2 rounded-lg bg-primary-600 text-white">{t('offers.counter', 'Counter')}</button><button onClick={() => runOfferAction('reject', offer)} className="px-3 py-2 rounded-lg border text-red-600">{t('offers.reject', 'Reject')}</button></div>}</div>;
          })}</div></section>}
        </div>
        <aside className="space-y-6">
          {!isMachine && <PriceReferenceWidget category={listing.category} location={[location.state, location.district].filter(Boolean).join(',')} currentPrice={listing.price} unit={listing.unit} commodity={listing.title} />}
          <section className="bg-white p-6 rounded-3xl border"><h2 className="font-bold mb-4">{t('listing.sellerInformation', 'Seller information')}</h2><div className="flex items-center gap-3 mb-5"><div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-bold">{seller.name?.[0] || '?'}</div><div><div className="font-semibold flex items-center gap-1">{seller.name || t('orders.seller', 'Seller')}{seller.verifiedIdentity && <Shield size={15} className="text-green-600" />}</div><div className="flex items-center gap-1 text-sm text-gray-500"><Star size={14} className="text-yellow-500" />{seller.rating || t('profile.newSeller', 'New seller')}</div></div></div><button onClick={contactSeller} disabled={isOwner} className="w-full border-2 border-primary-600 text-primary-700 rounded-xl px-4 py-3 font-bold disabled:opacity-50"><MessageCircle className="inline mr-2" size={18} />{t('listing.contactSeller', 'Contact Seller')}</button></section>
          {!isOwner && listing.status === 'active' && <form onSubmit={submitOffer} className="bg-white p-6 rounded-3xl border border-t-4 border-t-accent-500"><h2 className="text-xl font-bold mb-2">{t('offers.make_an_offer', 'Make an offer')}</h2>{isMachine ? <p className="mb-3 rounded-xl bg-earth-50 p-3 text-sm">{t('listing.oneMachine', 'One machine')}</p> : <><label className="block text-sm font-semibold mb-1">{t('common.quantity', 'Quantity')} ({t(`units.${listing.unit?.toLowerCase()}`, listing.unit)})</label><input required min="0.01" max={listing.quantity} step="any" type="number" value={offerQuantity} onChange={(e) => setOfferQuantity(e.target.value)} className="w-full mb-3 border rounded-xl p-3"/></>}<label className="block text-sm font-semibold mb-1">{t('common.per', 'Price per')} {t(`units.${priceUnit?.toLowerCase()}`, priceUnit)} (₹)</label><input required min="0.01" step="any" type="number" value={offerPrice} onChange={(e) => setOfferPrice(e.target.value)} className="w-full mb-4 border rounded-xl p-3"/><button disabled={submitting} className="w-full rounded-xl p-3 font-bold bg-accent-600 text-white disabled:opacity-50">{submitting ? t('offers.sending', 'Sending…') : t('offers.submit_offer', 'Submit Offer')}</button></form>}
        </aside>
      </div>
      {counteringOffer && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !counterSubmitting) setCounteringOffer(null); }}>
        <form onSubmit={submitCounterOffer} className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl" aria-labelledby="counteroffer-title">
          <div className="flex items-start justify-between gap-4"><div><h2 id="counteroffer-title" className="text-xl font-bold">{t('offers.counterTitle', 'Make a counteroffer')}</h2><p className="mt-1 text-sm text-gray-500">{t('offers.counterDescription', 'Enter the price you would accept.')}</p></div><button type="button" onClick={() => setCounteringOffer(null)} disabled={counterSubmitting} aria-label={t('common.close', 'Close')} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 disabled:opacity-50"><X size={20} /></button></div>
          <label className="block"><span className="mb-1 block text-sm font-semibold">{t('offers.counterPrice', 'Counter price')} ({t(`units.${priceUnit?.toLowerCase()}`, priceUnit)}, ₹)</span><input autoFocus required type="number" min="0.01" step="any" value={counterPrice} onChange={(event) => setCounterPrice(event.target.value)} className="w-full rounded-xl border border-gray-300 px-3 py-2.5 focus:border-primary-500 focus:outline-none" /></label>
          {!isMachine && <label className="block"><span className="mb-1 block text-sm font-semibold">{t('common.quantity', 'Quantity')} ({t(`units.${listing.unit?.toLowerCase()}`, listing.unit)})</span><input required type="number" min="0.01" max={listing.quantity} step="any" value={counterQuantity} onChange={(event) => setCounterQuantity(event.target.value)} className="w-full rounded-xl border border-gray-300 px-3 py-2.5 focus:border-primary-500 focus:outline-none" /></label>}
          {isMachine && <p className="rounded-xl bg-earth-50 p-3 text-sm text-gray-600">{t('listing.oneMachine', 'One machine')}</p>}
          <label className="block"><span className="mb-1 block text-sm font-semibold">{t('offers.messageOptional', 'Message (optional)')}</span><textarea rows="3" maxLength={500} value={counterMessage} onChange={(event) => setCounterMessage(event.target.value)} placeholder={t('offers.counterMessagePlaceholder', 'Add a note for the buyer')} className="w-full rounded-xl border border-gray-300 px-3 py-2.5 focus:border-primary-500 focus:outline-none" /></label>
          <div className="flex justify-end gap-3 border-t pt-4"><button type="button" onClick={() => setCounteringOffer(null)} disabled={counterSubmitting} className="rounded-xl border px-4 py-2.5 font-semibold text-gray-700 disabled:opacity-50">{t('common.cancel', 'Cancel')}</button><button type="submit" disabled={counterSubmitting} className="rounded-xl bg-primary-600 px-4 py-2.5 font-semibold text-white disabled:opacity-50">{counterSubmitting ? t('common.saving', 'Sending…') : t('offers.sendCounter', 'Send counteroffer')}</button></div>
        </form>
      </div>}
    </div></div>
  );
};

export default ListingDetail;
