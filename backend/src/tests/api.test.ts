import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

const app = createApp();

describe('TripKhata Backend API', () => {
  const uniqueEmail = `test-${Date.now()}@tripkhata.app`;
  const friendEmail = `friend-${Date.now()}@tripkhata.app`;
  let accessToken = '';
  let refreshToken = '';
  let friendToken = '';
  let tripId = '';
  let inviteCode = '';
  let ownerMemberId = '';
  let friendMemberId = '';

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    if (tripId) {
      await prisma.trip.deleteMany({ where: { id: tripId } });
    }
    await prisma.user.deleteMany({
      where: { email: { in: [uniqueEmail, friendEmail] } },
    });
    await prisma.$disconnect();
  });

  it('responds healthy on GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('registers a user and returns JWT + refresh token', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Rohit Tester',
      email: uniqueEmail,
      password: 'password123',
      upiId: 'rohit@okaxis',
    });

    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();
    expect(res.body.user.email).toBe(uniqueEmail);
    accessToken = res.body.accessToken;
    refreshToken = res.body.refreshToken;
  });

  it('rotates refresh token via POST /api/auth/refresh', async () => {
    const res = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken });

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).not.toBe(refreshToken);
    accessToken = res.body.accessToken;
    refreshToken = res.body.refreshToken;
  });

  it('creates a trip and auto-links owner member', async () => {
    const res = await request(app)
      .post('/api/trips')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Spiti Valley Test',
        destination: 'Himachal Pradesh',
        startDate: '2026-08-01',
        endDate: '2026-08-06',
        baseCurrency: 'INR',
        budgetPaise: 5000000,
        members: [{ name: 'Priya Friend' }],
      });

    expect(res.status).toBe(201);
    tripId = res.body.trip.id;
    inviteCode = res.body.trip.inviteCode;
    expect(res.body.trip.members.length).toBe(2);
    ownerMemberId = res.body.trip.members[0].id;
    friendMemberId = res.body.trip.members[1].id;
  });

  it('allows a second user to join via invite code and claim a member slot', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Priya Account',
      email: friendEmail,
      password: 'password123',
    });
    expect(reg.status).toBe(201);
    friendToken = reg.body.accessToken;

    const joinRes = await request(app)
      .post(`/api/trips/join/${inviteCode}`)
      .set('Authorization', `Bearer ${friendToken}`)
      .send({ claimMemberId: friendMemberId });

    expect(joinRes.status).toBe(200);
    const claimed = joinRes.body.trip.members.find(
      (m: { id: string }) => m.id === friendMemberId
    );
    expect(claimed.userId).toBe(reg.body.user.id);
  });

  it('enforces integer paise split invariants on expense creation', async () => {
    const invalidRes = await request(app)
      .post(`/api/trips/${tripId}/expenses`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        description: 'Mismatched Dinner',
        category: 'food',
        totalPaise: 100000,
        originalCurrency: 'INR',
        originalAmount: 1000,
        exchangeRateToINR: 1,
        date: '2026-08-02',
        splitType: 'EQUAL',
        payers: [{ memberId: ownerMemberId, amountPaise: 100000 }],
        splits: [
          { memberId: ownerMemberId, amountPaise: 40000, isIncluded: true },
          { memberId: friendMemberId, amountPaise: 50000, isIncluded: true },
        ],
      });
    expect(invalidRes.status).toBe(400);

    const validRes = await request(app)
      .post(`/api/trips/${tripId}/expenses`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        description: 'Highway Dhaba Lunch',
        category: 'food',
        totalPaise: 100000,
        originalCurrency: 'INR',
        originalAmount: 1000,
        exchangeRateToINR: 1,
        date: '2026-08-02',
        splitType: 'EQUAL',
        payers: [{ memberId: ownerMemberId, amountPaise: 100000 }],
        splits: [
          { memberId: ownerMemberId, amountPaise: 50000, isIncluded: true },
          { memberId: friendMemberId, amountPaise: 50000, isIncluded: true },
        ],
      });
    expect(validRes.status).toBe(201);
  });

  it('computes authoritative settlement transfers and updates after payment', async () => {
    const settleBefore = await request(app)
      .get(`/api/trips/${tripId}/settlement`)
      .set('Authorization', `Bearer ${friendToken}`);

    expect(settleBefore.status).toBe(200);
    expect(settleBefore.body.simplifiedTransfers).toEqual([
      {
        fromMemberId: friendMemberId,
        toMemberId: ownerMemberId,
        amountPaise: 50000,
      },
    ]);

    const payRes = await request(app)
      .post(`/api/trips/${tripId}/payments`)
      .set('Authorization', `Bearer ${friendToken}`)
      .send({
        fromMemberId: friendMemberId,
        toMemberId: ownerMemberId,
        amountPaise: 50000,
        date: '2026-08-03',
        paymentMethod: 'UPI',
      });
    expect(payRes.status).toBe(201);

    const settleAfter = await request(app)
      .get(`/api/trips/${tripId}/settlement`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(settleAfter.status).toBe(200);
    expect(settleAfter.body.simplifiedTransfers).toEqual([]);
  });
});
