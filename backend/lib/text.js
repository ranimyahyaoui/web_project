/** Minuscules sans accents : « Événement » devient « evenement ». */
export const normalize = (text) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
