/* Glossaire : compléments aux définitions (qui viennent du vocabulaire des fiches, dans data.js).
   - quotes : citations exactes de textes officiels, avec leur source (clé = mot en minuscules, tel qu'il apparaît dans les fiches).
   - diagrams : schéma du site (diagrams.js) qui aide à comprendre le mot.
   N'ajouter une citation que si le texte exact et la source sont vérifiés. */
'use strict';
(function () {
  const CONST = { name: 'Constitution du 4 octobre 1958 (Conseil constitutionnel)', url: 'https://www.conseil-constitutionnel.fr/le-bloc-de-constitutionnalite/texte-integral-de-la-constitution-du-4-octobre-1958-en-vigueur' };
  const DDHC = { name: 'Déclaration des droits de l\'homme et du citoyen de 1789 (Conseil constitutionnel)', url: 'https://www.conseil-constitutionnel.fr/le-bloc-de-constitutionnalite/declaration-des-droits-de-l-homme-et-du-citoyen-de-1789' };
  const P46 = { name: 'Préambule de la Constitution du 27 octobre 1946 (Conseil constitutionnel)', url: 'https://www.conseil-constitutionnel.fr/le-bloc-de-constitutionnalite/preambule-de-la-constitution-du-27-octobre-1946' };
  const SCHUMAN = { name: 'Déclaration Schuman du 9 mai 1950 (Union européenne)', url: 'https://european-union.europa.eu/principles-countries-history/history-eu/1945-59/schuman-declaration-may-1950_fr' };
  const q = (text, author, source) => ({ text, author, source });
  window.GLOSS_EXTRA = {
    // Mots absents des fiches, ajoutés à la demande : { term, definition, discipline (catégorie), lessons (fiches liées) }.
    terms: [
      { term: 'Remigration', discipline: 'Société', lessons: ['m6-04', 'm6-05'],
        definition: 'Mot venu des mouvements identitaires et repris par une partie de l\'extrême droite européenne : il désigne le départ, contraint ou encouragé, de personnes immigrées, et parfois de leurs descendants, vers le pays d\'origine. Il n\'a pas de définition juridique en droit français. En 2022, Éric Zemmour (Reconquête) proposait un « ministère de la Remigration » ; ses opposants y voient un projet d\'expulsions massives contraire aux droits fondamentaux, notamment quand il vise des personnes de nationalité française.' },
    ],
    quotes: {
      'laïcité': q('La France est une République indivisible, laïque, démocratique et sociale.', 'Constitution de 1958, article 1er', CONST),
      'souveraineté nationale': q('La souveraineté nationale appartient au peuple qui l\'exerce par ses représentants et par la voie du référendum.', 'Constitution de 1958, article 3', CONST),
      'bloc de constitutionnalité': q('Toute société dans laquelle la garantie des droits n\'est pas assurée, ni la séparation des pouvoirs déterminée, n\'a point de Constitution.', 'Déclaration des droits de l\'homme et du citoyen, article 16', DDHC),
      'état de droit': q('La Loi est l\'expression de la volonté générale.', 'Déclaration des droits de l\'homme et du citoyen, article 6', DDHC),
      'préambule de 1946': q('Le droit de grève s\'exerce dans le cadre des lois qui le réglementent.', 'Préambule de la Constitution de 1946', P46),
      'promulgation': q('Le Président de la République promulgue les lois dans les quinze jours qui suivent la transmission au Gouvernement de la loi définitivement adoptée.', 'Constitution de 1958, article 10', CONST),
      'dissolution': q('Le Président de la République peut, après consultation du Premier ministre et des Présidents des assemblées, prononcer la dissolution de l\'Assemblée nationale.', 'Constitution de 1958, article 12', CONST),
      'article 16': q('Lorsque les institutions de la République, l\'indépendance de la Nation, l\'intégrité de son territoire ou l\'exécution de ses engagements internationaux sont menacées d\'une manière grave et immédiate et que le fonctionnement régulier des pouvoirs publics constitutionnels est interrompu, le Président de la République prend les mesures exigées par ces circonstances […].', 'Constitution de 1958, article 16', CONST),
      'contreseing': q('Les actes du Président de la République autres que ceux prévus aux articles 8 (1er alinéa), 11, 12, 16, 18, 54, 56 et 61 sont contresignés par le Premier ministre et, le cas échéant, par les ministres responsables.', 'Constitution de 1958, article 19', CONST),
      'quinquennat': q('Le Président de la République est élu pour cinq ans au suffrage universel direct.', 'Constitution de 1958, article 6', CONST),
      'cohabitation': q('Le Gouvernement détermine et conduit la politique de la nation.', 'Constitution de 1958, article 20', CONST),
      'pouvoir réglementaire': q('Sous réserve des dispositions de l\'article 13, il exerce le pouvoir réglementaire et nomme aux emplois civils et militaires.', 'Constitution de 1958, article 21 (à propos du Premier ministre)', CONST),
      'bicamérisme': q('Le Parlement comprend l\'Assemblée nationale et le Sénat.', 'Constitution de 1958, article 24', CONST),
      'suffrage universel indirect': q('Le Sénat, dont le nombre de membres ne peut excéder trois cent quarante-huit, est élu au suffrage indirect.', 'Constitution de 1958, article 24', CONST),
      'ordonnance': q('Le Gouvernement peut, pour l\'exécution de son programme, demander au Parlement l\'autorisation de prendre par ordonnances, pendant un délai limité, des mesures qui sont normalement du domaine de la loi.', 'Constitution de 1958, article 38', CONST),
      'motion de censure': q('L\'Assemblée nationale met en cause la responsabilité du Gouvernement par le vote d\'une motion de censure.', 'Constitution de 1958, article 49', CONST),
      'qpc': q('Lorsque, à l\'occasion d\'une instance en cours devant une juridiction, il est soutenu qu\'une disposition législative porte atteinte aux droits et libertés que la Constitution garantit, le Conseil constitutionnel peut être saisi de cette question sur renvoi du Conseil d\'État ou de la Cour de cassation […].', 'Constitution de 1958, article 61-1', CONST),
      'haute cour': q('Le Président de la République ne peut être destitué qu\'en cas de manquement à ses devoirs manifestement incompatible avec l\'exercice de son mandat.', 'Constitution de 1958, article 68', CONST),
      'congrès': q('[…] le projet de révision n\'est approuvé que s\'il réunit la majorité des trois cinquièmes des suffrages exprimés.', 'Constitution de 1958, article 89', CONST),
      'méthode communautaire': q('L\'Europe ne se fera pas d\'un coup, ni dans une construction d\'ensemble : elle se fera par des réalisations concrètes créant d\'abord une solidarité de fait.', 'Robert Schuman, déclaration du 9 mai 1950', SCHUMAN),
    },
    diagrams: {
      'clivage': 'axes', 'idéologie': 'axes',
      'ballottage': 'presidentielle', 'désistement': 'presidentielle', 'front républicain': 'presidentielle', 'profession de foi': 'presidentielle',
      'alternance': 'presidents', 'quinquennat': 'presidents',
      'contreseing': 'institutions', 'pouvoir propre': 'institutions', 'cohabitation': 'institutions', 'domaine réservé': 'institutions', 'pouvoir réglementaire': 'institutions', 'bicamérisme': 'institutions',
      'état de droit': 'pouvoirs', 'bloc de constitutionnalité': 'pouvoirs',
      'motion de censure': 'art493', 'majorité absolue des membres': 'art493', 'question de confiance': 'art493',
      'navette parlementaire': 'navette', 'commission mixte paritaire': 'navette', 'amendement': 'navette', 'promulgation': 'navette',
      'primauté': 'ue', 'majorité qualifiée': 'ue', 'méthode communautaire': 'ue', 'contributeur net': 'ue',
      'majorité relative': 'hemicycle', 'triangulaire': 'hemicycle', 'circonscription': 'hemicycle', 'dissolution': 'hemicycle',
      'élection intermédiaire': 'europeennes', 'tripartition': 'blocs', 'géographie électorale': 'blocs',
      'investiture': 'scenarios', 'contrat de coalition': 'scenarios',
      'administrations publiques (apu)': 'depenses', 'dépense sociale': 'depenses',
      'impôt progressif': 'recettes', 'csg': 'recettes', 'niche fiscale': 'recettes',
      'effet boule de neige': 'dette', 'déficit primaire': 'dette', 'spread': 'dette', 'austérité': 'dette',
      'chômeur au sens du bit': 'chomage', 'taux d\'emploi': 'chomage',
      'répartition / capitalisation': 'repartition', 'cor': 'repartition', 'pension de réversion': 'repartition', 'carrières longues': 'repartition',
      'ondam': 'secu', 'cades': 'secu',
      'neutralité carbone': 'emissions', 'empreinte carbone': 'emissions', 'haut conseil pour le climat': 'emissions',
      'énergie pilotable': 'mix', 'epr': 'mix', 'ppe': 'mix',
    },
  };
})();
