// Les seuls lieux auxquels le club a accès, et ceux autorisés pour chaque type d'activité.
export const AMPHIS = [
  'Amphi Ibn Al-Haytham',
  'Amphi Al-Khawarizmi',
  'Amphi Ibn Rochd',
];
export const ROOMS = ['Salle B315', 'Salle A301'];
export const LIBRARY = 'Bibliothèque';

export const PLACES_BY_TYPE = {
  workshop: [...AMPHIS, ...ROOMS],
  bootcamp: AMPHIS,
  formation: AMPHIS,
  evenement: [LIBRARY, ...AMPHIS],
};
