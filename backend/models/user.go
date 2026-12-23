package models

import "time"

type User struct {
	ID            int64     `json:"id"`
	Username      string    `json:"username"`
	Email         string    `json:"email"`
	Role          string    `json:"role"`
	CreatedAt     time.Time `json:"createdAt"`
	ProfilePublic bool      `json:"profilePublic"`
	EmailVerified bool      `json:"emailVerified"`
	Blocked       bool      `json:"-"`
	PasswordHash  string    `json:"-"`
}
