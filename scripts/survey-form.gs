/*
  Google Apps Script that builds the dashboard's survey in Google Forms: the form the
  "Responder encuesta" button in the site's header opens (SURVEY in src/site.ts). The form is in
  Spanish, like the site.

  Five questions, about a minute:
    1. the respondent's institution, to compare groups
    2. whether they found what they were looking for: the share of "Sí" is the success rate
    3-4. the UX-Lite, from 1 to 5: usefulness, then ease
    5. what they would improve (optional, and the only open question)

  The UX-Lite (Lewis and Sauro, measuringu.com) is two questions whose 0-100 score reads like a
  System Usability Scale (SUS) score, where 68 is the average:
    score = (answer 3 + answer 4 - 2) * 12.5
  In a sheet linked to the form, the answers are in columns B to F, so row 2's score is
  =(D2+E2-2)*12.5. Keep the wording of questions 3 and 4, so later rounds stay comparable.

  To run it:
  - To rebuild the form the site links to, keeping its link: open the form in edit mode, then
    ⋮ (More) > Apps Script. Paste this file, choose buildSurvey and Run.
  - From a standalone project (script.google.com), it creates a new form instead and logs its
    links. Then put the new link in src/site.ts.
  It replaces all of the form's questions, so it stops if the form already has responses. If the
  form was linked to a sheet before, link a new one (Responses > Link to Sheets): the old sheet
  keeps a column for each old question, so the new answers wouldn't land in B to F.
*/

// Only for a new form: a form that already exists keeps its title.
const TITLE = 'Encuesta: Capacidad Nuevo Pudahuel'

const DESCRIPTION =
  'Son 5 preguntas, toma un minuto y es anónima. Sus respuestas nos ayudan a mejorar el tablero.'

const CONFIRMATION = '¡Gracias! Sus respuestas nos ayudan a mejorar el tablero.'

// Question 1's options. The form adds "Otro", with a box to write in.
const INSTITUTIONS = ['JAC', 'PDI', 'Aduanas', 'SAG', 'DGAC (AVSEC)', 'Nuevo Pudahuel']

// The UX-Lite: usefulness, then ease. The ease question matches the validated Spanish SUS's
// ("Considero que la herramienta es fácil de usar"); no validated Spanish UX-Lite exists.
const UX_LITE = [
  'Las funciones del tablero cubren mis necesidades.',
  'El tablero es fácil de usar.',
]

function buildSurvey() {
  // The form this script is bound to, or null in a standalone project.
  const bound = FormApp.getActiveForm()
  const form = bound || FormApp.create(TITLE, true)

  const responses = form.getResponses().length
  if (responses > 0) {
    throw new Error(
      `"${form.getTitle()}" already has ${responses} responses, and rebuilding it would leave ` +
        'them without their questions. If they were tests, delete them (Responses > ⋮ > ' +
        'Delete all responses) and run this again; if not, build a new form from a standalone ' +
        'project.',
    )
  }

  // Anonymous, as the description says: no email and no sign-in.
  form
    .setDescription(DESCRIPTION)
    .setConfirmationMessage(CONFIRMATION)
    .setCollectEmail(false)
    .setLimitOneResponsePerUser(false)
    .setAllowResponseEdits(false)
    .setShowLinkToRespondAgain(false)
    .setPublishingSummary(false)

  for (const item of form.getItems()) form.deleteItem(item)

  form
    .addMultipleChoiceItem()
    .setTitle('¿En qué institución trabaja?')
    .setChoiceValues(INSTITUTIONS)
    .showOtherOption(true)
    .setRequired(true)

  form
    .addMultipleChoiceItem()
    .setTitle('La última vez que usó el tablero, ¿encontró la información que buscaba?')
    .setChoiceValues(['Sí', 'Parcialmente', 'No', 'No buscaba algo específico'])
    .setRequired(true)

  for (const title of UX_LITE) {
    form
      .addScaleItem()
      .setTitle(title)
      .setBounds(1, 5)
      .setLabels('Totalmente en desacuerdo', 'Totalmente de acuerdo')
      .setRequired(true)
  }

  form
    .addParagraphTextItem()
    .setTitle('¿Qué mejoraría del tablero?')
    .setHelpText('Si algo le faltó o le resultó confuso, cuéntenos qué y en qué página.')
    .setRequired(false)

  console.log(`${bound ? 'Rebuilt' : 'Created'} "${form.getTitle()}"`)
  console.log(`Link to respond: ${form.getPublishedUrl()}`)
  console.log(`Link to edit: ${form.getEditUrl()}`)
}
