package mailer

import (
	"errors"
	"net/mail"
	"net/smtp"
	"strings"

	"codesphere/config"
)

type Mailer struct {
	cfg *config.Config
}

func New(cfg *config.Config) *Mailer {
	return &Mailer{cfg: cfg}
}

func (m *Mailer) Enabled() bool {
	return m.cfg.SMTPHost != "" && m.cfg.SMTPFrom != ""
}

func (m *Mailer) Send(to, subject, body string) error {
	if !m.Enabled() {
		return errors.New("mail is not configured")
	}
	for _, value := range []string{to, subject, m.cfg.SMTPFrom} {
		if strings.ContainsAny(value, "\r\n") {
			return errors.New("invalid mail header value")
		}
	}
	from, err := mail.ParseAddress(m.cfg.SMTPFrom)
	if err != nil {
		return err
	}
	recipient, err := mail.ParseAddress(to)
	if err != nil {
		return err
	}
	message := "From: " + m.cfg.SMTPFrom + "\r\n" +
		"To: " + recipient.Address + "\r\n" +
		"Subject: " + subject + "\r\n" +
		"MIME-Version: 1.0\r\n" +
		"Content-Type: text/plain; charset=UTF-8\r\n\r\n" + body
	var auth smtp.Auth
	if m.cfg.SMTPUser != "" {
		auth = smtp.PlainAuth("", m.cfg.SMTPUser, m.cfg.SMTPPassword, m.cfg.SMTPHost)
	}
	return smtp.SendMail(m.cfg.SMTPHost+":"+m.cfg.SMTPPort, auth, from.Address, []string{recipient.Address}, []byte(message))
}
