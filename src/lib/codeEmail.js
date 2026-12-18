// E-mail du code de connexion DropX. HTML en tableaux et styles en ligne pour Gmail, Outlook et mobile.
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

export function codeEmail({ code, email, minutes = 10, site = '' }) {
  const digits = String(code).replace(/\D/g, '');
  const url = /^https:\/\//.test(site) ? site.replace(/\/+$/, '') : '';
  const subject = digits + ' est ton code DropX';
  const text = [
    'Bonjour,',
    '',
    'Voici ton code de connexion DropX : ' + digits,
    '',
    'Il expire dans ' + minutes + ' minutes et ne fonctionne qu’une seule fois.',
    'Ne le partage avec personne : l’équipe DropX ne te le demandera jamais.',
    '',
    'Si tu n’as pas demandé ce code, ignore simplement cet e-mail.',
    '',
    'DropX · Vends en ligne au Sénégal',
  ].join('\n');

  const boxes = digits
    .split('')
    .map(
      (d) =>
        `<td style="padding:0 2px"><div style="width:38px;height:52px;line-height:52px;border-radius:12px;background:#0f1a15;border:1px solid #2b4a3b;color:#9df9c4;font-family:'SFMono-Regular',Menlo,Consolas,monospace;font-size:28px;font-weight:700;text-align:center">${d}</div></td>`,
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#eef3f0;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">Ton code expire dans ${minutes} minutes. Ne le partage avec personne.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3f0">
<tr><td align="center" style="padding:28px 8px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
    <tr><td style="padding:0 6px 18px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="width:38px;height:38px;border-radius:11px;background:#156248;color:#9df9c4;font-size:20px;font-weight:800;text-align:center;line-height:38px">D</td>
        <td style="padding-left:10px;font-size:20px;font-weight:800;color:#0f1a15;letter-spacing:-.3px">DropX</td>
      </tr></table>
    </td></tr>
    <tr><td style="background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 8px 30px rgba(15,26,21,.08)">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="height:6px;border-radius:20px 20px 0 0;background:#156248;background-image:linear-gradient(90deg,#156248,#2fbf7a,#9df9c4);font-size:0;line-height:0">&nbsp;</td></tr>
        <tr><td style="padding:32px 24px 8px">
          <p style="margin:0 0 6px;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#2f8f62">Connexion sécurisée</p>
          <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;color:#0f1a15">Voici ton code de connexion</h1>
          <p style="margin:0;font-size:15px;line-height:1.6;color:#4a5751">Saisis ce code sur DropX pour accéder à ton espace vendeur.</p>
        </td></tr>
        <tr><td align="center" style="padding:24px 6px 10px">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>${boxes}</tr></table>
        </td></tr>
        <tr><td align="center" style="padding:6px 24px 26px">
          <p style="margin:0;font-size:13px;color:#6b7872">Code : <strong style="font-family:Menlo,Consolas,monospace;color:#0f1a15;letter-spacing:2px">${digits}</strong> · valable ${minutes} minutes, une seule fois</p>
        </td></tr>
        <tr><td style="padding:0 20px 26px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f8f6;border-radius:14px">
            <tr><td style="padding:16px 18px;font-size:13px;line-height:1.6;color:#4a5751">
              🔒 <strong style="color:#0f1a15">Ne partage jamais ce code.</strong> L’équipe DropX ne te le demandera ni par téléphone, ni sur WhatsApp.<br>
              Tu n’as rien demandé ? Ignore cet e-mail, ton compte reste protégé.
            </td></tr>
          </table>
        </td></tr>
      </table>
    </td></tr>
    <tr><td align="center" style="padding:22px 20px 0;font-size:12px;line-height:1.6;color:#7c8a83">
      Demande faite pour ${esc(email)}<br>
      ${url ? `<a href="${esc(url)}" style="color:#156248;font-weight:600;text-decoration:none">DropX</a>` : '<strong style="color:#156248">DropX</strong>'} · Vends en ligne au Sénégal
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
  return { subject, text, html };
}
