// Tests de l'API sur une base SQLite temporaire : `npm test`.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from '../server.js';
import { prisma } from '../lib/prisma.js';
import { DEMO, seed } from '../prisma/seed.js';

let server;
let base;

before(async () => {
  await seed();
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  if (server)
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  await prisma.$disconnect();
});

async function call(method, path, { body, token } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, data: await response.json() };
}

async function login({ email, password }) {
  const { data } = await call('POST', '/auth/login', {
    body: { email, password },
  });
  return data.token;
}

test('la liste des activités donne les places restantes', async () => {
  const { status, data } = await call('GET', '/activities');
  assert.equal(status, 200);
  const git = data.find((a) => a.slug === 'git-github');
  assert.equal(git.remaining, 12);
  assert.equal(git.status, 'open');
  assert.equal(data.find((a) => a.slug === 'hack-night').status, 'full');
  assert.equal(data.find((a) => a.slug === 'react-a-z').status, 'started');
});

test('les filtres par type, disponibilité et recherche fonctionnent', async () => {
  const workshops = (await call('GET', '/activities?type=workshop')).data;
  assert.ok(
    workshops.length === 3 && workshops.every((a) => a.type === 'workshop'),
  );
  const open = (await call('GET', '/activities?available=1')).data;
  assert.ok(open.every((a) => a.status === 'open'));
  const search = (await call('GET', '/activities?q=securite')).data;
  assert.deepEqual(
    search.map((a) => a.slug),
    ['initiation-ctf'],
  );
});

test('un mauvais mot de passe est refusé', async () => {
  const { status } = await call('POST', '/auth/login', {
    body: { email: DEMO.member.email, password: 'faux' },
  });
  assert.equal(status, 401);
});

test('un visiteur ne peut pas réserver', async () => {
  const { status } = await call(
    'POST',
    '/activities/initiation-ctf/reservations',
  );
  assert.equal(status, 401);
});

test('un membre réserve une place, une seule fois, puis l’annule', async () => {
  const token = await login(DEMO.member);
  const first = await call('POST', '/activities/initiation-ctf/reservations', {
    token,
  });
  assert.equal(first.status, 201);
  assert.equal(first.data.registration.status, 'CONFIRMED');
  assert.match(first.data.registration.code, /^SC2-WS-\d{4}$/);

  const second = await call('POST', '/activities/initiation-ctf/reservations', {
    token,
  });
  assert.equal(second.status, 409);

  const detail = await call('GET', '/activities/initiation-ctf', { token });
  assert.equal(detail.data.remaining, 8);
  assert.equal(detail.data.myRegistration.code, first.data.registration.code);

  const cancelled = await call(
    'DELETE',
    `/me/reservations/${first.data.registration.id}`,
    { token },
  );
  assert.equal(cancelled.status, 200);
  assert.equal(
    (await call('GET', '/activities/initiation-ctf')).data.remaining,
    9,
  );
});

test('une activité complète place le membre en liste d’attente', async () => {
  const token = await login(DEMO.member);
  const { status, data } = await call(
    'POST',
    '/activities/hack-night/reservations',
    { token },
  );
  assert.equal(status, 201);
  assert.equal(data.registration.status, 'WAITLIST');
  assert.equal((await call('GET', '/activities/hack-night')).data.taken, 60);
});

test('la demande d’adhésion est validée champ par champ', async () => {
  const bad = await call('POST', '/auth/adhesion', {
    body: {
      firstName: 'A',
      lastName: 'Test',
      email: 'a@gmail.com',
      password: 'court',
      level: '',
      poles: [],
    },
  });
  assert.equal(bad.status, 400);
  assert.deepEqual(Object.keys(bad.data.fields).sort(), [
    'email',
    'firstName',
    'level',
    'password',
    'poles',
  ]);
});

test('adhésion : demande, connexion refusée, validation par le bureau, connexion acceptée', async () => {
  const candidate = {
    firstName: 'Salma',
    lastName: 'Gharbi',
    email: 'salma.gharbi@supcom.tn',
    password: 'motdepasse1',
    level: '1re année Tronc commun',
    poles: ['Cybersécurité'],
    motivation: '',
  };
  assert.equal(
    (await call('POST', '/auth/adhesion', { body: candidate })).status,
    201,
  );
  assert.equal(
    (await call('POST', '/auth/adhesion', { body: candidate })).status,
    409,
  );
  assert.equal(
    (await call('POST', '/auth/login', { body: candidate })).status,
    403,
  );

  const memberToken = await login(DEMO.member);
  assert.equal(
    (await call('GET', '/admin/overview', { token: memberToken })).status,
    403,
  );

  const adminToken = await login(DEMO.admin);
  const overview = (await call('GET', '/admin/overview', { token: adminToken }))
    .data;
  const request = overview.requests.find((r) => r.email === candidate.email);
  assert.ok(request);

  const decision = await call('PATCH', `/admin/adhesions/${request.id}`, {
    token: adminToken,
    body: { decision: 'ACTIVE' },
  });
  assert.equal(decision.status, 200);

  const session = await call('POST', '/auth/login', { body: candidate });
  assert.equal(session.status, 200);
  const dashboard = await call('GET', '/me/dashboard', {
    token: session.data.token,
  });
  assert.equal(dashboard.data.payment.status, 'PENDING');
  assert.equal(dashboard.data.user.passwordHash, undefined);
});

