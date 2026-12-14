import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { ACADEMIC_YEAR, MEMBERSHIP_FEE } from '../lib/membership.js';
import { prisma } from '../lib/prisma.js';

// Les membres du bureau sont les administrateurs du site (même mot de passe de démonstration).
export const DEMO = {
  member: { email: 'yasmine.trabelsi@supcom.tn', password: 'membre123' },
  admin: { email: 'aziz.barhoumi@supcom.tn', password: 'admin123' },
};

const FIRST = [
  'Omar',
  'Lina',
  'Hamza',
  'Mariem',
  'Wassim',
  'Eya',
  'Aziz',
  'Nour',
  'Skander',
  'Rania',
];
const LAST = [
  'Nasri',
  'Bouazizi',
  'Karray',
  'Sfar',
  'Dridi',
  'Mabrouk',
  'Jlassi',
];
// SUP'COM n'a qu'une filière (télécommunications) : seule l'année compte.
const LEVELS = ['1re année', '2e année', '3e année'];
const POLES = [
  'Web & pentest',
  'Cryptographie',
  'Forensics & réseau',
  'Reverse & pwn',
];
// Bureau 2026-2027 : noms, rôles et équipes tels que publiés par le club.
const BOARD = [
  {
    first: 'Aziz', last: 'Barhoumi', team: 'Direction', position: 'Président',
    description: 'Représente le club et coordonne le bureau.',
  },
  {
    first: 'Haythem', last: 'Rekik', team: 'Direction', position: 'Vice-président',
    description: 'Seconde la présidence et suit les partenariats du club.',
  },
  {
    first: 'Hamza', last: 'Chaabani', team: 'Équipe technique', position: 'Chef de l’équipe technique',
    description: 'Pilote l’équipe technique : ateliers, bootcamps et CTF.',
  },
  {
    first: 'Chayma', last: 'Azzabou', team: 'Équipe technique', position: 'Membre de l’équipe technique',
    description: 'Prépare et anime les ateliers et leurs labs pratiques.',
  },
  {
    first: 'Ranim', last: 'Yahyaoui', team: 'Équipe technique', position: 'Membre de l’équipe technique',
    description: 'Prépare et anime les ateliers et leurs labs pratiques.',
  },
  {
    first: 'Youssef', last: 'Kobbi', team: 'Équipe technique', position: 'Membre de l’équipe technique',
    description: 'Prépare et anime les ateliers et leurs labs pratiques.',
  },
  {
    first: 'Youssef', last: 'Feki', team: 'Équipe communauté', position: 'Responsable design',
    description: 'Identité visuelle du club, affiches et supports.',
  },
  {
    first: 'Rana', last: 'Ben Salem', team: 'Équipe communauté', position: 'Responsable médias',
    description: 'Photos, vidéos et réseaux sociaux du club.',
  },
  {
    first: 'Moslem', last: 'Brahem', team: 'Équipe communication', position: 'Responsable ressources humaines',
    description: 'Accueil des nouveaux membres et suivi de l’équipe.',
  },
  {
    first: 'Mohamed', last: 'Jeljli', team: 'Équipe communication', position: 'Responsable communication',
    description: 'Annonces, partenaires et relations extérieures.',
  },
  {
    first: 'Aziz', last: 'Jalleli', team: 'Équipe gestion', position: 'Trésorier',
    description: 'Cotisations, budget et suivi des paiements.',
  },
  {
    first: 'Elyes', last: 'Bouzid', team: 'Équipe gestion', position: 'Secrétaire général',
    description: 'Adhésions, comptes rendus et organisation interne.',
  },
];

/** "Rana", "Ben Salem" devient "rana.bensalem" (adresses prenom.nom@supcom.tn). */
const slugName = (first, last, separator) =>
  [first, last]
    .map((part) =>
      part
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replaceAll(' ', ''),
    )
    .join(separator);
