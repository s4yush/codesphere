package models

import "time"

type User struct {
	ID              int64     `json:"id"`
	Username        string    `json:"username"`
	Email           string    `json:"email"`
	Role            string    `json:"role"`
	CreatedAt       time.Time `json:"createdAt"`
	ProfilePublic   bool      `json:"profilePublic"`
	EmailVerified   bool      `json:"emailVerified"`
	HasPassword     bool      `json:"hasPassword"`
	GoogleConnected bool      `json:"googleConnected"`
	Bio             string    `json:"bio"`
	Location        string    `json:"location"`
	Website         string    `json:"website"`
	Github          string    `json:"github"`
	Country         string    `json:"country"`
	FullName        string    `json:"fullName"`
	Work            string    `json:"work"`
	Linkedin        string    `json:"linkedin"`
	Avatar          string    `json:"avatar"`
	// NeedsUsername is true until someone who signed up with Google has chosen a name.
	NeedsUsername  bool   `json:"needsUsername"`
	Blocked        bool   `json:"-"`
	PasswordHash   string `json:"-"`
	SessionVersion int    `json:"-"`
}
