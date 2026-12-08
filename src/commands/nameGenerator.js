/**
 * Copyright (c) 2026 Pearl Solutions. All Rights Reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, distribution, modification, or use of this
 * file, via any medium, is strictly prohibited without prior written
 * authorization from the copyright holder.
 */

const {
  SlashCommandBuilder,
  AttachmentBuilder,
  MessageFlags,
} = require("discord.js");

const MALE_FIRST_NAMES = [
  "Aaron","Adam","Adrien","Alexandre","Alexis","Alexei","Antoine","Arnaud",
  "Arthur","Aurélien","Axel","Baptiste","Benjamin","Benoit","Boris","Brice",
  "Bruno","Charles","Christophe","Clément","Corentin","Damien","David","Dylan",
  "Edouard","Emile","Emmanuel","Ethan","Evan","Fabien","Florent","Florian",
  "François","Frédéric","Gabriel","Gauthier","Guillaume","Hugo","Julien",
  "Kévin","Laurent","Lenny","Léo","Lionel","Louis","Luca","Lucas","Mathieu",
  "Mathis","Matteo","Maxime","Mehdi","Mohamed","Nathan","Nicolas","Noé",
  "Noel","Olivier","Paul","Philippe","Pierre","Quentin","Raphaël","Remi",
  "Renaud","Robin","Romain","Samuel","Sébastien","Simon","Stéphane","Théo",
  "Thomas","Thibault","Timéo","Tom","Tristan","Valentin","Victor","Vincent",
  "Xavier","Yann","Yannick","Zacharie","Zéphyr","Aurore","Axel","Basile",
  "Célestin","Clovis","Côme","Eliott","Gaspard","Grégoire","Harold","Inès",
  "Ivan","Jacques","Jean","Jérémy","Jordan","Joseph","Jules","Kilian","Léon",
  "Loïc","Malo","Marc","Martin","Matthieu","Maxence","Michel","Morgan","Nils",
  "Nino","Noam","Octave","Patrice","Pierrick","Rémi","Roland","Ruben","Ryan",
  "Sacha","Théodore","Timothé","Tobias","Tony","Ugo","Ulrich","Warren","William",
];

const FEMALE_FIRST_NAMES = [
  "Adèle","Alexia","Alice","Aline","Alison","Amélie","Anaïs","Angélique",
  "Anissa","Anna","Annabelle","Audrey","Aurélie","Axelle","Béatrice","Camille",
  "Carla","Caroline","Charlotte","Chloé","Christine","Clara","Clémence",
  "Clothilde","Coralie","Delphine","Diane","Domitille","Elena","Elisa","Elise",
  "Ella","Emeline","Emma","Eva","Florence","Françoise","Gabrielle","Héloïse",
  "Inès","Iris","Jade","Julie","Juliette","Justine","Laura","Laurie","Layla",
  "Laure","Laurence","Léa","Lilou","Lina","Lisa","Lucie","Luna","Léonie",
  "Madeleine","Maeva","Maëlle","Manon","Marie","Margaux","Margot","Marion",
  "Mathilde","Mélanie","Mélissa","Morgane","Nadia","Natacha","Nina","Noémie",
  "Océane","Olivia","Pauline","Priscilla","Rachel","Romy","Sabrina","Salomé",
  "Sandra","Sara","Sarah","Sirine","Solène","Sofia","Sophie","Stéphanie",
  "Théa","Vanessa","Victoria","Virginie","Yasmine","Zoé","Adeline","Agathe",
  "Albane","Ambre","Andréa","Angèle","Apolline","Aude","Blanche","Bénédicte",
  "Capucine","Céleste","Clémentine","Constance","Eléonore","Eleonora","Faustine",
  "Fleur","Floriane","Gwenaëlle","Hannah","Johanna","Katia","Lara","Lena",
  "Léontine","Lilas","Liliane","Lise","Lorraine","Luisa","Lydia","Maïa",
  "Marina","Mathia","Mia","Mila","Milena","Miriam","Nora","Perrine","Romane",
  "Rose","Roxane","Sandra","Tiphaine","Victoire","Violette","Wendy","Yasmin",
];

