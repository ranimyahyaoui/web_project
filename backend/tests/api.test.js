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
  const forensics = data.find((a) => a.slug === 'intro-forensics');
  assert.equal(forensics.remaining, 12);
  assert.equal(forensics.status, 'open');
  assert.equal(data.find((a) => a.slug === 'ctf-weekend').status, 'full');
  assert.equal(data.find((a) => a.slug === 'formation-pentest-web').status, 'started');
});

test('les filtres par type, disponibilité et recherche fonctionnent', async () => {
  const workshops = (await call('GET', '/activities?type=workshop')).data;
  assert.ok(
    workshops.length === 3 && workshops.every((a) => a.type === 'workshop'),
  );
  const open = (await call('GET', '/activities?available=1')).data;
  assert.ok(open.every((a) => a.status === 'open'));
  const search = (await call('GET', '/activities?q=wireshark')).data;
  assert.deepEqual(
    search.map((a) => a.slug),
    ['wireshark-analyse-reseau'],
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
    '/activities/intro-cryptographie/reservations',
  );
  assert.equal(status, 401);
});

test('un membre réserve une place, une seule fois, puis l’annule', async () => {
  const token = await login(DEMO.member);
  const first = await call('POST', '/activities/intro-cryptographie/reservations', {
    token,
  });
  assert.equal(first.status, 201);
  assert.equal(first.data.registration.status, 'CONFIRMED');
  assert.match(first.data.registration.code, /^SC2-WS-\d{4}$/);

  const second = await call('POST', '/activities/intro-cryptographie/reservations', {
    token,
  });
  assert.equal(second.status, 409);

  const detail = await call('GET', '/activities/intro-cryptographie', { token });
  assert.equal(detail.data.remaining, 8);
  assert.equal(detail.data.myRegistration.code, first.data.registration.code);

  const cancelled = await call(
    'DELETE',
    `/me/reservations/${first.data.registration.id}`,
    { token },
  );
  assert.equal(cancelled.status, 200);
  assert.equal(
    (await call('GET', '/activities/intro-cryptographie')).data.remaining,
    9,
  );
});

