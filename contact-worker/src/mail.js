// メールを送る部分
//
// Gmail の「アプリ パスワード」を使い、Gmail の送信サーバー（SMTP）から送ります。
// - 無料で、独自ドメインがなくても、どのアドレスにも送れる
// - 差出人はその Gmail アドレスになる（お客様が返信すると、その Gmail に届く）
// - Gmail の送信上限は1日500通ほど
// Cloudflare の SMTP 接続には worker-mailer という小さな部品を使っています。

export async function sendMail(env, { to, subject, text }) {
  // テストのときはメールを送らず、ログに出すだけ
  if (env.MAIL_MODE === 'log') {
    console.log(`[MAIL_MODE=log] To: ${to}\nSubject: ${subject}\n\n${text}`);
    return;
  }
  if (!env.GMAIL_ADDRESS || !env.GMAIL_APP_PASSWORD) {
    throw new Error('GMAIL_ADDRESS または GMAIL_APP_PASSWORD が設定されていません');
  }

  // worker-mailer は Cloudflare 上でしか動かないので、使うときに読みこむ
  const { WorkerMailer } = await import('worker-mailer');
  const mailer = await WorkerMailer.connect({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true, // 最初から暗号化して接続する
    credentials: {
      username: env.GMAIL_ADDRESS,
      // アプリ パスワードは「abcd efgh ijkl mnop」のように空白入りで表示されるので、空白を取る
      password: String(env.GMAIL_APP_PASSWORD).replace(/\s/g, ''),
    },
    authType: 'plain',
  });
  try {
    await mailer.send({
      from: { name: env.SHOP_NAME || 'sally_style', email: env.GMAIL_ADDRESS },
      to: { email: to },
      subject,
      text,
    });
  } finally {
    await mailer.close();
  }
}