test('le trésorier modifie le statut d’une cotisation', async () => {
  const adminToken = await login(DEMO.admin);
  const { students } = (
    await call('GET', '/admin/overview', { token: adminToken })
  ).data;
  const unpaid = students.find((s) => s.paymentStatus === 'UNPAID');
  const { status } = await call('PATCH', `/admin/payments/${unpaid.id}`, {
    token: adminToken,
    body: { status: 'PAID' },
  });
  assert.equal(status, 200);
  const after = (
    await call('GET', '/admin/overview', { token: adminToken })
  ).data.students.find((s) => s.id === unpaid.id);
  assert.equal(after.paymentStatus, 'PAID');
});

test('le formulaire de contact refuse un message trop court', async () => {
  const bad = await call('POST', '/contact', {
    body: {
      name: 'Ali',
      email: 'ali@supcom.tn',
      subject: 'Question',
      message: 'court',
    },
  });
  assert.equal(bad.status, 400);
  const ok = await call('POST', '/contact', {
    body: {
      name: 'Ali',
      email: 'ali@supcom.tn',
      subject: 'Question',
      message: 'Bonjour, une question sur le club.',
    },
  });
  assert.equal(ok.status, 201);
});

test('le membre choisit sa place, ne peut pas prendre une place occupée, puis en change', async () => {
  const token = await login(DEMO.member);
  const before = (await call('GET', '/activities/initiation-ctf', { token }))
    .data;
  assert.equal(before.takenSeats.length, before.taken);

  const occupied = before.takenSeats[0];
  const refused = await call('POST', '/activities/initiation-ctf/reservations', {
    token,
    body: { seat: occupied },
  });
  assert.equal(refused.status, 409);

  const tooFar = await call('POST', '/activities/initiation-ctf/reservations', {
    token,
    body: { seat: before.capacity + 1 },
  });
  assert.equal(tooFar.status, 400);

  const free = Array.from({ length: before.capacity }, (_, i) => i + 1).filter(
    (seat) => !before.takenSeats.includes(seat),
  );
  const booked = await call('POST', '/activities/initiation-ctf/reservations', {
    token,
    body: { seat: free[0] },
  });
  assert.equal(booked.status, 201);
  assert.equal(booked.data.registration.seat, free[0]);

  const detail = (await call('GET', '/activities/initiation-ctf', { token }))
    .data;
  assert.equal(detail.myRegistration.seat, free[0]);
  assert.ok(detail.takenSeats.includes(free[0]));

  const moveToTaken = await call(
    'PATCH',
    `/me/reservations/${booked.data.registration.id}/seat`,
    { token, body: { seat: occupied } },
  );
  assert.equal(moveToTaken.status, 409);

  const moved = await call(
    'PATCH',
    `/me/reservations/${booked.data.registration.id}/seat`,
    { token, body: { seat: free[1] } },
  );
  assert.equal(moved.status, 200);
  const afterMove = (await call('GET', '/activities/initiation-ctf', { token }))
    .data;
  assert.equal(afterMove.myRegistration.seat, free[1]);
  assert.ok(!afterMove.takenSeats.includes(free[0]));

  await call('DELETE', `/me/reservations/${booked.data.registration.id}`, {
    token,
  });
});

test('sans choix, la première place libre est attribuée', async () => {
  const token = await login(DEMO.member);
  const { takenSeats, capacity } = (
    await call('GET', '/activities/initiation-ctf')
  ).data;
  const expected = Array.from({ length: capacity }, (_, i) => i + 1).find(
    (seat) => !takenSeats.includes(seat),
  );
  const { data } = await call('POST', '/activities/initiation-ctf/reservations', {
    token,
  });
  assert.equal(data.registration.seat, expected);
  await call('DELETE', `/me/reservations/${data.registration.id}`, { token });
});