test('une activité complète place le membre en liste d’attente', async () => {
  const token = await login(DEMO.member);
  const { status, data } = await call(
    'POST',
    '/activities/ctf-weekend/reservations',
    { token },
  );
  assert.equal(status, 201);
  assert.equal(data.registration.status, 'WAITLIST');
  assert.equal((await call('GET', '/activities/ctf-weekend')).data.taken, 60);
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
    level: '1re année',
    poles: ['Cryptographie'],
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

const newWorkshop = {
  type: 'workshop',
  title: 'Docker pour les débutants',
  summary: 'Conteneuriser une application web pas à pas.',
  description:
    'Un atelier pour comprendre les images, les conteneurs et docker compose.',
  date: '2027-03-13',
  startTime: '14h00',
  endTime: '17h00',
  location: 'Salle B315',
  capacity: 2,
  pole: 'Web & pentest',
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
      location: 'Amphi Ibn Rochd',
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

test('un bootcamp dure une journée ou deux jours consécutifs', async () => {
  const adminToken = await login(DEMO.admin);
  const bootcamp = { ...newWorkshop, type: 'bootcamp', title: 'Bootcamp OSINT', location: 'Amphi Ibn Rochd' };

  const spread = await call('POST', '/admin/activities', {
    token: adminToken,
    body: { ...bootcamp, sessions: ['2027-05-08', '2027-05-15'] },
  });
  assert.equal(spread.status, 400);
  assert.ok(spread.data.fields.sessions);

  const weekend = await call('POST', '/admin/activities', {
    token: adminToken,
    body: { ...bootcamp, date: '2027-05-08', sessions: ['2027-05-09', '2027-05-08'] },
  });
  assert.equal(weekend.status, 201);
  assert.equal(weekend.data.activity.date, '2027-05-08');

  const member = await call(
    'POST',
    `/activities/${weekend.data.activity.slug}/reservations`,
    { token: await login(DEMO.member) },
  );
  assert.match(member.data.registration.code, /^SC2-BC-\d{4}$/);

  await call('DELETE', `/admin/activities/${weekend.data.activity.id}`, {
    token: adminToken,
  });
});

test('une formation compte au moins deux séances', async () => {
  const { status, data } = await call('POST', '/admin/activities', {
    token: await login(DEMO.admin),
    body: {
      ...newWorkshop,
      type: 'formation',
      location: 'Amphi Ibn Rochd',
      sessions: ['2027-04-07'],
    },
  });
  assert.equal(status, 400);
  assert.ok(data.fields.sessions);
});

test('le programme d’une activité est enregistré dans l’ordre et vérifié', async () => {
  const adminToken = await login(DEMO.admin);
  const bootcamp = {
    ...newWorkshop,
    type: 'bootcamp',
    title: 'Bootcamp forensics',
    location: 'Amphi Ibn Rochd',
    date: '2027-06-05',
    sessions: ['2027-06-05', '2027-06-06'],
  };

  const wrongDay = await call('POST', '/admin/activities', {
    token: adminToken,
    body: { ...bootcamp, agenda: [{ day: 3, time: '09h00', title: 'Accueil' }] },
  });
  assert.equal(wrongDay.status, 400);
  assert.ok(wrongDay.data.fields.agenda);

  const created = await call('POST', '/admin/activities', {
    token: adminToken,
    body: {
      ...bootcamp,
      agenda: [
        { day: 2, time: '09h00', title: 'Lab pratique' },
        { day: 1, time: '14h00', title: 'Analyse de disque', detail: 'Image et métadonnées' },
        { day: 1, time: '09h00', title: 'Accueil' },
      ],
    },
  });
  assert.equal(created.status, 201);
  assert.deepEqual(
    created.data.activity.agenda.map((item) => `${item.day} ${item.time}`),
    ['1 09h00', '1 14h00', '2 09h00'],
  );
  assert.equal(created.data.activity.agenda[1].detail, 'Image et métadonnées');

  await call('DELETE', `/admin/activities/${created.data.activity.id}`, {
    token: adminToken,
  });
});

test('les ressources sont vérifiées et réservées aux activités pédagogiques', async () => {
  const adminToken = await login(DEMO.admin);
  const resources = [
    { stage: 'before', title: 'CryptoHack', url: 'https://cryptohack.org/' },
    { stage: 'during', title: 'Support de l’atelier', note: 'Distribué sur place.' },
  ];

  const badLink = await call('POST', '/admin/activities', {
    token: adminToken,
    body: { ...newWorkshop, resources: [{ stage: 'after', title: 'Lien', url: 'cryptohack.org' }] },
  });
  assert.equal(badLink.status, 400);
  assert.ok(badLink.data.fields.resources);

  const workshop = await call('POST', '/admin/activities', {
    token: adminToken,
    body: { ...newWorkshop, title: 'Workshop avec ressources', resources },
  });
  assert.equal(workshop.status, 201);
  assert.deepEqual(
    workshop.data.activity.resources.map((r) => [r.stage, r.url]),
    [
      ['before', 'https://cryptohack.org/'],
      ['during', ''],
    ],
  );

  const event = await call('POST', '/admin/activities', {
    token: adminToken,
    body: {
      ...newWorkshop,
      type: 'evenement',
      title: 'Soirée CTF',
      location: 'Bibliothèque',
      resources,
    },
  });
  assert.equal(event.status, 201);
  assert.deepEqual(event.data.activity.resources, []);

  for (const created of [workshop, event]) {
    await call('DELETE', `/admin/activities/${created.data.activity.id}`, {
      token: adminToken,
    });
  }
});

test('les activités passées quittent le programme mais restent dans les archives du membre', async () => {
  const pastSlugs = ['bootcamp-securite-linux', 'initiation-ctf', 'intro-osint'];
  const listed = (await call('GET', '/activities')).data.map((a) => a.slug);
  assert.ok(pastSlugs.every((slug) => !listed.includes(slug)));

  const detail = await call('GET', '/activities/intro-osint');
  assert.equal(detail.status, 200);
  assert.equal(detail.data.status, 'past');

  const { reservations } = (
    await call('GET', '/me/dashboard', { token: await login(DEMO.member) })
  ).data;
  const attended = reservations
    .filter((r) => r.activity.status === 'past' && r.status === 'CONFIRMED')
    .map((r) => r.activity.slug)
    .sort();
  assert.deepEqual(attended, pastSlugs);

  const refused = await call('POST', '/activities/intro-osint/reservations', {
    token: await login(DEMO.member),
  });
  assert.equal(refused.status, 409);
});

test('une réservation ne s’annule plus une fois l’activité commencée ou terminée', async () => {
  const token = await login(DEMO.member);
  const { reservations } = (await call('GET', '/me/dashboard', { token })).data;
  for (const slug of ['intro-osint', 'formation-pentest-web']) {
    const reservation = reservations.find((r) => r.activity.slug === slug);
    const { status } = await call('DELETE', `/me/reservations/${reservation.id}`, { token });
    assert.equal(status, 409);
  }
});

test('le calendrier peut demander les activités passées', async () => {
  const upcoming = (await call('GET', '/activities')).data;
  const all = (await call('GET', '/activities?past=1')).data;
  assert.ok(upcoming.every((a) => a.status !== 'past'));
  assert.ok(all.some((a) => a.slug === 'intro-osint' && a.status === 'past'));
  assert.equal(all.length, upcoming.length + 3);
});

test('le bureau compte douze membres, tous administrateurs du site', async () => {
  const { data: board } = await call('GET', '/board');
  assert.equal(board.length, 12);
  assert.deepEqual(
    [...new Set(board.map((m) => m.team))],
    ['Direction', 'Équipe technique', 'Équipe communauté', 'Équipe communication', 'Équipe gestion'],
  );
  assert.ok(board.every((m) => /^[a-z]+\.[a-z]+@supcom\.tn$/.test(m.email)));
  assert.ok(board.every((m) => m.photo.startsWith('/images/bureau/')));

  for (const { email } of board) {
    const token = await login({ email, password: DEMO.admin.password });
    assert.ok(token, email);
    assert.equal((await call('GET', '/admin/overview', { token })).status, 200);
  }
});

test('les membres du bureau ne paient pas de cotisation', async () => {
  const adminToken = await login(DEMO.admin);
  const { students, stats } = (await call('GET', '/admin/overview', { token: adminToken })).data;
  const board = (await call('GET', '/board')).data.map((m) => m.email);
  assert.ok(students.every((s) => !board.includes(s.email)));
  assert.equal(stats.members, students.length);

  const me = (await call('GET', '/me/dashboard', { token: adminToken })).data;
  assert.equal(me.payment, null);
  const refused = await call('PATCH', `/admin/payments/${me.user.id}`, {
    token: adminToken,
    body: { status: 'PAID' },
  });
  assert.equal(refused.status, 400);
});

test('le bureau lit les messages de contact, les marque comme traités puis les supprime', async () => {
  await call('POST', '/contact', {
    body: {
      name: 'Inès Gharbi',
      email: 'ines@example.com',
      subject: 'Partenariat CTF',
      message: 'Bonjour, notre entreprise souhaite parrainer votre prochain CTF.',
    },
  });

  const admin = await login(DEMO.admin);
  let overview = (await call('GET', '/admin/overview', { token: admin })).data;
  const received = overview.messages.find((m) => m.subject === 'Partenariat CTF');
  assert.ok(received, 'le message apparaît dans le tableau de bord');
  assert.equal(received.handled, false);
  const before = overview.stats.unhandledMessages;
  assert.ok(before >= 1);

  // Un membre n'a pas accès aux messages.
  const member = await login(DEMO.member);
  const forbidden = await call('PATCH', `/admin/messages/${received.id}`, {
    token: member,
    body: { handled: true },
  });
  assert.equal(forbidden.status, 403);

  const invalid = await call('PATCH', `/admin/messages/${received.id}`, {
    token: admin,
    body: { handled: 'oui' },
  });
  assert.equal(invalid.status, 400);

  const done = await call('PATCH', `/admin/messages/${received.id}`, {
    token: admin,
    body: { handled: true },
  });
  assert.equal(done.status, 200);
  overview = (await call('GET', '/admin/overview', { token: admin })).data;
  assert.equal(overview.messages.find((m) => m.id === received.id).handled, true);
  assert.equal(overview.stats.unhandledMessages, before - 1);

  const removed = await call('DELETE', `/admin/messages/${received.id}`, { token: admin });
  assert.equal(removed.status, 200);
  const again = await call('DELETE', `/admin/messages/${received.id}`, { token: admin });
  assert.equal(again.status, 404);
});

test('le bureau publie, modifie puis supprime une actualité de l’accueil', async () => {
  const admin = await login(DEMO.admin);
  const article = {
    title: 'Résultats du CTF de décembre',
    excerpt: 'Les trois équipes du club finissent dans le top 20 national.',
    tag: 'Compétition',
    date: '2099-01-01',
  };

  // Un visiteur ou un membre ne peut pas publier.
  assert.equal((await call('POST', '/admin/news', { body: article })).status, 401);
  const member = await login(DEMO.member);
  assert.equal((await call('POST', '/admin/news', { token: member, body: article })).status, 403);

  const invalid = await call('POST', '/admin/news', {
    token: admin,
    body: { title: 'CTF', excerpt: 'Court', tag: '', date: '01/01/2099' },
  });
  assert.equal(invalid.status, 400);
  assert.deepEqual(Object.keys(invalid.data.fields).sort(), ['date', 'excerpt', 'tag', 'title']);

  const created = await call('POST', '/admin/news', { token: admin, body: article });
  assert.equal(created.status, 201);
  const { id } = created.data.news;

  // La plus récente apparaît en tête de l'accueil, qui en montre trois au plus.
  let home = (await call('GET', '/home')).data;
  assert.equal(home.news[0].id, id);
  assert.ok(home.news.length <= 3);
  const overview = (await call('GET', '/admin/overview', { token: admin })).data;
  assert.ok(overview.news.some((news) => news.id === id));

  const updated = await call('PUT', `/admin/news/${id}`, {
    token: admin,
    body: { ...article, title: 'Résultats du CTF : deux podiums' },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.news.title, 'Résultats du CTF : deux podiums');

  assert.equal((await call('DELETE', `/admin/news/${id}`, { token: admin })).status, 200);
  assert.equal((await call('DELETE', `/admin/news/${id}`, { token: admin })).status, 404);
  assert.equal(
    (await call('PUT', `/admin/news/${id}`, { token: admin, body: article })).status,
    404,
  );
  home = (await call('GET', '/home')).data;
  assert.ok(!home.news.some((news) => news.id === id));
});
