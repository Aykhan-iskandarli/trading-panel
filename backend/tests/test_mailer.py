import os
import unittest
from unittest import mock

from api import mailer


class _Response:
    def __init__(self, status: int):
        self.status_code = status
        self.text = "denied"


class MailerTests(unittest.TestCase):
    def env(self, **values):
        keys = ("RESEND_API_KEY", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "MAIL_FROM")
        clean = {k: "" for k in keys}
        clean.update(values)
        return mock.patch.dict(os.environ, clean)

    def test_not_configured_logs_the_code(self):
        with self.env(), mock.patch.object(mailer.httpx, "post") as post, \
                mock.patch.object(mailer.smtplib, "SMTP") as smtp, self.assertLogs(mailer.log, "WARNING") as logs:
            self.assertFalse(mailer.configured())
            mailer.send_code("a@b.com", "123456", "verify")
        post.assert_not_called()
        smtp.assert_not_called()
        self.assertIn("123456", logs.output[0])

    def test_resend_api_is_used_first(self):
        with self.env(RESEND_API_KEY="re_test", MAIL_FROM="ZEN Chart <noreply@zen.az>", SMTP_HOST="smtp.x"), \
                mock.patch.object(mailer.httpx, "post", return_value=_Response(200)) as post, \
                mock.patch.object(mailer.smtplib, "SMTP") as smtp:
            mailer.send_code("a@b.com", "654321", "reset", "en")
        smtp.assert_not_called()
        kwargs = post.call_args.kwargs
        self.assertEqual(kwargs["headers"]["Authorization"], "Bearer re_test")
        body = kwargs["json"]
        self.assertEqual(body["to"], ["a@b.com"])
        self.assertEqual(body["from"], "ZEN Chart <noreply@zen.az>")
        self.assertEqual(body["subject"], "ZEN Chart: password reset")
        self.assertIn("654321", body["html"])

    def test_resend_error_raises(self):
        with self.env(RESEND_API_KEY="re_test", MAIL_FROM="x@zen.az"), \
                mock.patch.object(mailer.httpx, "post", return_value=_Response(403)):
            with self.assertRaises(RuntimeError):
                mailer.send_code("a@b.com", "111111", "verify")

    def test_smtp_starttls(self):
        with self.env(SMTP_HOST="smtp.gmail.com", SMTP_PORT="587", SMTP_USER="me@gmail.com", SMTP_PASSWORD="pw"), \
                mock.patch.object(mailer.smtplib, "SMTP") as smtp:
            mailer.send_code("a@b.com", "222222", "verify")
        server = smtp.return_value.__enter__.return_value
        server.starttls.assert_called_once()
        server.login.assert_called_once_with("me@gmail.com", "pw")
        msg = server.send_message.call_args.args[0]
        self.assertEqual(msg["From"], "me@gmail.com")
        self.assertEqual(msg["To"], "a@b.com")


if __name__ == "__main__":
    unittest.main()
