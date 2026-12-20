const express = require('express');
const request = require('supertest');
const { Listing, Offer, Notification } = require('../models');
const { createOffer } = require('../controllers/offerController');

const app = express();
app.use(express.json());
app.use((req, res, next) => {
  req.user = { _id: 'buyer', name: 'Buyer' };
  next();
});
app.post('/api/offers', createOffer);
app.use((err, req, res, next) => res.status(500).json({ message: err.message }));

const listing = () => ({
  _id: 'listing', seller: 'seller', status: 'active', quantity: 10, unit: 'KG',
});
const offer = () => ({ listing: 'listing', price: 50, quantity: 2, unit: 'KG' });
const post = body => request(app).post('/api/offers').send(body);

afterEach(() => jest.restoreAllMocks());

test('requires a listing, price and quantity', async () => {
  expect((await post({})).status).toBe(400);
});

test('rejects a nonpositive price', async () => {
  expect((await post({ ...offer(), price: 0 })).status).toBe(400);
});

test('rejects an inactive listing', async () => {
  jest.spyOn(Listing, 'findById').mockResolvedValue({ ...listing(), status: 'sold' });
  const response = await post(offer());
  expect(response.status).toBe(400);
  expect(response.body.message).toMatch(/active listings/);
});

test('rejects a quantity above available stock', async () => {
  jest.spyOn(Listing, 'findById').mockResolvedValue(listing());
  expect((await post({ ...offer(), quantity: 11 })).status).toBe(400);
});

test('rejects a mismatched unit', async () => {
  jest.spyOn(Listing, 'findById').mockResolvedValue(listing());
  expect((await post({ ...offer(), unit: 'Ton' })).status).toBe(400);
});

test('rejects an offer on the buyer’s own listing', async () => {
  jest.spyOn(Listing, 'findById').mockResolvedValue({ ...listing(), seller: 'buyer' });
  const response = await post(offer());
  expect(response.status).toBe(400);
  expect(response.body.message).toMatch(/own listing/);
});

test('creates an offer for an available listing', async () => {
  jest.spyOn(Listing, 'findById').mockResolvedValue(listing());
  jest.spyOn(Listing, 'findByIdAndUpdate').mockResolvedValue(null);
  jest.spyOn(Offer, 'create').mockResolvedValue({ _id: 'offer' });
  const populated = { _id: 'offer', unit: 'KG' };
  const query = { populate() { return this; }, then(resolve) { return Promise.resolve(populated).then(resolve); } };
  jest.spyOn(Offer, 'findById').mockReturnValue(query);
  jest.spyOn(Notification, 'create').mockResolvedValue(null);
  const response = await post(offer());
  expect(response.status).toBe(201);
  expect(response.body.data._id).toBe('offer');
});