const LAST_NAMES = [
  "Martin","Bernard","Thomas","Petit","Robert","Richard","Durand","Dubois",
  "Moreau","Laurent","Simon","Michel","Lefebvre","Leroy","Roux","David",
  "Bertrand","Morel","Fournier","Girard","Bonnet","Dupont","Lambert","Fontaine",
  "Rousseau","Vincent","Muller","Lefevre","Faure","Andre","Mercier","Blanc",
  "Guerin","Boyer","Garnier","Chevalier","Francois","Legrand","Gauthier","Garcia",
  "Perrin","Robin","Clement","Morin","Nicolas","Henry","Roussel","Mathieu",
  "Gautier","Masson","Marchand","Duval","Denis","Dumont","Marie","Lemaire",
  "Noel","Meyer","Dufour","Meunier","Brun","Blanchard","Giraud","Joly",
  "Riviere","Lucas","Brunet","Gaillard","Barbier","Arnaud","Martinez","Gerard",
  "Roche","Renard","Schmitt","Roy","Leroux","Colin","Vidal","Caron","Picard",
  "Roger","Fabre","Aubert","Lemoine","Renaud","Deschamps","Collin","Charpentier",
  "Menard","Marin","Lacroix","Arnoux","Leclercq","Tessier","Pichon","Bauer",
  "Pons","Perez","Hubert","Masse","Adam","Lamy","Delmas","Brunel","Gros",
  "Besnard","Laval","Dupuis","Carpentier","Lebrun","Coulon","Barre","Millet",
  "Thibaut","Perrot","Delorme","Leblanc","Boulanger","Pelletier","Michaud",
  "Jacquet","Poirier","Pillet","Lecomte","Lefort","Cordier","Baron","Bourgeois",
  "Pasquier","Couture","Huet","Marquet","Camus","Royer","Julien","Philippe",
  "Piron","Godard","Tissier","Prat","Berger","Boucher","Neveu","Leclerc",
  "Brossard","Gonin","Lacoste","Boulain","Maillard","Guillot","Besson","Bouvet",
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generatePairs(count) {
  const rows = [];
  for (let i = 0; i < count; i++) {
    const isMale = Math.random() < 0.5;
    const firstName = isMale ? pick(MALE_FIRST_NAMES) : pick(FEMALE_FIRST_NAMES);
    const lastName = pick(LAST_NAMES);
    const gender = isMale ? "M" : "F";
    rows.push({ lastName, firstName, gender });
  }
  return rows;
}

function toCsv(pairs) {
  const header = "lastname,firstname,gender";
  const lines = pairs.map(
    ({ lastName, firstName, gender }) => `${lastName},${firstName},${gender}`
  );
  return [header, ...lines].join("\n");
}

class NameGenerator {
  constructor(bot) {
    this.bot = bot;
    this.name = "generate_name";
    this.data = new SlashCommandBuilder()
      .setName(this.name)
      .setDescription("Generate random first/last names and export them as CSV.")
      .addIntegerOption((option) =>
        option
          .setName("count")
          .setDescription("Number of names to generate (default: 1000)")
          .setRequired(false)
          .setMinValue(1)
          .setMaxValue(100000)
      );
  }

  async execute(interaction) {
    try {
      await interaction.deferReply();

      const count = interaction.options.getInteger("count") || 1000;

      const pairs = generatePairs(count);
      const csv = toCsv(pairs);
      const buffer = Buffer.from("\uFEFF" + csv, "utf-8"); // BOM so Excel detects UTF-8
      const attachment = new AttachmentBuilder(buffer, {
        name: "names.csv",
      });

      await interaction.editReply({
        content: `👥 Here are ${count} generated name(s).`,
        files: [attachment],
      });
    } catch (error) {
      console.error("NameGen error:", error);
      const errorResponse = {
        content: "❌ An error occurred while generating names.",
        flags: MessageFlags.Ephemeral,
      };
      if (interaction.deferred) {
        await interaction.editReply(errorResponse);
      } else {
        await interaction.reply(errorResponse);
      }
    }
  }
}

module.exports = NameGenerator;