const boardEmail = ({ first, last }) => `${slugName(first, last, '.')}@supcom.tn`;
const boardPhoto = ({ first, last }) => `/images/bureau/${slugName(first, last, '-')}.jpg`;

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function toIsoDate(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function referenceSaturday() {
  let date = addDays(new Date(), 2);
  while (date.getDay() !== 6) date = addDays(date, 1);
  return date;
}

function weekly(start, count) {
  return Array.from({ length: count }, (_, index) =>
    toIsoDate(addDays(start, index * 7)),
  );
}

function getActivities(base) {
  const pentestStart = addDays(base, -17);
  const bootcampStart = addDays(base, 28);
  // Activités déjà passées : elles alimentent les archives de l'espace membre.
  const pastBootcampStart = addDays(base, -35);
  return [
    {
      slug: 'intro-forensics',
      type: 'workshop',
      pole: 'Forensics & réseau',
      taken: 18,
      capacity: 30,
      title: 'Intro à la forensics numérique',
      summary:
        'Retrouver des preuves et reconstituer ce qui s’est passé sur une machine.',
      description:
        'Un atelier d’enquête : à partir d’une image disque et de fichiers suspects, vous retrouvez les traces laissées par un attaquant et reconstituez la chronologie de l’incident.',
      date: toIsoDate(base),
      startTime: '14h00',
      endTime: '17h00',
      location: 'Salle B315',
      level: 'Niveau débutant',
      duration: '3 heures',
      bring: 'Ordinateur portable',
      outcomes: [
        'Analyser les métadonnées d’un fichier',
        'Récupérer des fichiers supprimés',
        'Lire des journaux système',
        'Reconstituer la chronologie d’un incident',
      ],
    },
    {
      slug: 'intro-cryptographie',
      type: 'workshop',
      pole: 'Cryptographie',
      taken: 31,
      capacity: 40,
      title: 'Intro à la cryptographie',
      summary:
        'Comprendre comment les données restent protégées, et comment on casse un chiffrement faible.',
      description:
        'Des chiffrements historiques jusqu’à AES et RSA : vous voyez comment protéger un message, puis vous cassez vous-même des chiffrements mal utilisés dans de petits challenges.',
      date: toIsoDate(addDays(base, 7)),
      startTime: '10h00',
      endTime: '13h00',
      location: 'Amphi Ibn Rochd',
      level: 'Niveau débutant',
      duration: '3 heures',
      bring: 'Ordinateur portable avec Python installé',
      outcomes: [
        'Distinguer encodage, hachage et chiffrement',
        'Casser un chiffrement par substitution',
        'Comprendre le chiffrement symétrique et asymétrique',
        'Repérer une mauvaise utilisation de la cryptographie',
      ],
    },
    {
      slug: 'wireshark-analyse-reseau',
      type: 'workshop',
      pole: 'Forensics & réseau',
      taken: 13,
      capacity: 20,
      title: 'Analyse réseau avec Wireshark',
      summary:
        'Capturer le trafic d’un réseau et y retrouver ce qui doit (ou ne doit pas) y être.',
      description:
        'Vous capturez et filtrez du trafic réel, suivez des échanges HTTP, DNS et TCP, puis retrouvez des identifiants envoyés en clair dans une capture préparée par le club.',
      date: toIsoDate(addDays(base, 14)),
      startTime: '09h30',
      endTime: '12h30',
      location: 'Salle A301',
      level: 'Niveau intermédiaire',
      duration: '3 heures',
      bring: 'Ordinateur portable avec Wireshark installé',
      outcomes: [
        'Capturer du trafic sur une interface',
        'Écrire des filtres d’affichage',
        'Suivre une conversation TCP',
        'Repérer des données sensibles en clair',
      ],
    },
    {
      slug: 'bootcamp-reverse-pwn',
      type: 'bootcamp',
      pole: 'Reverse & pwn',
      taken: 22,
      capacity: 25,
      title: 'Bootcamp reverse engineering et exploitation binaire',
      summary:
        'Un week-end pour démonter des programmes et comprendre comment on les exploite.',
      description:
        'Deux journées intensives réservées aux membres. Le samedi : assembleur x86-64, désassemblage avec Ghidra et débogage avec GDB. Le dimanche : premiers dépassements de tampon, puis un mini-CTF pour mettre tout ça en pratique.',
      date: toIsoDate(bootcampStart),
      startTime: '09h00',
      endTime: '17h00',
      location: 'Amphi Al-Khawarizmi',
      level: 'Niveau intermédiaire',
      duration: 'Deux journées',
      bring: 'Ordinateur portable avec une machine virtuelle Linux',
      outcomes: [
        'Lire de l’assembleur x86-64',
        'Désassembler un binaire avec Ghidra',
        'Déboguer un programme avec GDB',
        'Exploiter un dépassement de tampon simple',
      ],
      sessions: [toIsoDate(bootcampStart), toIsoDate(addDays(bootcampStart, 1))],
    },
    {
      slug: 'ctf-weekend',
      type: 'evenement',
      pole: 'Communauté',
      taken: 60,
      capacity: 60,
      title: 'Week-end CTF SC2',
      summary:
        'Deux jours de Capture The Flag par équipes, toutes catégories confondues.',
      description:
        'Un CTF de deux jours à l’école, autour d’un thème dévoilé au lancement. Les équipes de trois s’affrontent sur des challenges de web, de cryptographie, de reverse engineering et d’OSINT. Classement en direct et remise des prix le dimanche soir.',
      date: toIsoDate(addDays(base, 21)),
      sessions: [toIsoDate(addDays(base, 21)), toIsoDate(addDays(base, 22))],
      startTime: '09h00',
      endTime: '18h00',
      location: 'Bibliothèque',
      level: 'Tous niveaux',
      duration: 'Deux jours',
      bring: 'Ordinateur portable, chargeur et une machine virtuelle Kali',
      outcomes: [
        'Former une équipe et se répartir les catégories',
        'Résoudre des challenges web, crypto, reverse et OSINT',
        'Suivre sa progression au classement',
        'Rencontrer les autres pôles du club',
      ],
    },
    {
      slug: 'conference-carrieres-cyber',
      type: 'evenement',
      pole: 'Communauté',
      taken: 62,
      capacity: 150,
      title: 'Conférence : carrières en cybersécurité',
      summary: 'Trois anciens de l’école racontent leur métier dans la sécurité.',
      description:
        'Un pentesteur, une analyste SOC et un consultant en sécurité, tous diplômés de l’école, racontent leurs premières années et répondent à vos questions sur les stages et les certifications.',
      date: toIsoDate(addDays(base, 26)),
      startTime: '18h00',
      endTime: '19h30',
      location: 'Amphi Ibn Al-Haytham',
      level: 'Tous niveaux',
      duration: '1 h 30',
      bring: 'Vos questions',
      outcomes: [
        'Découvrir trois métiers de la cybersécurité',
        'Savoir quelles certifications viser',
        'Préparer sa recherche de stage',
        'Échanger avec des anciens',
      ],
    },
    {
      slug: 'formation-pentest-web',
      type: 'formation',
      pole: 'Web & pentest',
      taken: 26,
      capacity: 30,
      title: 'Pentest web : les failles essentielles (5 séances)',
      summary:
        'Des injections SQL aux failles XSS, sur des applications volontairement vulnérables.',
      description:
        'Cinq séances pour apprendre à tester une application web : reconnaissance, injections SQL, XSS, contrôle d’accès et rédaction d’un rapport. Tous les exercices se font sur des environnements d’entraînement prévus pour ça.',
      date: toIsoDate(pentestStart),
      startTime: '10h00',
      endTime: '12h00',
      location: 'Amphi Al-Khawarizmi',
      level: 'Niveau débutant',
      duration: '5 séances de 2 heures',
      bring: 'Ordinateur portable avec Burp Suite Community installé',
      outcomes: [
        'Cartographier une application web',
        'Exploiter une injection SQL',
        'Trouver et démontrer une faille XSS',
        'Rédiger un rapport de vulnérabilité',
      ],
      sessions: weekly(pentestStart, 5),
    },
    {
      slug: 'initiation-ctf',
      type: 'workshop',
      pole: 'Web & pentest',
      taken: 36,
      capacity: 40,
      title: 'Initiation aux CTF : vos premiers flags',
      summary: 'Découvrir les compétitions Capture The Flag en résolvant ses premiers challenges.',
      description:
        'Le premier atelier de l’année : ce qu’est un CTF, comment s’organise une équipe, puis une série de challenges d’initiation en web, cryptographie et forensics pour décrocher ses premiers flags.',
      date: toIsoDate(addDays(base, -63)),
      startTime: '14h00',
      endTime: '17h00',
      location: 'Amphi Ibn Rochd',
      level: 'Niveau débutant',
      duration: '3 heures',
      bring: 'Ordinateur portable',
      outcomes: [
        'Comprendre le format d’un CTF',
        'Utiliser les outils de base d’un joueur',
        'Résoudre des challenges d’initiation',
        'Travailler en équipe',
      ],
    },
    {
      slug: 'intro-osint',
      type: 'workshop',
      pole: 'Forensics & réseau',
      taken: 27,
      capacity: 30,
      title: 'Intro à l’OSINT',
      summary: 'Retrouver des informations à partir de sources publiques, avec méthode.',
      description:
        'Images, métadonnées, réseaux sociaux et archives du web : un atelier pour apprendre à mener une recherche en sources ouvertes, et à mesurer ce que l’on expose soi-même en ligne.',
      date: toIsoDate(addDays(base, -49)),
      startTime: '14h00',
      endTime: '17h00',
      location: 'Salle B315',
      level: 'Niveau débutant',
      duration: '3 heures',
      bring: 'Ordinateur portable',
      outcomes: [
        'Mener une recherche en sources ouvertes',
        'Géolocaliser une photo',
        'Exploiter les archives du web',
        'Réduire sa propre exposition en ligne',
      ],
    },
    {
      slug: 'bootcamp-securite-linux',
      type: 'bootcamp',
      pole: 'Web & pentest',
      taken: 25,
      capacity: 25,
      title: 'Bootcamp sécurité Linux et élévation de privilèges',
      summary: 'Un week-end pour comprendre Linux du point de vue d’un attaquant.',
      description:
        'Deux journées sur les droits, les services et les mauvaises configurations d’un système Linux, jusqu’à l’élévation de privilèges sur des machines d’entraînement.',
      date: toIsoDate(pastBootcampStart),
      startTime: '09h00',
      endTime: '17h00',
      location: 'Amphi Al-Khawarizmi',
      level: 'Niveau intermédiaire',
      duration: 'Deux journées',
      bring: 'Ordinateur portable avec une machine virtuelle Kali',
      outcomes: [
        'Comprendre les droits et les utilisateurs Linux',
        'Énumérer une machine après un premier accès',
        'Repérer une mauvaise configuration exploitable',
        'Élever ses privilèges jusqu’à root',
      ],
      sessions: [toIsoDate(pastBootcampStart), toIsoDate(addDays(pastBootcampStart, 1))],
    },
  ];
}

/** Un créneau du programme ; day = jour (bootcamp, événement) ou séance (formation). */
const slot = (time, title, detail = '', day = 1) => ({ day, time, title, detail });

// Programme détaillé de chaque activité de démonstration.
const AGENDAS = {
  'intro-forensics': [
    slot('14h00', 'Accueil et mise en place', 'Installation des outils et récupération de l’image disque de l’atelier.'),
    slot('14h20', 'Les bases de l’investigation', 'Chaîne de preuve, sources de traces sur une machine et méthode d’analyse.'),
    slot('15h00', 'Métadonnées et fichiers supprimés', 'Lire les métadonnées d’un fichier et récupérer des fichiers effacés.'),
    slot('15h45', 'Pause'),
    slot('16h00', 'Lab pratique : l’enquête', 'Reconstituer la chronologie d’un incident à partir de l’image disque.'),
    slot('16h45', 'Correction et questions'),
  ],
  'intro-cryptographie': [
    slot('10h00', 'Accueil'),
    slot('10h15', 'Encodage, hachage, chiffrement', 'Ce qui les distingue, avec des exemples du quotidien.'),
    slot('10h50', 'Des chiffrements historiques à AES', 'César et Vigenère, puis le chiffrement symétrique moderne et RSA.'),
    slot('11h30', 'Pause'),
    slot('11h45', 'Lab pratique : casser des chiffrements faibles', 'Substitution, XOR et RSA mal paramétré, en Python.'),
    slot('12h40', 'Correction et questions'),
  ],
  'wireshark-analyse-reseau': [
    slot('09h30', 'Accueil et installation de Wireshark'),
    slot('09h45', 'Comment circule le trafic', 'Rappels sur TCP/IP, DNS et HTTP.'),
    slot('10h20', 'Capturer et filtrer', 'Filtres de capture, filtres d’affichage et suivi d’une conversation TCP.'),
    slot('11h00', 'Pause'),
    slot('11h15', 'Lab pratique : la capture mystère', 'Retrouver des identifiants envoyés en clair dans une capture préparée.'),
    slot('12h10', 'Correction et questions'),
  ],
  'bootcamp-reverse-pwn': [
    slot('09h00', 'Accueil et installation', 'Machine virtuelle Linux, Ghidra et GDB prêts sur chaque poste.', 1),
    slot('09h30', 'Assembleur x86-64', 'Registres, pile et appels de fonctions.', 1),
    slot('11h00', 'Lab pratique : lire un programme', 'Suivre l’exécution d’un petit binaire instruction par instruction.', 1),
    slot('12h30', 'Déjeuner', '', 1),
    slot('13h30', 'Désassembler avec Ghidra', 'Retrouver la logique d’un programme sans son code source.', 1),
    slot('15h00', 'Déboguer avec GDB', 'Points d’arrêt, inspection de la mémoire et des registres.', 1),
    slot('16h00', 'Lab pratique : le crackme', 'Retrouver le mot de passe attendu par un programme.', 1),
    slot('09h00', 'La mémoire d’un programme', 'Pile, tas et origine des dépassements de tampon.', 2),
    slot('10h30', 'Lab pratique : premier buffer overflow', 'Détourner l’exécution d’un programme vulnérable.', 2),
    slot('12h30', 'Déjeuner', '', 2),
    slot('13h30', 'Mini-CTF reverse et pwn', 'Des challenges à résoudre en binôme.', 2),
    slot('16h15', 'Correction et clôture', '', 2),
  ],
  'ctf-weekend': [
    slot('09h00', 'Accueil des équipes', 'Vérification des équipes et installation dans la bibliothèque.', 1),
    slot('09h30', 'Révélation du thème et ouverture des challenges', 'Web, cryptographie, reverse engineering et OSINT.', 1),
    slot('12h30', 'Pause déjeuner', '', 1),
    slot('13h30', 'Reprise des challenges', 'Nouveaux challenges débloqués au fil de l’après-midi.', 1),
    slot('17h45', 'Point sur le classement', '', 1),
    slot('09h00', 'Reprise des challenges', '', 2),
    slot('12h30', 'Pause déjeuner', '', 2),
    slot('15h00', 'Fin des challenges', 'Le classement est gelé.', 2),
    slot('15h30', 'Présentation des solutions', 'Les auteurs des challenges expliquent leurs solutions.', 2),
    slot('17h00', 'Remise des prix', '', 2),
  ],
  'conference-carrieres-cyber': [
    slot('18h00', 'Ouverture'),
    slot('18h10', 'Le métier de pentesteur', 'Tests d’intrusion, rapports et relation avec les clients.'),
    slot('18h30', 'Analyste SOC', 'Surveillance, détection et réponse aux incidents au quotidien.'),
    slot('18h50', 'Consultant en sécurité', 'Audit, conformité et accompagnement des entreprises.'),
    slot('19h10', 'Questions et échanges', 'Stages, certifications et premiers postes.'),
  ],
  'formation-pentest-web': [
    slot('10h00', 'Reconnaissance et cartographie', 'Découvrir les pages, paramètres et technologies d’une application.', 1),
    slot('10h00', 'Injections SQL', 'Repérer une injection, extraire des données, puis la corriger.', 2),
    slot('10h00', 'Failles XSS', 'XSS réfléchie et stockée, et comment s’en protéger.', 3),
    slot('10h00', 'Contrôle d’accès', 'Accéder aux données d’un autre utilisateur (IDOR) et élever ses droits.', 4),
    slot('10h00', 'Rédiger un rapport', 'Décrire une vulnérabilité, son impact et sa correction.', 5),
  ],
  'initiation-ctf': [
    slot('14h00', 'Accueil et formation des équipes'),
    slot('14h20', 'Qu’est-ce qu’un CTF ?', 'Les formats, les catégories et les outils de base.'),
    slot('15h00', 'Lab pratique : premiers challenges', 'Web, cryptographie et forensics, par équipes de trois.'),
    slot('16h30', 'Correction et remise des badges'),
  ],
  'intro-osint': [
    slot('14h00', 'Accueil'),
    slot('14h15', 'La méthode OSINT', 'Partir d’un indice, croiser les sources et garder une trace.'),
    slot('15h00', 'Images et métadonnées', 'Recherche inversée, données EXIF et géolocalisation.'),
    slot('15h45', 'Pause'),
    slot('16h00', 'Lab pratique : l’enquête', 'Retrouver où et quand une série de photos a été prise.'),
    slot('16h45', 'Correction et bonnes pratiques', 'Ce que l’on expose soi-même en ligne.'),
  ],
  'bootcamp-securite-linux': [
    slot('09h00', 'Accueil et installation', 'Machine virtuelle Kali et accès aux machines d’entraînement.', 1),
    slot('09h30', 'Utilisateurs, groupes et droits', 'Permissions, SUID et sudo.', 1),
    slot('11h00', 'Lab pratique : explorer une machine', 'Énumérer un système après un premier accès.', 1),
    slot('12h30', 'Déjeuner', '', 1),
    slot('13h30', 'Services et mauvaises configurations', 'Tâches planifiées, services et fichiers sensibles.', 1),
    slot('15h30', 'Lab pratique : premières élévations', 'Exploiter un binaire SUID et une règle sudo trop large.', 1),
    slot('09h00', 'Méthode d’élévation de privilèges', 'Une démarche reproductible, de l’énumération à root.', 2),
    slot('10h00', 'Lab pratique : machines d’entraînement', 'Trois machines à compromettre en binôme.', 2),
    slot('12h30', 'Déjeuner', '', 2),
    slot('13h30', 'Challenge final', 'Une dernière machine, sans indice.', 2),
    slot('16h00', 'Correction et clôture', '', 2),
  ],
};

/** Une ressource en ligne ; stage = before (prérequis), during (pendant), after (pour aller plus loin). */
const link = (stage, title, url, note = '') => ({ stage, title, url, note });

// Ressources des ateliers, bootcamps et formations de démonstration.
const RESOURCES = {
  'intro-forensics': [
    link('before', 'OverTheWire : Bandit', 'https://overthewire.org/wargames/bandit/', 'Les premiers niveaux, pour être à l’aise avec le terminal Linux.'),
    link('during', 'Autopsy', 'https://www.sleuthkit.org/autopsy/', 'L’outil d’analyse de disque utilisé pendant l’atelier.'),
    link('during', 'CyberChef', 'https://gchq.github.io/CyberChef/', 'Pour décoder et convertir les données trouvées.'),
    link('during', 'Support de l’atelier', '', 'Partagé par le bureau pendant la séance.'),
    link('after', 'CyberDefenders', 'https://cyberdefenders.org/', 'Des enquêtes forensics à résoudre en ligne.'),
    link('after', 'The Sleuth Kit', 'https://www.sleuthkit.org/', 'Les outils en ligne de commande derrière Autopsy.'),
  ],
  'intro-cryptographie': [
    link('before', 'Le tutoriel Python officiel', 'https://docs.python.org/3/tutorial/', 'Les bases suffisent : variables, boucles et fonctions.'),
    link('during', 'CyberChef', 'https://gchq.github.io/CyberChef/', 'Pour tester encodages et chiffrements sans écrire de code.'),
    link('during', 'Support de l’atelier', '', 'Partagé par le bureau pendant la séance.'),
    link('after', 'CryptoHack', 'https://cryptohack.org/', 'Des challenges de cryptographie, du plus simple au plus avancé.'),
    link('after', 'The Cryptopals Crypto Challenges', 'https://cryptopals.com/', 'Casser de vrais chiffrements mal utilisés, étape par étape.'),
  ],
  'wireshark-analyse-reseau': [
    link('before', 'Télécharger Wireshark', 'https://www.wireshark.org/download.html', 'À installer avant l’atelier.'),
    link('before', 'Aperçu de HTTP (MDN)', 'https://developer.mozilla.org/fr/docs/Web/HTTP', 'Comprendre une requête et une réponse HTTP.'),
    link('during', 'Guide de l’utilisateur Wireshark', 'https://www.wireshark.org/docs/wsug_html_chunked/', 'La référence des filtres et des fonctions.'),
    link('during', 'Captures de l’atelier', '', 'Partagées par le bureau pendant la séance.'),
    link('after', 'Captures d’exemple Wireshark', 'https://wiki.wireshark.org/SampleCaptures', 'Des centaines de captures réelles à analyser.'),
    link('after', 'TryHackMe', 'https://tryhackme.com/', 'Des salles guidées sur l’analyse réseau.'),
  ],
  'bootcamp-reverse-pwn': [
    link('before', 'VirtualBox', 'https://www.virtualbox.org/', 'Pour préparer la machine virtuelle Linux du bootcamp.'),
    link('before', 'OverTheWire : Bandit', 'https://overthewire.org/wargames/bandit/', 'Savoir se déplacer dans un terminal Linux.'),
    link('during', 'Ghidra', 'https://ghidra-sre.org/', 'Le désassembleur utilisé pendant le bootcamp.'),
    link('during', 'Documentation de GDB', 'https://sourceware.org/gdb/documentation/', 'Les commandes du débogueur.'),
    link('during', 'Binaires et supports du bootcamp', '', 'Partagés par le bureau au début de chaque journée.'),
    link('after', 'pwn.college', 'https://pwn.college/', 'Un parcours complet en exploitation binaire.'),
    link('after', 'Reverse Engineering for Beginners', 'https://beginners.re/', 'Un livre gratuit pour aller plus loin en reverse.'),
    link('after', 'picoCTF', 'https://picoctf.org/', 'Des challenges reverse et pwn pour s’entraîner.'),
  ],
  'formation-pentest-web': [
    link('before', 'Aperçu de HTTP (MDN)', 'https://developer.mozilla.org/fr/docs/Web/HTTP', 'Requêtes, réponses, en-têtes et cookies.'),
    link('before', 'Burp Suite Community', 'https://portswigger.net/burp/communitydownload', 'À installer avant la première séance.'),
    link('during', 'Web Security Academy : injections SQL', 'https://portswigger.net/web-security/sql-injection', 'Les labs de la séance 2.'),
    link('during', 'Web Security Academy : XSS', 'https://portswigger.net/web-security/cross-site-scripting', 'Les labs de la séance 3.'),
    link('during', 'Web Security Academy : contrôle d’accès', 'https://portswigger.net/web-security/access-control', 'Les labs de la séance 4.'),
    link('after', 'OWASP Top 10', 'https://owasp.org/www-project-top-ten/', 'Les risques web les plus courants.'),
    link('after', 'Parcours d’apprentissage PortSwigger', 'https://portswigger.net/web-security/learning-paths', 'Pour continuer après la formation.'),
    link('after', 'CTFtime', 'https://ctftime.org/', 'Trouver des CTF pour mettre en pratique.'),
  ],
  'initiation-ctf': [
    link('before', 'OverTheWire : Bandit', 'https://overthewire.org/wargames/bandit/', 'Les premiers niveaux, pour se familiariser avec le terminal.'),
    link('during', 'CyberChef', 'https://gchq.github.io/CyberChef/', 'L’outil couteau suisse des joueurs de CTF.'),
    link('during', 'Challenges de l’atelier', '', 'Partagés par le bureau pendant la séance.'),
    link('after', 'picoCTF', 'https://picoctf.org/', 'Des centaines de challenges d’initiation.'),
    link('after', 'CTFtime', 'https://ctftime.org/', 'Le calendrier des CTF pour participer en équipe.'),
  ],
  'intro-osint': [
    link('during', 'CyberChef', 'https://gchq.github.io/CyberChef/', 'Pour décoder les données trouvées.'),
    link('during', 'Support de l’atelier', '', 'Partagé par le bureau pendant la séance.'),
    link('after', 'TryHackMe', 'https://tryhackme.com/', 'Des salles guidées sur l’OSINT.'),
    link('after', 'picoCTF', 'https://picoctf.org/', 'Des challenges de recherche d’informations.'),
  ],
  'bootcamp-securite-linux': [
    link('before', 'OverTheWire : Bandit', 'https://overthewire.org/wargames/bandit/', 'Être à l’aise avec le terminal Linux.'),
    link('before', 'Télécharger Kali Linux', 'https://www.kali.org/get-kali/', 'La machine virtuelle utilisée pendant le bootcamp.'),
    link('during', 'Machines d’entraînement du bootcamp', '', 'Accès donnés par le bureau au début de chaque journée.'),
    link('after', 'TryHackMe', 'https://tryhackme.com/', 'Des parcours complets sur l’élévation de privilèges Linux.'),
    link('after', 'pwn.college', 'https://pwn.college/', 'Approfondir le fonctionnement de Linux et des binaires.'),
  ],
};

const reservationCode = (type, number) =>
  `SC2-${{ workshop: 'WS', bootcamp: 'BC', formation: 'FO', evenement: 'EV' }[type]}-${String(1000 + number)}`;

export async function seed(client = prisma) {
  const base = referenceSaturday();
  const sharedHash = bcrypt.hashSync('etudiant123', 10);

  await client.$transaction(async (tx) => {
    await tx.registration.deleteMany();
    await tx.payment.deleteMany();
    await tx.contactMessage.deleteMany();
    await tx.news.deleteMany();
    await tx.boardMember.deleteMany();
    await tx.activity.deleteMany();
    await tx.user.deleteMany();

    const generatedUsers = [];
    let number = 0;
    for (const lastName of LAST) {
      for (const firstName of FIRST) {
        number += 1;
        const createdAt = addDays(new Date(), -(10 + (number % 30)));
        generatedUsers.push({
          firstName,
          lastName,
          email: `${firstName}.${lastName}`.toLowerCase() + '@supcom.tn',
          passwordHash: sharedHash,
          role: 'MEMBER',
          membershipStatus: 'ACTIVE',
          level: LEVELS[number % LEVELS.length],
          poles: POLES[number % POLES.length],
          memberNumber: `SC2-${String(number).padStart(4, '0')}`,
          createdAt,
        });
      }
    }
    await tx.user.createMany({ data: generatedUsers });
    const generatedMembers = await tx.user.findMany({
      where: { email: { in: generatedUsers.map((user) => user.email) } },
      select: { id: true },
      orderBy: { id: 'asc' },
    });

    const yasmine = await tx.user.create({
      data: {
        firstName: 'Yasmine',
        lastName: 'Trabelsi',
        email: DEMO.member.email,
        passwordHash: bcrypt.hashSync(DEMO.member.password, 10),
        role: 'MEMBER',
        membershipStatus: 'ACTIVE',
        level: '2e année',
        poles: 'Forensics & réseau, Reverse & pwn',
        memberNumber: 'SC2-0457',
        createdAt: addDays(new Date(), -33),
      },
    });
    // Les douze membres du bureau sont les administrateurs du site.
    const adminHash = bcrypt.hashSync(DEMO.admin.password, 10);
    await tx.user.createMany({
      data: BOARD.map((member, index) => ({
        firstName: member.first,
        lastName: member.last,
        email: boardEmail(member),
        passwordHash: adminHash,
        role: 'ADMIN',
        membershipStatus: 'ACTIVE',
        level: 'Bureau 2026-2027',
        poles: member.team,
        memberNumber: `SC2-${String(101 + index).padStart(4, '0')}`,
        createdAt: addDays(new Date(), -60),
      })),
    });

    await tx.user.createMany({
      data: [
        ['Selim', 'Abidi', 3],
        ['Fatma', 'Zouari', 2],
        ['Ahmed', 'Rekik', 1],
      ].map(([firstName, lastName, age], index) => ({
        firstName,
        lastName,
        email: `${firstName}.${lastName}`.toLowerCase() + '@supcom.tn',
        passwordHash: sharedHash,
        role: 'MEMBER',
        membershipStatus: 'PENDING',
        level: index === 1 ? '2e année' : '1re année',
        poles: POLES[index],
        motivation:
          'Je souhaite progresser en pratiquant avec d’autres étudiants.',
        createdAt: addDays(new Date(), -age),
      })),
    });

    const paymentData = generatedMembers.map((member, index) => ({
      userId: member.id,
      academicYear: ACADEMIC_YEAR,
      amount: MEMBERSHIP_FEE,
      status:
        (index + 1) % 8 === 0
          ? 'UNPAID'
          : (index + 1) % 6 === 0
            ? 'PENDING'
            : 'PAID',
    }));
    // Les membres du bureau ne paient pas de cotisation : aucune ligne pour eux.
    paymentData.push({
      userId: yasmine.id,
      academicYear: ACADEMIC_YEAR,
      amount: MEMBERSHIP_FEE,
      status: 'PAID',
    });
    await tx.payment.createMany({ data: paymentData });

    const activities = getActivities(base);
    await tx.activity.createMany({
      data: activities.map(
        ({ taken, outcomes, sessions = [], ...activity }) => ({
          ...activity,
          outcomes: JSON.stringify(outcomes),
          sessions: JSON.stringify(sessions),
          agenda: JSON.stringify(AGENDAS[activity.slug] ?? []),
          resources: JSON.stringify(RESOURCES[activity.slug] ?? []),
        }),
      ),
    });
    const persistedActivities = await tx.activity.findMany({
      select: { id: true, slug: true, type: true },
    });
    const idsBySlug = new Map(
      persistedActivities.map((activity) => [activity.slug, activity]),
    );

    const registrations = [];
    let codeCounter = 0;
    for (const activity of activities) {
      const persisted = idsBySlug.get(activity.slug);
      // Yasmine a réservé deux activités à venir et participé aux trois activités passées.
      const hasYasmine = [
        'intro-forensics',
        'formation-pentest-web',
        'initiation-ctf',
        'intro-osint',
        'bootcamp-securite-linux',
      ].includes(activity.slug);
      const participants = generatedMembers.slice(
        0,
        hasYasmine ? activity.taken - 1 : activity.taken,
      );
      if (hasYasmine) participants.push(yasmine);
      for (const member of participants) {
        codeCounter += 1;
        registrations.push({
          userId: member.id,
          activityId: persisted.id,
          code: reservationCode(persisted.type, codeCounter),
          status: 'CONFIRMED',
        });
      }
    }
    await tx.registration.createMany({ data: registrations });

    await tx.boardMember.createMany({
      data: BOARD.map((member, sortOrder) => ({
        name: `${member.first} ${member.last}`,
        position: member.position,
        team: member.team,
        description: member.description,
        email: boardEmail(member),
        photo: boardPhoto(member),
        sortOrder,
      })),
    });
    await tx.news.createMany({
      data: [
        {
          title: 'Deux équipes SC2 dans le top 10 d’un CTF national',
          excerpt: 'Retour sur 24 heures de challenges web, crypto et forensics.',
          tag: 'Compétition',
          date: toIsoDate(addDays(new Date(), -3)),
        },
        {
          title: 'La formation pentest web a démarré',
          excerpt: '26 membres suivent les cinq séances du samedi matin.',
          tag: 'Formation',
          date: toIsoDate(addDays(new Date(), -12)),
        },
        {
          title: 'Le nouveau bureau 2026-2027 est élu',
          excerpt: 'Découvrez l’équipe et les postes pour cette année.',
          tag: 'Vie du club',
          date: toIsoDate(addDays(new Date(), -24)),
        },
      ],
    });
    // Messages reçus par le formulaire de contact, à traiter depuis le tableau de bord.
    await tx.contactMessage.createMany({
      data: [
        {
          name: 'Salma Ben Amor',
          email: 'salma.benamor@supcom.tn',
          subject: 'Atelier sur la sécurité mobile',
          message:
            'Bonjour, serait-il possible d’organiser un atelier sur l’analyse d’applications Android ? Plusieurs étudiants de 2e année sont intéressés.',
          createdAt: addDays(new Date(), -1),
        },
        {
          name: 'Karim Mansour',
          email: 'k.mansour@example.com',
          subject: 'Partenariat pour le prochain CTF',
          message:
            'Bonjour, notre entreprise aimerait soutenir votre prochain CTF (lots et hébergement de l’infrastructure). Pouvons-nous en parler ?',
          createdAt: addDays(new Date(), -3),
        },
        {
          name: 'Youssef Ayari',
          email: 'youssef.ayari@supcom.tn',
          subject: 'Supports de la formation pentest',
          message: 'Bonjour, où puis-je retrouver les supports de la première séance ? Merci !',
          handled: true,
          createdAt: addDays(new Date(), -9),
        },
      ],
    });
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  seed()
    .then(() => prisma.$disconnect())
    .then(() => console.log('Base remplie avec les données de démonstration.'))
    .catch(async (error) => {
      console.error(error);
      await prisma.$disconnect();
      process.exitCode = 1;
    });
}