const newWorkshop = {
  type: 'workshop',
  title: 'Docker pour les débutants',
  summary: 'Conteneuriser une application web pas à pas.',
  description:
    'Un atelier pour comprendre les images, les conteneurs et docker compose.',
  date: '2027-03-13',
  startTime: '14h00',
  endTime: '17h00',
  location: 'Salle B12, bâtiment B',
  capacity: 2,
  pole: 'Développement web',
  level: 'Niveau débutant',
  duration: '3 heures',
  bring: 'Ordinateur portable',
  outcomes: ['Écrire un Dockerfile', 'Lancer plusieurs services'],
  sessions: [],
};

test('seul le bureau peut créer une activité', async () => {
  const anonymous = await call('POST', '/admin/activities', {
    body: newWorkshop,
  });
  assert.equal(anonymous.status, 401);
  const member = await call('POST', '/admin/activities', {
    token: await login(DEMO.member),
    body: newWorkshop,
  });
  assert.equal(member.status, 403);
});

test('le bureau ajoute un workshop, le modifie dans le calendrier puis le supprime', async () => {
  const adminToken = await login(DEMO.admin);

  const invalid = await call('POST', '/admin/activities', {
    token: adminToken,
    body: { ...newWorkshop, title: '', endTime: '13h00' },
  });
  assert.equal(invalid.status, 400);
  assert.ok(invalid.data.fields.title);
  assert.ok(invalid.data.fields.endTime);

  const created = await call('POST', '/admin/activities', {
    token: adminToken,
    body: newWorkshop,
  });
  assert.equal(created.status, 201);
  const { id, slug } = created.data.activity;
  assert.equal(slug, 'docker-pour-les-debutants');
  assert.ok(
    (await call('GET', '/activities?type=workshop')).data.some(
      (a) => a.slug === slug,
    ),
  );

  // Deux membres remplissent la salle, un troisième attend.
  const memberToken = await login(DEMO.member);
  await call('POST', `/activities/${slug}/reservations`, {
    token: memberToken,
    body: { seat: 2 },
  });
  const others = await prisma.user.findMany({
    where: { membershipStatus: 'ACTIVE', role: 'MEMBER' },
    select: { id: true },
    take: 4,
    orderBy: { id: 'asc' },
  });
  const memberId = (await call('GET', '/auth/me', { token: memberToken }))
    .data.user.id;
  const [first, second] = others.filter((u) => u.id !== memberId);
  await prisma.registration.create({
    data: {
      userId: first.id,
      activityId: id,
      code: 'SC2-WS-TEST1',
      status: 'CONFIRMED',
      seat: 1,
    },
  });
  await prisma.registration.create({
    data: {
      userId: second.id,
      activityId: id,
      code: 'SC2-WS-TEST2',
      status: 'WAITLIST',
    },
  });

  const tooSmall = await call('PUT', `/admin/activities/${id}`, {
    token: adminToken,
    body: { ...newWorkshop, capacity: 1 },
  });
  assert.equal(tooSmall.status, 400);
  assert.ok(tooSmall.data.fields.capacity);

  const moved = await call('PUT', `/admin/activities/${id}`, {
    token: adminToken,
    body: {
      ...newWorkshop,
      title: 'Docker et Compose',
      date: '2027-03-20',
      capacity: 3,
    },
  });
  assert.equal(moved.status, 200);
  assert.equal(moved.data.activity.date, '2027-03-20');
  assert.equal(moved.data.activity.slug, 'docker-et-compose');
  // La place ajoutée revient à la personne en attente.
  assert.equal(moved.data.activity.taken, 3);
  const promoted = await prisma.registration.findFirst({
    where: { activityId: id, userId: second.id },
  });
  assert.equal(promoted.status, 'CONFIRMED');
  assert.equal(promoted.seat, 3);

  const removed = await call('DELETE', `/admin/activities/${id}`, {
    token: adminToken,
  });
  assert.equal(removed.status, 200);
  assert.equal(
    (await call('GET', '/activities/docker-et-compose')).status,
    404,
  );
});

test('une formation prend la date de sa première séance', async () => {
  const adminToken = await login(DEMO.admin);
  const { status, data } = await call('POST', '/admin/activities', {
    token: adminToken,
    body: {
      ...newWorkshop,
      type: 'formation',
      title: 'Formation Docker',
      date: '2027-01-01',
      sessions: ['2027-04-14', '2027-04-07', '2027-04-21'],
    },
  });
  assert.equal(status, 201);
  assert.equal(data.activity.date, '2027-04-07');
  assert.deepEqual(data.activity.sessions, [
    '2027-04-07',
    '2027-04-14',
    '2027-04-21',
  ]);
  await call('DELETE', `/admin/activities/${data.activity.id}`, {
    token: adminToken,
  });
});
