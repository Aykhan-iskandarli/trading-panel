"""Emails: the 6-digit codes (confirm the address, reset the password).

Settings (backend/.env), the first one set is used:
  RESEND_API_KEY + MAIL_FROM ("ZEN Chart <noreply@your-domain>", a domain verified in Resend): HTTPS API.
  SMTP_HOST, SMTP_PORT (587 STARTTLS, 465 SSL), SMTP_USER, SMTP_PASSWORD, MAIL_FROM: any SMTP,
    e.g. Gmail (smtp.gmail.com, an "App password") or Resend's SMTP (smtp.resend.com, user "resend").
Neither set: nothing is sent, the code is written to the server log (local development).
"""
from __future__ import annotations

import logging
import os
import smtplib
import ssl
from email.message import EmailMessage

import httpx

log = logging.getLogger(__name__)

SUBJECTS = {
    "verify": {"az": "ZEN Chart: təsdiq kodu", "en": "ZEN Chart: confirmation code",
               "ru": "ZEN Chart: код подтверждения", "tr": "ZEN Chart: onay kodu"},
    "reset": {"az": "ZEN Chart: şifrə bərpası", "en": "ZEN Chart: password reset",
              "ru": "ZEN Chart: восстановление пароля", "tr": "ZEN Chart: şifre sıfırlama"},
}
LINES = {
    "verify": {"az": "Emailini təsdiqləmək üçün kod:", "en": "Your confirmation code:",
               "ru": "Код подтверждения:", "tr": "E-postanı onaylamak için kod:"},
    "reset": {"az": "Şifrəni yeniləmək üçün kod:", "en": "Your password reset code:",
              "ru": "Код для сброса пароля:", "tr": "Şifreni sıfırlamak için kod:"},
}
FOOTER = {"az": "Kod 15 dəqiqə etibarlıdır. Bu sorğunu sən etməmisənsə, bu emaili nəzərə alma.",
          "en": "The code is valid for 15 minutes. If you did not ask for it, ignore this email.",
          "ru": "Код действует 15 минут. Если вы его не запрашивали, проигнорируйте письмо.",
          "tr": "Kod 15 dakika geçerlidir. Bunu sen istemediysen bu e-postayı yok say."}


RESEND_URL = "https://api.resend.com/emails"


def _resend_key() -> str:
    return os.environ.get("RESEND_API_KEY", "").strip()


def configured() -> bool:
    return bool(_resend_key() or os.environ.get("SMTP_HOST", "").strip())


def _sender() -> str:
    return os.environ.get("MAIL_FROM", "").strip() or os.environ.get("SMTP_USER", "").strip()


def _send_resend(to: str, subject: str, text: str, html: str) -> None:
    response = httpx.post(
        RESEND_URL,
        headers={"Authorization": f"Bearer {_resend_key()}"},
        json={"from": _sender(), "to": [to], "subject": subject, "text": text, "html": html},
        timeout=20,
    )
    if response.status_code >= 300:
        raise RuntimeError(f"Resend refused the email: {response.status_code} {response.text[:200]}")


def _html(line: str, code: str, footer: str) -> str:
    return f"""<!doctype html><html><body style="margin:0;background:#000;padding:32px 0;font-family:-apple-system,Segoe UI,Roboto,sans-serif">
<table role="presentation" width="100%"><tr><td align="center">
<table role="presentation" width="420" style="max-width:420px;background:#131313;border-radius:16px;padding:32px">
<tr><td style="color:#fff;font-size:18px;font-weight:600;padding-bottom:20px">ZEN Chart</td></tr>
<tr><td style="color:#DBDBDB;font-size:15px;padding-bottom:16px">{line}</td></tr>
<tr><td style="color:#fff;font-size:36px;font-weight:700;letter-spacing:10px;padding-bottom:24px">{code}</td></tr>
<tr><td style="color:#8C8C8C;font-size:13px;line-height:1.5">{footer}</td></tr>
</table></td></tr></table></body></html>"""


def send_code(to: str, code: str, purpose: str, lang: str = "az") -> None:
    lang = lang if lang in FOOTER else "az"
    if not configured():
        log.warning("Mail is not set: %s code for %s is %s", purpose, to, code)
        return
    subject = SUBJECTS[purpose][lang]
    line, footer = LINES[purpose][lang], FOOTER[lang]
    text, html = f"{line} {code}\n\n{footer}", _html(line, code, footer)
    if _resend_key():
        _send_resend(to, subject, text, html)
        return
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = _sender()
    msg["To"] = to
    msg.set_content(text)
    msg.add_alternative(html, subtype="html")

    host = os.environ["SMTP_HOST"].strip()
    port = int(os.environ.get("SMTP_PORT", "587"))
    user = os.environ.get("SMTP_USER", "").strip()
    password = os.environ.get("SMTP_PASSWORD", "")
    context = ssl.create_default_context()
    if port == 465:
        with smtplib.SMTP_SSL(host, port, context=context, timeout=20) as s:
            if user:
                s.login(user, password)
            s.send_message(msg)
    else:
        with smtplib.SMTP(host, port, timeout=20) as s:
            s.starttls(context=context)
            if user:
                s.login(user, password)
            s.send_message(msg)
