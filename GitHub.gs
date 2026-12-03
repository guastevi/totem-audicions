/**
 * Tòtem ràpid (GitHub Pages) · Conservatori de Música de Vila-seca (2026-12-03)
 *
 * Fitxer a part, dins el mateix projecte d'Apps Script que Codi.gs. No canvia
 * res de Codi.gs: fa servir la llista del tòtem que Codi.gs ja prepara
 * (propietat "totem") i la copia, amb les imatges, al repositori
 * guastevi/totem-audicions. La pàgina és https://guastevi.github.io/totem-audicions/?n=1
 *
 * Instal·lació:
 *  1. Executar githubClau() des del full: obre una finestra on la Laura enganxa
 *     la clau de GitHub (fine-grained, només aquest repositori, Contents: Read
 *     and write). Les Propietats de l'script no es poden editar a mà (>50).
 *  2. Executar githubSetup() un cop.
 * Els vídeos lleugers (vid/ID.mp4) els puja Claude a mà al repositori.
 */

const GH = { REPO: 'guastevi/totem-audicions', BRANCA: 'main' };

// Desa la clau de GitHub sense que ningú més la vegi (cal quan caduqui)
function githubClau() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Clau de GitHub', 'Enganxa-hi la clau i clica D\'acord.', ui.ButtonSet.OK_CANCEL);
  const clau = r.getResponseText().trim();
  if (r.getSelectedButton() === ui.Button.OK && clau) props.setProperty('githubToken', clau);
}

function githubSetup() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'githubHora')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('githubHora').timeBased().everyHours(1).create();
  githubHora();
}

function githubHora() {
  const token = props.getProperty('githubToken');
  if (!token) return;
  const llista = JSON.parse(props.getProperty('totem') || '[]');
  const sortida = [];
  llista.forEach(p => {
    const v = p.fileId.slice(-8);
    if (props.getProperty('gh_img_' + p.id) !== p.fileId) {
      try {
        const bytes = DriveApp.getFileById(p.fileId).getBlob().getBytes();
        ghPut_(token, 'img/' + p.id + '.jpg', bytes, 'Imatge ' + p.id);
        props.setProperty('gh_img_' + p.id, p.fileId);
      } catch (err) {
        return; // sense imatge no surt a la pàgina nova; es torna a provar d'aquí a una hora
      }
    }
    sortida.push({ id: p.id, data: p.data, video: !!p.video, v: v });
  });
  const text = JSON.stringify({ generat: new Date().toISOString(), audicions: sortida });
  const clau = JSON.stringify(sortida);
  if (props.getProperty('gh_totem') !== clau) {
    ghPut_(token, 'totem.json', Utilities.newBlob(text).getBytes(), 'Llista del tòtem');
    props.setProperty('gh_totem', clau);
  }
}

function ghPut_(token, path, bytes, missatge) {
  const url = 'https://api.github.com/repos/' + GH.REPO + '/contents/' + path;
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' };
  const actual = UrlFetchApp.fetch(url + '?ref=' + GH.BRANCA, { headers: headers, muteHttpExceptions: true });
  const cos = { message: missatge, content: Utilities.base64Encode(bytes), branch: GH.BRANCA };
  if (actual.getResponseCode() === 200) cos.sha = JSON.parse(actual.getContentText()).sha;
  const r = UrlFetchApp.fetch(url, {
    method: 'put', headers: headers, contentType: 'application/json',
    payload: JSON.stringify(cos), muteHttpExceptions: true,
  });
  if (r.getResponseCode() >= 300) throw new Error('GitHub ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200));
}
