// お問い合わせフォームの動き
//
// ▼ ここだけ書きかえてください ▼
// お問い合わせ Worker（contact-worker フォルダ）を公開したときの URL の後ろに /api/contact を付けたもの
// 例：https://sally-style-contact.あなたのサブドメイン.workers.dev/api/contact
// 空のままだと「準備中」の表示になり、今までの Google フォームへ案内します。
const CONTACT_ENDPOINT = '';
// ▲ ここまで ▲

(function () {
  const form = document.getElementById('contact-form');
  if (!form) return;

  const notReady = document.getElementById('contact-not-ready');
  const submitBtn = document.getElementById('cf-submit');
  const formError = document.getElementById('cf-form-error');
  const done = document.getElementById('contact-done');
  const doneNo = document.getElementById('contact-done-no');
  const message = document.getElementById('cf-message');
  const count = document.getElementById('cf-count');
  const openedAt = Date.now();

  if (!CONTACT_ENDPOINT) {
    notReady.hidden = false;
    form.hidden = true;
    return;
  }

  message.addEventListener('input', function () {
    count.textContent = message.value.length;
  });

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function setError(name, text) {
    const p = form.querySelector('.field-error[data-for="' + name + '"]');
    if (!p) return;
    p.textContent = text || '';
    p.closest('.field').classList.toggle('has-error', !!text);
  }

  function validate(data) {
    let ok = true;
    const checks = {
      name: !data.name ? 'お名前を入力してください。' : '',
      email: !data.email ? 'メールアドレスを入力してください。'
        : !EMAIL_RE.test(data.email) ? 'メールアドレスの形式が正しくないようです。' : '',
      genre: !data.genre ? 'お問い合わせの種類を選んでください。' : '',
      message: !data.message ? 'お問い合わせ内容を入力してください。' : '',
    };
    let first = null;
    Object.keys(checks).forEach(function (key) {
      setError(key, checks[key]);
      if (checks[key]) {
        ok = false;
        if (!first) first = key;
      }
    });
    if (first) form.elements[first].focus();
    return ok;
  }

  // 入力し直したらエラー表示を消す
  form.addEventListener('input', function (e) {
    if (e.target.name) setError(e.target.name, '');
  });
  form.addEventListener('change', function (e) {
    if (e.target.name) setError(e.target.name, '');
  });

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    formError.textContent = '';

    const data = {
      name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim(),
      purchase: form.elements.purchase.value,
      genre: form.elements.genre.value,
      message: form.elements.message.value.trim(),
      website: form.elements.website.value, // 迷惑メール対策の欄（人は空のまま）
      elapsedMs: Date.now() - openedAt,
    };

    if (!validate(data)) return;

    submitBtn.disabled = true;
    submitBtn.textContent = '送信中…';

    try {
      // Content-Type を付けない（text/plain）と、ブラウザの事前確認（プリフライト）が省けて速い
      const res = await fetch(CONTACT_ENDPOINT, {
        method: 'POST',
        body: JSON.stringify(data),
      });
      const result = await res.json();

      if (result.ok) {
        form.hidden = true;
        done.hidden = false;
        if (result.no) doneNo.textContent = '受付番号：No.' + result.no;
        done.focus();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (result.field) {
        setError(result.field, result.error);
      } else {
        formError.textContent = result.error || '送信できませんでした。時間をおいてもう一度お試しください。';
      }
    } catch (err) {
      formError.textContent = '送信できませんでした。通信状況を確認して、もう一度お試しください。';
    }

    submitBtn.disabled = false;
    submitBtn.textContent = '送信する';
  });
})();
